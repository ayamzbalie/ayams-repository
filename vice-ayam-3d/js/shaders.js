// ============================================================
// VICE AYAM 3D — shaders.js
// Sky dome GLSL (gradien pagi/siang cerah hangat, sunset oranye-cokelat,
// malam berbintang + matahari & bulan bergerak) dan ocean GLSL
// (vertex waves, specular matahari, foam dekat pantai).
// createSky()  -> { mesh, update(hour, t), sunDir, sunColor,
//                   ambient, nightFactor }
// createOcean(size) -> { mesh, update(t, sunDir, nightFactor),
//                        waveHeight(x, z, t) }
// ============================================================
import * as THREE from 'three';

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// ------------------------------------------------------------
// Palet langit per jam: [jam, warna atas, warna horizon, warna bawah]
// Kota Amerika klasik: siang biru cerah hangat, sunset oranye-cokelat,
// malam biru tua. Tanpa ungu-pink / neon.
// ------------------------------------------------------------
const SKY_KEYS = [
  // jam,   top,        horizon,    bottom
  [0.0,  '#0d2b33', '#173f4a', '#081c22'], // tengah malam tinta teal
  [4.5,  '#102f3a', '#1d4a56', '#081c22'], // dini hari
  [5.8,  '#33566b', '#e08a6d', '#17363f'], // fajar karang pudar
  [6.6,  '#6fa8bc', '#f2c078', '#2a4a52'], // matahari terbit hangat
  [8.0,  '#63aec9', '#e9f2e4', '#5e8f96'], // pagi: langit pucat ke krem
  [12.0, '#4f9ec4', '#eef3e2', '#4d8296'], // siang biru pudar, horizon krem
  [16.0, '#5ea6c2', '#f4e3b8', '#4d8296'], // sore menghangat
  [17.5, '#5e8fa8', '#f0a35e', '#33565f'], // jam emas
  [18.7, '#33566b', '#e06a3a', '#17363f'], // matahari tenggelam karang
  [19.6, '#17363f', '#b5502e', '#0d2b33'], // senja akhir terakota
  [20.8, '#102f3a', '#1d4a56', '#081c22'], // malam turun
  [24.0, '#0d2b33', '#173f4a', '#081c22'], // balik ke tengah malam
].map(([hour, top, horizon, bottom]) => ({
  hour,
  top: new THREE.Color(top),
  horizon: new THREE.Color(horizon),
  bottom: new THREE.Color(bottom),
}));

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();

// Interpolasi palet langit untuk jam tertentu (0..24, siklik).
function skyPalette(hour, out) {
  const h = ((hour % 24) + 24) % 24;
  let a = SKY_KEYS[0];
  let b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (h >= SKY_KEYS[i].hour && h <= SKY_KEYS[i + 1].hour) {
      a = SKY_KEYS[i];
      b = SKY_KEYS[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.hour - a.hour);
  const t = clamp((h - a.hour) / span, 0, 1);
  out.top.lerpColors(a.top, b.top, t);
  out.horizon.lerpColors(a.horizon, b.horizon, t);
  out.bottom.lerpColors(a.bottom, b.bottom, t);
  return out;
}

// ============================================================
// SKY DOME
// ============================================================
const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // Dorong ke far plane supaya selalu di belakang segalanya.
    gl_Position.z = gl_Position.w * 0.99999;
  }
