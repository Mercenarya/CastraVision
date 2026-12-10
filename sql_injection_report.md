# SQL Injection Security Assessment Report

**Project:** CastraVision  
**Date:** 2026-12-10  
**Scope:** Full-stack application (Django REST API + React/Vite Frontend)

---

## Executive Summary

✅ **No SQL Injection vulnerabilities found.**

The codebase consistently uses parameterized queries, ORM methods, and safe API patterns throughout. All database interactions follow security best practices.

---

## Methodology

Reviewed all Python files in:
- `CastraServices/` — Django REST API, models, views, and business logic
- `Agents/` — Local SQLite vector databases and quota tracking
- `Utils/`, `supabase/`, `Datasources/` — Supporting utilities and integrations

Searched for patterns including:
- Raw SQL execution (`cursor.execute`, `.raw()`, `.extra()`, `RawSQL`)
- String interpolation in SQL (`f"SELECT..."`, `"%s" % vars`)
- Django ORM misuse
- Supabase PostgREST query construction
- Meta Graph API parameter handling

---

## Findings by Component

### 1. Django ORM (CastraServices/models.py, views, APIs)

**Status: ✅ Secure**

- All queries use Django ORM: `filter()`, `get()`, `update_or_create()`, `annotate()`
- No `.raw()`, `.extra()`, or `RawSQL` usage detected
- `CosineDistance` from `pgvector.django` used safely with ORM
- All user inputs validated via Pydantic schemas before ORM operations

**Example (rag.py:139-155):**
```python
queryset = KnowledgeChunk.objects.exclude(embedding__isnull=True).filter(
    metadata__embedding_provider=provider.name
)
rows = queryset.annotate(distance=CosineDistance("embedding", query_embedding)).order_by("distance")[:limit]
```

### 2. Local SQLite Databases (Agents/)

**Status: ✅ Secure (Parameterized Queries)**

#### `troubleshooting_api.py`
- Uses `sqlite3` with `?` placeholders throughout
- **Line 73:** `f"ALTER TABLE ... ADD COLUMN {col_name} {col_def}"` — Column names from **hardcoded migration list**, not user input
- **Lines 231, 352:** `f"SELECT {_FEEDBACK_SELECT_COLS} FROM ..."` — Column list from **module constant**
- All user data passed via parameterized `?` placeholders

```python
# Safe pattern used consistently
conn.execute("INSERT INTO ... VALUES (?, ?, ?)", (item_id, workspace_id, ...))
conn.execute("SELECT ... WHERE workspace_id = ?", (str(ctx.workspace_id),))
```

#### `vector_store.py`
- All `sqlite3` operations use `?` placeholders
- `executemany()` with parameterized values for bulk inserts
- No string formatting in SQL statements

#### `nemotron_quota.py`
- All queries use `?` placeholders
- `ON CONFLICT` upsert uses parameterized values
- Date filtering uses `LIKE ?` with parameterized prefix

### 3. Supabase PostgREST / RPC (CastraServices/supabase_client.py)

**Status: ✅ Secure**

- All queries use `params` dict (auto-encoded by PostgREST)
- RPC calls pass JSON payloads — no SQL string construction
- RPC allow-list in `SupabaseDataClient.rpc()` (line 161-188) restricts callable functions
- `sanitize_policy_details()` filters error responses

```python
# Safe pattern — params dict, not string interpolation
rows = self.request("GET", "workspace_members", params={
    "select": "workspace_id,role,workspaces(id,name)",
    "user_id": f"eq.{user_id}",  # PostgREST filter syntax, not SQL
})
```

### 4. Meta Marketing API (CastraServices/meta_client.py, meta_sync_service.py)

**Status: ✅ Secure**

- Uses `requests` library with `params` and `data` dicts
- `access_token` passed as query param (standard OAuth)
- Batch API payloads JSON-encoded, not SQL
- Input sanitization via `sanitize_targeting()` for targeting objects

### 5. File Upload / Import Processing

**Status: ✅ Secure**

- CSV/XLSX parsing uses `csv.DictReader`, `openpyxl` — no SQL
- Row normalization validates and type-casts each field
- Supabase `media_commit_import` RPC receives validated JSON payload

---

## Risk Assessment

| Component | Risk Level | Notes |
|-----------|------------|-------|
| Django ORM | **None** | Full ORM usage, no raw SQL |
| SQLite (Agents) | **None** | Parameterized `?` placeholders throughout |
| Supabase RPC | **None** | Allow-listed RPCs, parameterized PostgREST |
| Meta API | **None** | HTTP API, no SQL layer |
| File Imports | **None** | Parsed in memory, validated before persistence |

---

## Recommendations

### 1. Maintain Current Practices
- Continue using Django ORM for all new database operations
- Keep parameterized `?` placeholders for any direct SQLite usage
- Use Supabase RPC allow-list pattern for new stored procedures

### 2. Defensive Enhancements (Optional)
- Add static analysis (e.g., `bandit`, `semgrep`) to CI pipeline
- Consider `django-sql-injection-check` if raw SQL ever introduced
- Document the "no raw SQL" convention in `CONTRIBUTING.md`

### 3. Monitoring
- Existing audit logging in `meta_sync_service.py:_log_sync()` captures all Meta mutations
- `troubleshooting_feedback` table has full audit trail (status, admin_note, resolved_by)

---

## Files Reviewed (Key)

| File | Lines | SQL Pattern |
|------|-------|-------------|
| `CastraServices/models.py` | 68 | Django ORM only |
| `CastraServices/rag.py` | 171 | Django ORM + pgvector |
| `CastraServices/supabase_client.py` | 249 | PostgREST params + RPC allow-list |
| `CastraServices/troubleshooting_api.py` | 380 | SQLite `?` placeholders |
| `Agents/vector_store.py` | 632 | SQLite `?` placeholders + `executemany` |
| `Agents/nemotron_quota.py` | 184 | SQLite `?` placeholders |
| `CastraServices/meta_client.py` | 487 | `requests` params/data dicts |
| `CastraServices/meta_sync_service.py` | 987 | Supabase RPC + `requests` |

---

## Conclusion

The CastraVision codebase **does not contain SQL injection vulnerabilities**. All database interactions use parameterized queries, ORM abstractions, or safe API patterns. The architecture's reliance on Supabase RPCs and Django ORM provides strong default protection against injection attacks.

**No remediation required.**

---

*Generated by automated security review*