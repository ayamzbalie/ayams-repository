"""Skor item dan klaster: kebaruan, kata kunci minat, dan keragaman sumber."""
import math

CATEGORIES = [
    ("Agent AI", ["agent", "agents", "coding", "mcp", "harness", "llm", "model", "ai"]),
    ("Keamanan", ["security", "keamanan", "vulnerability", "kerentanan", "scanner", "pentest", "enkripsi"]),
    ("Infrastruktur", ["kubernetes", "database", "server", "cloud", "gpu", "wasm", "webassembly", "runtime"]),
    ("Open Source", ["open", "source", "github", "lisensi", "license", "repo", "rilis", "release"]),
    ("Data", ["data", "dataset", "dokumen", "document", "pdf", "markdown", "rag", "embedding"]),
    ("Web", ["browser", "web", "frontend", "ui", "css", "javascript", "typescript"]),
]


def categorize(term_set):
    best, best_hits = "Umum", 0
    for name, keys in CATEGORIES:
        hits = sum(1 for k in keys if k in term_set)
        if hits > best_hits:
            best, best_hits = name, hits
    return best


def recency_score(hours_ago, half_life=36.0):
    """Peluruhan eksponensial: separuh nilai setelah half_life jam."""
    try:
        hours = max(0.0, float(hours_ago))
    except (TypeError, ValueError):
        hours = 24.0
    return math.pow(0.5, hours / half_life)


def keyword_score(term_set, interests):
    if not interests:
        return 0.5
    hits = sum(1 for k in interests if k in term_set)
    return min(1.0, hits / max(1, min(3, len(interests))))


def item_score(hours_ago, term_set, interests, engagement=0):
    fresh = recency_score(hours_ago)
    match = keyword_score(term_set, interests)
    buzz = min(1.0, math.log10(max(0, engagement) + 1) / 3.5)
    return round(100 * (0.45 * fresh + 0.40 * match + 0.15 * buzz), 1)


def cluster_score(member_scores, sources):
    """Klaster yang diliput banyak sumber berbeda lebih layak diangkat."""
    if not member_scores:
        return 0.0
    top = max(member_scores)
    diversity = min(1.0, len(set(sources)) / 4)
    volume = min(1.0, len(member_scores) / 5)
    return round(0.65 * top + 20 * diversity + 15 * volume, 1)
