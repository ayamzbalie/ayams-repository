// Render snapshot siklus ke die, peta register, kejadian, dan Gantt.
window.SISIP_RENDER = (() => {
  const $ = (id) => document.getElementById(id);
  const fmt = (n, digits = 2) =>
    Number(n).toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });

  function tokenEl(token) {
    const el = document.createElement("div");
    el.className = "token " + (token.state || "");
    const head = token.seq === null || token.seq === undefined
      ? token.text : `#${token.seq} ${token.text}`;
    el.textContent = head;
    if (token.detail) {
      const small = document.createElement("small");
      small.textContent = token.detail;
      el.appendChild(small);
    }
    return el;
  }

  function fillSlots(id, tokens, capacity, emptyText) {
    const box = $(id);
    box.replaceChildren();
    tokens.forEach((t) => box.appendChild(tokenEl(t)));
    const empties = Math.max(0, (capacity || 0) - tokens.length);
    for (let i = 0; i < empties; i += 1) {
      const el = document.createElement("div");
      el.className = "token empty";
      el.textContent = emptyText;
      box.appendChild(el);
    }
    if (!tokens.length && !capacity) {
      const el = document.createElement("div");
      el.className = "token empty";
      el.textContent = emptyText;
      box.appendChild(el);
    }
  }

  function snapshot(snap) {
    $("cycleNow").textContent = snap.cycle;
    $("ipcNow").textContent = fmt(snap.ipc);
    $("retiredNow").textContent = snap.retired_count;
    fillSlots("fetchSlots", snap.fetch, 0, "antre fetch kosong");
    fillSlots("robSlots", snap.rob, snap.rob_capacity, "kosong");
    fillSlots("rsSlots", snap.rs, snap.rs_capacity, "kosong");
    fillSlots("execSlots", snap.exec, 0, "—");
    fillSlots("retireSlots", snap.retired_recent.slice().reverse(), 0, "belum ada yang pensiun");
    const regMap = $("regMap");
    regMap.replaceChildren();
    snap.regmap.forEach(({ arch, phys }) => {
      const span = document.createElement("span");
      if (phys === "p0") span.className = "unmapped";
      span.innerHTML = `${arch}→<b>${phys}</b>`;
      regMap.appendChild(span);
    });
    const events = $("events");
    events.replaceChildren();
    (snap.events.length ? snap.events : ["Tidak ada kejadian pada siklus ini."]).forEach((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      events.appendChild(li);
    });
    document.querySelectorAll(".g-now").forEach((el) => {
      el.style.left = `calc(${(snap.cycle / Math.max(1, Number(el.dataset.total))) * 100}% )`;
    });
  }

  function metrics(result) {
    const m = result.metrics;
    const stallTotal = Object.values(m.stalls).reduce((a, b) => a + b, 0);
    $("mCycles").textContent = m.cycles;
    $("mCyclesNote").textContent = `${m.retired} instruksi pensiun`;
    $("mIpc").textContent = fmt(m.ipc);
    $("mIpcNote").textContent = `dari lebar retire ${result.config.retire_width}`;
    $("mSpeedup").textContent = fmt(m.speedup) + "x";
    $("mSpeedupNote").textContent = `in-order ${m.baseline_cycles} siklus`;
    $("mStall").textContent = stallTotal;
    $("mStallNote").textContent =
      `ROB penuh ${m.stalls.rob_full} · RS penuh ${m.stalls.rs_full} · ` +
      `tunggu operand ${m.stalls.operand_wait} · unit sibuk ${m.stalls.unit_busy}`;
    $("mFlush").textContent = m.mispredicts;
    $("mFlushNote").textContent = `${m.flushed} instruksi spekulatif dibuang`;
  }

  function gantt(result) {
    const box = $("gantt");
    box.replaceChildren();
    const total = Math.max(1, result.metrics.cycles);
    const pct = (cycle) => `${(cycle / total) * 100}%`;
    const axis = document.createElement("div");
    axis.className = "g-axis";
    const step = total > 40 ? 10 : total > 16 ? 5 : 2;
    for (let c = 0; c <= total; c += step) {
      const span = document.createElement("span");
      span.style.left = pct(c);
      span.textContent = c;
      axis.appendChild(span);
    }
    box.appendChild(axis);
    result.trace.forEach((t) => {
      const row = document.createElement("div");
      row.className = "g-row";
      const label = document.createElement("div");
      label.className = "g-label";
      label.textContent = `#${t.seq} ${t.text}`;
      label.title = label.textContent;
      const track = document.createElement("div");
      track.className = "g-track";
      const seg = (from, to, cls) => {
        if (from === null || from === undefined) return;
        const end = to === null || to === undefined ? total : to;
        const el = document.createElement("div");
        el.className = "g-seg " + cls;
        el.style.left = pct(from);
        el.style.width = `max(3px, ${(Math.max(0.6, end - from) / total) * 100}%)`;
        track.appendChild(el);
      };
      if (t.flushed) {
        seg(t.fetch, t.dispatch ?? t.fetch + 1, "flush");
      } else {
        seg(t.fetch, t.dispatch, "fetch");
        seg(t.dispatch, t.issue, "wait");
        seg(t.issue, t.finish, "exec");
        seg(t.finish, t.retire, "done");
      }
      const now = document.createElement("div");
      now.className = "g-now";
      now.dataset.total = total;
      now.style.left = "0%";
      track.appendChild(now);
      row.append(label, track);
      box.appendChild(row);
    });
  }

  return { snapshot, metrics, gantt, fmt };
})();
