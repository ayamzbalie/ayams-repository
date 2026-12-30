
/* ---- Layout: block stacking + inline line breaking ---- */
static int char_w(const Node *n) {
  int w = n->mono ? (n->fs * 60) / 100 : (n->fs * 545) / 1000;
  if (n->bold) w = (w * 106) / 100;
  return w < 4 ? 4 : w;
}
static int line_h(int fs) { return (fs * 135) / 100 + 2; }

static int is_descendant(int node, int anc) {
  int p = nodes[node].parent;
  while (p >= 0) { if (p == anc) return 1; p = nodes[p].parent; }
  return 0;
}

typedef struct {
  char text[72];
  int node;      /* text node, or -1 for atomic box */
  int atomic;    /* node index for inline-block, else -1 */
  int w, h, fs;
  int x, y, line;
} Word;
static Word words[1024];
static int n_words;

static int layout_node(int idx, int x, int y, int avail);

static void collect_words(int idx) {
  Node *n = &nodes[idx];
  if (n->display == 2) return;
  if (s_eq(n->tag, "br")) {
    if (n_words < 1024) { Word *w = &words[n_words++]; w->text[0] = 0;
      w->node = -2; w->atomic = -1; w->w = 0; w->h = line_h(n->fs); w->fs = n->fs; }
    return;
  }
  if (s_eq(n->tag, "#text")) {
    int i = 0;
    while (n->text[i] && n_words < 1024) {
      while (n->text[i] == ' ') i++;
      if (!n->text[i]) break;
      int s = i;
      while (n->text[i] && n->text[i] != ' ') i++;
      /* kata yang sangat panjang dipecah supaya tetap bisa dibungkus */
      while (i - s > 26 && n_words < 1023) {
        Word *part = &words[n_words++];
        s_copy(part->text, 72, n->text + s, 26);
        part->node = idx; part->atomic = -1; part->fs = n->fs;
        part->w = char_w(n) * 26;
        part->h = line_h(n->fs);
        s += 26;
      }
      if (n_words >= 1024) break;
      Word *w = &words[n_words++];
      s_copy(w->text, 72, n->text + s, i - s);
      w->node = idx; w->atomic = -1; w->fs = n->fs;
      w->w = char_w(n) * s_len(w->text);
      w->h = line_h(n->fs);
    }
    return;
  }
  if (n->display == 3) { /* atomic inline-block */
    if (n_words < 1024) {
      Word *w = &words[n_words++];
      w->text[0] = 0; w->node = -1; w->atomic = idx; w->fs = n->fs;
      if (n->width_px > 0) w->w = n->width_px;
      else if (s_eq(n->tag, "td") || s_eq(n->tag, "th")) w->w = 150;
      else { /* shrink-to-fit estimate from descendant text */
        int chars = 0;
        for (int c = 0; c < n_nodes; c++)
          if (s_eq(nodes[c].tag, "#text") && is_descendant(c, idx))
            chars += s_len(nodes[c].text);
        w->w = chars * char_w(n) + n->pad * 2 + 8;
        if (w->w < 56) w->w = 56;
        if (w->w > 420) w->w = 420;
      }
      w->h = n->height_px > 0 ? n->height_px : line_h(n->fs) + n->pad * 2;
    }
    return;
  }
  for (int c = 0; c < n_nodes; c++)
    if (nodes[c].parent == idx) collect_words(c);
}

