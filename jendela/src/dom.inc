
/* ---- DOM ---- */
typedef struct {
  char tag[24];        /* "#text" for text nodes, "#root" for the root */
  char text[320];      /* text nodes only, entities decoded, ws collapsed */
  char id[48];
  char cls[96];
  char href[160];
  char src[160];
  char alt[120];
  char type[32];
  char title[96];
  char style_attr[256];
  int parent, depth, order;
  /* computed style */
  int fs;              /* font size px */
  int bold, italic, underline, mono;
  int display;         /* 0 block, 1 inline, 2 none, 3 inline-block */
  int width_px, width_pct, height_px;
  int pad, margin, align; /* align: 0 left, 1 center, 2 right */
  char color[24];
  char bg[24];
  char border[24];
  /* layout box */
  int x, y, w, h;
  int line_x[10], line_y[10], line_w[10];
  char line_text[10][128];
  int nlines;
} Node;

static Node nodes[MAX_NODES];
static int n_nodes;
static char warnings[MAX_WARN][160];
static int n_warnings;
static char page_title[160];
static int doc_height;

static void warn(const char *msg) {
  if (n_warnings >= MAX_WARN) return;
  for (int i = 0; i < n_warnings; i++) if (s_eq(warnings[i], msg)) return;
  s_copyz(warnings[n_warnings++], 160, msg);
}

static int new_node(const char *tag, int parent) {
  if (n_nodes >= MAX_NODES) { warn("Dokumen melebihi 640 simpul; sisanya dipotong."); return -1; }
  Node *n = &nodes[n_nodes];
  for (unsigned i = 0; i < sizeof(Node); i++) ((char *)n)[i] = 0;
  s_copyz(n->tag, 24, tag);
  n->parent = parent;
  n->depth = parent >= 0 ? nodes[parent].depth + 1 : 0;
  n->order = n_nodes;
  n->fs = 16;
  n->width_px = -1; n->width_pct = -1; n->height_px = -1;
  s_copyz(n->color, 24, "#1a1a18");
  return n_nodes++;
}

static int is_void(const char *tag) {
  static const char *v[] = {"br","hr","img","input","meta","link","area",
                            "base","col","embed","source","track","wbr",0};
  for (int i = 0; v[i]; i++) if (s_eq(tag, v[i])) return 1;
  return 0;
}
static int is_raw_text(const char *tag) {
  return s_eq(tag, "script") || s_eq(tag, "style") || s_eq(tag, "textarea");
}

/* Decode the common entities into dst; collapse whitespace runs. */
static void decode_text(char *dst, int cap, const char *src, int n) {
  int o = 0, last_space = 1;
  for (int i = 0; i < n && o < cap - 1; i++) {
    char c = src[i];
    if (c == '&') {
      struct { const char *name; char ch; } ent[] = {
        {"amp;", '&'}, {"lt;", '<'}, {"gt;", '>'}, {"quot;", '"'},
        {"apos;", '\''}, {"nbsp;", ' '}, {"copy;", 0}, {"mdash;", 0},
        {"ndash;", '-'}, {"hellip;", 0}, {0, 0}};
      int matched = 0;
      for (int e = 0; ent[e].name; e++) {
        int ln = s_len(ent[e].name);
        if (i + 1 + ln <= n && s_eqn(src + i + 1, ent[e].name, ln)) {
          if (ent[e].ch) { dst[o++] = ent[e].ch; last_space = ent[e].ch == ' '; }
          i += ln; matched = 1; break;
        }
      }
      if (matched) continue;
      if (i + 2 < n && src[i + 1] == '#') { /* numeric entity, ascii only */
        int v = atoi_loose(src + i + 2, 63);
        dst[o++] = (v >= 32 && v < 127) ? (char)v : '?';
        last_space = 0;
        while (i < n && src[i] != ';') i++;
        continue;
      }
    }
    if (is_space(c)) {
      if (!last_space && o < cap - 1) { dst[o++] = ' '; last_space = 1; }
    } else {
      dst[o++] = c; last_space = 0;
    }
  }
  while (o > 0 && dst[o - 1] == ' ') o--;
  dst[o] = 0;
}

static void set_attr(Node *n, const char *name, const char *val) {
  if (s_eq(name, "id")) s_copyz(n->id, 48, val);
  else if (s_eq(name, "class")) s_copyz(n->cls, 96, val);
  else if (s_eq(name, "href")) s_copyz(n->href, 160, val);
  else if (s_eq(name, "src")) s_copyz(n->src, 160, val);
  else if (s_eq(name, "alt")) s_copyz(n->alt, 120, val);
  else if (s_eq(name, "type")) s_copyz(n->type, 32, val);
  else if (s_eq(name, "title")) s_copyz(n->title, 96, val);
  else if (s_eq(name, "style")) s_copyz(n->style_attr, 256, val);
  else if (s_eq(name, "width")) n->width_px = atoi_loose(val, -1);
  else if (s_eq(name, "height")) n->height_px = atoi_loose(val, -1);
}

/* Stylesheet text collected from <style> elements, parsed in css.inc. */
static char style_text[8192];
static int style_len;

/* Tokenize + build the tree. Forgiving like a real browser: unclosed tags
   are closed by their parent, stray close tags are ignored with a warning. */
