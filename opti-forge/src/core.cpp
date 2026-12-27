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
/*