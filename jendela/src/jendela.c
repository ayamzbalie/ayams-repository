/* Jendela — mesin browser mini.
   Alur yang sama dengan peramban sungguhan, dalam skala kecil:
   tokenisasi HTML, bangun DOM, hitung gaya, layout, lalu laporkan
   kotak tiap elemen supaya antarmuka bisa menggambarnya. */
#include "util.inc"
#include "dom.inc"
#include "css.inc"
#include "layout.inc"
#include "report.inc"
#include "query.inc"

/* Parse the HTML in in_buf[0..len), lay it out at viewport_w,
   and leave the JSON report in out_buf. Returns out length. */
__attribute__((used)) int render(int len, int viewport_w) {
  if (len > IN_CAP - 1) len = IN_CAP - 1;
  in_buf[len] = 0;
  viewport_w = clampi(viewport_w, 240, 1600);
  parse_document(in_buf, len);
  parse_stylesheet();
  compute_styles();
  run_layout(viewport_w);
  audit();
  emit_report(viewport_w);
  return out_len;
}

/* Re-layout the already parsed document at a new width. */
__attribute__((used)) int relayout(int viewport_w) {
  viewport_w = clampi(viewport_w, 240, 1600);
  run_layout(viewport_w);
  emit_report(viewport_w);
  return out_len;
}

/* Run a selector query against the parsed document. */
__attribute__((used)) int query(int len) {
  if (len > 511) len = 511;
  in_buf[len] = 0;
  run_query(in_buf, len);
  return out_len;
}
