
/* ---- Selector queries: tag, .class, #id, [attr], [attr=v],
        descendant, child (>), and comma groups ---- */
typedef struct {
  char tag[24];
  char id[48];
  char cls[4][48]; int ncls;
  char attr[32]; char attr_val[96]; int has_attr, has_val;
  int combinator; /* 0 first, 1 descendant, 2 child (relation to previous) */
} Compound;

static int parse_compound(const char *s, int *pos, Compound *c) {
  int i = *pos;
  c->tag[0] = 0; c->id[0] = 0; c->ncls = 0;
  c->attr[0] = 0; c->attr_val[0] = 0; c->has_attr = 0; c->has_val = 0;
  int any = 0;
  if (s[i] == '*') { s_copyz(c->tag, 24, "*"); i++; any = 1; }
  else if (is_alpha(s[i])) {
    int st = i;
    while (is_name_c(s[i])) i++;
    int n = i - st; if (n > 23) n = 23;
    for (int k = 0; k < n; k++) c->tag[k] = lower_c(s[st + k]);
    c->tag[n] = 0; any = 1;
  }
  while (s[i] == '.' || s[i] == '#' || s[i] == '[') {
    if (s[i] == '[') {
      i++;
      while (is_space(s[i])) i++;
      int st = i;
      while (is_name_c(s[i])) i++;
      s_copy(c->attr, 32, s + st, i - st);
      for (int k = 0; c->attr[k]; k++) c->attr[k] = lower_c(c->attr[k]);
      c->has_attr = 1;
      while (is_space(s[i])) i++;
      if (s[i] == '=') {
        i++;
        while (is_space(s[i])) i++;
        if (s[i] == '"' || s[i] == '\'') {
          char q = s[i++]; st = i;
          while (s[i] && s[i] != q) i++;
          s_copy(c->attr_val, 96, s + st, i - st);
          if (s[i]) i++;
        } else {
          st = i;
          while (s[i] && s[i] != ']' && !is_space(s[i])) i++;
          s_copy(c->attr_val, 96, s + st, i - st);
        }
        c->has_val = 1;
      }
      while (is_space(s[i])) i++;
      if (s[i] == ']') i++; else return 0;
      any = 1;
    } else {
      char kind = s[i++];
      int st = i;
      while (is_name_c(s[i])) i++;
      if (i == st) return 0;
      if (kind == '#') s_copy(c->id, 48, s + st, i - st);
      else if (c->ncls < 4) s_copy(c->cls[c->ncls++], 48, s + st, i - st);
      any = 1;
    }
  }
  *pos = i;
  return any;
}

static const char *attr_value(const Node *n, const char *attr) {
  if (s_eq(attr, "id")) return n->id;
  if (s_eq(attr, "class")) return n->cls;
  if (s_eq(attr, "href")) return n->href;
  if (s_eq(attr, "src")) return n->src;
  if (s_eq(attr, "alt")) return n->alt;
  if (s_eq(attr, "type")) return n->type;
  if (s_eq(attr, "title")) return n->title;
  return 0;
}

static int compound_matches(const Compound *c, int idx) {
  Node *n = &nodes[idx];
  if (s_eq(n->tag, "#text") || s_eq(n->tag, "#root")) return 0;
  if (c->tag[0] && !s_eq(c->tag, "*") && !s_eq(n->tag, c->tag)) return 0;
  if (c->id[0] && !s_eq(n->id, c->id)) return 0;
  for (int k = 0; k < c->ncls; k++) if (!has_class(n, c->cls[k])) return 0;
  if (c->has_attr) {
    const char *v = attr_value(n, c->attr);
    if (!v || !v[0]) return 0;
    if (c->has_val && !s_eq(v, c->attr_val)) return 0;
  }
  return 1;
}

static int chain_matches(Compound *chain, int nchain, int at, int idx) {
  if (!compound_matches(&chain[at], idx)) return 0;
  if (at == 0) return 1;
  if (chain[at].combinator == 2) {
    int p = nodes[idx].parent;
    return p >= 0 && chain_matches(chain, nchain, at - 1, p);
  }
  int p = nodes[idx].parent;
  while (p >= 0) {
    if (chain_matches(chain, nchain, at - 1, p)) return 1;
    p = nodes[p].parent;
  }
  return 0;
}

/* Writes {"matches":[...],"error":""} into out_buf. */
static void run_query(const char *sel, int len) {
  char buf[512];
  s_copy(buf, 512, sel, len);
  out_len = 0; out_buf[0] = 0;
  int matched[MAX_NODES];
  for (int i = 0; i < MAX_NODES; i++) matched[i] = 0;
  const char *error = "";
  int pos = 0;
  while (buf[pos]) {
    Compound chain[8]; int nchain = 0;
    int combinator = 0;
    while (buf[pos] && buf[pos] != ',') {
      while (is_space(buf[pos])) pos++;
      if (buf[pos] == '>') { combinator = 2; pos++; continue; }
      if (!buf[pos] || buf[pos] == ',') break;
      if (nchain >= 8) { error = "Selector terlalu dalam (maksimal 8 bagian)."; break; }
      chain[nchain].combinator = nchain == 0 ? 0 : (combinator ? combinator : 1);
      if (!parse_compound(buf, &pos, &chain[nchain])) {
        error = "Selector tidak dikenali. Coba tag, .kelas, #id, atau [atribut].";
        break;
      }
      nchain++;
      combinator = 0;
      if (buf[pos] && !is_space(buf[pos]) && buf[pos] != '>' && buf[pos] != ',') {
        error = "Selector tidak dikenali di dekat akhir bagian.";
        break;
      }
    }
    if (error[0]) break;
    if (nchain == 0) { error = "Selector kosong."; break; }
    for (int i = 0; i < n_nodes; i++)
      if (chain_matches(chain, nchain, nchain - 1, i)) matched[i] = 1;
    if (buf[pos] == ',') pos++;
  }
  j_raw("{");
  j_key("matches"); j_ch('[');
  int first = 1;
  if (!error[0])
    for (int i = 0; i < n_nodes; i++)
      if (matched[i]) { if (!first) j_ch(','); j_int(i); first = 0; }
  j_raw("],");
  j_key("error"); j_str(error);
  j_raw("}");
}
