from celery import shared_task
from django.utils import timezone

from .models import KnowledgeChunk
from .rag import get_embedding_provider


@shared_task(
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_jitter=True,
    retry_kwargs={"max_retries": 3},
)
def embed_pending_chunks(limit: int = 100) -> int:
    rows = list(KnowledgeChunk.objects.filter(embedding__isnull=True)[:limit])
    if not rows:
        return 0
    provider = get_embedding_provider()
    embeddings = provider.embed_many([row.content for row in rows])
    for row, embedding in zip(rows, embeddings, strict=True):
        row.embedding = embedding
        row.embedded_at = timezone.now()
        row.metadata = {**row.metadata, "embedding_provider": provider.name}
    KnowledgeChunk.objects.bulk_update(rows, ["embedding", "embedded_at", "metadata"])
    return len(rows)


@shared_task(
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_jitter=True,
    retry_kwargs={"max_retries": 3},
)
def sync_workspace_meta_ads(
    *,
    workspace_id: str,
    actor_id: str,
    access_token: str,
    meta_access_token: str,
    ad_account_id: str,
    days_back: int = 7,
) -> dict:
    """Background Celery task đồng bộ định kỳ cấu trúc & Insights từ Meta Ads về Supabase."""
    from types import SimpleNamespace
    from uuid import UUID

    from .meta_client import MetaAdsClient
    from .meta_sync_service import MetaSyncService

    context = SimpleNamespace(
        workspace_id=UUID(str(workspace_id)),
        user_id=UUID(str(actor_id)),
        access_token=access_token,
        role="admin",
    )
    client = MetaAdsClient(access_token=meta_access_token, ad_account_id=ad_account_id)
    service = MetaSyncService(context=context, meta_client=client)
    return service.pull_sync(days_back=days_back)
