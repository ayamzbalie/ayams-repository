"""TF-IDF + pengelompokan greedy berdasarkan kemiripan cosine."""
import math
from collections import Counter


def tfidf_vectors(all_counts):
    n = len(all_counts)
    df = Counter()
    for counts in all_counts:
        for term in counts:
            df[term] += 1
    vectors = []
    for counts in all_counts:
        vec = {}
        total = sum(counts.values()) or 1
        for term, count in counts.items():
            idf = math.log((n + 1) / (df[term] + 1)) + 1.0
            vec[term] = (count / total) * idf
        norm = math.sqrt(sum(v * v for v in vec.values())) or 1.0
        vectors.append({t: v / norm for t, v in vec.items()})
    return vectors, df


def cosine(a, b):
    if len(a) > len(b):
        a, b = b, a
    return sum(v * b.get(t, 0.0) for t, v in a.items())


def cluster_items(vectors, threshold):
    """Greedy: item masuk klaster pertama yang centroid-nya cukup mirip.

    Centroid diperbarui sebagai rata-rata vektor anggota, jadi klaster
    mengikuti topiknya tanpa perlu jumlah klaster ditentukan di awal.
    """
    clusters = []  # list of {members:[idx], centroid:{term:val}}
    for idx, vec in enumerate(vectors):
        best, best_sim = None, threshold
        for cl in clusters:
            sim = cosine(vec, cl["centroid"])
            if sim >= best_sim:
                best, best_sim = cl, sim
        if best is None:
            clusters.append({"members": [idx], "centroid": dict(vec)})
        else:
            best["members"].append(idx)
            m = len(best["members"])
            cent = best["centroid"]
            for term in set(cent) | set(vec):
                cent[term] = cent.get(term, 0.0) + (vec.get(term, 0.0) - cent.get(term, 0.0)) / m
            norm = math.sqrt(sum(v * v for v in cent.values())) or 1.0
            best["centroid"] = {t: v / norm for t, v in cent.items() if abs(v) > 1e-9}
    return [cl["members"] for cl in clusters]


def top_terms(centroid_counts, limit=5):
    return [t for t, _ in centroid_counts.most_common(limit)]
