import pytest
from scripts.reel.probe import get_raw_metadata


def test_get_raw_metadata_returns_streams_and_format(sample_video):
    meta = get_raw_metadata(sample_video)
    assert "format" in meta
    assert "streams" in meta
    assert float(meta["format"]["duration"]) == pytest.approx(5.0, abs=0.1)
