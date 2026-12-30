/* Jendela core: a small headless browser engine.
   Tokenizer, DOM, CSS subset, block/inline layout, selector queries.
   No libc: everything lives in static buffers so the same source builds
   for wasm32 with clang -nostdlib and for the host test runner. */

#define IN_CAP 65536
#define OUT_CAP 393216
#define MAX_NODES 640
#define MAX_RULES 96
#define MAX_WARN 24

static char in_buf[IN_CAP];
static char out_buf[OUT_CAP];
static int out_len;

__attribute__((used)) char *in_ptr(void) { return in_buf; }
__attribute__((used)) int in_cap(void) { return IN_CAP; }
__attribute__((used)) char *out_ptr(void) { return out_buf; }
__attribute__((used)) int out_size(void) { return out_len; }

static int s_len(const char *s) { int n = 0; while (s[n]) n++; return n; }
static int s_eq(const char *a, const char *b) {
  int i = 0;
  while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
  return a[i] == b[i];
}
static int s_eqn(const char *a, const char *b, int n) {
  for (int i = 0; i < n; i++) if (a[i] != b[i]) return 0;
  return 1;
}
static char lower_c(char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c; }
static int is_space(char c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\f'; }
static int is_alpha(char c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
}
static int is_name_c(char c) {
  return is_alpha(c) || (c >= '0' && c <= '9') || c == '-' || c == '_' || c == ':';
}
static void s_copy(char *dst, int cap, const char *src, int n) {
  int i = 0;
  if (n > cap - 1) n = cap - 1;
  for (; i < n; i++) dst[i] = src[i];
  dst[i] = 0;
}
static void s_copyz(char *dst, int cap, const char *src) {
  s_copy(dst, cap, src, s_len(src));
}
static int clampi(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }

/* Parse a leading integer; returns fallback when there is no digit. */
static int atoi_loose(const char *s, int fallback) {
  int i = 0, sign = 1, val = 0, seen = 0;
  while (is_space(s[i])) i++;
  if (s[i] == '-') { sign = -1; i++; }
  while (s[i] >= '0' && s[i] <= '9') { val = val * 10 + (s[i] - '0'); i++; seen = 1; }
  return seen ? sign * val : fallback;
}

/* ---- JSON writer over out_buf ---- */
static void j_raw(const char *s) {
  int n = s_len(s);
  if (out_len + n >= OUT_CAP) n = OUT_CAP - out_len - 1;
  for (int i = 0; i < n; i++) out_buf[out_len++] = s[i];
  out_buf[out_len] = 0;
}
static void j_ch(char c) { char b[2] = {c, 0}; j_raw(b); }
static void j_int(int v) {
  char tmp[16]; int i = 0;
  if (v == 0) { j_ch('0'); return; }
  if (v < 0) { j_ch('-'); v = -v; }
  while (v > 0) { tmp[i++] = (char)('0' + v % 10); v /= 10; }
  while (i > 0) j_ch(tmp[--i]);
}
static void j_str(const char *s) {
  j_ch('"');
  for (int i = 0; s[i]; i++) {
    unsigned char c = (unsigned char)s[i];
    if (c == '"' || c == '\\') { j_ch('\\'); j_ch((char)c); }
    else if (c == '\n') j_raw("\\n");
    else if (c == '\r') j_raw("\\r");
    else if (c == '\t') j_raw("\\t");
    else if (c < 0x20) { /* drop control bytes */ }
    else j_ch((char)c);
  }
  j_ch('"');
}
static void j_key(const char *k) { j_str(k); j_ch(':'); }

/* The compiler emits calls to these even with -nostdlib. */
__attribute__((used)) unsigned long strlen(const char *s) {
  unsigned long n = 0; while (s[n]) n++; return n;
}
__attribute__((used)) void *memcpy(void *dst, const void *src, unsigned long n) {
  char *d = dst; const char *s = src;
  for (unsigned long i = 0; i < n; i++) d[i] = s[i];
  return dst;
}
__attribute__((used)) void *memset(void *dst, int v, unsigned long n) {
  char *d = dst;
  for (unsigned long i = 0; i < n; i++) d[i] = (char)v;
  return dst;
}
