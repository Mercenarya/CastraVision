import re
import os

with open('CastraServices/urls.py', encoding='utf-8') as f:
    urls_content = f.read()

# find path('...', ...) patterns
backend_routes = re.findall(r"path\(['\"]([^'\"]+)['\"]", urls_content)
print('=== Backend Routes defined in urls.py ===')
for r in sorted(backend_routes):
    print(' ', r)

# scan CastraView/src for api calls: api('...', backendApi('...', fetch('/api/...
frontend_calls = set()
for root, _, files in os.walk('CastraView/src'):
    for file in files:
        if file.endswith(('.js', '.jsx', '.mjs')):
            filepath = os.path.join(root, file)
            with open(filepath, encoding='utf-8', errors='ignore') as fp:
                txt = fp.read()
            matches = re.findall(r"(?:api|backendApi)\([`'\"]([a-zA-Z0-9_\-\/]+)[`'\"]", txt)
            for m in matches:
                frontend_calls.add((m, file))

print('\n=== Frontend API calls found ===')
for call, file in sorted(frontend_calls):
    print(f'  {call:45} in {file}')
