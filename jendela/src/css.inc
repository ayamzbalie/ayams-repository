
/* ---- CSS subset: tag / .class / #id rules + inline style ---- */
typedef struct {
  char sel[64];
  int specificity; /* id 100, class 10, tag 1 */
  char decl[320];
} Rule;
static Rule rules[MAX_RULES];
static int n_rules;

static void trim_copy(char *dst, int cap, const char *src, int n) {
  int a = 0, b = n;
  while (a < b && is_space(src[a])) a++;
  while (b > a && is_space(src[b - 1])) b--;
  s_copy(dst, cap, src + a, b - a);
}

static void parse_stylesheet(void) {
  n_rules = 0;
  int i = 0;
  while (i < style_len && n_rules < MAX_RULES) {
    while (i < style_len && is_space(style_text[i])) i++;
    if (i + 1 < style_len && style_text[i] == '/' && style_text[i + 1] == '*') {
      while (i + 1 < style_len && !(style_text[i] == '*' && style_text[i + 1] == '/')) i++;
      i += 2; continue;
    }
    int ss = i;
    while (i < style_len && style_text[i] != '{' && style_text[i] != '}') i++;
    if (i >= style_len || style_text[i] == '}') { i++; continue; }
    char sel_list[256];
    trim_copy(sel_list, 256, style_text + ss, i - ss);
    i++; /* '{' */
    int ds = i;
    while (i < style_len && style_text[i] != '}') i++;
    char decl[320];
    trim_copy(decl, 320, style_text + ds, i - ds);
    if (i < style_len) i++;
    /* comma-separated selectors become separate rules */
    int p = 0;
    while (sel_list[p] && n_rules < MAX_RULES) {
      int q = p;
      while (sel_list[q] && sel_list[q] != ',') q++;
      Rule *r = &rules[n_rules];
      trim_copy(r->sel, 64, sel_list + p, q - p);
      /* keep only the last compound; descendant rules match on it */
      int last = 0;
      for (int k = 0; r->sel[k]; k++) if (is_space(r->sel[k]) || r->sel[k] == '>') last = k + 1;
      if (last > 0) {
        char tmp[64]; trim_copy(tmp, 64, r->sel + last, s_len(r->sel) - last);
        s_copyz(r->sel, 64, tmp);
      }
      r->specificity = r->sel[0] == '#' ? 100 : (r->sel[0] == '.' ? 10 : 1);
      s_copyz(r->decl, 320, decl);
      if (r->sel[0]) n_rules++;
      p = sel_list[q] == ',' ? q + 1 : q;
    }
  }
}

static int has_class(const Node *n, const char *cls) {
  int i = 0, ln = s_len(cls);
  while (n->cls[i]) {
    while (n->cls[i] == ' ') i++;
    int s = i;
    while (n->cls[i] && n->cls[i] != ' ') i++;
    if (i - s == ln && s_eqn(n->cls + s, cls, ln)) return 1;
  }
  return 0;
}

static int rule_matches(const Rule *r, const Node *n) {
  if (r->sel[0] == '#') return s_eq(n->id, r->sel + 1);
  if (r->sel[0] == '.') return has_class(n, r->sel + 1);
  if (r->sel[0] == '*') return 1;
  return s_eq(n->tag, r->sel);
}

static int parse_px(const char *v, int fallback) {
  return atoi_loose(v, fallback);
}

static void apply_decl(Node *n, const char *decl) {
  int i = 0;
  while (decl[i]) {
    while (decl[i] && (is_space(decl[i]) || decl[i] == ';')) i++;
    if (!decl[i]) break;
    int ps = i;
    while (decl[i] && decl[i] != ':' && decl[i] != ';') i++;
    if (decl[i] != ':') { while (decl[i] && decl[i] != ';') i++; continue; }
    char prop[40]; trim_copy(prop, 40, decl + ps, i - ps);
    i++;
    int vs = i;
    while (decl[i] && decl[i] != ';') i++;
    char val[96]; trim_copy(val, 96, decl + vs, i - vs);
    for (int k = 0; prop[k]; k++) prop[k] = lower_c(prop[k]);

    if (s_eq(prop, "color")) s_copyz(n->color, 24, val);
    else if (s_eq(prop, "background") || s_eq(prop, "background-color")) {
      if (val[0] == '#' || is_alpha(val[0])) {
        int sp = 0; while (val[sp] && !is_space(val[sp])) sp++;
        s_copy(n->bg, 24, val, sp);
      }
    }
    else if (s_eq(prop, "font-size")) n->fs = clampi(parse_px(val, n->fs), 8, 96);
    else if (s_eq(prop, "font-weight"))
      n->bold = s_eq(val, "bold") || s_eq(val, "bolder") || atoi_loose(val, 400) >= 600;
    else if (s_eq(prop, "font-style")) n->italic = s_eq(val, "italic") || s_eq(val, "oblique");
    else if (s_eq(prop, "font-family")) {
      for (int k = 0; val[k]; k++) if (s_eqn(val + k, "mono", 4)) n->mono = 1;
    }
    else if (s_eq(prop, "text-decoration")) {
      for (int k = 0; val[k]; k++) if (s_eqn(val + k, "underline", 9)) n->underline = 1;
      if (s_eq(val, "none")) n->underline = 0;
    }
    else if (s_eq(prop, "text-align"))
      n->align = s_eq(val, "center") ? 1 : (s_eq(val, "right") ? 2 : 0);
    else if (s_eq(prop, "display")) {
      if (s_eq(val, "none")) n->display = 2;
      else if (s_eq(val, "inline")) n->display = 1;
      else if (s_eq(val, "inline-block") || s_eq(val, "flex") ||
               s_eq(val, "grid") || s_eq(val, "inline-flex")) n->display = 3;
      else n->display = 0;
    }
    else if (s_eq(prop, "width")) {
      int ln = s_len(val);
      if (ln > 0 && val[ln - 1] == '%') n->width_pct = clampi(atoi_loose(val, -1), 1, 100);
      else n->width_px = parse_px(val, -1);
    }
    else if (s_eq(prop, "height")) n->height_px = parse_px(val, -1);
    else if (s_eq(prop, "padding")) n->pad = clampi(parse_px(val, 0), 0, 120);
    else if (s_eq(prop, "margin")) n->margin = clampi(parse_px(val, 0), 0, 120);
    else if (s_eq(prop, "border") || s_eq(prop, "border-color")) {
      for (int k = 0; val[k]; k++)
        if (val[k] == '#') { int sp = k; while (val[sp] && !is_space(val[sp])) sp++;
          s_copy(n->border, 24, val + k, sp - k); break; }
      if (!n->border[0]) s_copyz(n->border, 24, "#9a968c");
    }
    else if (s_eq(prop, "border-radius")) { /* paint ignores radius */ }
  }
}

