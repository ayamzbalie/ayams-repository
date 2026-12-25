package main

import (
	"hash/fnv"
	"sort"
	"strconv"
)

// botState adalah keadaan berjalan satu bot selama penjadwalan.
type botState struct {
	bot       Bot
	available float64 // menit ketika bot bebas lagi
	quotaLeft float64
	busy      float64
	done      int
	cost      float64
}

// fails menentukan secara deterministik apakah percobaan ini gagal,
// berdasarkan seed, tugas, dan nomor percobaan.
func fails(seed int64, taskID string, attempt int, rate float64) bool {
	if rate <= 0 || attempt >= 3 {
		return false
	}
	h := fnv.New64a()
	h.Write([]byte(strconv.FormatInt(seed, 10) + "|" + taskID + "|" + strconv.Itoa(attempt)))
	return float64(h.Sum64()%1000)/1000 < rate
}

// Simulate menjadwalkan semua tugas ke armada dan mengembalikan hasilnya.
// Tugas dipilih berdasarkan prioritas, menghormati dependensi, kuota tiap
// bot, dan strategi yang dipilih. Percobaan yang gagal dialihkan ke bot
// lain (failover) sampai berhasil atau kehabisan bot yang mampu.
func Simulate(in Input) Output {
	states := make([]*botState, 0, len(in.Bots))
	for _, b := range in.Bots {
		states = append(states, &botState{bot: b, quotaLeft: b.Quota})
	}

	pending := append([]Task(nil), in.Tasks...)
	finishedAt := map[string]float64{}
	segments := []Segment{}
	events := []string{}
	retries, completed, unassigned := 0, 0, 0

	for len(pending) > 0 {
		// Pilih tugas siap berikutnya: dependensinya sudah selesai,
		// prioritas tertinggi, lalu kompleksitas terbesar.
		sort.SliceStable(pending, func(i, j int) bool {
			if pending[i].Priority != pending[j].Priority {
				return pending[i].Priority > pending[j].Priority
			}
			return pending[i].Complexity > pending[j].Complexity
		})
		idx := -1
		for i, t := range pending {
			if t.DependsOn == "" {
				idx = i
				break
			}
			if _, ok := finishedAt[t.DependsOn]; ok {
				idx = i
				break
			}
		}
		if idx < 0 {
			// Sisa tugas terjebak dependensi melingkar atau hilang.
			for _, t := range pending {
				segments = append(segments, Segment{TaskID: t.ID, Title: t.Title, Type: t.Type, Status: "tanpa-bot"})
				events = append(events, sprintf("%s tidak bisa dijadwalkan: dependensinya tidak pernah selesai.", t.Title))
				unassigned++
			}
			break
		}
		task := pending[idx]
		pending = append(pending[:idx], pending[idx+1:]...)
		readyAt := finishedAt[task.DependsOn]

		done := false
		exclude := map[string]bool{}
		for attempt := 1; attempt <= 3 && !done; attempt++ {
			best, bestScore, bestStart, bestDur, bestQuota := -1, 1e18, 0.0, 0.0, 0.0
			for i, st := range states {
				if !st.bot.Online || exclude[st.bot.ID] {
					continue
				}
				dur, quota := estimate(st.bot, task)
				if quota > st.quotaLeft {
					continue
				}
				start := st.available
				if readyAt > start {
					start = readyAt
				}
				score := candidateScore(in.Strategy, start+dur, quota*st.bot.Cost,
					skill(st.bot.Tier, task.Type), st.busy)
				if score < bestScore {
					best, bestScore, bestStart, bestDur, bestQuota = i, score, start, dur, quota
				}
			}
			if best < 0 {
				break
			}
			st := states[best]
			cost := round2(bestQuota * st.bot.Cost)
			if fails(in.Seed, task.ID, attempt, in.FailureRate) {
				// Percobaan gagal membakar separuh durasi dan kuota,
				// lalu tugas dialihkan ke bot lain.
				end := round2(bestStart + bestDur*0.5)
				segments = append(segments, Segment{
					TaskID: task.ID, Title: task.Title, Type: task.Type,
					BotID: st.bot.ID, BotName: st.bot.Name,
					Start: round2(bestStart), End: end,
					Quota: round2(bestQuota * 0.5), Cost: round2(cost * 0.5),
					Attempt: attempt, Status: "gagal",
				})
				st.available, st.busy = end, st.busy+(end-bestStart)
				st.quotaLeft -= bestQuota * 0.5
				st.cost += cost * 0.5
				exclude[st.bot.ID] = true
				retries++
				events = append(events, sprintf("%s gagal di %s pada menit %.0f, dialihkan ke bot lain.", task.Title, st.bot.Name, end))
				continue
			}
			end := round2(bestStart + bestDur)
			segments = append(segments, Segment{
				TaskID: task.ID, Title: task.Title, Type: task.Type,
				BotID: st.bot.ID, BotName: st.bot.Name,
				Start: round2(bestStart), End: end,
				Quota: bestQuota, Cost: cost, Attempt: attempt, Status: "selesai",
			})
			st.available, st.busy = end, st.busy+bestDur
			st.quotaLeft -= bestQuota
			st.cost += cost
			st.done++
			finishedAt[task.ID] = end
			completed++
			done = true
			events = append(events, sprintf("%s selesai oleh %s (menit %.0f-%.0f).", task.Title, st.bot.Name, bestStart, end))
		}
		if !done {
			segments = append(segments, Segment{TaskID: task.ID, Title: task.Title, Type: task.Type, Status: "tanpa-bot"})
			events = append(events, sprintf("%s tidak terassign: tidak ada bot online dengan kuota cukup.", task.Title))
			unassigned++
			finishedAt[task.ID] = readyAt // agar dependan tidak ikut terjebak
		}
	}

	sort.SliceStable(segments, func(i, j int) bool { return segments[i].Start < segments[j].Start })
	out := Output{Segments: segments, Events: events}
	out.Bots, out.Metrics = summarize(states, segments, in, completed, unassigned, retries)
	return out
}
