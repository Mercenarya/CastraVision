"""Extract the normal migration-path DDL for documentation; never connects to a DB.

This is a deliberately limited SQL reader, not a PostgreSQL migration executor.
Original definitions and file/line provenance are retained for manual verification.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent


def split_sql(text, delimiter=';'):
    parts, start, depth, i, quote = [], 0, 0, 0, None
    while i < len(text):
        if quote:
            if text.startswith(quote, i):
                if quote == "'" and text.startswith("''", i):
                    i += 2
                    continue
                i += len(quote)
                quote = None
            else:
                i += 1
            continue
        if text.startswith('--', i):
            end = text.find('\n', i)
            i = len(text) if end < 0 else end
            continue
        if text[i] in "'\"":
            quote = text[i]
            i += 1
            continue
        dollar = re.match(r'\$[A-Za-z_0-9]*\$', text[i:])
        if dollar:
            quote = dollar.group()
            i += len(quote)
            continue
        if text[i] == '(':
            depth += 1
        elif text[i] == ')':
            depth -= 1
        elif text[i] == delimiter and (delimiter == ';' or depth == 0):
            parts.append((start, text[start:i]))
            start = i + 1
        i += 1
    if text[start:].strip():
        parts.append((start, text[start:]))
    return parts


def clean(text):
    return re.sub(r'--[^\n]*', '', text).strip()


def parentheses(text):
    start = text.find('(')
    depth, quote, i = 0, False, start
    while i < len(text):
        c = text[i]
        if c == "'":
            if quote and text[i:i+2] == "''":
                i += 2
                continue
            quote = not quote
        if not quote:
            if c == '(':
                depth += 1
            elif c == ')':
                depth -= 1
                if depth == 0:
                    return text[start+1:i], text[i+1:]
        i += 1
    raise ValueError('Unbalanced DDL parentheses')


def names(text):
    return [item.strip().strip('"') for item in text.split(',')]


def extract():
    tables, enums, ddl, functions = {}, {}, [], []
    for path in sorted((ROOT/'supabase/migrations').glob('*.sql')):
        source = path.read_text(encoding='utf-8-sig')
        chunks = split_sql(source)
        # The import reconciliation places one static CHECK inside a DO/IF guard.
        # Dynamic SQL in strings is intentionally not interpreted.
        for offset, raw in list(chunks):
            if clean(raw).lower().startswith('do '):
                for match in re.finditer(r'(?im)^[ \t]+(alter\s+table\s+[\w.]+[\s\S]*?);', raw):
                    chunks.append((offset + match.start(1), match[1]))
        for offset, raw in chunks:
            statement = clean(raw)
            if not statement:
                continue
            line = source[:offset].count('\n') + 1
            provenance = f'{path.relative_to(ROOT).as_posix()}:{line}'
            fn = re.match(r'create\s+(?:or\s+replace\s+)?function\s+([\w.]+)', statement, re.I)
            if fn:
                functions.append({'name': fn[1], 'source': provenance})
            enum = re.match(r'create\s+type\s+([\w.]+)\s+as\s+enum\s*\((.*)\)', statement, re.I|re.S)
            if enum:
                enums[enum[1]] = re.findall(r"'([^']+)'", enum[2])
            create = re.match(r'create\s+table\s+(?:if\s+not\s+exists\s+)?([\w.]+)\s*\(', statement, re.I)
            alter = re.match(r'alter\s+table\s+(?:if\s+exists\s+)?([\w.]+)\s+(.*)', statement, re.I|re.S)
            index = re.match(r'create\s+(unique\s+)?index\s+(?:if\s+not\s+exists\s+)?(\w+)\s+on\s+([\w.]+)', statement, re.I)
            if not (create or alter or index):
                continue
            ddl.append({'source': provenance, 'sql': statement})
            if create:
                table = create[1]
                if table in tables:
                    continue
                t = tables[table] = {'name':table,'columns':{},'constraints':[],'indexes':[], 'rls':False,'sources':[provenance]}
                body, _ = parentheses(statement[create.end()-1:])
                for _, piece in split_sql(body, ','):
                    add_definition(t, piece.strip(), provenance)
            elif alter:
                table, actions = alter[1], alter[2]
                if table not in tables:
                    # e.g. Auth is managed by Supabase, never fabricated here.
                    continue
                t = tables[table]
                t['sources'].append(provenance)
                for _, action in split_sql(actions, ','):
                    action = action.strip()
                    add = re.match(r'add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?(.*)', action, re.I|re.S)
                    drop = re.match(r'drop\s+constraint\s+(?:if\s+exists\s+)?(\w+)', action, re.I)
                    col = re.match(r'alter\s+column\s+(\w+)\s+(.*)', action, re.I|re.S)
                    if add:
                        add_definition(t, add[1], provenance)
                    elif drop:
                        t['constraints'] = [c for c in t['constraints'] if c['name'] != drop[1]]
                    elif col and col[1] in t['columns']:
                        c = t['columns'][col[1]]
                        tail = col[2].strip()
                        c['changes'].append({'sql':action,'source':provenance})
                        if re.match('set not null',tail,re.I):
                            c['nullable'] = False
                        elif re.match('drop not null',tail,re.I):
                            c['nullable'] = True
                        elif re.match('set default',tail,re.I):
                            c['default'] = tail[11:].strip()
                        elif re.match('drop default',tail,re.I):
                            c['default'] = None
                        elif re.match('type ',tail,re.I):
                            c['type'] = re.split(r'\s+using\s+',tail[5:],flags=re.I)[0]
                    elif re.match('validate constraint ',action,re.I):
                        constraint_name = action.split()[-1]
                        for c in t['constraints']:
                            if c['name'] == constraint_name:
                                c['validated'] = True
                                c['sql'] = re.sub(r'\s+not valid$', '', c['sql'], flags=re.I)
                    elif re.match('enable row level security', action, re.I):
                        t['rls'] = True
            elif index and index[3] in tables:
                if not any(i['name'] == index[2] for i in tables[index[3]]['indexes']):
                    tables[index[3]]['indexes'].append({'name':index[2],'unique':bool(index[1]),'sql':statement,'source':provenance})
    for t in tables.values():
        for c in t['constraints']:
            if c['kind'] == 'PK':
                for name in c['columns']:
                    t['columns'][name]['nullable'] = False
                    t['columns'][name]['primary'] = True
    return {'basis':'Static DDL from the normal repository migration path; not a live hosted catalog audit.', 'migrationCount':len(list((ROOT/'supabase/migrations').glob('*.sql'))),'tables':tables,'enums':enums,'functions':functions,'ddl':ddl}


def add_definition(table, definition, provenance):
    definition = ' '.join(definition.split())
    named = re.match(r'constraint\s+(\w+)\s+(.*)',definition,re.I)
    cname, clause = (named[1],named[2]) if named else ('',definition)
    kind = re.match(r'(primary key|foreign key|unique|check)\b',clause,re.I)
    if kind:
        label = {'primary key':'PK','foreign key':'FK','unique':'UQ','check':'CHECK'}[kind[1].lower()]
        body, _ = parentheses(clause)
        table['constraints'].append({'name':cname,'kind':label,'columns':names(body) if label != 'CHECK' else [],'sql':clause,'validated':not bool(re.search(r'\bnot valid\b',clause,re.I)),'source':provenance})
        return
    match = re.match(r'(\w+)\s+(.+)',definition,re.S)
    if not match:
        raise ValueError(f'Unsupported column definition: {definition}')
    name, tail = match[1], match[2]
    if name in table['columns']:
        return
    datatype = re.split(r'\s+(?:primary\s+key|not\s+null|null|references|default|check|unique|constraint|generated)\b',tail,maxsplit=1,flags=re.I)[0]
    default = re.search(r'\bdefault\s+(.*?)(?=\s+(?:check|not null|references|constraint|unique)\b|$)',tail,re.I)
    column = {'name':name,'type':datatype,'nullable':not bool(re.search(r'\bnot null\b|\bprimary key\b',tail,re.I)),'default':default[1] if default else None,'primary':bool(re.search(r'\bprimary key\b',tail,re.I)),'definition':definition,'source':provenance,'changes':[]}
    table['columns'][name] = column
    stem = table['name'].split('.')[-1]
    if column['primary']:
        table['constraints'].append({'name':stem+'_pkey','kind':'PK','columns':[name],'sql':f'primary key ({name})','source':provenance})
    if re.search(r'\bunique\b',tail,re.I):
        table['constraints'].append({'name':stem+'_'+name+'_key','kind':'UQ','columns':[name],'sql':f'unique ({name})','source':provenance})
    fk = re.search(r'\breferences\s+([\w.]+)\s*\(([^)]+)\)(.*)',tail,re.I)
    if fk:
        rest = re.split(r'\s+(?:check|default)\b',fk[3],maxsplit=1,flags=re.I)[0]
        table['constraints'].append({'name':stem+'_'+name+'_fkey','kind':'FK','columns':[name],'sql':f'foreign key ({name}) references {fk[1]}({fk[2]}){rest}','source':provenance})
    check = re.search(r'\bcheck\s*\(',tail,re.I)
    if check:
        body,_ = parentheses(tail[check.end()-1:])
        table['constraints'].append({'name':stem+'_'+name+'_check','kind':'CHECK','columns':[name],'sql':f'check ({body})','source':provenance})


if __name__ == '__main__':
    result = extract()
    (OUT/'schema-inventory.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'tables':len(result['tables']),'columns':sum(len(t['columns']) for t in result['tables'].values()),'names':list(result['tables'])}))
