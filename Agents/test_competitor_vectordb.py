from datetime import date, timedelta

from Agents import competitor_vectordb as cvdb


def test_competitor_vectordb_ingest_hybrid_search_and_time_decay(tmp_path, monkeypatch):
    monkeypatch.setattr(cvdb, "COMPETITOR_DB_PATH", tmp_path / "comp.sqlite")
    ws = "11111111-1111-4111-8111-111111111111"
    today = date.today().isoformat()
    old_date = (date.today() - timedelta(days=120)).isoformat()

    cvdb.ingest_competitor_record(
        workspace_id=ws,
        collection="competitor_ads",
        brand="BrandA",
        content="Serum trị mụn Niacinamide giảm thâm nhanh trong 7 ngày.",
        source="meta_ads",
        observed_date=today,
        ad_duration_days=45,
    )
    cvdb.ingest_competitor_record(
        workspace_id=ws,
        collection="voice_of_customer",
        brand="BrandA",
        content="Dùng bị khô da và kích ứng nhẹ vùng má.",
        source="shopee_review",
        observed_date=today,
    )
    cvdb.ingest_competitor_record(
        workspace_id=ws,
        collection="market_trends",
        brand="BrandA",
        content="Từ khóa serum trị mụn tăng trưởng 120%.",
        source="google_trends",
        observed_date=old_date,
    )

    stats = cvdb.get_competitor_vectordb_stats(ws)
    assert stats["total_vectors"] == 3
    assert stats["collections"]["competitor_ads"] == 1
    assert stats["collections"]["voice_of_customer"] == 1
    assert stats["collections"]["market_trends"] == 1

    hits = cvdb.search_competitor_vectordb(workspace_id=ws, query="serum trị mụn kích ứng", top_k=10)
    assert len(hits) == 3
    # Recent items have higher time_decay than 120-day-old item
    recent_decay = [h["time_decay"] for h in hits if h["date"] == today]
    old_decay = [h["time_decay"] for h in hits if h["date"] == old_date]
    assert recent_decay[0] > old_decay[0]

    voc_only = cvdb.search_competitor_vectordb(
        workspace_id=ws,
        query="kích ứng",
        collection="voice_of_customer",
    )
    assert len(voc_only) == 1
    assert voc_only[0]["sentiment"] == "pain_point"

