// RNG deterministik mulberry32: seed yang sama selalu menghasilkan
// karakter yang sama, di mesin mana pun.

export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }

  // Jitter simetris di sekitar nol, misalnya jitter(1) -> -1, 0, atau 1.
  jitter(amount: number): number {
    return this.int(-amount, amount);
  }
}

// Ubah teks bebas menjadi seed angka supaya seed bisa berupa kata.
export function seedFromText(text: string): number {
  const trimmed = text.trim();
  if (/^-?\d+$/.test(trimmed)) return Math.abs(parseInt(trimmed, 10)) % 2147483647;
  let hash = 2166136261;
  for (let i = 0; i < trimmed.length; i++) {
    hash ^= trimmed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 2147483647;
}
