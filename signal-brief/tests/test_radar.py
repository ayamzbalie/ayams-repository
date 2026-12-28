"""Uji inti SignalBrief. Jalankan: python3 tests/test_radar.py"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "py"))

import parsefeed
import radar
import scoring
import simhash as sh
import textnorm


def test_tokens():
    assert textnorm.tokens("Agent dan MCP untuk Harness!") == ["agent", "mcp", "harness"]
    assert textnorm.tokens("Café résumé") == ["cafe", "resume"]
    counts = textnorm.term_counts("agent agent", "agent", ["mcp"])
    assert counts["agent"] == 3 * 2 + 1
    assert counts["mcp"] == 2


def test_simhash():
    a = sh.simhash(textnorm.term_counts("agent coding mcp harness", "perkakas agent", []))
    b = sh.simhash(textnorm.term_counts("agent coding mcp harness", "perkakas agent", []))
    c = sh.simhash(textnorm.term_counts("resep masakan rumahan", "bumbu dapur keluarga", []))
    assert a == b and sh.hamming(a, b) == 0
    assert sh.hamming(a, c) > 12
    assert len(sh.fingerprint_hex(a)) == 16



SAMPLE = [
    {"title": "Harness agent coding mendukung MCP", "source": "A",
     "summary": "Server perkakas MCP untuk agent coding", "tags": ["agent", "mcp"],
     "hoursAgo": 2, "engagement": 900, "url": "https://example.com/a"},
    {"title": "Harness agent coding mendukung MCP", "source": "Sindikasi",
     "summary": "Server perkakas MCP untuk agent coding", "tags": ["agent", "mcp"],
     "hoursAgo": 3, "engagement": 100, "url": "https://example.com/a2"},
    {"title": "Server MCP lokal dibatasi izin perkakas", "source": "B",
     "summary": "Izin folder untuk server MCP lokal", "tags": ["mcp", "keamanan"],
     "hoursAgo": 6, "engagement": 300, "url": "https://example.com/b"},
    {"title": "Parser PDF menjadi markdown terstruktur", "source": "C",
     "summary": "Tabel PDF dikenali untuk indeks dokumen RAG", "tags": ["pdf", "rag"],
     "hoursAgo": 8, "engagement": 500, "url": "https://example.com/c"},
]


def test_analyze_dedup_and_cluster():
    result = radar.analyze([dict(x) for x in SAMPLE], ["agent", "mcp"])
    assert result["stats"]["items"] == 4
    assert result["stats"]["duplicates"] == 1
    assert result["stats"]["clusters"] >= 2
    top = result["clusters"][0]
    assert "agent" in top["terms"] or "mcp" in top["terms"]
    assert result["stats"]["minutesAfter"] <= result["stats"]["minutesBefore"]
    assert "Briefing SignalBrief" in result["briefing"]


def test_threshold_splits_more():
    loose = radar.analyze([dict(x) for x in SAMPLE], [], threshold=0.08)
    strict = radar.analyze([dict(x) for x in SAMPLE], [], threshold=0.75)
    assert strict["stats"]["clusters"] >= loose["stats"]["clusters"]



def test_scoring():
    assert scoring.recency_score(0) == 1.0
    assert abs(scoring.recency_score(36) - 0.5) < 1e-9
    fresh = scoring.item_score(1, {"agent"}, {"agent"}, 100)
    stale = scoring.item_score(200, {"lainnya"}, {"agent"}, 0)
    assert fresh > stale
    assert scoring.categorize({"agent", "mcp"}) == "Agent AI"
    assert scoring.categorize({"kerentanan", "scanner"}) == "Keamanan"
    many_sources = scoring.cluster_score([80, 70], ["A", "B", "C", "D"])
    one_source = scoring.cluster_score([80, 70], ["A", "A"])
    assert many_sources > one_source



def test_parse_formats():
    items = parsefeed.parse_feed('[{"title":"Satu","source":"A"}]')
    assert items[0]["title"] == "Satu" and items[0]["hoursAgo"] == 12.0
    items = parsefeed.parse_feed("Judul dua | Sumber | https://example.com | Ringkasan")
    assert items[0]["source"] == "Sumber" and items[0]["summary"] == "Ringkasan"
    rss = """<rss version="2.0"><channel>
      <item><title>Judul RSS</title><link>https://example.com/rss</link>
      <description>Ringkasan &lt;b&gt;RSS&lt;/b&gt;</description></item>
    </channel></rss>"""
    items = parsefeed.parse_feed(rss)
    assert items[0]["title"] == "Judul RSS"
    assert "RSS" in items[0]["summary"]
    assert parsefeed.parse_feed("   ") == []
    capped = parsefeed.parse_feed("\n".join(f"Item {i}" for i in range(300)))
    assert len(capped) == 200


if __name__ == "__main__":
    test_tokens()
    test_simhash()
    test_analyze_dedup_and_cluster()
    test_threshold_splits_more()
    test_scoring()
    test_parse_formats()
    print("Semua uji inti SignalBrief lulus.")
