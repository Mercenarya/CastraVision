import re, json

with open('CastraView/src/components/settings/AccountSecurityTab.jsx', 'r', encoding='utf-8') as f:
    as_code = f.read()
with open('CastraView/src/components/settings/BusinessProfileTab.jsx', 'r', encoding='utf-8') as f:
    bp_code = f.read()
with open('CastraView/src/components/settings/NotificationPreferencesTab.jsx', 'r', encoding='utf-8') as f:
    np_code = f.read()

with open('CastraView/src/i18n/locales/vi.js', 'r', encoding='utf-8') as f:
    vi_code = f.read()
with open('CastraView/src/i18n/locales/en.js', 'r', encoding='utf-8') as f:
    en_code = f.read()

# Extract keys like t('key.subkey')
key_pattern = re.compile(r"t\(\s*['\"]([^'\"]+)['\"]")

all_keys = set(key_pattern.findall(as_code) + key_pattern.findall(bp_code) + key_pattern.findall(np_code))

print(f"Total unique translation keys in the 3 tabs: {len(all_keys)}")

missing_in_vi = []
missing_in_en = []

for k in sorted(all_keys):
    # Check if key path exists in vi/en by splitting dot
    parts = k.split('.')
    # simple substring check for the leaf key or full key
    leaf = parts[-1]
    top = parts[0]
    if f"'{top}'" not in vi_code and f'"{top}"' not in vi_code and top not in vi_code:
        missing_in_vi.append(k)
    if f"'{top}'" not in en_code and f'"{top}"' not in en_code and top not in en_code:
        missing_in_en.append(k)

print("Missing in VI:", missing_in_vi)
print("Missing in EN:", missing_in_en)
