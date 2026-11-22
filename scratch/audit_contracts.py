import os, re, json

services_dir = 'CastraView/src/services'
backend_dir = 'CastraServices'

# Let's inspect all endpoints called in frontend services
frontend_calls = []

call_regex = re.compile(r"""(?:apiClient|backendApi|api|fetchWithAuth|fetch)\s*\(\s*[`'"]([^`'"]+)[`'"]\s*(?:,\s*(\{[\s\S]*?\}))?""")

for root, dirs, files in os.walk(services_dir):
    for f in files:
        if f.endswith('.js') and not f.endswith('.test.js') and not f.endswith('.test.mjs'):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as file:
                content = file.read()
                matches = re.findall(r"""backendApi\(['"`]([^'"`]+)['"`](?:,\s*({[^;]+}))?""", content)
                for m in matches:
                    frontend_calls.append({'file': f, 'type': 'backendApi', 'endpoint': m[0], 'options': m[1]})
                matches2 = re.findall(r"""api\(['"`]([^'"`]+)['"`](?:,\s*({[^;]+}))?""", content)
                for m in matches2:
                    frontend_calls.append({'file': f, 'type': 'api', 'endpoint': m[0], 'options': m[1]})

print(f"Found {len(frontend_calls)} frontend API call patterns")

with open('scratch/frontend_api_calls.json', 'w', encoding='utf-8') as out:
    json.dump(frontend_calls, out, indent=2)
