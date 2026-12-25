package main

import "testing"

func sampleInput() Input {
	return Input{
		Bots: []Bot{
			{ID: "b1", Name: "Alpha", Tier: "kuat", Speed: 1, Quota: 500, Cost: 2, Online: true},
			{ID: "b2", Name: "Beta", Tier: "cepat", Speed: 1.4, Quota: 500, Cost: 1, Online: true},
		},
		Tasks: []Task{
			{ID: "t1", Title: "API", Type: "backend", Complexity: 6, Priority: 5},
			{ID: "t2", Title: "UI", Type: "frontend", Complexity: 4, Priority: 4, DependsOn: "t1"},
			{ID: "t3", Title: "Docs", Type: "docs", Complexity: 2, Priority: 2},
		},
		Strategy: "seimbang",
		Seed:     7,
	}
}

func TestSimulateCompletesAllTasks(t *testing.T) {
	out := Simulate(sampleInput())
	if out.Metrics.Completed != 3 || out.Metrics.Unassigned != 0 {
		t.Fatalf("semua tugas harus selesai, dapat %+v", out.Metrics)
	}
	if out.Metrics.Makespan <= 0 || out.Metrics.TotalCost <= 0 {
		t.Fatal("makespan dan biaya harus positif")
	}
}

func TestDependencyStartsAfterPredecessor(t *testing.T) {
	out := Simulate(sampleInput())
	var apiEnd, uiStart float64
	for _, s := range out.Segments {
		if s.TaskID == "t1" {
			apiEnd = s.End
		}
		if s.TaskID == "t2" {
			uiStart = s.Start
		}
	}
	if uiStart < apiEnd {
		t.Fatalf("UI mulai %.1f sebelum API selesai %.1f", uiStart, apiEnd)
	}
}

func TestOfflineBotGetsNoWork(t *testing.T) {
	in := sampleInput()
	in.Bots[0].Online = false
	out := Simulate(in)
	for _, s := range out.Segments {
		if s.BotID == "b1" {
			t.Fatal("bot offline tidak boleh menerima tugas")
		}
	}
}

func TestDeterministicForSameSeed(t *testing.T) {
	in := sampleInput()
	in.FailureRate = 0.5
	a, b := Simulate(in), Simulate(in)
	if len(a.Segments) != len(b.Segments) || a.Metrics != b.Metrics {
		t.Fatal("seed sama harus menghasilkan hasil sama")
	}
}
