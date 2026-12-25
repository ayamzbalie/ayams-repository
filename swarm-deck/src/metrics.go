package main

import "math"

// summarize menghitung ringkasan per bot dan metrik keseluruhan.
func summarize(states []*botState, segments []Segment, in Input, completed, unassigned, retries int) ([]BotSummary, Metrics) {
	makespan := 0.0
	for _, s := range segments {
		if s.End > makespan {
			makespan = s.End
		}
	}
	summaries := make([]BotSummary, 0, len(states))
	m := Metrics{Makespan: round2(makespan), Completed: completed, Unassigned: unassigned, Retries: retries}
	utilSum, online := 0.0, 0
	busiest := -1.0
	for _, st := range states {
		util := 0.0
		if makespan > 0 {
			util = st.busy / makespan
		}
		used := st.bot.Quota - st.quotaLeft
		summaries = append(summaries, BotSummary{
			BotID: st.bot.ID, Name: st.bot.Name, Tier: st.bot.Tier,
			TasksDone: st.done, BusyMinutes: round2(st.busy),
			Utilization: round2(util), QuotaUsed: round2(used),
			QuotaLeft: round2(math.Max(st.quotaLeft, 0)), Cost: round2(st.cost),
		})
		m.TotalCost += st.cost
		m.QuotaUsed += used
		if st.bot.Online {
			online++
			utilSum += util
		}
		if st.busy > busiest {
			busiest, m.Bottleneck = st.busy, st.bot.Name
		}
	}
	if online > 0 {
		m.AvgUtil = round2(utilSum / float64(online))
	}
	m.TotalCost, m.QuotaUsed = round2(m.TotalCost), round2(m.QuotaUsed)

	// Perbandingan: berapa lama bila semua tugas dikerjakan satu bot
	// seimbang sendirian, tanpa paralelisme.
	solo := 0.0
	reference := Bot{Tier: "seimbang", Speed: 1}
	for _, t := range in.Tasks {
		d, _ := estimate(reference, t)
		solo += d
	}
	if makespan > 0 {
		m.ParallelGain = round2(solo / makespan)
	}

	// Skor efisiensi: selesai semua, utilisasi merata, sedikit retry.
	score := 100.0
	if len(in.Tasks) > 0 {
		score -= float64(unassigned) / float64(len(in.Tasks)) * 55
	}
	score -= math.Abs(m.AvgUtil-0.75) * 30
	score -= float64(retries) * 4
	if score < 0 {
		score = 0
	}
	m.Efficiency = round2(score)
	return summaries, m
}