`;

const SKY_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vDir;
  uniform float uTime;
  uniform float uNight;
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uBottom;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform vec3 uSunColor;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 2; i++) {
      v += amp * noise2(p);
      p = p * 2.13 + vec2(17.3, 9.1);
      amp *= 0.5;
    }
    return v;
  }

  // Bintang: grid sferis, titik acak per sel, berkelip pelan.
  float stars(vec3 dir, float t) {
    vec2 uv = vec2(atan(dir.z, dir.x) * 57.2958, asin(clamp(dir.y, -1.0, 1.0)) * 57.2958);
    vec2 grid = uv * 1.6;
    vec2 cell = floor(grid);
    vec2 f = fract(grid);
    float rnd = hash21(cell);
    if (rnd < 0.82) return 0.0;
    vec2 center = vec2(hash21(cell + 7.1), hash21(cell + 3.7)) * 0.7 + 0.15;
    float d = length(f - center);
    float star = smoothstep(0.10, 0.0, d);
    float twinkle = 0.65 + 0.35 * sin(t * (1.5 + rnd * 3.0) + rnd * 40.0);
    return star * twinkle * smoothstep(0.82, 1.0, rnd);
  }

  void main() {
    vec3 dir = normalize(vDir);
    float elev = dir.y;

    // Gradien utama: horizon -> zenit, bawah horizon -> warna dasar.
    vec3 col;
    if (elev >= 0.0) {
      float t = pow(clamp(elev, 0.0, 1.0), 0.52);
      col = mix(uHorizon, uTop, t);
    } else {
      float t = pow(clamp(-elev * 2.2, 0.0, 1.0), 0.7);
      col = mix(uHorizon, uBottom, t);
    }

    // Pita cahaya hangat di horizon searah matahari (sunset glow).
    vec3 sunH = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + vec3(0.0001));
    vec3 dirH = normalize(vec3(dir.x, 0.0, dir.z) + vec3(0.0001));
    float azim = max(dot(dirH, sunH), 0.0);
    float band = exp(-abs(elev) * 5.5);
    float sunLow = 1.0 - clamp(abs(uSunDir.y) * 1.6, 0.0, 1.0);
    col += uSunColor * pow(azim, 3.0) * band * (0.18 + 0.55 * sunLow) * (1.0 - uNight * 0.85);

    // Awan tipis berlapis, diwarnai horizon (oranye saat sunset).
    if (elev > 0.015) {
      vec2 cuv = dir.xz / (elev + 0.18);
      float cl = fbm(cuv * 1.35 + vec2(uTime * 0.006, uTime * 0.002));
      float cloudMask = smoothstep(0.52, 0.78, cl) * smoothstep(0.015, 0.16, elev);
      vec3 cloudCol = mix(uHorizon, vec3(1.0), 0.38) * (1.0 - uNight * 0.82);
      // Tepi awan menyala kena matahari rendah.
      cloudCol += uSunColor * pow(azim, 2.0) * sunLow * 0.35;
      col = mix(col, cloudCol, cloudMask * 0.55);
    }

    // Matahari: cakram + halo lebar.
    float sunDot = dot(dir, uSunDir);
    float sunDisc = smoothstep(0.9993, 0.9997, sunDot);
    float sunGlow = pow(max(sunDot, 0.0), 90.0) * 0.55
                  + pow(max(sunDot, 0.0), 8.0) * 0.16;
    col += uSunColor * (sunGlow + sunDisc * 2.4) * (1.0 - uNight);

    // Bulan sabit + halo lembut, hanya malam.
    float moonDot = dot(dir, uMoonDir);
    float moonDisc = smoothstep(0.99955, 0.99985, moonDot);
    vec3 biteDir = normalize(uMoonDir + vec3(0.018, 0.010, 0.0));
    float bite = smoothstep(0.99955, 0.99985, dot(dir, biteDir));
    float crescent = clamp(moonDisc - bite * 0.92, 0.0, 1.0);
    float moonGlow = pow(max(moonDot, 0.0), 220.0) * 0.35
                   + pow(max(moonDot, 0.0), 18.0) * 0.05;
    col += vec3(0.88, 0.92, 1.0) * (crescent * 1.5 + moonGlow) * uNight;

    // Bintang malam, memudar dekat horizon & dekat bulan.
    float starMask = uNight * smoothstep(0.02, 0.30, elev)
                   * (1.0 - clamp(moonGlow * 2.2, 0.0, 1.0));
    if (uNight > 0.02) col += vec3(0.9, 0.94, 1.0) * stars(dir, uTime) * starMask;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSky() {
  const uniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uTop: { value: new THREE.Color('#8fc7d4') },
    uHorizon: { value: new THREE.Color('#f4ecd8') },
    uBottom: { value: new THREE.Color('#6d9a9e') },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
    uSunColor: { value: new THREE.Color('#ffd9a0') },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1800, 20, 10), material);
  mesh.name = 'sky-dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;

  const palette = {
    top: new THREE.Color(),
    horizon: new THREE.Color(),
    bottom: new THREE.Color(),
  };
  const moonDir = new THREE.Vector3();

  const sky = {
    mesh,
    sunDir: new THREE.Vector3(0, 1, 0),
    sunColor: new THREE.Color('#ffd9a0'),
    ambient: 1,
    nightFactor: 0,

    // hour: jam dunia 0..24, t: detik berjalan (untuk bintang/awan).
    update(hour, t) {
      const h = ((hour % 24) + 24) % 24;
      // Lintasan matahari: terbit timur (6.0), puncak siang (12.0),
      // tenggelam barat (18.0), miring ke selatan di siang hari.
      const theta = ((h - 6) / 24) * Math.PI * 2;
      sky.sunDir.set(
        Math.cos(theta),
        Math.sin(theta),
        0.38 * Math.sin(theta),
      ).normalize();

      // Bulan kira-kira berlawanan matahari, sedikit bergeser.
      moonDir.copy(sky.sunDir).multiplyScalar(-1);
      moonDir.z = -moonDir.z + 0.15;
      moonDir.normalize();

      const elev = sky.sunDir.y;
      sky.nightFactor = 1 - smoothstep(-0.14, 0.10, elev);
      sky.ambient = clamp(0.16 + 0.84 * smoothstep(-0.18, 0.42, elev), 0.16, 1);

      // Warna cahaya matahari: oranye membara saat rendah,
      // putih hangat saat tinggi, biru pucat (cahaya bulan) malam.
      const lowSun = 1 - clamp(Math.abs(elev) * 2.4, 0, 1);
      _c1.set('#fff3d6');            // siang
      _c2.set('#f07a3a');            // sunset karang
      sky.sunColor.lerpColors(_c1, _c2, lowSun * (1 - sky.nightFactor));
      if (sky.nightFactor > 0) {
        _c2.set('#bfe3ea');          // cahaya bulan pucat
        sky.sunColor.lerp(_c2, sky.nightFactor * 0.85);
      }

      skyPalette(h, palette);
      uniforms.uTop.value.copy(palette.top);
      uniforms.uHorizon.value.copy(palette.horizon);
      uniforms.uBottom.value.copy(palette.bottom);
      uniforms.uSunDir.value.copy(sky.sunDir);
      uniforms.uMoonDir.value.copy(moonDir);
      uniforms.uSunColor.value.copy(sky.sunColor);
      uniforms.uNight.value = sky.nightFactor;
      uniforms.uTime.value = t || 0;
      return sky;
    },
  };

  sky.update(10, 0); // pagi cerah, sama dengan CONFIG.startHour
  return sky;
}

// ============================================================
// OCEAN
// Gelombang = jumlah 4 sinus. waveHeight() di JS memakai rumus
// PERSIS sama dengan vertex shader supaya boat & renang sinkron.
// ============================================================
function waveHeightJS(x, z, t) {
  return (
    0.180 * Math.sin(0.055 * x + 0.021 * z + 1.15 * t) +
    0.130 * Math.sin(-0.038 * x + 0.072 * z + 1.55 * t) +
    0.070 * Math.sin(0.110 * x - 0.090 * z + 2.30 * t) +
    0.032 * Math.sin(0.230 * x + 0.170 * z + 3.10 * t)
  );
}

const OCEAN_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;

  // Satu komponen gelombang: kembalikan tinggi, akumulasi turunan.
  float wave(vec2 p, vec2 dir, float freq, float amp, float speed, float t, inout vec2 grad) {
    float phase = dot(dir, p) * freq + speed * t;
    grad += dir * (amp * freq * cos(phase));
    return amp * sin(phase);
  }

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec2 p = world.xz;
    vec2 grad = vec2(0.0);
    float h = 0.0;
    // Konstanta sama persis dengan waveHeightJS di shaders.js.
    h += wave(p, normalize(vec2(0.055, 0.021)), 0.0588727, 0.180, 1.15, uTime, grad);
    h += wave(p, normalize(vec2(-0.038, 0.072)), 0.0814125, 0.130, 1.55, uTime, grad);
    h += wave(p, normalize(vec2(0.110, -0.090)), 0.1421267, 0.070, 2.30, uTime, grad);
    h += wave(p, normalize(vec2(0.230, 0.170)), 0.2860070, 0.032, 3.10, uTime, grad);
    // Catatan: waveHeightJS memakai koefisien mentah (kx, kz) langsung;
    // di sini dir*freq = (kx, kz) karena freq = panjang vektor (kx,kz),
    // jadi fase & tinggi identik dengan versi JS.

    world.y += h;
    vCrest = h;
    vNormal = normalize(vec3(-grad.x, 1.0, -grad.y));
    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const OCEAN_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;
  uniform float uTime;
  uniform float uNight;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // Jarak bertanda ke daratan: kotak pulau utama + lingkaran pulau elit.
  float shoreDist(vec2 p) {
    vec2 dBox = abs(p) - vec2(440.0, 440.0);
    float sdMain = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);
    float sdStar = length(p - vec2(640.0, -80.0)) - 110.0;
    return min(sdMain, sdStar);
  }

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float dist = length(cameraPosition - vWorldPos);

    // Riak detail frekuensi tinggi untuk normal (tanpa tekstur).
    vec2 p = vWorldPos.xz;
    float r1 = sin(p.x * 0.85 + uTime * 1.9) * cos(p.y * 0.72 - uTime * 1.4);
    float r2 = sin((p.x + p.y) * 0.45 - uTime * 1.1);
    float rippleFade = exp(-dist * 0.004);
    vec3 normal = normalize(vNormal + vec3(r1 * 0.055, 0.0, r2 * 0.055) * rippleFade);

    // Warna dasar: biru kehijauan natural, dangkal lebih cerah dekat pantai.
    float sd = shoreDist(p);
    float shallow = 1.0 - smoothstep(0.0, 90.0, max(sd, 0.0));
    vec3 deepCol = mix(vec3(0.03, 0.30, 0.36), vec3(0.02, 0.10, 0.13), uNight); // laut teal
    vec3 shallowCol = mix(vec3(0.25, 0.62, 0.62), vec3(0.04, 0.16, 0.19), uNight); // teal muda dangkal
    vec3 col = mix(deepCol, shallowCol, shallow * 0.85);

    // Fresnel: pantulan langit di sudut landai.
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
    vec3 skyReflect = mix(vec3(0.62, 0.82, 0.86), vec3(0.05, 0.13, 0.16), uNight); // langit pucat
    // Semburat sunset di pantulan searah matahari.
    vec3 flatView = normalize(vec3(viewDir.x, 0.0, viewDir.z) + vec3(0.0001));
    vec3 flatSun = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + vec3(0.0001));
    float towardSun = pow(max(dot(-flatView, flatSun), 0.0), 3.0);
    skyReflect += uSunColor * towardSun * 0.45 * (1.0 - uNight);
    col = mix(col, skyReflect, clamp(fresnel * 0.75 + 0.08, 0.0, 1.0));

    // Specular matahari (Blinn-Phong) + glitter.
    vec3 lightDir = normalize(uSunDir);
    vec3 halfVec = normalize(lightDir + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 240.0);
    // Glitter murah: sinus frekuensi tinggi, tanpa noise per-fragment.
    float glitter = smoothstep(0.75, 1.0, sin(p.x * 2.3 + uTime * 1.7) * sin(p.y * 2.1 - uTime * 1.3));
    col += uSunColor * spec * (1.6 + glitter * 2.2) * (1.0 - uNight * 0.75);

    // Kilau bulan di malam hari (arah berlawanan matahari).
    vec3 moonDir = normalize(vec3(-uSunDir.x, abs(uSunDir.y) + 0.25, -uSunDir.z));
    vec3 moonHalf = normalize(moonDir + viewDir);
    float moonSpec = pow(max(dot(normal, moonHalf), 0.0), 320.0);
    col += vec3(0.75, 0.82, 1.0) * moonSpec * (0.8 + glitter) * uNight;

    // Foam pantai: pita berbusa yang bergerak menyapu bibir pantai.
    float foamBand = 1.0 - smoothstep(0.0, 16.0, max(sd, 0.0));
    // Satu noise saja untuk foam (anti-lag); sisanya sinus murah.
    float foamNoise = noise2(p * 0.4 + vec2(uTime * 0.3, -uTime * 0.2));
    float sweep = sin(sd * 0.85 - uTime * 1.6 + foamNoise * 5.0);
    float foam = foamBand * smoothstep(0.15, 0.85, sweep * 0.5 + 0.5)
               * smoothstep(0.3, 0.7, foamNoise);
    // Foam di puncak gelombang saat laut agak berombak.
    float crestFoam = smoothstep(0.3, 0.42, vCrest) * smoothstep(0.5, 0.85, foamNoise);
    foam = clamp(foam + crestFoam * 0.6, 0.0, 1.0);
    vec3 foamCol = mix(vec3(0.96, 0.93, 0.85), vec3(0.35, 0.45, 0.47), uNight); // busa krem
    col = mix(col, foamCol, foam * 0.9);

    // Sedikit transparan di air sangat dangkal biar pasir kelihatan.
    float alpha = mix(0.96, 0.78, shallow * (1.0 - foam));
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createOcean(size) {
  const oceanSize = size || 4000;
  const uniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color('#ffd9a0') },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
    uniforms,
    transparent: true,
    depthWrite: true,
    fog: false,
  });

  // Segmen cukup rapat untuk ombak besar; riak kecil dari fragment.
  const geometry = new THREE.PlaneGeometry(oceanSize, oceanSize, 64, 64); // segmen seperlunya untuk ombak besar
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ocean';
  mesh.position.y = 0; // waterLevel
  mesh.renderOrder = -10;

  const _sunCol = new THREE.Color();
  const _warm = new THREE.Color('#f07a3a');
  const _noon = new THREE.Color('#fff3d6');

  const ocean = {
    mesh,

    // t: detik berjalan, sunDir: arah matahari dari createSky,
    // nightFactor: 0 siang .. 1 malam.
    update(t, sunDir, nightFactor) {
      uniforms.uTime.value = t || 0;
      if (sunDir) uniforms.uSunDir.value.copy(sunDir);
      const night = clamp(nightFactor || 0, 0, 1);
      uniforms.uNight.value = night;
      // Warna specular mengikuti ketinggian matahari.
      const elev = uniforms.uSunDir.value.y;
      const lowSun = 1 - clamp(Math.abs(elev) * 2.4, 0, 1);
      _sunCol.lerpColors(_noon, _warm, lowSun);
      uniforms.uSunColor.value.copy(_sunCol);
      return ocean;
    },

    // Tinggi gelombang di titik dunia (x, z) pada waktu t.
    // Identik dengan displacement vertex shader.
    waveHeight(x, z, t) {
      return waveHeightJS(x, z, t || 0);
    },
  };

  ocean.update(0, null, 0);
  return ocean;
}
