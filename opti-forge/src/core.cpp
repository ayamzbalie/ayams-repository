/*
// OptiForge core: exact vs heuristic solvers for combinatorial problems.
// Freestanding C++ (no libc / STL) compiled to WebAssembly with clang.
// JavaScript only renders; every instance, solver and statistic lives here.

typedef unsigned int u32;
typedef int i32;

namespace {

constexpr int kMaxItems = 24;
constexpr int kMaxCap = 240;
constexpr int kMaxCities = 12;
constexpr int kMaxAssign = 8;
constexpr int kBins = 10;
constexpr int kInf = 1 << 28;

// Deterministic xorshift32: same seed, same instance, on every machine.
class Rng {
 public:
  explicit Rng(u32 seed) : state_(seed ? seed * 2654435761u + 1u : 0x9e3779b9u) {}
  u32 next() {
    u32 x = state_;
    x ^= x << 13; x ^= x >> 17; x ^= x << 5;
    state_ = x;
    return x;
  }
  int range(int lo, int hi) {  // inclusive
    return lo + static_cast<int>(next() % static_cast<u32>(hi - lo + 1));
  }
 private:
  u32 state_;
};

template <typename T>
T clamp(T v, T lo, T hi) { return v < lo ? lo : (v > hi ? hi : v); }

int isqrt(int v) {
  int r = 0;
  while ((r + 1) * (r + 1) <= v) ++r;
  return r;
}

// Shared result buffers, read by the UI through the exported pointers.
// stats: [0]=exact [1]=heuristic [2]=exact aux [3]=heuristic aux
//        [4]=work units [5]=n [6]=parameter [7]=gap x100 (percent)
int g_stats[24];
int g_weights[kMaxItems];
int g_values[kMaxItems];
int g_chosen_exact[kMaxItems];
int g_chosen_greedy[kMaxItems];
int g_px[kMaxCities];
int g_py[kMaxCities];
int g_tour_exact[kMaxCities];
int g_tour_heur[kMaxCities];
int g_cost[kMaxAssign * kMaxAssign];
int g_assign_exact[kMaxAssign];
int g_assign_greedy[kMaxAssign];
int g_bins[kBins];

void set_stats(int exact, int heur, int exact_aux, int heur_aux,
               int work, int n, int param) {
  g_stats[0] = exact; g_stats[1] = heur;
  g_stats[2] = exact_aux; g_stats[3] = heur_aux;
  g_stats[4] = work; g_stats[5] = n; g_stats[6] = param;
  int base = exact > 0 ? exact : 1;
  int diff = exact >= heur ? exact - heur : heur - exact;
  g_stats[7] = diff * 10000 / base;  // gap percent x100
}

}  // namespace
/*namespace {

// 0/1 knapsack, exact by dynamic programming over capacity.
class Knapsack {
 public:
  void generate(u32 seed, int n) {
    Rng rng(seed ^ 0x4b4e4150u);
    n_ = n;
    for (int i = 0; i < n_; ++i) {
      g_weights[i] = rng.range(3, 30);
      // Value loosely tracks weight, with enough noise to trap greedy.
      g_values[i] = clamp(g_weights[i] * rng.range(60, 170) / 100 + rng.range(0, 12), 1, 99);
      g_chosen_exact[i] = 0;
      g_chosen_greedy[i] = 0;
    }
  }

  int solve_exact(int cap, int* weight_out, int* cells_out) {
    static int dp[kMaxItems + 1][kMaxCap + 1];
    for (int c = 0; c <= cap; ++c) dp[0][c] = 0;
    for (int i = 1; i <= n_; ++i) {
      for (int c = 0; c <= cap; ++c) {
        int best = dp[i - 1][c];
        int w = g_weights[i - 1];
        if (w <= c) {
          int take = dp[i - 1][c - w] + g_values[i - 1];
          if (take > best) best = take;
        }
        dp[i][c] = best;
      }
    }
    int c = cap, weight = 0;
    for (int i = n_; i >= 1; --i) {
      if (dp[i][c] != dp[i - 1][c]) {
        g_chosen_exact[i - 1] = 1;
        c -= g_weights[i - 1];
        weight += g_weights[i - 1];
      }
    }
    *weight_out = weight;
    *cells_out = n_ * (cap + 1);
    return dp[n_][cap];
  }

 private:
  int n_ = 0;
};

}  // namespace
/*namespace {

// Greedy by value/weight ratio: fast, plausible, and sometimes wrong.
int knapsack_greedy(int n, int cap, int* weight_out) {
  int order[kMaxItems];
  for (int i = 0; i < n; ++i) { order[i] = i; g_chosen_greedy[i] = 0; }
  for (int i = 0; i < n; ++i)
    for (int j = i + 1; j < n; ++j)
      if (g_values[order[j]] * g_weights[order[i]] >
          g_values[order[i]] * g_weights[order[j]]) {
        int t = order[i]; order[i] = order[j]; order[j] = t;
      }
  int room = cap, value = 0, weight = 0;
  for (int k = 0; k < n; ++k) {
    int i = order[k];
    if (g_weights[i] <= room) {
      g_chosen_greedy[i] = 1;
      room -= g_weights[i]; weight += g_weights[i]; value += g_values[i];
    }
  }
  *weight_out = weight;
  return value;
}

}  // namespace

extern "C" {

int* opti_stats() { return g_stats; }
int* opti_weights() { return g_weights; }
int* opti_values() { return g_values; }
int* opti_chosen_exact() { return g_chosen_exact; }
int* opti_chosen_greedy() { return g_chosen_greedy; }
int* opti_px() { return g_px; }
int* opti_py() { return g_py; }
int* opti_tour_exact() { return g_tour_exact; }
int* opti_tour_heur() { return g_tour_heur; }
int* opti_cost() { return g_cost; }
int* opti_assign_exact() { return g_assign_exact; }
int* opti_assign_greedy() { return g_assign_greedy; }
int* opti_bins() { return g_bins; }

void solve_knapsack(int seed, int n, int cap) {
  n = clamp(n, 4, kMaxItems);
  cap = clamp(cap, 10, kMaxCap);
  Knapsack ks;
  ks.generate(static_cast<u32>(seed), n);
  int ew = 0, cells = 0, gw = 0;
  int exact = ks.solve_exact(cap, &ew, &cells);
  int greedy = knapsack_greedy(n, cap, &gw);
  set_stats(exact, greedy, ew, gw, cells, n, cap);
}

// Run many seeded instances and histogram the greedy optimality gap.
void sweep_knapsack(int seed, int trials, int n, int cap) {
  trials = clamp(trials, 10, 2000);
  n = clamp(n, 4, kMaxItems);
  cap = clamp(cap, 10, kMaxCap);
  for (int b = 0; b < kBins; ++b) g_bins[b] = 0;
  long total_gap = 0;
  int max_gap = 0, zero = 0;
  for (int t = 0; t < trials; ++t) {
    Knapsack ks;
    ks.generate(static_cast<u32>(seed + t * 7919), n);
    int ew = 0, cells = 0, gw = 0;
    int exact = ks.solve_exact(cap, &ew, &cells);
    int greedy = knapsack_greedy(n, cap, &gw);
    int gap = exact > 0 ? (exact - greedy) * 10000 / exact : 0;  // % x100
    total_gap += gap;
    if (gap > max_gap) max_gap = gap;
    if (gap == 0) ++zero;
    int bin = clamp(gap / 200, 0, kBins - 1);  // 2% per bin, last = 18%+
    g_bins[bin]++;
  }
  g_stats[0] = trials;
  g_stats[1] = static_cast<int>(total_gap / trials);
  g_stats[2] = max_gap;
  g_stats[3] = zero;
  g_stats[4] = trials * n * (cap + 1);
  g_stats[5] = n;
  g_stats[6] = cap;
  g_stats[7] = 0;
}

}  // extern "C"
/*namespace {

int dist_city(int a, int b) {
  int dx = g_px[a] - g_px[b];
  int dy = g_py[a] - g_py[b];
  return isqrt(dx * dx + dy * dy);
}

int tour_length(const int* tour, int n) {
  int total = 0;
  for (int i = 0; i < n; ++i) total += dist_city(tour[i], tour[(i + 1) % n]);
  return total;
}

// Held-Karp: DP over subsets, O(n^2 2^n). Exact, and visibly exponential.
int tsp_exact(int n, int* states_out) {
  static int dp[1 << kMaxCities][kMaxCities];
  static signed char parent[1 << kMaxCities][kMaxCities];
  int subsets = 1 << n;
  for (int s = 0; s < subsets; ++s)
    for (int j = 0; j < n; ++j) { dp[s][j] = kInf; parent[s][j] = -1; }
  dp[1][0] = 0;
  int states = 0;
  for (int s = 1; s < subsets; ++s) {
    if (!(s & 1)) continue;
    for (int j = 1; j < n; ++j) {
      if (!(s & (1 << j))) continue;
      int prev = s ^ (1 << j);
      for (int k = 0; k < n; ++k) {
        if (!(prev & (1 << k)) || dp[prev][k] >= kInf) continue;
        ++states;
        int cand = dp[prev][k] + dist_city(k, j);
        if (cand < dp[s][j]) { dp[s][j] = cand; parent[s][j] = static_cast<signed char>(k); }
      }
    }
  }
  int full = subsets - 1, last = -1, best = kInf;
  for (int j = 1; j < n; ++j) {
    int cand = dp[full][j] + dist_city(j, 0);
    if (cand < best) { best = cand; last = j; }
  }
  int s = full, cur = last;
  for (int i = n - 1; i >= 1; --i) {
    g_tour_exact[i] = cur;
    int p = parent[s][cur];
    s ^= (1 << cur);
    cur = p;
  }
  g_tour_exact[0] = 0;
  *states_out = states;
  return best;
}

}  // namespace
/*namespace {

// Nearest neighbor, then 2-opt until no crossing can be undone.
int tsp_heuristic(int n) {
  bool used[kMaxCities] = {};
  g_tour_heur[0] = 0;
  used[0] = true;
  for (int i = 1; i < n; ++i) {
    int from = g_tour_heur[i - 1], best = -1, best_d = kInf;
    for (int j = 0; j < n; ++j) {
      if (used[j]) continue;
      int d = dist_city(from, j);
      if (d < best_d) { best_d = d; best = j; }
    }
    g_tour_heur[i] = best;
    used[best] = true;
  }
  bool improved = true;
  while (improved) {
    improved = false;
    for (int i = 1; i < n - 1 && !improved; ++i) {
      for (int j = i + 1; j < n; ++j) {
        int a = g_tour_heur[i - 1], b = g_tour_heur[i];
        int c = g_tour_heur[j], d = g_tour_heur[(j + 1) % n];
        int before = dist_city(a, b) + dist_city(c, d);
        int after = dist_city(a, c) + dist_city(b, d);
        if (after < before) {
          for (int lo = i, hi = j; lo < hi; ++lo, --hi) {
            int t = g_tour_heur[lo]; g_tour_heur[lo] = g_tour_heur[hi]; g_tour_heur[hi] = t;
          }
          improved = true;
          break;
        }
      }
    }
  }
  return tour_length(g_tour_heur, n);
}

}  // namespace

extern "C" void solve_tsp(int seed, int n) {
  n = clamp(n, 4, kMaxCities);
  Rng rng(static_cast<u32>(seed) ^ 0x54535021u);
  for (int i = 0; i < n; ++i) {
    g_px[i] = rng.range(4, 96);
    g_py[i] = rng.range(4, 96);
  }
  int states = 0;
  int exact = tsp_exact(n, &states);
  int heur = tsp_heuristic(n);
  set_stats(exact, heur, tour_length(g_tour_exact, n), heur, states, n, 0);
}
/*namespace {

// Assignment: give every worker one distinct job at minimum total cost.
// Exact branch-and-bound; the lower bound is the sum of row minima left.
struct AssignSearch {
  int n;
  int best;
  int nodes;
  int suffix_min[kMaxAssign + 1];
  int current[kMaxAssign];
  bool used[kMaxAssign];

  void dfs(int row, int cost) {
    ++nodes;
    if (cost + suffix_min[row] >= best) return;  // prune
    if (row == n) {
      best = cost;
      for (int i = 0; i < n; ++i) g_assign_exact[i] = current[i];
      return;
    }
    // Try cheapest jobs first so a strong incumbent prunes early.
    int order[kMaxAssign];
    for (int j = 0; j < n; ++j) order[j] = j;
    for (int a = 0; a < n; ++a)
      for (int b = a + 1; b < n; ++b)
        if (g_cost[row * n + order[b]] < g_cost[row * n + order[a]]) {
          int t = order[a]; order[a] = order[b]; order[b] = t;
        }
    for (int k = 0; k < n; ++k) {
      int j = order[k];
      if (used[j]) continue;
      used[j] = true;
      current[row] = j;
      dfs(row + 1, cost + g_cost[row * n + j]);
      used[j] = false;
    }
  }
};

int assign_exact(int n, int* nodes_out) {
  AssignSearch s;
  s.n = n; s.best = kInf; s.nodes = 0;
  s.suffix_min[n] = 0;
  for (int i = n - 1; i >= 0; --i) {
    int m = kInf;
    for (int j = 0; j < n; ++j) if (g_cost[i * n + j] < m) m = g_cost[i * n + j];
    s.suffix_min[i] = s.suffix_min[i + 1] + m;
    s.used[i] = false;
  }
  s.dfs(0, 0);
  *nodes_out = s.nodes;
  return s.best;
}

}  // namespace
/*namespace {

// Greedy: each worker in turn grabs the cheapest job still free.
int assign_greedy(int n) {
  bool used[kMaxAssign] = {};
  int total = 0;
  for (int i = 0; i < n; ++i) {
    int best = -1, best_c = kInf;
    for (int j = 0; j < n; ++j) {
      if (used[j]) continue;
      int c = g_cost[i * n + j];
      if (c < best_c) { best_c = c; best = j; }
    }
    g_assign_greedy[i] = best;
    used[best] = true;
    total += best_c;
  }
  return total;
}

}  // namespace

extern "C" void solve_assign(int seed, int n) {
  n = clamp(n, 3, kMaxAssign);
  Rng rng(static_cast<u32>(seed) ^ 0x41535347u);
  // Each worker is cheap at a specialty, pricey elsewhere: greedy bait.
  for (int i = 0; i < n; ++i) {
    int specialty = rng.range(0, n - 1);
    for (int j = 0; j < n; ++j) {
      int base = (j == specialty) ? rng.range(2, 14) : rng.range(18, 80);
      g_cost[i * n + j] = base;
    }
  }
  int nodes = 0;
  int exact = assign_exact(n, &nodes);
  int greedy = assign_greedy(n);
  set_stats(exact, greedy, exact, greedy, nodes, n, 0);
}
