package main

import "testing"

func TestQuotaExhaustionLeavesTaskUnassigned(t *testing.T) {
	in := sampleInput()
	in.Bots[0].Quota = 1
	in.Bots[1].Quota = 1
	out := Simulate(in)
	if out.Metrics.Unassigned == 0 {
		t.Fatal("kuota nyaris nol harus menyisakan tugas tanpa bot")
	}
}

func TestQuotaNeverGoesNegative(t *testing.T) {
	in := sampleInput()
	in.Bots[0].Quota = 60
	in.Bots[1].Quota = 40
	out := Simulate(in)
	for _, b := range out.Bots {
		if b.QuotaLeft < 0 {
			t.Fatalf("kuota %s negatif: %.2f", b.Name, b.QuotaLeft)
		}
	}
}

func TestCircularDependencyIsReported(t *testing.T) {
	in := sampleInput()
	in.Tasks = []Task{
		{ID: "a", Title: "A", Type: "backend", Complexity: 3, Priority: 3, DependsOn: "b"},
		{ID: "b", Title: "B", Type: "backend", Complexity: 3, Priority: 3, DependsOn: "a"},
	}
	out := Simulate(in)
	if out.Metrics.Unassigned != 2 {
		t.Fatalf("dependensi melingkar harus dilaporkan, dapat %+v", out.Metrics)
	}
}
