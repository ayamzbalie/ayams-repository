package main

import "testing"

func TestFailoverRetriesOnAnotherBot(t *testing.T) {
	in := sampleInput()
	in.FailureRate = 0.6
	found := false
	for seed := int64(1); seed <= 40 && !found; seed++ {
		in.Seed = seed
		out := Simulate(in)
		for _, s := range out.Segments {
			if s.Status == "gagal" {
				found = true
				if out.Metrics.Retries == 0 {
					t.Fatal("segmen gagal harus tercatat sebagai retry")
				}
			}
		}
	}
	if !found {
		t.Fatal("dengan failure rate 0.6 seharusnya ada kegagalan pada salah satu seed")
	}
}

func TestNoFailureWhenRateZero(t *testing.T) {
	out := Simulate(sampleInput())
	if out.Metrics.Retries != 0 {
		t.Fatal("failure rate nol tidak boleh menghasilkan retry")
	}
}

func TestMetricsEfficiencyBounded(t *testing.T) {
	out := Simulate(sampleInput())
	if out.Metrics.Efficiency < 0 || out.Metrics.Efficiency > 100 {
		t.Fatalf("efisiensi di luar 0..100: %.2f", out.Metrics.Efficiency)
	}
	if out.Metrics.ParallelGain <= 0 {
		t.Fatal("parallel gain harus positif")
	}
}
