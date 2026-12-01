import os, re, json

tests_dir = 'supabase/tests'
files = sorted([f for f in os.listdir(tests_dir) if f.endswith('.sql')])

pgtap_assertions = ['ok', 'is', 'isnt', 'lives_ok', 'throws_ok', 'throws_matching', 'results_eq', 'row_eq', 'set_eq', 'bag_eq', 'has_table', 'has_column', 'has_function', 'has_policy', 'has_role', 'is_empty']

assertion_regex = re.compile(r'\b(' + '|'.join(pgtap_assertions) + r')\s*\(', re.IGNORECASE)

results = []

for f in files:
    path = os.path.join(tests_dir, f)
    content = open(path, 'r', encoding='utf-8', errors='replace').read()
    
    plan_match = re.search(r'plan\s*\(\s*(\d+)\s*\)', content)
    declared_plan = int(plan_match.group(1)) if plan_match else None
    
    # count assertions
    # exclude comments
    code_lines = [l for l in content.splitlines() if not l.strip().startswith('--')]
    code_str = '\n'.join(code_lines)
    
    matches = assertion_regex.findall(code_str)
    actual_count = len(matches)
    
    # check tables
    tables = set(re.findall(r'\b(?:from|into|update|table)\s+(?:public\.)?([a-zA-Z0-9_]+)', code_str, re.IGNORECASE))
    
    # check negative cases
    has_throws = 'throws_ok' in code_str or 'throws_matching' in code_str or 'is_empty' in code_str
    
    # check cross workspace identities
    has_cross_ws = 'ws2' in code_str or 'workspace_b' in code_str or 'workspace2' in code_str or ('workspace' in code_str and ('other' in code_str or 'second' in code_str))
    
    # check role switching
    has_role_switch = 'set_config' in code_str or 'set local role' in code_str or 'request.jwt.claims' in code_str
    
    results.append({
        'file': f,
        'declared_plan': declared_plan,
        'assertion_count': actual_count,
        'has_negative_checks': has_throws,
        'has_cross_workspace': has_cross_ws,
        'has_role_switching': has_role_switch,
        'tables': list(tables)[:5]
    })

print(json.dumps(results, indent=2))

with open('scratch/pgtap_detailed_audit.json', 'w', encoding='utf-8') as out:
    json.dump(results, out, indent=2)
