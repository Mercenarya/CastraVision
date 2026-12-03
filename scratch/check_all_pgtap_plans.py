import os, re

# Complete list of pgTAP test functions
pgtap_functions = {
    'ok', 'is', 'isnt', 'lives_ok', 'throws_ok', 'throws_matching',
    'results_eq', 'row_eq', 'set_eq', 'bag_eq', 'has_table', 'hasnt_table',
    'has_column', 'hasnt_column', 'has_function', 'hasnt_function',
    'has_policy', 'hasnt_policy', 'policies_are', 'has_role', 'hasnt_role',
    'is_empty', 'isnt_empty', 'has_index', 'hasnt_index', 'has_schema',
    'has_type', 'enum_has_labels', 'col_type_is', 'col_not_null', 'col_is_pk',
    'col_is_fk', 'has_trigger', 'hasnt_trigger'
}

pattern = re.compile(r'\b(' + '|'.join(pgtap_functions) + r')\s*\(', re.IGNORECASE)

tests_dir = 'supabase/tests'
files = sorted([f for f in os.listdir(tests_dir) if f.endswith('.sql')])

for f in files:
    path = os.path.join(tests_dir, f)
    content = open(path, 'r', encoding='utf-8', errors='replace').read()
    
    plan_match = re.search(r'plan\s*\(\s*(\d+)\s*\)', content)
    declared_plan = int(plan_match.group(1)) if plan_match else None
    has_no_plan = bool(re.search(r'no_plan\s*\(\s*\)', content))
    
    # Strip SQL single line comments
    lines = [l for l in content.splitlines() if not l.strip().startswith('--')]
    clean_sql = '\n'.join(lines)
    
    # Find all select <pgtap_func>(...)
    # We look for 'select ... <func>('
    found_calls = []
    for line in lines:
        line_clean = line.strip()
        if not line_clean:
            continue
        # check if line contains select and one of pgtap functions
        m = pattern.findall(line)
        if m and 'plan' not in m and 'finish' not in m:
            for func_name in m:
                found_calls.append((func_name.lower(), line_clean[:60]))
                
    actual_count = len(found_calls)
    
    status = "OK"
    if declared_plan is not None:
        if declared_plan != actual_count:
            status = f"MISMATCH (plan={declared_plan}, actual={actual_count})"
        else:
            status = f"MATCH ({declared_plan})"
    else:
        status = f"DYNAMIC/NO_PLAN (found={actual_count}, has_no_plan={has_no_plan})"
        
    print(f"{f:44} | {status}")
