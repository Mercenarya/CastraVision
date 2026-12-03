import os

services_dir = 'CastraView/src/services'

with open('scratch/services_endpoints.txt', 'w', encoding='utf-8') as out:
    for f in sorted(os.listdir(services_dir)):
        if f.endswith('.js') and not f.endswith('.test.js') and not f.endswith('.test.mjs'):
            path = os.path.join(services_dir, f)
            out.write(f"\n================ File: {f} ================\n")
            with open(path, 'r', encoding='utf-8') as file:
                lines = file.readlines()
                for idx, line in enumerate(lines):
                    if any(k in line for k in ['api(', 'backendApi(', 'fetch(', 'path', 'url', 'endpoint']):
                        out.write(f"L{idx+1}: {line.strip()}\n")

print("SUCCESS: written with UTF-8")
