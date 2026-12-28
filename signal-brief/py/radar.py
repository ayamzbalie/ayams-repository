"""Titik masuk SignalBrief: item masuk, klaster + briefing keluar."""
import json
from collections import Counter

import briefing
import cluster as clustering
import parsefeed
import scoring
import simhash as sh
import textnorm


def analyze(items, interests=(), threshold=0.18, dup_distance=8):
    items = [dict(it) for it in items if it.get("title")]
    for pos, it in enumerate(items):
        it.setdefault("id", pos)
    if not items:
        return {"items": [], "clusters": [], "briefing": "",
                "stats": {"items": 0, "sources": 0, "clusters": 0, "duplicates": 0,
                          "minutesBefore": 0, "minutesAfter": 0}}
    interest_terms = set()
    for word in interests or ():
        interest_terms.update(textnorm.tokens(str(word), keep_stop=True))

    counts = [textnorm.term_counts(it["title"], it.get("summary", ""), it.get("tags", []))
              for it in items]
    for it, c in zip(items, counts):
        fp = sh.simhash(c)
        it["fingerprint"] = sh.fingerprint_hex(fp)
        it["_fp"] = fp
        it["category"] = scoring.categorize(set(c))
        it["score"] = scoring.item_score(it.get("hoursAgo", 12), set(c),
                                         interest_terms, it.get("engagement", 0))
        it["minutes"] = textnorm.reading_minutes(it["title"] + " " + it.get("summary", ""))
        it["duplicateOf"] = None

    # Duplikat dekat: sidik jari hampir sama dengan item berskor lebih tinggi.
    order = sorted(range(len(items)), key=lambda i: -items[i]["score"])
    kept = []
    for idx in order:
        twin = None
        for other in kept:
            if sh.hamming(items[idx]["_fp"], items[other]["_fp"]) <= dup_distance:
                twin = other
                break
        if twin is None:
            kept.append(idx)
        else:
            items[idx]["duplicateOf"] = items[twin]["id"]

    kept_sorted = sorted(kept)
    vectors, _df = clustering.tfidf_vectors([counts[i] for i in kept_sorted])
    groups = clustering.cluster_items(vectors, max(0.05, min(0.9, threshold)))

    clusters = []
    for group in groups:
        member_idx = [kept_sorted[g] for g in group]
        members = sorted((items[i] for i in member_idx), key=lambda x: -x["score"])
        merged = Counter()
        for i in member_idx:
            merged.update(counts[i])
        sources = sorted({m["source"] for m in members})
        clusters.append({
            "representative": members[0],
            "members": members,
            "sources": sources,
            "category": members[0]["category"],
            "terms": clustering.top_terms(merged, 5),
            "score": scoring.cluster_score([m["score"] for m in members], sources),
        })
    clusters.sort(key=lambda c: -c["score"])
    for rank, cl in enumerate(clusters, 1):
        cl["rank"] = rank
        for member in cl["members"]:
            member["clusterRank"] = rank

    stats = {
        "items": len(items),
        "sources": len({it["source"] for it in items}),
        "clusters": len(clusters),
        "duplicates": len(items) - len(kept),
        "minutesBefore": sum(it["minutes"] for it in items),
        "minutesAfter": sum(cl["representative"]["minutes"] for cl in clusters),
    }
    for it in items:
        it.pop("_fp", None)
    return {"items": items, "clusters": clusters, "stats": stats,
            "briefing": briefing.build_briefing(clusters, stats)}


def analyze_json(payload):
    data = json.loads(payload)
    if data.get("rawText") is not None:
        items = parsefeed.parse_feed(data["rawText"])
    else:
        items = parsefeed.parse_feed(json.dumps(data.get("items") or []))
    result = analyze(items, data.get("interests") or [],
                     float(data.get("threshold", 0.18)),
                     int(data.get("dupDistance", 8)))
    return json.dumps(result, ensure_ascii=False)