/* Lay out a run of inline siblings; returns consumed height. */
static int layout_inline_run(int *kids, int nk, int x, int y, int avail, int align) {
  n_words = 0;
  for (int k = 0; k < nk; k++) collect_words(kids[k]);
  if (n_words == 0) return 0;
  for (int i = 0; i < n_words; i++) {
    if (words[i].w > avail) {
      if (words[i].atomic >= 0 && words[i].w > 0)
        words[i].h = words[i].h * avail / words[i].w;
      words[i].w = avail;
    }
  }
  int space = 6;
  int cx = 0, cy = 0, lh = 0, line_start = 0, line_no = 0;
  for (int i = 0; i <= n_words; i++) {
    int brk = (i == n_words) || words[i].node == -2;
    int need = brk ? 0 : words[i].w + (cx > 0 ? space : 0);
    if (brk || (cx > 0 && cx + need > avail)) {
      /* place line [line_start, i) */
      int line_w = cx;
      int off = align == 1 ? (avail - line_w) / 2 : (align == 2 ? avail - line_w : 0);
      if (off < 0) off = 0;
      int px = x + off;
      for (int k = line_start; k < i; k++) {
        words[k].x = px; words[k].y = y + cy; words[k].line = line_no;
        px += words[k].w + space;
        if (words[k].atomic >= 0) {
          Node *a = &nodes[words[k].atomic];
          a->x = words[k].x; a->y = words[k].y;
          a->w = words[k].w; a->h = words[k].h;
          /* inner layout deferred: it reuses the words buffer */
        }
      }
      cy += lh > 0 ? lh : 18;
      line_no++;
      cx = 0; lh = 0; line_start = i;
      if (i < n_words && words[i].node == -2) { line_start = i + 1; continue; }
      if (i == n_words) break;
    }
    if (i < n_words && words[i].node != -2) {
      cx += words[i].w + (cx > 0 ? space : 0);
      if (words[i].h > lh) lh = words[i].h;
    }
  }
  /* record painted lines on text nodes, merged per node per line */
  for (int i = 0; i < n_words; i++) {
    if (words[i].node < 0) continue;
    Node *tn = &nodes[words[i].node];
    int slot = -1;
    for (int s = 0; s < tn->nlines; s++)
      if (tn->line_y[s] == words[i].y) slot = s;
    if (slot < 0) {
      if (tn->nlines >= 10) continue;
      slot = tn->nlines++;
      tn->line_x[slot] = words[i].x; tn->line_y[slot] = words[i].y;
      tn->line_w[slot] = 0; tn->line_text[slot][0] = 0;
    }
    char *lt = tn->line_text[slot];
    int l = s_len(lt);
    if (l > 0 && l < 126) { lt[l++] = ' '; lt[l] = 0; }
    int wl = s_len(words[i].text);
    if (l + wl > 127) wl = 127 - l;
    for (int k = 0; k < wl; k++) lt[l + k] = words[i].text[k];
    lt[l + wl] = 0;
    tn->line_w[slot] = words[i].x + words[i].w - tn->line_x[slot];
  }
  /* boxes for text + inline elements = union of their words */
  for (int k = 0; k < nk; k++) {
    int idx = kids[k];
    int minx = 1 << 28, miny = 1 << 28, maxx = -1, maxy = -1;
    for (int i = 0; i < n_words; i++) {
      int belongs = words[i].node == idx ||
        (words[i].node >= 0 && is_descendant(words[i].node, idx)) ||
        words[i].atomic == idx;
      if (!belongs) continue;
      if (words[i].x < minx) minx = words[i].x;
      if (words[i].y < miny) miny = words[i].y;
      if (words[i].x + words[i].w > maxx) maxx = words[i].x + words[i].w;
      if (words[i].y + words[i].h > maxy) maxy = words[i].y + words[i].h;
    }
    if (maxx >= 0 && nodes[idx].display != 3) {
      nodes[idx].x = minx; nodes[idx].y = miny;
      nodes[idx].w = maxx - minx; nodes[idx].h = maxy - miny;
    }
    /* nested inline elements inside this one */
    for (int c = 0; c < n_nodes; c++) {
      if (c == idx || !is_descendant(c, idx)) continue;
      if (nodes[c].display != 1 && !s_eq(nodes[c].tag, "#text")) continue;
      int a = 1 << 28, b = 1 << 28, d = -1, e = -1;
      for (int i = 0; i < n_words; i++) {
        if (words[i].node != c && !(words[i].node >= 0 && is_descendant(words[i].node, c))) continue;
        if (words[i].x < a) a = words[i].x;
        if (words[i].y < b) b = words[i].y;
        if (words[i].x + words[i].w > d) d = words[i].x + words[i].w;
        if (words[i].y + words[i].h > e) e = words[i].y + words[i].h;
      }
      if (d >= 0) { nodes[c].x = a; nodes[c].y = b; nodes[c].w = d - a; nodes[c].h = e - b; }
    }
  }
  /* deferred atomic contents, after the words buffer is no longer read */
  int atomics[64]; int n_atomic = 0;
  for (int i = 0; i < n_words && n_atomic < 64; i++)
    if (words[i].atomic >= 0) atomics[n_atomic++] = words[i].atomic;
  for (int i = 0; i < n_atomic; i++) {
    Node *a = &nodes[atomics[i]];
    if (s_eq(a->tag, "img") || s_eq(a->tag, "input")) continue;
    int inner = layout_node(atomics[i], a->x + a->pad, a->y + a->pad,
                            a->w - a->pad * 2);
    if (a->height_px < 0 && inner + a->pad * 2 > a->h) a->h = inner + a->pad * 2;
  }
  return cy;
}

