import shutil
from pathlib import Path

root = Path(__file__).resolve().parents[3]
target = root / ".tmp" / "content-policy-test" / "supabase"
target.mkdir(parents=True, exist_ok=True)
config = (root / "supabase/config.toml").read_text(encoding="utf-8")
config = config.replace(
    'project_id = "CastraVision-main"', 'project_id = "CastraVision-content-policy-test"'
)
for before, after in [
    ("54321", "56321"),
    ("54322", "56322"),
    ("54320", "56320"),
    ("54323", "56323"),
    ("54324", "56324"),
    ("54327", "56327"),
    ("54329", "56329"),
]:
    config = config.replace(before, after)
config = config.replace("env(OPENAI_API_KEY)", "")
(target / "config.toml").write_text(config, encoding="utf-8")
for name in ("migrations", "tests"):
    shutil.copytree(
        root / "supabase" / name,
        target / name,
        dirs_exist_ok=True,
        ignore=shutil.ignore_patterns(".env", ".env.*"),
    )
shutil.copyfile(root / "supabase/seed.sql", target / "seed.sql")
print(
    "Prepared isolated local stack: CastraVision-content-policy-test (56321/56322); "
    "no environment files copied."
)
