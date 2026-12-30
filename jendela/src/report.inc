
/* ---- Extraction, audit, JSON report ---- */
static const char *role_of(const Node *n) {
  const char *t = n->tag;
  if (s_eq(t, "a")) return n->href[0] ? "link" : "generic";
  if (s_eq(t, "button")) return "button";
  if (s_eq(t, "img")) return "img";
  if (s_eq(t, "nav")) return "navigation";
  if (s_eq(t, "main")) return "main";
  if (s_eq(t, "header")) return "banner";
  if (s_eq(t, "footer")) return "contentinfo";
  if (s_eq(t, "ul") || s_eq(t, "ol")) return "list";
  if (s_eq(t, "li")) return "listitem";
  if (s_eq(t, "input")) return s_eq(n->type, "checkbox") ? "checkbox" : "textbox";
  if (s_eq(t, "select")) return "combobox";
  if (s_eq(t, "textarea")) return "textbox";
  if (s_eq(t, "table")) return "table";
  if (t[0] == 'h' && t[1] >= '1' && t[1] <= '6' && !t[2]) return "heading";
  if (s_eq(t, "form")) return "form";
  return "generic";
}

static void audit(void) {
  int has_title = page_title[0] != 0;
  int has_lang = 0, last_heading = 0, h1_count = 0;
  for (int i = 0; i < n_nodes; i++) {
    Node *n = &nodes[i];
    if (s_eq(n->tag, "html")) has_lang = 1; /* lang attr not stored; html tag is a proxy */
    if (s_eq(n->tag, "img") && !n->alt[0])
      warn("Gambar tanpa teks alt: pembaca layar tidak bisa menyebutkannya.");
    if (s_eq(n->tag, "a") && !n->href[0])
      warn("Tautan <a> tanpa href tidak bisa difokuskan keyboard.");
    if (s_eq(n->tag, "input") && !n->title[0] && !n->id[0])
      warn("Input tanpa id atau label sulit dihubungkan ke <label>.");
    if (n->tag[0] == 'h' && n->tag[1] >= '1' && n->tag[1] <= '6' && !n->tag[2]) {
      int lvl = n->tag[1] - '0';
      if (lvl == 1) h1_count++;
      if (last_heading && lvl > last_heading + 1)
        warn("Urutan heading melompat; struktur dokumen sulit diikuti.");
      last_heading = lvl;
    }
    if (n->id[0])
      for (int k = i + 1; k < n_nodes; k++)
        if (s_eq(nodes[k].id, n->id)) {
          warn("Ada id yang dipakai lebih dari satu elemen.");
          break;
        }
  }
  if (!has_title) warn("Dokumen tanpa <title>; tab peramban tidak punya nama.");
  if (h1_count == 0) warn("Tidak ada <h1>; halaman kehilangan judul utamanya.");
  if (h1_count > 1) warn("Lebih dari satu <h1>; pertimbangkan satu judul utama.");
  (void)has_lang;
}

static int count_words(void) {
  int total = 0;
  for (int i = 0; i < n_nodes; i++) {
    if (!s_eq(nodes[i].tag, "#text") || nodes[i].display == 2) continue;
    int in_word = 0;
    for (int k = 0; nodes[i].text[k]; k++) {
      if (nodes[i].text[k] == ' ') in_word = 0;
      else if (!in_word) { total++; in_word = 1; }
    }
  }
  return total;
}

static void emit_report(int viewport_w) {
  out_len = 0; out_buf[0] = 0;
  int links = 0, images = 0, forms = 0, max_depth = 0, visible = 0;
  for (int i = 0; i < n_nodes; i++) {
    if (s_eq(nodes[i].tag, "a") && nodes[i].href[0]) links++;
    if (s_eq(nodes[i].tag, "img")) images++;
    if (s_eq(nodes[i].tag, "form")) forms++;
    if (nodes[i].depth > max_depth) max_depth = nodes[i].depth;
    if (nodes[i].display != 2) visible++;
  }
  j_raw("{");
  j_key("title"); j_str(page_title); j_ch(',');
  j_key("viewport"); j_int(viewport_w); j_ch(',');
  j_key("height"); j_int(doc_height); j_ch(',');
  j_key("stats"); j_raw("{");
  j_key("nodes"); j_int(n_nodes); j_ch(',');
  j_key("visible"); j_int(visible); j_ch(',');
  j_key("depth"); j_int(max_depth); j_ch(',');
  j_key("words"); j_int(count_words()); j_ch(',');
  j_key("links"); j_int(links); j_ch(',');
  j_key("images"); j_int(images); j_ch(',');
  j_key("forms"); j_int(forms); j_ch(',');
  j_key("rules"); j_int(n_rules);
  j_raw("},");
  j_key("warnings"); j_ch('[');
  for (int i = 0; i < n_warnings; i++) { if (i) j_ch(','); j_str(warnings[i]); }
  j_raw("],");
  j_key("nodes"); j_ch('[');
  for (int i = 0; i < n_nodes; i++) {
    Node *n = &nodes[i];
    if (i) j_ch(',');
    j_raw("{");
    j_key("id"); j_int(i); j_ch(',');
    j_key("tag"); j_str(n->tag); j_ch(',');
    j_key("parent"); j_int(n->parent); j_ch(',');
    j_key("depth"); j_int(n->depth); j_ch(',');
    j_key("text"); j_str(n->text); j_ch(',');
    j_key("elId"); j_str(n->id); j_ch(',');
    j_key("cls"); j_str(n->cls); j_ch(',');
    j_key("href"); j_str(n->href); j_ch(',');
    j_key("src"); j_str(n->src); j_ch(',');
    j_key("alt"); j_str(n->alt); j_ch(',');
    j_key("type"); j_str(n->type); j_ch(',');
    j_key("role"); j_str(role_of(n)); j_ch(',');
    j_key("display"); j_int(n->display); j_ch(',');
    j_key("x"); j_int(n->x); j_ch(',');
    j_key("y"); j_int(n->y); j_ch(',');
    j_key("w"); j_int(n->w); j_ch(',');
    j_key("h"); j_int(n->h); j_ch(',');
    j_key("fs"); j_int(n->fs); j_ch(',');
    j_key("bold"); j_int(n->bold); j_ch(',');
    j_key("italic"); j_int(n->italic); j_ch(',');
    j_key("underline"); j_int(n->underline); j_ch(',');
    j_key("mono"); j_int(n->mono); j_ch(',');
    j_key("color"); j_str(n->color); j_ch(',');
    j_key("bg"); j_str(n->bg); j_ch(',');
    j_key("border"); j_str(n->border); j_ch(',');
    j_key("lines"); j_ch('[');
    for (int s = 0; s < n->nlines; s++) {
      if (s) j_ch(',');
      j_raw("{");
      j_key("x"); j_int(n->line_x[s]); j_ch(',');
      j_key("y"); j_int(n->line_y[s]); j_ch(',');
      j_key("w"); j_int(n->line_w[s]); j_ch(',');
      j_key("t"); j_str(n->line_text[s]);
      j_raw("}");
    }
    j_raw("]}");
  }
  j_raw("]}");
}
