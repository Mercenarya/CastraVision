"""Read-only deployment check. Never consumes jobs or prints credentials."""
import json
import os

from .clam import scan
from .repository import Repository


def check_policy(repository):
    result = repository.call('media_worker_readiness')
    if result != {'policyVersion': '1.1.0', 'visualPolicy': 'strict-chest-v2'}:
        raise ValueError('CONTENT_SAFETY_MIGRATION_REQUIRED')
    return result


def main():
    required = ('MEDIA_WORKER_DSN', 'MEDIA_SUPABASE_URL', 'MEDIA_STORAGE_KEY')
    missing = [key for key in required if not os.environ.get(key)]
    if missing:
        print(json.dumps({'ready': False, 'missing': missing}))
        raise SystemExit(1)
    repository = None
    try:
        repository = Repository()
        result = check_policy(repository)
        if scan(b'health,probe\n1,2\n', os.environ.get('MEDIA_CLAM_HOST', 'clam')).get('clean') is not True:
            raise ValueError('MALWARE_UNAVAILABLE')
        print(json.dumps({'ready': True, **result, 'malware': 'clean-probe-passed', 'decoder': 'verify separately with a real queued file'}))
    except Exception:
        print(json.dumps({'ready': False, 'code': 'SAFETY_DEPENDENCIES_UNAVAILABLE', 'hint': 'Check dedicated worker login, migration, network and fresh ClamAV signatures.'}))
        raise SystemExit(1)
    finally:
        if repository is not None:
            repository.connection.close()


if __name__ == '__main__':
    main()
