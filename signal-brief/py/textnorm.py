"""Normalisasi teks untuk SignalBrief: token, stopword, dan istilah kunci."""
import re
import unicodedata
from collections import Counter

STOP = set("""
yang dan di ke dari untuk dengan pada adalah ini itu atau juga akan telah
sebagai dalam tidak ada oleh karena saat lebih sudah bisa para antara
the a an and or of to in for on with is are was were be been as at by from
that this it its into over after before new says say said will can has have
""".split())

WORD = re.compile(r"[a-z0-9][a-z0-9+#.\-]{1,30}")


def fold(text):
    text = unicodedata.normalize("NFKD", (text or "").lower())
    return "".join(c for c in text if not unicodedata.combining(c))


def tokens(text, keep_stop=False):
    out = []
    for tok in WORD.findall(fold(text)):
        tok = tok.strip(".-")
        if len(tok) < 3:
            continue
        if not keep_stop and tok in STOP:
            continue
        out.append(tok)
    return out


def term_counts(title, summary, tags=()):
    """Judul diberi bobot tiga kali, tag dua kali, ringkasan sekali."""
    counts = Counter()
    for tok in tokens(title):
        counts[tok] += 3
    for tag in tags or ():
        for tok in tokens(str(tag)):
            counts[tok] += 2
    for tok in tokens(summary):
        counts[tok] += 1
    return counts


def reading_minutes(text):
    words = len((text or "").split())
    return max(1, round(words / 180)) if words else 0