static int is_inline_tag(const char *t) {
  static const char *v[] = {"a","span","strong","em","b","i","u","code","small",
    "label","abbr","cite","q","sub","sup","mark","time","br",0};
  for (int i = 0; v[i]; i++) if (s_eq(t, v[i])) return 1;
  return 0;
}
static int is_hidden_tag(const char *t) {
  static const char *v[] = {"head","title","meta","link","script","style",
                            "noscript","template","base",0};
  for (int i = 0; v[i]; i++) if (s_eq(t, v[i])) return 1;
  return 0;
}

/* Defaults first, then inheritance, then rules by specificity, then inline. */
static void compute_styles(void) {
  for (int i = 0; i < n_nodes; i++) {
    Node *n = &nodes[i];
    const char *t = n->tag;
    if (n->parent >= 0) {
      Node *p = &nodes[n->parent];
      n->fs = p->fs; n->bold = p->bold; n->italic = p->italic;
      n->align = p->align; n->mono = p->mono;
      s_copyz(n->color, 24, p->color);
    }
    n->display = is_hidden_tag(t) ? 2 : (is_inline_tag(t) ? 1 : 0);
    if (n->parent >= 0 && nodes[n->parent].display == 2) n->display = 2;
    if (s_eq(t, "td") || s_eq(t, "th")) n->display = 3;
    if (s_eq(t, "h1")) { n->fs = 32; n->bold = 1; n->margin = 14; }
    else if (s_eq(t, "h2")) { n->fs = 25; n->bold = 1; n->margin = 12; }
    else if (s_eq(t, "h3")) { n->fs = 20; n->bold = 1; n->margin = 10; }
    else if (s_eq(t, "h4") || s_eq(t, "h5") || s_eq(t, "h6")) { n->fs = 16; n->bold = 1; n->margin = 8; }
    else if (s_eq(t, "p")) n->margin = 9;
    else if (s_eq(t, "ul") || s_eq(t, "ol")) { n->margin = 9; n->pad = 4; }
    else if (s_eq(t, "li")) n->margin = 3;
    else if (s_eq(t, "blockquote")) { n->margin = 10; n->pad = 10; n->italic = 1; }
    else if (s_eq(t, "pre") || s_eq(t, "code")) { n->mono = 1; if (s_eq(t, "pre")) { n->pad = 10; s_copyz(n->bg, 24, "#f0eee6"); } }
    else if (s_eq(t, "a")) { s_copyz(n->color, 24, "#1d4ed8"); n->underline = 1; }
    else if (s_eq(t, "strong") || s_eq(t, "b")) n->bold = 1;
    else if (s_eq(t, "em") || s_eq(t, "i")) n->italic = 1;
    else if (s_eq(t, "small")) n->fs = 13;
    else if (s_eq(t, "button")) {
      n->display = 3; n->pad = 8; s_copyz(n->bg, 24, "#1a1a18");
      s_copyz(n->color, 24, "#ffffff"); n->bold = 1;
    }
    else if (s_eq(t, "input") || s_eq(t, "select") || s_eq(t, "textarea")) {
      n->display = 3; n->pad = 7; s_copyz(n->bg, 24, "#ffffff");
      s_copyz(n->border, 24, "#9a968c");
      if (n->width_px < 0) n->width_px = 180;
    }
    else if (s_eq(t, "img")) { n->display = 3; if (n->width_px < 0) n->width_px = 240;
      if (n->height_px < 0) n->height_px = 140; s_copyz(n->bg, 24, "#e3e0d4"); }
    else if (s_eq(t, "hr")) { n->margin = 12; n->height_px = 1; s_copyz(n->bg, 24, "#c9c5b8"); }
    else if (s_eq(t, "table")) n->margin = 9;
    else if (s_eq(t, "td") || s_eq(t, "th")) { n->pad = 6; if (s_eq(t, "th")) n->bold = 1; }
    else if (s_eq(t, "section") || s_eq(t, "article") || s_eq(t, "div") ||
             s_eq(t, "main") || s_eq(t, "header") || s_eq(t, "footer") ||
             s_eq(t, "nav") || s_eq(t, "figure")) n->margin = 0;
    /* stylesheet rules in specificity order (stable for equal weight) */
    for (int spec = 1; spec <= 100; spec = spec == 1 ? 10 : 101)
      for (int r = 0; r < n_rules; r++)
        if (rules[r].specificity == spec && rule_matches(&rules[r], n))
          apply_decl(n, rules[r].decl);
    if (n->style_attr[0]) apply_decl(n, n->style_attr);
  }
}