static int layout_node(int idx, int x, int y, int avail) {
  Node *n = &nodes[idx];
  if (n->display == 2) { n->x = x; n->y = y; n->w = 0; n->h = 0; return 0; }
  int kids[MAX_NODES]; int nk = 0;
  for (int c = 0; c < n_nodes; c++)
    if (nodes[c].parent == idx) kids[nk++] = c;
  if (nk == 0) {
    if (s_eq(n->tag, "hr")) return n->height_px > 0 ? n->height_px : 1;
    return n->height_px > 0 ? n->height_px : 0;
  }
  int cy = y;
  int i = 0;
  while (i < nk) {
    Node *k = &nodes[kids[i]];
    if (k->display == 2) { k->x = x; k->y = cy; k->w = 0; k->h = 0; i++; continue; }
    if (k->display == 1 || k->display == 3 || s_eq(k->tag, "#text")) {
      int run[MAX_NODES]; int nr = 0;
      while (i < nk) {
        Node *r = &nodes[kids[i]];
        if (r->display == 0 && !s_eq(r->tag, "#text")) break;
        if (r->display != 2) run[nr++] = kids[i];
        i++;
      }
      cy += layout_inline_run(run, nr, x, cy, avail, n->align);
      continue;
    }
    /* block child */
    int kw = avail - k->margin * 2;
    if (k->width_px > 0) kw = k->width_px;
    else if (k->width_pct > 0) kw = avail * k->width_pct / 100;
    if (kw > avail) kw = avail;
    if (kw < 24) kw = 24;
    int kx = x + k->margin;
    if ((k->width_px > 0 || k->width_pct > 0) && n->align == 1)
      kx = x + (avail - kw) / 2;
    int indent = s_eq(k->tag, "li") ? 18 : 0;
    cy += k->margin;
    k->x = kx; k->y = cy; k->w = kw;
    int inner = layout_node(kids[i], kx + k->pad + indent, cy + k->pad,
                            kw - k->pad * 2 - indent);
    k->h = k->height_px > 0 ? k->height_px : inner + k->pad * 2;
    if (s_eq(k->tag, "hr")) k->h = 1;
    cy += k->h + k->margin;
    i++;
  }
  return cy - y;
}

static void run_layout(int viewport_w) {
  for (int i = 0; i < n_nodes; i++) {
    nodes[i].x = nodes[i].y = nodes[i].w = nodes[i].h = 0;
    nodes[i].nlines = 0;
  }
  Node *root = &nodes[0];
  root->x = 0; root->y = 0; root->w = viewport_w;
  int h = layout_node(0, 18, 14, viewport_w - 36);
  root->h = h + 28;
  doc_height = root->h;
  /* html/body boxes span the page */
  for (int i = 0; i < n_nodes; i++)
    if (s_eq(nodes[i].tag, "body") || s_eq(nodes[i].tag, "html")) {
      nodes[i].x = 0; nodes[i].y = 0; nodes[i].w = viewport_w;
      if (nodes[i].h < doc_height) nodes[i].h = doc_height;
    }
}
