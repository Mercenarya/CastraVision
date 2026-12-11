# CastraVision Project Structure & System Architecture

## Overview

CastraVision is a Django-based media processing and content moderation system. It consists of a Django backend, media workers for scanning/OCR/malware detection, utility modules, and a PostgreSQL database backend via Supabase-style storage.

## Directory Layout

```
CastraVision/
├── manage.py                 # Django CLI entrypoint
├── pyproject.toml            # Ruff linting config (Python 3.13)
├── CastraVision/             # Django project settings
├── CastraServices/           # Shared service contracts/migrations
├── workers/
│   └── media/                # Media scanning worker service
│       ├── main.py           # Job processing: download, assess text, apply policy
│       ├── clam.py           # ClamAV malware scan interface
│       ├── repository.py     # Database worker role (media_worker login)
│       ├── scanners.py       # Local bounded decoders (OCR, image checks, file scan)
│       ├── scanner_service.py# Credential-free decoder service loop
│       └── tests/            # Unit tests for workers
├── Utils/                    # Utility modules
│   ├── data_pipeline.py
│   ├── data_preprocessing.py
│   ├── decoding_flow.py
│   ├── save_config_data.py
│   ├── setup_prj.py
│   ├── supabase_client.py
│   ├── trending_view.py
│   └── trend_collect.py
├── TEST/                     # Test results and reports
├── docs/                     # Documentation
└── (various config/data files)
```

## System Architecture

### Core Components

1. **Django Backend** (`manage.py`, `CastraVision/`)

   - Standard Django project with `CastraVision.settings`
   - Entrypoint for administrative tasks and web API
2. **Media Workers** (`workers/media/`)

   - `main.py` — Job orchestration: claims jobs from repository, downloads media from storage, scans for malware, assesses text content, applies policy decisions (allow/warn/block)
   - `clam.py` — ClamAV malware scanning interface (`_receive`, `scan`)
   - `repository.py` — `Repository` class connecting to PostgreSQL as `media_worker` role; executes allowed DB functions only (`media_claim_job`, `media_assess_text`, `media_finish_job`, `media_fail_job`, `media_heartbeat_job`)
   - `scanners.py` — Local bounded decoders:
     - OCR via Tesseract (vie+eng)
     - Image checks via NudeDetector (nudenet-320n model) with protected labels
     - File scanning for CSV, XLSX, and other extensions with size/hash verification
   - `scanner_service.py` — Standalone decoder service loop polling `/jobs/*/request.json`
3. **Utilities** (`Utils/`)

   - `data_pipeline.py` — Task generation and function pipeline setup
   - `data_preprocessing.py` — CSV/DataFrame cleaning and management
   - `decoding_flow.py` — Decoding flow logic
   - `save_config_data.py` — Environment config saving
   - `setup_prj.py` — Service command generation
   - `supabase_client.py` — Supabase client initialization
   - `trending_view.py` / `trend_collect.py` — Trending keyword search and Meta Ad Library scraping
4. **Storage & Database**

   - Media files stored in Supabase-style object storage (`media-quarantine` bucket)
   - PostgreSQL database with dedicated `media_worker` role (no superuser/service_role access)
   - SHA-256 hash verification for downloaded media
5. **Security Boundaries**

   - Workers run with narrow database roles; credentials never shared with decoders
   - Media downloads restricted to HTTPS or localhost URLs only
   - File size limits (20MB), image pixel limits (20MP), text limits (64KB)
   - Credential-free, network-disabled decoder service with 120s timeout

## Entry Points

- `pyproject.toml` — Project configuration and linting
- `workers/media/main.py` — Media worker main process
- `workers/media/scanner_service.py` — Decoder service

## Tech Stack

- Python 3.13
- Django
- PostgreSQL (psycopg2)
- Supabase-compatible storage
- ClamAV (malware)
- Tesseract OCR
- NudeDetector / nudenet (NSFW image detection)
- Ruff (linting)
- httpx (async HTTP client)
