package main

// Bot adalah satu anggota armada coding agent yang bisa menerima tugas.
type Bot struct {
	ID     string  `json:"id"`
	Name   string  `json:"name"`
	Tier   string  `json:"tier"`  // cepat | seimbang | kuat
	Speed  float64 `json:"speed"` // pengali kecepatan kerja
	Quota  float64 `json:"quota"` // sisa kuota langganan (unit)
	Cost   float64 `json:"cost"`  // biaya per unit kuota
	Online bool    `json:"online"`
}

// Task adalah satu pekerjaan yang harus dijadwalkan ke armada.
type Task struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	Type       string `json:"type"`       // frontend | backend | test | docs | refactor | debug
	Complexity int    `json:"complexity"` // 1..10
	Priority   int    `json:"priority"`   // 1..5, makin besar makin dulu
	DependsOn  string `json:"dependsOn"`  // id tugas lain, boleh kosong
}

// Input adalah seluruh konfigurasi satu kali simulasi.
type Input struct {
	Bots        []Bot   `json:"bots"`
	Tasks       []Task  `json:"tasks"`
	Strategy    string  `json:"strategy"` // seimbang | tercepat | termurah | kualitas
	Seed        int64   `json:"seed"`
	FailureRate float64 `json:"failureRate"` // 0..0.6
}

// Segment adalah satu percobaan pengerjaan tugas oleh satu bot.
type Segment struct {
	TaskID  string  `json:"taskId"`
	Title   string  `json:"title"`
	Type    string  `json:"type"`
	BotID   string  `json:"botId"`
	BotName string  `json:"botName"`
	Start   float64 `json:"start"` // menit simulasi
	End     float64 `json:"end"`
	Quota   float64 `json:"quota"`
	Cost    float64 `json:"cost"`
	Attempt int     `json:"attempt"`
	Status  string  `json:"status"` // selesai | gagal | tanpa-bot
}

// BotSummary merangkum beban satu bot setelah simulasi.
type BotSummary struct {
	BotID       string  `json:"botId"`
	Name        string  `json:"name"`
	Tier        string  `json:"tier"`
	TasksDone   int     `json:"tasksDone"`
	BusyMinutes float64 `json:"busyMinutes"`
	Utilization float64 `json:"utilization"` // 0..1 terhadap makespan
	QuotaUsed   float64 `json:"quotaUsed"`
	QuotaLeft   float64 `json:"quotaLeft"`
	Cost        float64 `json:"cost"`
}

// Metrics adalah ringkasan hasil simulasi.
type Metrics struct {
	Makespan     float64 `json:"makespan"`
	TotalCost    float64 `json:"totalCost"`
	QuotaUsed    float64 `json:"quotaUsed"`
	Completed    int     `json:"completed"`
	Unassigned   int     `json:"unassigned"`
	Retries      int     `json:"retries"`
	AvgUtil      float64 `json:"avgUtil"`
	Efficiency   float64 `json:"efficiency"` // skor 0..100
	Bottleneck   string  `json:"bottleneck"`
	ParallelGain float64 `json:"parallelGain"` // makespan armada vs satu bot
}

// Output adalah hasil lengkap yang dikembalikan ke antarmuka.
type Output struct {
	Segments []Segment    `json:"segments"`
	Bots     []BotSummary `json:"bots"`
	Metrics  Metrics      `json:"metrics"`
	Events   []string     `json:"events"`
}
