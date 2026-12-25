package main

import "testing"

func TestSkillPrefersStrongBotForDebug(t *testing.T) {
	if skill("kuat", "debug") <= skill("cepat", "debug") {
		t.Fatal("bot kuat seharusnya lebih cocok untuk debug")
	}
	if skill("cepat", "docs") <= skill("kuat", "docs") {
		t.Fatal("bot cepat seharusnya lebih cocok untuk docs")
	}
}

func TestEstimateScalesWithComplexityAndSpeed(t *testing.T) {
	bot := Bot{Tier: "seimbang", Speed: 1}
	d1, q1 := estimate(bot, Task{Type: "backend", Complexity: 2})
	d2, q2 := estimate(bot, Task{Type: "backend", Complexity: 8})
	if d2 <= d1 || q2 <= q1 {
		t.Fatal("tugas lebih kompleks harus lebih lama dan boros kuota")
	}
	fast := Bot{Tier: "seimbang", Speed: 2}
	dFast, _ := estimate(fast, Task{Type: "backend", Complexity: 8})
	if dFast >= d2 {
		t.Fatal("bot lebih cepat harus menyelesaikan lebih singkat")
	}
}

func TestStrategyWeightsDiffer(t *testing.T) {
	_, costCheap, _, _ := weights("termurah")
	_, costFast, _, _ := weights("tercepat")
	if costCheap <= costFast {
		t.Fatal("strategi termurah harus menimbang biaya lebih berat")
	}
}
