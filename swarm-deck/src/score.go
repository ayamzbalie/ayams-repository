package main

import "math"

// skill adalah kecocokan tier bot terhadap jenis tugas (0..1).
// Bot kuat unggul di tugas berat, bot cepat unggul di tugas ringan.
func skill(tier, taskType string) float64 {
	table := map[string]map[string]float64{
		"cepat":    {"frontend": .82, "backend": .62, "test": .9, "docs": .95, "refactor": .58, "debug": .55},
		"seimbang": {"frontend": .88, "backend": .85, "test": .86, "docs": .84, "refactor": .82, "debug": .8},
		"kuat":     {"frontend": .9, "backend": .97, "test": .88, "docs": .78, "refactor": .96, "debug": .97},
	}
	if row, ok := table[tier]; ok {
		if v, ok := row[taskType]; ok {
			return v
		}
	}
	return 0.75
}

// tierQuotaFactor: bot yang lebih kuat membakar kuota lebih banyak per tugas.
func tierQuotaFactor(tier string) float64 {
	switch tier {
	case "cepat":
		return 0.7
	case "kuat":
		return 1.6
	default:
		return 1.0
	}
}

// estimate menghitung durasi (menit) dan kuota untuk pasangan bot-tugas.
func estimate(bot Bot, task Task) (duration, quota float64) {
	speed := bot.Speed
	if speed <= 0 {
		speed = 1
	}
	sk := skill(bot.Tier, task.Type)
	duration = float64(task.Complexity) * 14 / speed / (0.55 + 0.45*sk)
	quota = float64(task.Complexity) * 9 * tierQuotaFactor(bot.Tier) / (0.7 + 0.3*sk)
	return round2(duration), round2(quota)
}

// weights adalah bobot strategi: waktu selesai, biaya, kualitas, keseimbangan beban.
func weights(strategy string) (wTime, wCost, wQuality, wBalance float64) {
	switch strategy {
	case "tercepat":
		return 1.0, 0.08, 0.15, 0.1
	case "termurah":
		return 0.25, 1.0, 0.1, 0.15
	case "kualitas":
		return 0.3, 0.12, 1.0, 0.1
	default: // seimbang
		return 0.65, 0.35, 0.45, 0.3
	}
}

// candidateScore menilai satu bot untuk satu tugas; makin kecil makin baik.
func candidateScore(strategy string, finish, cost, sk, load float64) float64 {
	wTime, wCost, wQuality, wBalance := weights(strategy)
	return wTime*finish/60 + wCost*cost/40 - wQuality*sk*2 + wBalance*load/60
}

func round2(v float64) float64 { return math.Round(v*100) / 100 }