static void parse_document(const char *html, int len) {
  n_nodes = 0; n_warnings = 0; style_len = 0; style_text[0] = 0;
  page_title[0] = 0;
  int root = new_node("#root", -1);
  int stack[MAX_NODES]; int sp = 0;
  stack[sp++] = root;
  int i = 0;
  while (i < len) {
    if (html[i] != '<') {
      int start = i;
      while (i < len && html[i] != '<') i++;
      char buf[320];
      decode_text(buf, 320, html + start, i - start);
      if (buf[0]) {
        int t = new_node("#text", stack[sp - 1]);
        if (t >= 0) s_copyz(nodes[t].text, 320, buf);
      }
      continue;
    }
    if (i + 3 < len && s_eqn(html + i, "<!--", 4)) {
      while (i + 2 < len && !s_eqn(html + i, "-->", 3)) i++;
      i += 3; continue;
    }
    if (i + 1 < len && (html[i + 1] == '!' || html[i + 1] == '?')) {
      while (i < len && html[i] != '>') i++;
      i++; continue;
    }
    int closing = (i + 1 < len && html[i + 1] == '/');
    i += closing ? 2 : 1;
    while (i < len && is_space(html[i])) i++;
    int ns = i;
    while (i < len && is_name_c(html[i])) i++;
    if (i == ns) { /* a lone '<' is text */
      int t = new_node("#text", stack[sp - 1]);
      if (t >= 0) s_copyz(nodes[t].text, 320, "<");
      continue;
    }
    char tag[24];
    int tn = i - ns; if (tn > 23) tn = 23;
    for (int k = 0; k < tn; k++) tag[k] = lower_c(html[ns + k]);
    tag[tn] = 0;
    if (closing) {
      while (i < len && html[i] != '>') i++;
      if (i < len) i++;
      int found = -1;
      for (int k = sp - 1; k >= 1; k--)
        if (s_eq(nodes[stack[k]].tag, tag)) { found = k; break; }
      if (found < 0) {
        char msg[160]; s_copyz(msg, 160, "Tag penutup tanpa pasangan: </");
        int l = s_len(msg); s_copy(msg + l, 160 - l, tag, s_len(tag));
        l = s_len(msg); s_copyz(msg + l, 160 - l, ">");
        warn(msg);
      } else {
        if (found != sp - 1) warn("Ada tag yang tidak ditutup sebelum induknya ditutup.");
        sp = found;
      }
      continue;
    }
    int node = new_node(tag, stack[sp - 1]);
    int self_close = 0;
    while (i < len && html[i] != '>') {
      while (i < len && is_space(html[i])) i++;
      if (i < len && html[i] == '/') { self_close = 1; i++; continue; }
      if (i >= len || html[i] == '>') break;
      int as = i;
      while (i < len && !is_space(html[i]) && html[i] != '=' && html[i] != '>') i++;
      char aname[32];
      int an = i - as; if (an > 31) an = 31;
      for (int k = 0; k < an; k++) aname[k] = lower_c(html[as + k]);
      aname[an] = 0;
      while (i < len && is_space(html[i])) i++;
      char aval[256]; aval[0] = 0;
      if (i < len && html[i] == '=') {
        i++;
        while (i < len && is_space(html[i])) i++;
        if (i < len && (html[i] == '"' || html[i] == '\'')) {
          char q = html[i++]; int vs = i;
          while (i < len && html[i] != q) i++;
          decode_text(aval, 256, html + vs, i - vs);
          if (i < len) i++;
        } else {
          int vs = i;
          while (i < len && !is_space(html[i]) && html[i] != '>') i++;
          decode_text(aval, 256, html + vs, i - vs);
        }
      }
      if (node >= 0 && aname[0]) set_attr(&nodes[node], aname, aval);
    }
    if (i < len) i++; /* consume '>' */
    if (node < 0) continue;
    if (is_raw_text(tag) && !self_close) {
      /* capture raw content until the matching close tag */
      int start = i, end = len;
      for (int k = i; k + 2 + tn < len; k++) {
        if (html[k] == '<' && html[k + 1] == '/') {
          int ok = 1;
          for (int m = 0; m < tn; m++) if (lower_c(html[k + 2 + m]) != tag[m]) ok = 0;
          if (ok) { end = k; break; }
        }
      }
      if (s_eq(tag, "style")) {
        int take = end - start;
        if (style_len + take > 8190) take = 8190 - style_len;
        for (int k = 0; k < take; k++) style_text[style_len++] = html[start + k];
        style_text[style_len] = 0;
      } else if (s_eq(tag, "textarea")) {
        int t = new_node("#text", node);
        if (t >= 0) decode_text(nodes[t].text, 320, html + start, end - start);
      }
      i = end;
      stack[sp++] = node; /* the close tag will pop it */
      continue;
    }
    if (s_eq(tag, "title")) stack[sp++] = node;
    else if (!is_void(tag) && !self_close && sp < MAX_NODES) stack[sp++] = node;
  }
  if (sp > 1) warn("Ada tag yang tidak ditutup sampai akhir dokumen.");
  for (int k = 0; k < n_nodes; k++) {
    if (s_eq(nodes[k].tag, "title")) {
      for (int c = 0; c < n_nodes; c++)
        if (nodes[c].parent == k && s_eq(nodes[c].tag, "#text"))
          s_copyz(page_title, 160, nodes[c].text);
    }
  }
}
