// 収録用（?rec=1）：変化のしかたが決まった流れを、16:9の枠で1周（60秒）だけ流す
const REC = new URLSearchParams(location.search).has('rec');
const REC_PLAN = [[0, 'intro'], [3, 'intro'], [5, 'verse'], [6, 'verse'], [8, 'verse'], [10, 'verse'], [12, 'break'], [14, 'poster'], [16, 'drop'], [18, 'drop'], [20, 'drop'], [20.75, 'drop'], [22, 'drop'], [23, 'outro'], [24, 'outro'], [25, 'recCam'], [26, 'outro'], [27, 'outro']];   // 変化はどれも1小節かけて、小節の頭でそろう（望遠鏡は、のぞきこむのに3拍・中を通るのに1拍。五角形は小節21から2小節かけて土星の星に）
const REC_FP = { 5: ['aurora', 0], 6: ['aurora', 1], 8: ['dna', 0], 10: ['torus', 0], 12: ['tunnel', 0], 16: ['hanabi', 0], 18: ['hanabi', 1], 20: ['telescope', 0], 20.75: ['telescope', 1], 22: ['telescope', 2], 23: ['saturn', 0], 24: ['saturn', 1], 26: ['terrain', 0], 27: ['terrain', 1] };   // オーロラ → DNA → 輪の螺旋 → トンネル、サビは花火 → 望遠鏡（中を通って、奥の星が土星に）、アウトロは土星 → 山脈（全体を見せてから奥へ）
const REC_SHAPE = { 3: { kap: Math.PI, poly: 0, yawK: 0, yawSpd: 0, yawAmp: 0.08 } };   // 地平線 → 円（正面のまま）
const REC_LEAD = { 20.75: 0.75, 22: 1.25, 23: 1 }, REC_TAIL = { 27: 1 };
const REC_WIN = { 3: { shape: [0, 1], cam: [0, 1], lock: [0, 1] }, 24: { cam: [0, 1], lock: [0, 1] }, 25: { cam: [0, 1], lock: [0, 1] } };
const REC_CAM = { 25: W => Object.assign(W.v, { yawK: W.v.yawK - 1.4, zoom: 0.95, pitch: 0.55 }) };   // 土星：正面へもどりながら引いて上から（土星の前と同じ向きにもどるので、山脈では回りこまない）   // 地平線 → 円は、1小節まるごと使ってなめらかに丸まる   // 変わり始めるのは小節の頭の何小節前か（ふつうは1小節）。TAIL：頭のあとも何小節かけてゆっくり動くか（最後の山脈のカメラ）
const REC_SEED = 7;
// =====================================================
//  曲（3曲）の構成。どれも112BPM・28小節（60秒）で拍がそろっているので、小節の頭で切れ目なく切りかえられる
// =====================================================
const SONGS = {
  fuji: { key: 'fuji', name: '富士山', file: 'song.m4a', BPM: 112, BARS: 28,   // 60秒。ブレイクの最後の一拍に「かくれた山」
    SECTIONS: [{ key: 'intro', n: 'イントロ', from: 0, to: 4 }, { key: 'verse', n: 'Aメロ', from: 4, to: 12 }, { key: 'break', n: 'ブレイク', from: 12, to: 16 },
               { key: 'drop', n: 'サビ', from: 16, to: 24 }, { key: 'outro', n: 'アウトロ', from: 24, to: 28 }],
    PLAN: [[0, 'intro'], [2, 'intro'], [4, 'verse'], [6, 'verse'], [8, 'verse'], [10, 'verse'], [12, 'break'], [14, 'poster'],
           [16, 'drop'], [18, 'drop'], [19, 'dropCam'], [20, 'drop'], [21, 'dropCam'], [22, 'drop'], [23, 'dropCam'], [24, 'outro'], [26, 'outro']],
    scenes: { 14: 15 },   // 場面の小節 → 形の音が鳴る小節（その最後の一拍）
    fast: [16],           // 形の音のすぐあと：一気に変わる
    slots: [{ starts: [4, 6], last: 10 }, { starts: [16, 18], last: 20 }, { starts: [24], long: [22], last: 26 }],   // 特徴的なグラフィックの場所
    kicks: bar => bar >= 4 && bar < 12 ? 0.55 : bar >= 16 && bar < 24 ? 1 : bar >= 24 && bar < 27 ? 0.4 : 0,
    flashes: [[16, 0.42], [20, 0.16], [4, 0.1], [24, 0.1]], moods: {}, seqOff: 0, fastLead: 0.28 },
  hoshi: { key: 'hoshi', name: '星座', file: 'song2.m4a', BPM: 112, BARS: 28,   // 60秒（1曲目と同じ拍）。ブレイクの最後の一拍に「星座の形の音」
    SECTIONS: [{ key: 'intro', n: 'イントロ', from: 0, to: 4 }, { key: 'verse', n: 'Aメロ', from: 4, to: 12 }, { key: 'break', n: 'ブレイク', from: 12, to: 16 },
               { key: 'drop', n: 'サビ', from: 16, to: 24 }, { key: 'outro', n: 'アウトロ', from: 24, to: 28 }],
    PLAN: [[0, 'intro'], [2, 'intro'], [4, 'verse'], [6, 'verse'], [8, 'verse'], [10, 'verse'], [12, 'break'], [14, 'cons'],
           [16, 'drop'], [18, 'drop'], [19, 'dropCam'], [20, 'drop'], [21, 'dropCam'], [22, 'drop'], [23, 'dropCam'], [24, 'outro'], [26, 'outro']],
    scenes: { 14: 15 }, fast: [16],
    slots: [{ starts: [4, 6], last: 10 }, { starts: [16, 18], last: 20 }, { starts: [24], long: [22], last: 26 }],
    kicks: bar => bar >= 2 && bar < 4 ? 0.3 : bar >= 4 && bar < 12 ? 0.55 : bar >= 16 && bar < 24 ? 1 : bar >= 24 && bar < 27 ? 0.4 : 0,
    flashes: [[16, 0.42], [20, 0.16], [4, 0.1], [24, 0.1]], fastLead: 0.1,
    seqOff: 7, lineCol: [0.86, 0.94, 1], look: { pals: [4, 0, 1, 3], bgs: ['night', 'navy', 'deep', 'night'] },
    moods: {   // 星空の曲：背景は夜の色が多め
      intro: { bgs: { night: 4, navy: 2, deep: 2, black: 1 } },
      verse: { bgs: { night: 3, navy: 2, deep: 2, black: 1, sea: 0.6, vivid: 0.6, light: 0.3 } },
      break: { bgs: { navy: 2, deep: 2, night: 2 }, pals: [4, 0, 1, 3, 6], styles: ['line', 'bar', 'thin', 'dot', 'beam'], fxPool: ['glow', 'stars', 'peak', 'echo', 'refl', 'cap'] },
      drop: { bgs: { night: 3, black: 2, deep: 1.5, vivid: 1 } },
      outro: { bgs: { night: 2, deep: 2, navy: 1, warm: 1 } },
    } },
  wa: { key: 'wa', name: '和', file: 'song3.m4a', BPM: 112, BARS: 28,   // 60秒（1曲目と同じ拍）。ブレイクの最後の一拍に「和の形の音」
    SECTIONS: [{ key: 'intro', n: 'イントロ', from: 0, to: 4 }, { key: 'verse', n: 'Aメロ', from: 4, to: 12 }, { key: 'break', n: 'ブレイク', from: 12, to: 16 },
               { key: 'drop', n: 'サビ', from: 16, to: 24 }, { key: 'outro', n: 'アウトロ', from: 24, to: 28 }],
    PLAN: [[0, 'intro'], [2, 'intro'], [4, 'verse'], [6, 'verse'], [8, 'verse'], [10, 'verse'], [12, 'break'], [14, 'cons'],
           [16, 'drop'], [18, 'drop'], [19, 'dropCam'], [20, 'drop'], [21, 'dropCam'], [22, 'drop'], [23, 'dropCam'], [24, 'outro'], [26, 'outro']],
    scenes: { 14: 15 }, fast: [16],
    slots: [{ starts: [4, 6], last: 10 }, { starts: [16, 18], last: 20 }, { starts: [24], long: [22], last: 26 }],
    kicks: bar => bar >= 2 && bar < 4 ? 0.3 : bar >= 4 && bar < 12 ? 0.55 : bar >= 16 && bar < 24 ? 1 : bar >= 24 && bar < 27 ? 0.4 : 0,
    flashes: [[16, 0.42], [20, 0.16], [4, 0.1], [24, 0.1]], fastLead: 0.1,
    seqOff: 13, lineCol: [1, 0.8, 0.42], look: { pals: [7, 6, 'sensu', 7], bgs: ['paper', 'warm', 'black', 'paper'] },
    moods: {
      intro: { bgs: { paper: 2, warm: 1.5, black: 1, night: 1 } },
      verse: { bgs: { paper: 2, warm: 2, black: 1, vivid: 0.6 } },
      break: { bgs: { paper: 3, white: 1, warm: 1 } },
      drop: { bgs: { black: 2, warm: 2, vivid: 1.5, night: 1 } },
      outro: { bgs: { warm: 2, paper: 2 } },
    } },
};
if (REC) Object.assign(SONGS.fuji, { PLAN: REC_PLAN, slots: [] });
let SG = SONGS.fuji, BEAT = 0, BAR = 0, DUR = 0, PLAN = SG.PLAN, T = null;
// 曲を切りかえるきっかけ：その形をキャプチャーすると、次の曲へ（次の小節の頭で、同じ位置へ）
let haveFn = id => ZK.has(id);   // 図鑑にもうあるか（確認用に差しかえられる）
const lack = id => !REC && !RENDER && !haveFn(id);   // まだ図鑑にないレアは、少し出やすくする（がんばれば、運がよければコンプリートできるように）
const REQ = new Map(); let REQ_M = null;   // リクエスト（特別なモード）：目標点の番号 → 呼ばれた形 ／ 曲の場面の形
const TRIGGERS = { fuji: { fuji_hidden: 'wa' }, wa: { 'wa:tanabata': 'hoshi' }, hoshi: { 'cons:sankaku': 'fuji' } };   // 一方通行：富士山 → 和 → 星座 → 富士山
function setSongVars(key) { SG = SONGS[key]; BEAT = 60 / SG.BPM; BAR = BEAT * 4; DUR = BAR * SG.BARS; PLAN = SG.PLAN; T = (bar, beat = 0) => (bar * 4 + beat) * BEAT; }
setSongVars('fuji');
const pmod = i => ((i % PLAN.length) + PLAN.length) % PLAN.length;
const ASPECTS = { wide: { w: 1600, h: 1000 }, tall: { w: 1000, h: 1414 } };
const TAU = Math.PI * 2, PI = Math.PI;

// =====================================================
//  音
// =====================================================
let actx = null, analyser = null, fbuf = null, master = null;
let songSrc = null, motifNodes = [];
const songBufs = {}, songLoads = {};
let liveDb = new Array(K).fill(-140);
const FUJI_LEVEL = 0.55, CONS_HOLD = 0.32;
const RENDER = new URLSearchParams(location.search).has('render');   // 動画の書き出し用（1コマずつ進める）
const RECUI = REC && !RENDER;
if (REC) ASPECTS.wide = { w: 1920, h: 1080 };
if (RENDER || REC) { let z = 987654321; Math.random = () => { z = (z + 0x6D2B79F5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }   // 書き出しは毎回同じに
let RW = 1920, RH = 1080;
function initAudio(ctx) {
  const AC = window.AudioContext || window.webkitAudioContext;
  try { if (!ctx && navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // iPhoneのマナーモードでも鳴るように
  actx = ctx || new AC();
  analyser = actx.createAnalyser();
  analyser.fftSize = CFG.fft; analyser.smoothingTimeConstant = CFG.smooth;
  analyser.minDecibels = -140; analyser.maxDecibels = 0;
  fbuf = new Float32Array(analyser.frequencyBinCount);
  master = actx.createGain(); master.gain.value = 1;
  analyser.connect(master); master.connect(actx.destination);
}
function loadSong(key) {
  if (songLoads[key]) return songLoads[key];
  return songLoads[key] = (async () => {
    const r = await fetch(SONGS[key].file);
    if (!r.ok) throw new Error('fetch');
    const ab = await r.arrayBuffer();
    return songBufs[key] = await new Promise((res, rej) => { const p = actx.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); });
  })().catch(e => { songLoads[key] = null; throw e; });
}
// 再生位置：clockBase（とめた時点までの合計）＋ 再生を始めてからの時間。曲は60秒でくり返す
// 早回し・巻き戻し（レコードの回転）：rate 倍の速さで再生する。曲の位置（clock）は rate 倍で進むので、ビジュアルは拍にそろったまま
let playing = false, stopped = false, clockBase = 0, t0 = 0, rate = 1, semis = 0, pendingRate = null;
function applyRate() { clockBase = pendingRate.tb; t0 = pendingRate.at; rate = pendingRate.rate; semis = pendingRate.semis; pendingRate = null; }
function clockNow() { if (!playing) return clockBase; if (pendingRate && actx.currentTime >= pendingRate.at) applyRate(); return clockBase + Math.max(0, actx.currentTime - t0) * rate; }
function audioAt(S) { return pendingRate && S >= pendingRate.tb ? pendingRate.at + (S - pendingRate.tb) / pendingRate.rate : t0 + (S - clockBase) / rate; }   // 曲の位置 → 音の時刻
function startAudio() {
  const buf = songBufs[SG.key];
  songSrc = actx.createBufferSource(); songSrc.buffer = buf;
  songSrc.loop = true; songSrc.loopStart = 0; songSrc.loopEnd = Math.min(DUR, buf.duration);
  songSrc.connect(analyser); songSrc.playbackRate.value = rate;
  t0 = actx.currentTime + (RENDER ? 0 : 0.06);
  songSrc.start(t0, clockBase % DUR);
  motifDone.clear(); motifTick();
}
// 形の音（かくれた山・星座）：無音の一拍に、ほんの一瞬だけ鳴らす。解析の窓に周期をそろえた音なので、形がそのまま読める
const motifDone = new Set();
function motifTick() {
  if (!songSrc) return;
  const c = clockNow(), loop = Math.floor(c / DUR);
  for (const L of [loop, loop + 1]) for (const ev of motifsOf(L)) {
    const S = L * DUR + ev.t, key = SG.key + ':' + L + ':' + ev.t;
    if (S < c - 0.02 || S - c > 2 || motifDone.has(key) || (pendingSwitch && S >= pendingSwitch.tb - 0.01)) continue;
    motifDone.add(key);
    const at = audioAt(S), h = ev.id === 'fuji' ? CFG.hold : CONS_HOLD, r = 0.012;
    const bf = motifBuffer(ev.id), src = actx.createBufferSource(); src.buffer = bf; src.loop = !bf.tonal;
    const g = actx.createGain();
    if (bf.tonal) { g.gain.value = FUJI_LEVEL; src.connect(g); g.connect(analyser); src.start(Math.max(actx.currentTime, at), Math.max(0, actx.currentTime - at)); }   // 和音は、そのまま鳴らす（音の中に立ち上がりと余韻）
    else {
      g.gain.value = 0; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(FUJI_LEVEL, at + r); g.gain.setValueAtTime(FUJI_LEVEL, at + r + h); g.gain.linearRampToValueAtTime(0, at + 2 * r + h);
      src.connect(g); g.connect(analyser); src.start(Math.max(actx.currentTime, at - 0.05)); src.stop(at + 2 * r + h + 0.05);
    }
    src._at = Math.max(actx.currentTime, at - 0.05); src._key = key; motifNodes.push(src, g); if (motifNodes.length > 24) motifNodes.splice(0, motifNodes.length - 24);
  }
}
function stopAudio() {
  clockBase = clockNow();
  if (pendingRate) { rate = pendingRate.rate; semis = pendingRate.semis; pendingRate = null; }   // 止めたときは、予約していた速さをすぐ使う
  for (const n of [songSrc, ...motifNodes]) { if (!n) continue; try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} }
  if (pendingSwitch) { try { pendingSwitch.src.stop(); } catch (e) {} pendingSwitch = null; }
  songSrc = null; motifNodes = [];
}
const motifBufs = {};
function specBuffer(db) {   // 周期を解析の窓の長さにそろえ、成分を1つおきのビンに置く → 解析結果が揺れず、形がそのまま読める
  const L = analyser.fftSize, sr = actx.sampleRate, re = new Float64Array(L), im = new Float64Array(L);
  const l0 = Math.log(F_MIN), l1 = Math.log(F_MAX);
  for (let b = 2; b < L / 2; b += 2) {
    const fq = b * sr / L; if (fq < F_MIN || fq > F_MAX) continue;
    const x = (Math.log(fq) - l0) / (l1 - l0) * K - 0.5, k0 = clamp(Math.floor(x), 0, K - 1), k1 = Math.min(K - 1, k0 + 1), fr = clamp(x - k0);
    const a = Math.pow(10, (db[k0] * (1 - fr) + db[k1] * fr) / 20), ph = Math.random() * 2 * Math.PI;
    re[b] = a * Math.cos(ph); im[b] = a * Math.sin(ph); re[L - b] = re[b]; im[L - b] = -im[b];
  }
  fft(re, im, true);
  let mx = 0; for (let i = 0; i < L; i++) mx = Math.max(mx, Math.abs(re[i]));
  const buf = actx.createBuffer(1, L, sr), d = buf.getChannelData(0);
  for (let i = 0; i < L; i++) d[i] = re[i] / mx * 0.6;
  return buf;
}
function tonalBuffer(db) {   // 星座・和の形の音：低いレ（D1）の倍音を重ねた澄んだ音。倍音の大きさで形をつくる（ノイズではないので音程がある）
  const sr = actx.sampleRate, P = Math.round(sr / 36.71), f0 = sr / P, dur = 0.78, n = Math.floor(sr * dur), l0 = Math.log(F_MIN), l1 = Math.log(F_MAX);
  const per = new Float32Array(P);   // 1周期ぶんをつくって、くり返す（左右は同じ音：解析は左右を足すので、ずらすと倍音が打ち消し合って形がくずれる）
  for (let h = 1; h * f0 < F_MAX * 1.02; h++) {
    const fq = h * f0; if (fq < F_MIN * 0.97) continue;
    const x = clamp((Math.log(fq) - l0) / (l1 - l0) * K - 0.5, 0, K - 1), k0 = Math.floor(x), k1 = Math.min(K - 1, k0 + 1), fr = x - k0;
    const a = Math.pow(10, (db[k0] * (1 - fr) + db[k1] * fr) / 20), ph = Math.random() * TAU, w = TAU * h / P;
    for (let i = 0; i < P; i++) per[i] += a * Math.sin(w * i + ph);
  }
  const buf = actx.createBuffer(2, n, sr), d = buf.getChannelData(0); let mx = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, e = Math.min(1, t / 0.012) * (t < 0.36 ? 1 : Math.exp(-(t - 0.36) / 0.12)); d[i] = per[i % P] * e; mx = Math.max(mx, Math.abs(d[i])); }
  for (let i = 0; i < n; i++) d[i] *= 0.62 / (mx || 1);
  buf.getChannelData(1).set(d);
  buf.tonal = true; return buf;
}
function motifBuffer(id) { return motifBufs[id] || (motifBufs[id] = id === 'fuji' ? specBuffer(FUJI_DB) : tonalBuffer(MOTIFS[id].db)); }

// =====================================================
//  スペクトラム → 山並み（いま・ゆっくり・ピークを残す・少し前・過去）
// =====================================================
const dispC = new Float32Array(K), slowC = new Float32Array(K), holdC = new Float32Array(K);
const histT = new Float64Array(HIST).fill(-1e9);
let histN = 0;
function updateCurves(dt, c) {
  readCurve();
  let pk = 0; for (let k = 1; k < K; k++) if (liveDb[k] > liveDb[pk]) pk = k;
  const loud = clamp((liveDb[pk] + 95) / 25), tgt = toMountain(liveDb);
  pianoTick(dt);
  const a = 1 - Math.pow(loud < 0.5 ? 0.88 : 1 - CFG.lerp, dt * 60);   // 時間でそろえた追従（無音になったときは形を残したままゆっくり消える）
  for (let k = 0; k < K; k++) dispC[k] += (tgt[k] * loud - dispC[k]) * a;
  derived(dt, c);
}
function idleCurves(t, dt) {   // はじめる前：ゆっくり息をする低い山並み
  for (let k = 0; k < K; k++) {
    const x = k / K; let v = 0;
    [[0.14, 0.05, 0], [0.3, 0.07, 1.3], [0.47, 0.05, 2.1], [0.63, 0.08, 3.4], [0.82, 0.06, 4.6]].forEach(([p, w, ph]) => { v = Math.max(v, (0.22 + 0.12 * Math.sin(t * 0.7 + ph)) * Math.exp(-((x - p) ** 2) / (2 * w * w))); });
    dispC[k] += (v + 0.03 - dispC[k]) * 0.2;
  }
  derived(dt, t);
}
// ピアノ：C3〜C6の3オクターブ（37鍵）。鳴っている高さの鍵（となりより大きい山）が沈む
const PIANO_N = 37, PIANO_F0 = 130.81, pianoP = new Float32Array(PIANO_N);
const PIANO_BINS = Array.from({ length: PIANO_N }, (_, s) => { const f = PIANO_F0 * Math.pow(2, s / 12), lo = f * Math.pow(2, -1 / 24), hi = f * Math.pow(2, 1 / 24), ks = [];
  for (let k = 0; k < K; k++) if (KF[k] >= lo && KF[k] < hi) ks.push(k);
  if (!ks.length) { let b = 0; for (let k = 1; k < K; k++) if (Math.abs(KF[k] - f) < Math.abs(KF[b] - f)) b = k; ks.push(b); } return ks; });
function pianoTick(dt) {
  const lv = PIANO_BINS.map(ks => { let m = -200; for (const k of ks) if (liveDb[k] > m) m = liveDb[k]; return m; }), mx = Math.max(...lv);
  const att = 1 - Math.exp(-dt / 0.03), rel = 1 - Math.exp(-dt / 0.18);
  for (let s = 0; s < PIANO_N; s++) {
    const peak = lv[s] >= (s > 0 ? lv[s - 1] : -200) && lv[s] >= (s < PIANO_N - 1 ? lv[s + 1] : -200);
    const tgt = peak && mx > -78 ? clamp((lv[s] - (mx - 18)) / 12) : 0;
    pianoP[s] += (tgt - pianoP[s]) * (tgt > pianoP[s] ? att : rel);
  }
}
// FX：48本のローソク足。足の位置と向き（上がる・下がる）はその回で決まっていて動かない。足は、その高さの音の大きさのぶんだけのびる
const FX_N = 48; let fxArr = null, fxSeedNow = null;
function fxPathFor(seed) {
  const r = mulberry(seed), out = new Float32Array(FX_N * 2), ys = []; let y = 0, trend = r() < 0.5 ? 1 : -1, lo = 0, hi = 0;
  for (let j = 0; j < FX_N; j++) {
    if (r() < 0.16) trend = -trend;   // 流れが変わる（暴騰から暴落へ）
    const d = r() < 0.8 ? trend : -trend, step = (0.45 + r() * 0.9) * (r() < 0.12 ? 2.4 : 1);   // ときどき大きく動く
    ys.push([y, d]); y += d * step; lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  const k = 1.25 / Math.max(1, hi - lo), c = (lo + hi) / 2;
  ys.forEach(([y0, d], j) => { out[j * 2] = (y0 - c) * k; out[j * 2 + 1] = d; });
  return out;
}
let zeroRow = false;
function derived(dt, c) {
  if (E && !zeroRow) { engCurves(E, [[3, new Float32Array(K)]]); zeroRow = true; }
  const as = 1 - Math.exp(-dt / 0.45), dec = 0.55 * dt;
  for (let k = 0; k < K; k++) { slowC[k] += (dispC[k] - slowC[k]) * as; holdC[k] = Math.max(dispC[k], holdC[k] - dec); }
  const r = histN % HIST; histN++; histT[r] = c;
  if (E) engCurves(E, [[0, dispC], [1, slowC], [2, holdC], [4 + r, dispC]]);
}
function rowAt(t) {   // その時刻にいちばん近い過去の行
  const n = Math.min(histN, HIST);
  for (let k = 0; k < n; k++) { const r = (histN - 1 - k) % HIST; if (histT[r] <= t) return 4 + r; }
  return n ? 4 + (histN - n) % HIST : 0;
}
const MODE_ROW = (m, c) => m === 3 ? rowAt(c - 0.35) : m === 4 ? 3 : m;   // 0:いま 1:ゆっくり 2:ピーク 3:少し前 4:音で長さが変わらない（ピアノの鍵）
const TRAIL_DT = 0.085;

// =====================================================
//  見た目の状態（目標点）と、その間を切れ目なくつなぐしくみ
// =====================================================
// どの数値も途中の値をとれる。変化は「グループ」ごとに少しずつずらして進む（曲がる → 裏返る → 角ができる …）
const GROUPS = {
  shape: ['kap', 'poly', 'sides', 'polyRot', 'sph', 'sphF', 'sphTurns', 'squash', 'hzOff'],
  coil: ['coilR', 'coilTurns', 'strand', 'radial', 'radSign', 'coilSpd'],
  twist: ['twist', 'twSpd'],
  trail: ['trail', 'trailDz', 'trailDir', 'layerDepth', 'trailMode', 'trailExp', 'trailN', 'trailSy'],
  style: ['count', 'width', 'smooth', 'segA', 'segP', 'segF', 'round', 'tip', 'fill', 'spine', 'bar', 'mirror', 'dual', 'thick', 'beam', 'taper', 'base'],
  color: ['sea'],
  split: ['cpW', 'cpN'],
  fx: ['cap', 'peak', 'echo', 'glow', 'refl', 'floor', 'grid', 'stars', 'grain', 'scan', 'ink', 'axis'],
  cam: ['zoom', 'zoomW', 'pitch', 'fov', 'yawK', 'yawAmp', 'rollK', 'yawSpd', 'rollSpd', 'tx', 'ty', 'tz', 'camLive', 'fitK', 'fitW', 'fitH', 'fitCy', 'fitT'],
  fly: ['fly', 'flyD'],
  spin: ['spinK', 'spinSpd'],
};
const GROUP_OF = {}; for (const g in GROUPS) for (const p of GROUPS[g]) GROUP_OF[p] = g;
const ANG = { yaw: ['yawK', 'yawSpd'], roll: ['rollK', 'rollSpd'], spin: ['spinK', 'spinSpd'], coilPh: [null, 'coilSpd'], twPh: [null, 'twSpd'] };
const STYLES = Object.fromEntries(Object.entries({
  bar:     { width: 0.6, smooth: 0, segA: 0, round: 0, tip: 0, fill: 1 },
  thin:    { width: 0.26, smooth: 0, segA: 0, round: 0, tip: 0, fill: 1 },
  wide:    { width: 0.92, smooth: 0, segA: 0, round: 0, tip: 0, fill: 1 },
  block:   { width: 0.78, smooth: 0, segA: 1, segP: 0.72, segF: 0.69, round: 0, tip: 0, fill: 1 },
  dot:     { width: 0.7, smooth: 0, segA: 1, segP: 1.0, segF: 0.8, round: 1, tip: 0, fill: 1 },
  round:   { width: 0.74, smooth: 0, segA: 1, segP: 1.6, segF: 0.78, round: 0.55, tip: 0, fill: 1 },
  line:    { width: 1, smooth: 1, segA: 0, round: 0, tip: 1, fill: 0.07 },
  outline: { width: 0.62, smooth: 0, segA: 0, round: 0, tip: 1, fill: 0.16 },
  spark:   { width: 0.3, smooth: 0, segA: 1, segP: 2.4, segF: 0.45, round: 1, tip: 0, fill: 1 },
  beam:    { width: 0.5, smooth: 0, segA: 0, round: 0, tip: 0, fill: 1, beam: 1 },              // 光の柱：根もとが明るく、先が透ける
  pillar:  { width: 0.62, smooth: 0, segA: 0, round: 0, tip: 0, fill: 1, thick: 1 },            // 厚みのある柱（音の街）
  voxel:   { width: 0.78, smooth: 0, segA: 1, segP: 0.72, segF: 0.69, round: 0, tip: 0, fill: 1, thick: 1 },   // ブロックの立体
}).map(([k, v]) => [k, { beam: 0, thick: 0, taper: 0, base: 0, ...v }]));
const styleOf = v => { let best = 'bar', bd = 1e9; for (const k in STYLES) { const s = STYLES[k]; let d = 0; for (const p in s) d += Math.abs((v[p] ?? 0) - s[p]); if (d < bd) { bd = d; best = k; } } return best; };
const NOSTYLE = ['spark'];
// 背景（時間帯はなし）
const BGK = {
  night: () => ({ sky: ['#03050c', '#060a18', '#0c1226'], gnd: ['#05070f', '#000000'], ink: '#cfe3ff', cap: '#ffffff' }),
  black: () => ({ sky: ['#000000', '#000000', '#000000'], gnd: ['#000000', '#000000'], ink: '#ffffff', cap: '#ffffff' }),
  navy: () => cbg('#0b1430'),
  deep: r => cbg(hsv2hex(200 + r() * 90, 0.5 + r() * 0.4, 0.07 + r() * 0.14)),
  vivid: r => cbg(hsv2hex(r() * 360, 0.6 + r() * 0.35, 0.1 + r() * 0.2)),
  warm: r => cbg(hsv2hex(r() * 40 - 10 + (r() < 0.3 ? 300 : 0), 0.5 + r() * 0.3, 0.13 + r() * 0.2)),
  paper: () => ({ sky: ['#e9e2d3', '#efe9dd', '#f4efe6'], gnd: ['#ebe4d6', '#e2d9c7'], ink: '#222222', cap: '#f6f2ea' }),
  white: () => ({ sky: ['#f7f7f5', '#f7f7f5', '#f7f7f5'], gnd: ['#f2f2ef', '#ecece8'], ink: '#111111', cap: '#ffffff' }),
  light: r => cbg(hsv2hex(r() * 360, 0.08 + r() * 0.2, 0.86 + r() * 0.1)),
  sea: r => ({ sky: [hsv2hex(195 + r() * 12, 0.85, 0.42 + r() * 0.08), hsv2hex(205 + r() * 10, 0.9, 0.28 + r() * 0.05), hsv2hex(215, 0.92, 0.13)], gnd: ['#06263d', '#020c16'], ink: '#cfefff', cap: '#e8fbff' }),   // 海（光のすじは描くときに）
};
function cbg(c) { const B = customBG(c); return { sky: B.sky, gnd: B.ground, ink: B.ink, cap: B.cap }; }
const bgDark = bg => lum3(rgb(bg.sky[1])) < 0.6;

const W8 = (r, obj) => { let t = 0; for (const k in obj) t += obj[k]; let x = r() * t; for (const k in obj) { x -= obj[k]; if (x <= 0) return k; } return Object.keys(obj)[0]; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const shuffle = (a, r) => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
const sgn = r => r() < 0.5 ? -1 : 1;
// 特徴的なグラフィック用の色（基本の変化では使わない）
const P_BARAN = PALS.push({ n: 'バラン', c: ['#0c8a3e', '#46e886'] }) - 1, P_BARAN2 = PALS.push({ n: 'バラン濃', c: ['#05501f', '#18a84c'] }) - 1;
const P_JELLY = PALS.push({ n: 'クラゲ', c: ['#9a7cff', '#ffc8f0'] }) - 1, P_JELLY2 = PALS.push({ n: 'クラゲの足', c: ['#7fd8ff', '#f4d8ff'] }) - 1;
const P_FISH = PALS.push({ n: '魚', c: ['#ff6a2b', '#ffd27a'] }) - 1, P_STEEL = PALS.push({ n: '鋼', c: ['#6f7a8e', '#e8edf6'] }) - 1;
const P_SATURN = PALS.push({ n: '土星', c: ['#b8864b', '#ffe9bd'] }) - 1, P_COPPER = PALS.push({ n: '銅', c: ['#8a4520', '#ffb07a'] }) - 1;
const P_CONE = PALS.push({ n: 'コーン', c: ['#9a5a24', '#f0c27a'] }) - 1;
const P_SAIL = PALS.push({ n: 'カジキ', c: ['#1b4aa6', '#a9dcff'] }) - 1, P_OAR = PALS.push({ n: 'リュウグウノツカイ', c: ['#f3f0ec', '#ff2a3a'] }) - 1;
const P_AURORA = PALS.push({ n: 'オーロラ', c: ['#2bff9a', '#b45cff'] }) - 1, P_AURORA2 = PALS.push({ n: 'オーロラ2', c: ['#3fd0ff', '#ff5cc8'] }) - 1;
const P_GOLD = PALS.push({ n: '金', c: ['#a8741c', '#ffe08a'] }) - 1, P_JEWEL = PALS.push({ n: '宝石', c: ['#c2103a', '#7fd8ff'] }) - 1;
const P_BOMB = PALS.push({ n: '爆弾', c: ['#3a4152', '#dfe6f7'] }) - 1, P_BOMB2 = PALS.push({ n: '口金', c: ['#6b5a40', '#e8c77e'] }) - 1,
  P_STORM = PALS.push({ n: '嵐', c: ['#3e4a5c', '#dfe8f4'] }) - 1, P_BLOOD = PALS.push({ n: '赤い月', c: ['#5a0d0a', '#ff6a3d'] }) - 1, P_MOON = PALS.push({ n: '満月', c: ['#c8b27a', '#fff6d8'] }) - 1;
const P_HONE = PALS.push({ n: '扇の骨', c: ['#6b3f1d', '#d8a764'] }) - 1;
const P_SAKURA = PALS.push({ n: '桜', c: ['#ff8fb8', '#fff0f5'] }) - 1, P_SAKURA2 = PALS.push({ n: '八重桜', c: ['#e0457b', '#ffc2d6'] }) - 1, P_SENSU = PALS.push({ n: '扇', c: ['#c4161c', '#ffd36b'] }) - 1;
const P_KEYW = PALS.push({ n: '白鍵', c: ['#bdb7a9', '#fbf8f0'] }) - 1, P_KEYB = PALS.push({ n: '黒鍵', c: ['#050507', '#34343e'] }) - 1, P_KEYF = PALS.push({ n: '鍵の前', c: ['#8f897c', '#d6d0c2'] }) - 1;
const P_FXUP = PALS.push({ n: '上昇', c: ['#0b8f57', '#34e8a0'] }) - 1, P_FXDN = PALS.push({ n: '下落', c: ['#a51e28', '#ff5560'] }) - 1, P_FXWK = PALS.push({ n: 'ひげ', c: ['#56606e', '#b4bdca'] }) - 1;
const FLAVORS = { vanilla: PALS.push({ n: 'バニラ', c: ['#efdfbd', '#fffaf0'] }) - 1, choco: PALS.push({ n: 'チョコ', c: ['#4a2618', '#a8714f'] }) - 1,
  strawberry: PALS.push({ n: 'いちご', c: ['#ff6f9f', '#ffd3e2'] }) - 1, matcha: PALS.push({ n: '抹茶', c: ['#4f7f2e', '#bfe08e'] }) - 1 };
const P_SNOW = PALS.push({ n: '雪', c: ['#6aa8ff', '#ffffff'] }) - 1, P_GALAXY = PALS.push({ n: '銀河', c: ['#6b4dff', '#fff0c8'] }) - 1, P_GALAXY2 = PALS.push({ n: '星雲', c: ['#ff4f9a', '#c9e8ff'] }) - 1;
const P_ICING = PALS.push({ n: 'アイシング', c: ['#ff4f93', '#ffd0e4'] }) - 1, P_DOUGH = PALS.push({ n: '生地', c: ['#9c5a24', '#f3c784'] }) - 1, P_RIPPLE = PALS.push({ n: '波紋', c: ['#1d8fc4', '#dcfbff'] }) - 1;
const ALLP = PALS.slice(0, 12).map((_, k) => k);

let SEED = +(new URLSearchParams(location.search).get('seed') || 0) || (REC ? REC_SEED : (Math.random() * 2 ** 31) | 0);   // 図鑑から「その場面へ」もどるときは、撮ったときの種に
// ---------- 雰囲気（パートごと）。ここにあるのは「基本の変化」だけ。特徴的なグラフィックは FEATURES から順番に出る ----------
const BASIC = { bend: 2, poly: 1.4, flip: 1.1, roll: 1, zoom: 1.4, orbit: 1.2, tilt: 1, spin: 0.8, style: 1.5, count: 0.9, color: 1.1, bg: 0.7, layers: 0.9, fx: 1.1, mirror: 0.5, dual: 0.5 };
const MOODS = {
  intro: { energy: 0.5, n: [2], moves: { ...BASIC, bg: 0, dual: 0.2, flip: 0.6, roll: 0.5 },
           bgs: { night: 4, black: 1.5, navy: 2, deep: 1.5 }, pals: [0, 1, 3, 4], styles: ['line', 'dot', 'bar', 'thin', 'outline', 'round', 'beam'], camLive: 0.5,
           fxPool: ['glow', 'stars', 'echo', 'peak', 'refl', 'grid', 'grain', 'cap'] },
  verse: { energy: 0.8, n: [2, 2, 3], moves: BASIC,
           bgs: { night: 2, black: 1.5, navy: 1.5, deep: 2, vivid: 1.5, paper: 0.8, white: 0.5, light: 0.8, sea: 0.9 }, pals: ALLP, styles: Object.keys(STYLES).filter(k => !NOSTYLE.includes(k)), camLive: 0.8,
           fxPool: ['glow', 'stars', 'echo', 'peak', 'refl', 'grid', 'grain', 'cap', 'scan', 'ink'] },
  break: { energy: 0.35, n: [2], force: ['bg', 'calm'], moves: { bend: 1, poly: 1, zoom: 1, color: 1, fx: 1, layers: 0.8, mirror: 0.4, style: 1 },
           bgs: { paper: 4, white: 2, light: 2 }, pals: [11, 5, 8, 6, 7, 9], styles: ['line', 'bar', 'thin', 'outline', 'dot', 'beam'], camLive: 0.3,
           fxPool: ['ink', 'grain', 'peak', 'echo', 'refl', 'cap'] },
  drop:  { energy: 1.5, n: [2, 3], moves: { ...BASIC, flip: 1.8, roll: 1.8, zoom: 1.8, orbit: 1.6, bg: 0.6 },
           bgs: { night: 2, black: 3, vivid: 2, deep: 1.5, sea: 0.8 }, pals: [0, 1, 2, 3, 7, 6], styles: ['bar', 'block', 'dot', 'thin', 'wide', 'round', 'line', 'pillar', 'voxel', 'beam'], camLive: 1.5,
           fxPool: ['glow', 'echo', 'peak', 'cap', 'stars', 'scan', 'grid', 'refl'] },
  outro: { energy: 0.7, n: [2, 3], moves: { ...BASIC, zoom: 2, orbit: 1.4 },
           bgs: { warm: 3, night: 1.5, deep: 1.5, black: 1, sea: 0.9 }, pals: [2, 6, 7, 0, 3], styles: ['bar', 'line', 'dot', 'thin', 'round', 'outline', 'beam', 'pillar'], camLive: 0.7,
           fxPool: ['glow', 'stars', 'echo', 'peak', 'refl', 'grid', 'grain', 'cap'] },
};
// ポスターと同じ状態（ブレイクの後半）
function posterV() {
  return {
    kap: 0, poly: 0, sides: 6, polyRot: 0, coilR: 0, coilTurns: 2, strand: 0, radial: 0, radSign: 1, coilSpd: 0, twist: 0, twSpd: 0,
    trail: 0, trailDz: 0.1, trailDir: 1, layerDepth: 0, trailMode: 0, trailExp: 0.05, trailN: 20, trailSy: 1,
    count: 100, width: 0.6, smooth: 0, segA: 0, segP: 0.72, segF: 0.7, round: 0, tip: 0, fill: 1, spine: 0, bar: 1, mirror: 0, dual: 0, thick: 0, beam: 0,
    sph: 0, sphF: 0, sphTurns: 10, squash: 1, hzOff: 0, taper: 0, base: 0, sea: 0, cpW: 0, cpN: 1, camLive: 0, fitK: 0, fitW: 1.3, fitH: 0.8, fitCy: 0.25, fitT: 1,
    cap: 1, peak: 0, echo: 0, glow: 1, refl: 1, floor: 1, grid: 1, stars: 1, grain: 0, scan: 0, ink: 0, axis: 0,
    zoom: 1, zoomW: 1, pitch: 0.017, fov: 26, yawK: 0, yawAmp: 0, rollK: 0, yawSpd: 0, rollSpd: 0, tx: 0, ty: 0, tz: 0, fly: 0, flyD: 1, spinK: 0, spinSpd: 0,
  };
}
const L0 = { ox: 0, oy: 0, sc: 1, rot: 0, us: 0, k: 0, kw: 0, kp1: 0, kp2: 0, n: 0, rs: 0, rw: 0, tp: 0, bs: 0, cr: 0, wd: 1, yr: 0, sfw: 0, hw: 0 };   // hw：色相が回る（万華鏡）   // yr：90度まわした向き（グリッド）   // cr：回転の中心を形の中心に   // k: レイヤーごとの形（1 傘・2 足・3 輪・4 魚）
const POSTER_L = () => [{ a: 1, p: 0, h: 1, m: 0, ...L0 }, { a: 0, p: 1, h: 1, m: 2, ...L0 }, { a: 0, p: 3, h: 1, m: 1, ...L0 }];
const nLayers = W => W.L.filter(L => L.a > 0.5).length;
function fixPals(W, M) {   // 明るい背景に白・アイス、暗い背景に墨は使わない
  const dark = bgDark(W.bg), ok = p => dark ? p !== 11 : p !== 10 && p !== 4;
  let pool = M.pals.filter(ok); if (!pool.length) pool = ALLP.filter(ok);
  W.L.forEach((L, j) => { if (!ok(L.p) || !M.pals.includes(L.p) && W.touched.has('color')) L.p = pool[(j + Math.floor(W.r() * pool.length)) % pool.length]; });
}
// ---------- 基本の変化 ----------
const MOVES = {
  bend(W, r) { /* 大きくひっくり返る曲げ方は避ける */ const v = W.v, all = [0, PI, -PI, 0.5 * PI, -0.55 * PI, 2.3, 0], near = all.filter(k => Math.abs(k - v.kap) > 0.8 && Math.abs(k - v.kap) < 3.6); v.kap = pick(r, near.length ? near : all.filter(k => Math.abs(k - v.kap) > 0.8)); if (Math.abs(v.kap) < 0.95 * PI) v.poly = 0; },
  poly(W, r) { const v = W.v; if (Math.abs(v.kap) < 0.95 * PI) v.kap = (v.kap < 0 ? -1 : 1) * PI;
    if (v.poly > 0.5 && r() < 0.6) v.poly = 0; else { v.poly = 1; v.sides = pick(r, [3, 4, 5, 6, 8].filter(s => s !== v.sides)); }
    v.polyRot += (r() - 0.5) * 2; },
  flip(W, r) { W.v.yawK += sgn(r) * PI; },
  roll(W, r, M) { const v = W.v; v.rollK += sgn(r) * pick(r, [PI / 4, PI / 2, PI]); v.rollSpd = r() < 0.4 ? sgn(r) * (0.08 + r() * 0.3) * M.energy : 0; },
  orbit(W, r, M) { const v = W.v, is3D = v.coilR > 0.05 || v.trail > 0.1 || Math.abs(v.twist) > 0.1 || v.layerDepth > 0.05 || v.sph > 0.5 || v.thick > 0.5;
    if (r() < 0.25) { v.yawAmp = 0; return; }
    v.yawAmp = is3D ? 0.6 + r() * 2.0 : 0.2 + r() * 0.45; v.yawSpd = (0.25 + r() * 0.45) * M.energy; },
  zoom(W, r) { const v = W.v, is3D = v.coilR > 0.05 || v.trail > 0.1 || Math.abs(v.twist) > 0.1 || v.sph > 0.5;   // 近づく／遠ざかる（立体は寄りすぎない）
    v.zoom = v.zoom > 1.2 ? 0.66 + r() * 0.36 : is3D ? 1.15 + r() * 0.25 : 1.22 + r() * 0.35; },
  tilt(W, r) { const v = W.v; v.pitch = pick(r, [-0.45, -0.2, 0.02, 0.25, 0.5, 0.7].filter(p => Math.abs(p - v.pitch) > 0.15)); },
  spin(W, r, M) { const v = W.v; if (v.spinSpd) { v.spinSpd = 0; W.lock.spin = 0; } else v.spinSpd = sgn(r) * (0.1 + r() * 0.4) * M.energy; },
  style(W, r, M) { const v = W.v, cur = styleOf(v), k = pick(r, M.styles.filter(s => s !== cur)); Object.assign(v, STYLES[k]); },
  count(W, r) { W.v.count = pick(r, [32, 48, 64, 80, 100, 128, 160, 200].filter(c => Math.abs(c - W.v.count) > 15)); },
  color(W, r, M) { const dark = bgDark(W.bg), pool = shuffle(M.pals.filter(p => dark ? p !== 11 : p !== 10 && p !== 4), r); W.L.forEach((L, j) => { L.p = pool[j % pool.length]; }); },
  bg(W, r, M) { W.bgKind = pick(r, Object.keys(M.bgs).filter(k => k !== W.bgKind)) || W.bgKind; W.bg = BGK[W.bgKind](r); },
  layers(W, r) { const n = pick(r, [1, 1, 2, 2, 2, 3]), modes = shuffle([1, 2, 3], r);
    W.L.forEach((L, j) => { L.a = j < n ? 1 : 0; if (j) { L.m = modes[j - 1]; L.h = +(0.95 + r() * 0.3).toFixed(2); } else L.h = +(0.85 + r() * 0.25).toFixed(2); });
    W.v.layerDepth = r() < 0.4 ? 0.08 + r() * 0.3 : 0; },
  fx(W, r, M) { const ks = shuffle(M.fxPool.slice(), r).slice(0, 1 + Math.floor(r() * 2)); for (const k of ks) W.v[k] = W.v[k] > 0.5 ? 0 : 1; },
  mirror(W) { W.v.mirror = W.v.mirror > 0.5 ? 0 : 1; },
  dual(W) { W.v.dual = W.v.dual > 0.5 ? 0 : 1; },
  calm(W, r) {   // ブレイク：静かに。カメラは少しだけ傾けておく（富士山の音で正面にもどる）
    const v = W.v; v.spinSpd = 0; v.rollSpd = 0; v.yawAmp = 0.1 + r() * 0.12; v.yawSpd = 0.25;
    v.pitch = 0.03 + r() * 0.1; v.fov = 26 + r() * 8; v.zoom = 0.9 + r() * 0.3; v.tx = v.ty = v.tz = 0; v.bar = 0.9 + r() * 0.2; v.spine = 0; v.layerDepth = 0; v.dual = 0;
    v.glow = 0; v.scan = 0; W.lock = { yaw: 0, roll: sgn(r) * (0.04 + r() * 0.08), spin: 0, twPh: 0, coilPh: 0 };
    if (r() < 0.5) v.kap = 0;
  },
};
const MOVE_GROUPS = { bend: ['shape'], poly: ['shape'], flip: ['cam'], roll: ['cam'], orbit: ['cam'], zoom: ['cam'], tilt: ['cam'], spin: ['spin'], style: ['style'], count: ['style'],
  color: ['color'], bg: ['color'], layers: ['layers', 'trail'], fx: ['fx'], mirror: ['style'], dual: ['style'], calm: ['cam', 'spin'] };

// ---------- 特徴的なグラフィック：全部が同じ回数ずつ、順番をシャッフルして出る ----------
const darkBg = r => { const k = W8(r, { night: 1, black: 1, deep: 1, navy: 1, sea: 0.6 }); return [k, BGK[k](r)]; };
const pals2 = r => shuffle([0, 1, 2, 3, 6, 7], r);
function clearFeature(W, keep) {   // 特徴的なグラフィックの部分をもどす（基本の形へ）。keep：分裂・背中合わせの並びはそのまま
  if (!keep) W.v.cpW = 0;
  Object.assign(W.v, { coilR: 0, radial: 0, coilSpd: 0, twist: 0, twSpd: 0, trail: 0, trailMode: 0, trailDir: 1, trailN: 20, trailSy: 1, fly: 0, sph: 0, squash: 1, layerDepth: 0, hzOff: 0, fitK: 0, fitT: 1, zoomW: 1, thick: Math.min(W.v.thick, 1), taper: 0, base: 0 });
  if (W.v.fov > 42) W.v.fov = 30 + W.r() * 10;
  W.v.tx = W.v.ty = W.v.tz = 0;
  W.L.forEach(l => Object.assign(l, L0, keep ? { ox: l.ox, oy: l.oy, sc: l.sc, rot: l.rot, us: l.us } : {}));
}
let CYL = null;
const TELE_PASS = -3.2;   // 望遠鏡：通りぬけるとき、筒がカメラのうしろへ流れる量（星は筒の奥 0.78 から、まん中 0 へ）
const FORCE_SPLIT = +new URLSearchParams(location.search).get('split') || 0;   // 確認用
const FEATURES = {
  dna: [(W, r) => {   // 2本の鎖から音の棒がのびて、まん中で出会う（はしご）
    Object.assign(W.v, { kap: 0, poly: 0, coilR: 0.2, coilTurns: 2.3 + r() * 0.9, strand: PI, radial: 1, radSign: -1, coilSpd: sgn(r) * (0.5 + r() * 0.4),
      mirror: 0, dual: 0, bar: 0.4, count: 40 + Math.floor(r() * 20), ...STYLES.thin, width: 0.34, spine: 1, peak: 1, echo: 0, cap: 0, glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0,
      zoom: 1.0, pitch: 0.1, fov: 30, yawAmp: 0.3, yawSpd: 0.35, rollSpd: 0, spinSpd: 0, camLive: 0.6 });
    W.lock = { yaw: 0, roll: pick(r, [0.42, -0.42, 0]), spin: 0, twPh: 0 }; W.lockTall = { roll: sgn(r) * (PI / 2 - 0.42) };
    const p = pals2(r); W.L = [{ a: 1, p: p[0], h: 1, m: 0, ...L0 }, { a: 1, p: p[1], h: 1, m: 0, ...L0 }, { ...W.L[2], a: 0, ...L0 }];
    [W.bgKind, W.bg] = darkBg(r);
  }],
  hanabi: [(W, r) => {   // 花火：夜空だけ用意して、玉は拍ごとに次々と咲く（burstsAt）。玉は立体（球）なので横から見ても線にならない
    Object.assign(W.v, { kap: PI, poly: 0, sph: 1, sphF: 0, sphTurns: 16, mirror: 1, dual: 0, bar: 1.7, count: 150, ...STYLES.thin, spine: 0, peak: 1, echo: 0, cap: 0,
      glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, grain: 0, zoom: 1, pitch: 0.08, fov: 34, yawAmp: 0.55, yawSpd: 0.32, rollSpd: 0, spinSpd: 0.15,
      hzOff: 1, camLive: 0.9, fitK: 1, fitW: 1.3, fitH: 0.82, fitCy: 0.25 });
    W.lock = { roll: 0 };
    W.L = W.L.map((L, j) => ({ ...L, a: 0, ...L0, sc: j ? 1 : 0.3 }));   // 終わったあと、まん中から小さく咲いて次の形へ
    W.bgKind = pick(r, ['night', 'black', 'night']); W.bg = BGK[W.bgKind](r);
  }, (W, r) => { W.v.yawAmp = 0.8; W.v.pitch = -0.05 + r() * 0.3; W.v.zoom = 0.92 + r() * 0.15; W.lock = {}; }],
  kami: [(W, r) => {   // 噛み合わせ：上下（縦長では左右）で向かい合う → 近づいて噛み合う → 通り抜けて背中合わせ
    Object.assign(W.v, { kap: 0, poly: 0, mirror: 0, dual: 0, bar: 1, count: 34 + Math.floor(r() * 22), ...STYLES[pick(r, ['bar', 'block', 'pillar', 'round'])], spine: 1, peak: 0, echo: 0,
      cap: r() < 0.4 ? 1 : 0, glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, pitch: 0.05, fov: 30, yawAmp: 0.18, yawSpd: 0.3, rollSpd: 0, spinSpd: 0, camLive: 0.3 });
    W.v.width = 0.42;
    W.lock = { yaw: 0, roll: 0, spin: 0, twPh: 0, coilPh: 0 }; W.lockTall = { roll: PI / 2 };
    const p = pals2(r);
    W.L = [{ a: 1, p: p[0], h: 1, m: 0, ...L0, oy: -0.62 }, { a: 1, p: p[1], h: 1, m: pick(r, [0, 2]), ...L0, oy: 0.62, rot: PI, us: 0.5 }, { ...W.L[2], a: 0, ...L0 }];
    [W.bgKind, W.bg] = darkBg(r);
  }, (W) => {   // 噛み合う
    W.L[0].oy = -0.13; W.L[1].oy = 0.13; W.v.zoom = 1.1; W.v.yawAmp = 0.4; W.v.yawSpd = 0.45; W.v.pitch = 0.18; W.v.camLive = 0.5;
    W.lock = { roll: 0 }; W.lockTall = { roll: PI / 2 }; W.winAll = 'layers-long';
  }, (W) => {   // 通り抜けて背中合わせ
    W.L[0].oy = 0.06; W.L[1].oy = -0.06; W.v.zoom = 1; W.v.yawAmp = 0.5; W.v.pitch = 0.1; W.v.camLive = 0.6;
    W.lock = { roll: 0 }; W.lockTall = { roll: PI / 2 }; W.winAll = 'layers-long'; W.carryOut = true;   // 背中合わせのまま次の形へ
  }],
  uni: [(W, r) => {   // 球（うに）
    Object.assign(W.v, { sph: 1, sphF: 0, squash: 1, sphTurns: 9 + r() * 6, bar: 0.55 + r() * 0.2, count: 100 + Math.floor(r() * 50), spine: 1, mirror: 0, dual: 0,
      spinSpd: sgn(r) * (0.3 + r() * 0.3), pitch: (r() - 0.4) * 0.6, zoom: 1.05, yawAmp: 0.4, yawSpd: 0.3, hzOff: 1, camLive: 0.8 });
    Object.assign(W.v, STYLES[pick(r, ['thin', 'dot', 'beam', 'bar'])]); W.v.width = Math.min(W.v.width, 0.5);
    W.L.forEach((L, j) => { L.a = j === 0 ? 1 : 0; Object.assign(L, L0); });
  }, (W, r) => {   // 変身：つぶれる／のびる／分裂して小さくなる／形が変わる
    const k = FORCE_SPLIT || W.reqSplit ? 'split' : pick(r, lack('uni16') || lack('uni_split') ? ['squash', 'split', 'split', 'split', 'morph'] : ['squash', 'stretch', 'split', 'split', 'morph']);
    if (k === 'squash') { W.v.squash = 0.32 + r() * 0.1; W.v.pitch = 0.45 + r() * 0.2; }
    else if (k === 'stretch') { W.v.squash = 1.7 + r() * 0.4; W.v.zoom = 0.95; }
    else if (k === 'morph') { W.v.sphF = pick(r, [1, 2]); W.v.sphTurns = W.v.sphF > 1.5 ? 5 + r() * 3 : 8 + r() * 5; }
    else {   // 分裂：1→2→4→8→16 と2拍ごとに倍々に。どこまで増えるかは、多いほど出にくい。増えたまま次の形へ
      const n = FORCE_SPLIT || W.reqSplit || +W8(r, lack('uni16') ? { 2: 1, 4: 0.6, 8: 0.5, 16: 3 } : { 2: 1, 4: 0.7, 8: 0.45, 16: 0.25 });
      W.v.cpN = n; W.v.cpW = 1; W.v.zoom = 1; W.v.yawAmp = 0.5; W.lockTall = null; W.cpGrow = true; W.carryOut = true;
    }
  }],
  cylinder: [CYL = (W, r) => { Object.assign(W.v, { sph: 1, sphF: 1, squash: 1, sphTurns: 8 + r() * 5, bar: 0.5 + r() * 0.2, count: 110 + Math.floor(r() * 40), spine: 1, mirror: 0, dual: 0,
    spinSpd: sgn(r) * (0.35 + r() * 0.3), pitch: 0.2 + r() * 0.3, zoom: 1.05, yawAmp: 0.3, yawSpd: 0.3, hzOff: 1, camLive: 0.8, ...STYLES[pick(r, ['thin', 'dot', 'beam'])] }); W.v.width = Math.min(W.v.width, 0.5); }],
  tornado: [(W, r) => { Object.assign(W.v, { sph: 1, sphF: 2, squash: 1, sphTurns: 5 + r() * 3, bar: 0.5 + r() * 0.2, count: 110 + Math.floor(r() * 40), spine: 1, mirror: 0, dual: 0,
    spinSpd: sgn(r) * (0.5 + r() * 0.4), pitch: 0.25 + r() * 0.3, zoom: 1.05, yawAmp: 0.3, yawSpd: 0.3, hzOff: 1, camLive: 0.8, ...STYLES[pick(r, ['thin', 'dot', 'beam'])] }); W.v.width = Math.min(W.v.width, 0.5);
    W.v.tplain = W.reqFlavor ? 0 : FORCE_TPLAIN || REC || r() < (FLAVOR_KEYS.some(f => lack('cream_' + f)) ? 0.1 : 0.5) ? 1 : 0; },   // 半分は、ソフトクリームにならない「ふつうの竜巻」
  (W, r) => {   // 竜巻が、ソフトクリームに：
    if (W.v.tplain) {   // ふつうの竜巻：嵐の色で、もっと高く、速く回る
      Object.assign(W.v, { spinSpd: sgn(r) * (1.1 + r() * 0.4), sphTurns: W.v.sphTurns + 2, bar: 0.68, pitch: 0.12 + r() * 0.1, zoom: 0.98, yawAmp: 0.4 });
      W.L.forEach(L => { if (L.a > 0.3) L.p = P_STORM; }); return;
    }   // ここからソフトクリーム：格子もようのコーン＋上にいくほど細いらせんのクリーム（フレーバーごとに色）
    const miss = FLAVOR_KEYS.filter(f => lack('cream_' + f)), fl = W.reqFlavor || (miss.length && r() < 0.95 ? pick(r, miss) : W8(r, { vanilla: 1, choco: 1, strawberry: 1, matcha: 1, mix: 1 })), mix = fl === 'mix'; W.flavor = fl; const rs = sgn(r) * (0.35 + r() * 0.25);   // まだないフレーバーが出やすい
    Object.assign(W.v, { bar: 0.4, count: 120, ...STYLES[pick(r, ['round', 'dot', 'round'])], width: 0.8, base: 0.7, spine: 1, mirror: 0, dual: 0.6, peak: 0, cap: 0, echo: 0,
      spinSpd: 0, pitch: 0.16 + r() * 0.1, zoom: 1.02, yawAmp: 0.3, yawSpd: 0.25, hzOff: 1, camLive: 0.5 });
    W.lock = { roll: 0, spin: 0 }; W.lockTall = null;
    const cream = (ph, p) => ({ a: 1, p, h: 1.3, m: 1, ...L0, k: 7, kw: 1, kp1: ph, kp2: 3.4 + r() * 0.6, n: 150, rs, rw: 1 });
    W.L = [{ a: 1, p: P_CONE, h: 0.16, m: 0, ...L0, k: 6, kw: 1, kp1: 1, kp2: 6, n: 130, rs, rw: 1 },
           mix ? cream(PI, FLAVORS.choco) : { a: 1, p: P_CONE, h: 0.16, m: 0, ...L0, k: 6, kw: 1, kp1: -1, kp2: 6, n: 130, rs, rw: 1 },
           cream(0, mix ? FLAVORS.vanilla : FLAVORS[fl])];
  }],
  telescope: [(W, r) => {   // 望遠鏡（円柱の10%）：まず引きで、先の細い筒（円すいを切った形）を見せる
    CYL(W, r); Object.assign(W.v, { sphF: 1.5, sphTurns: 10 + r() * 4, pitch: 0.12 + r() * 0.12, zoom: 0.78, yawAmp: 0.35, yawSpd: 0.25, camLive: 0.5, spinSpd: sgn(r) * 0.25 });
    W.lock = { roll: 0 }; W.lockTall = null;
    if (!(W.L[0].a > 0.5)) W.L[0] = { ...W.L[0], a: 1, sc: 1 };   // 花火のすぐあと（形が消えている）でも、筒が見えるように
    W.L[2] = { ...W.L[2], a: 0, ...L0, k: 8, kw: 1, kp1: 0.4, kp2: 0.78, n: 150 };
  }, (W, r) => {   // 筒の中心の真下へ、カメラがはじめからゆっくり回りこんで、まっすぐ中をのぞきこむと、奥に五角形から内向きの棒でできた星が現れる
    Object.assign(W.v, { pitch: -Math.PI / 2, yawAmp: 0, yawSpd: 0, zoom: 1, fov: 54, camLive: 0, spinSpd: W.v.spinSpd * 0.4, tx: 0, ty: 0, tz: 0, fitK: 1, fitW: 0.62, fitH: 0.62, fitCy: 0.1, fitT: 1.2 });   // fitT：縦長では少し引く（星が横にはみ出さないように）
    W.lock = { roll: 0 }; W.lockTall = null; W.lookIn = true;
    W.L[0].a = 1; W.L[1] = { ...W.L[1], a: 0 }; W.L[2] = { a: 1, p: pick(r, [6, 4, 2]), h: 1.15, m: 1, ...L0, k: 8, kw: 1, kp1: 0.4, kp2: 0.78, n: 150, rs: sgn(r) * 0.12, rw: 1 };
    if (REC) W.L[0] = { ...W.L[0], sfw: 1, sF: W.v.sphF, sT: W.v.sphTurns };   // 収録用：筒は自分の形をもつ（次の段で、くぐる間に星だけが球になる）
  }, (W, r) => {   // 筒の中を通りぬけて、奥の星の前へ（筒はカメラのうしろへ流れていく）。次の形は、この星から変わる（wp の lsrc）
    W.v.fitCy = 0; W.thru = true;   // 星はまん中へ（次の形がその場で生まれ、カメラが形の中に入らないように）。カメラは星と一緒に動く
    W.L[0] = { ...W.L[0], oy: TELE_PASS }; W.L[2] = { ...W.L[2], kp2: 0.001 };   // 0 だと星の高さがきまりの値（-0.86）になるので
    if (REC) {   // 収録用：筒をくぐっている間に、奥の五角形が球（土星の星）になっていく。筒はレイヤー2へ移り、自分の形のままうしろへ
      W.L = [{ ...W.L[2], k: 0, kw: 0, kp2: 0.78, rs: 0, rw: 0, sfw: 0 }, W.L[1], { ...W.L[0], oy: -2.9 }]; W.lsrc = [2, 1, 0];
      Object.assign(W.v, { sphF: 0, sphTurns: 14, fitW: 0.85, fitH: 0.85 }); W.vFrom = { sphTurns: 1 }; W.thru = false; W.recDive = true;   // 少し引いて、ゆっくりくぐる
    }
  }],
  aurora: [(W, r) => {   // オーロラ：夜空にうねる帯から、光の柱がゆらめくカーテン
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: 1, dual: 0, bar: 0.95, count: 150, ...STYLES.beam, width: 0.55, taper: 0, base: 0.12, spine: 0, peak: 0, echo: 0, cap: 0,
      glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, pitch: 0.06, fov: 38, yawAmp: 0.3, yawSpd: 0.16, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.lock = { yaw: 0, roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    if (REC) Object.assign(W.v, { yawAmp: 0, yawSpd: 0, camLive: 0.25 });   // 収録用：カメラは回りこまない
    W.L = [{ a: 1, p: P_AURORA, h: 2.6, m: 1, ...L0, k: 9, kw: 1, kp1: r() * 3, kp2: 0, n: 170 }, { a: 1, p: P_AURORA2, h: 2.0, m: 3, ...L0, k: 9, kw: 1, kp1: 2 + r() * 2, kp2: 0.45, n: 140 }, { ...W.L[2], a: 0, ...L0 }];
    W.bgKind = pick(r, ['night', 'deep', 'navy', 'night']); W.bg = BGK[W.bgKind](r);
  }, (W, r) => { W.v.pitch = -0.12 - r() * 0.1; const dy = sgn(r) * (0.35 + r() * 0.25); W.v.zoom = 1.1;
    if (REC) return;   // 収録用：回りこまず、少し見上げるだけ
    W.v.yawK += dy; W.v.yawAmp = 0.45; W.lock = { roll: 0 }; }],
  crown: [(W, r) => {   // 王冠：水平な金の輪から、上へとがった棒。先は宝石のように光る。ゆっくり回る
    const np = pick(r, [5, 6, 7, 8]), rs = sgn(r) * (0.2 + r() * 0.12);
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: 0, dual: 0, bar: 0.55, count: 80, ...STYLES.bar, width: 1, taper: 1, base: 0.45, spine: 1, peak: 0, echo: 0, cap: 1,
      glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, pitch: 0.3 + r() * 0.1, fov: 30, yawAmp: 0.25, yawSpd: 0.2, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.lock = { roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    W.L = [{ a: 1, p: P_GOLD, h: 1, m: 0, ...L0, k: 10, kw: 1, kp1: np, kp2: 0.55, n: 84, rs, rw: 1 }, { a: 1, p: P_JEWEL, h: 0.2, m: 2, ...L0, k: 10, kw: 1, kp1: 0, kp2: 0.57, n: np * 2, rs, rw: 1 }, { ...W.L[2], a: 0, ...L0 }];
    [W.bgKind, W.bg] = darkBg(r);
  }, (W, r) => { W.v.pitch = 0.62 + r() * 0.15; W.v.zoom = 1.08; W.v.yawAmp = 0.45; W.L.forEach(L => { L.oy = 0.08; }); W.lock = { roll: 0 }; }],
  infinity: [(W, r) => {   // ∞：チェーンソーのように、音の歯が線にそってゆっくり回る
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: 1, dual: 0, bar: 0.34, count: 100, ...STYLES[pick(r, ['block', 'bar', 'voxel', 'round', 'pillar'])], width: 0.55, base: 0.5, taper: 0,
      spine: 1, peak: 0, echo: 0, cap: 0, glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, pitch: 0.1, fov: 30, yawAmp: 0.3, yawSpd: 0.25, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.lock = { yaw: 0, roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    W.L = [{ a: 1, p: pick(r, [P_STEEL, 0, 1, 2, 3, 6]), h: 1, m: 0, ...L0, k: 5, kw: 1, n: 110 + Math.floor(r() * 30), rs: sgn(r) * (0.28 + r() * 0.12), rw: 1 }, { ...W.L[1], a: 0, ...L0 }, { ...W.L[2], a: 0, ...L0 }];
    [W.bgKind, W.bg] = darkBg(r);
  }, (W, r) => { W.v.pitch = 0.4 + r() * 0.25; W.v.yawAmp = 0.7; W.v.zoom = 1.06; W.lock = { roll: 0 }; }],
  tunnel: [(W, r) => {   // 輪の中を進む：過去の輪が手前に流れてくる
    const v = W.v; Object.assign(v, { kap: sgn(r) * PI, poly: r() < 0.4 ? 1 : 0, sides: pick(r, [5, 6, 8]), trail: 1, trailDir: -1, trailDz: 0.1 + r() * 0.06, fly: 1, mirror: r() < 0.5 ? 1 : 0, dual: 0,
      fov: 58 + r() * 14, yawAmp: 0, pitch: 0, rollSpd: sgn(r) * (0.1 + r() * 0.3), echo: 0, camLive: 0.6 });
    if (REC) { v.rollSpd = 0; v.sea = 0; W.bgKind = 'paper'; W.bg = BGK.paper(); }   // 収録用：回転させない（次の富士山がひっくり返らないように）。背景は紙
    v.flyD = TMAX * v.trailDz * (0.35 + r() * 0.3); v.width = Math.min(v.width, 0.45); v.bar = Math.min(v.bar, 0.75);
    W.lock = { yaw: 0 }; W.L.forEach((L, j) => { L.a = j === 0 ? 1 : 0; });
  }],
  terrain: [(W, r) => {   // 時間が奥へ流れる山脈（稜線）。奥行きを深く（44列）。半分の回は、カメラが奥まで駆け抜ける
    const v = W.v; Object.assign(v, { kap: 0, poly: 0, trail: 1, trailN: 44, trailDir: 1, trailDz: 0.11 + r() * 0.05, pitch: 0.5 + r() * 0.4, zoom: 0.85 + r() * 0.3, bar: 0.4 + r() * 0.25,
      fov: 34 + r() * 8, mirror: 0, dual: 0, echo: 0, yawAmp: 0.25, yawSpd: 0.25, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    if (r() < 0.6) Object.assign(v, STYLES.line); else Object.assign(v, STYLES[pick(r, ['thin', 'dot', 'bar'])]);
    W.lock = { roll: 0, yaw: 0, spin: 0 }; W.L.forEach((L, j) => { L.a = j === 0 ? 1 : 0; });
    v.runNx = FORCE_RUN || REC || r() < 0.5 ? 1 : 0;   // 半分の回は、まず全体を見せてから、次の段で奥へ駆け抜ける
    if (v.runNx) Object.assign(v, { pitch: 0.6, zoom: 0.6, tz: -0.45 * 44 * v.trailDz, yawAmp: 0.15 });   // 駆け抜ける回は、引いて上から、奥のはしまで全体を見せる
    if (REC) Object.assign(v, { yawAmp: 0, yawSpd: 0, camLive: 0.2 });   // 収録用：カメラは回りこまない
  }, (W, r) => {
    const v = W.v;
    if (v.runNx) { W.run = true; W.runD = 0.82 * 44 * v.trailDz; Object.assign(v, { pitch: 0.1 + r() * 0.08, zoom: 1.5, fov: 50, yawAmp: 0.05, yawSpd: 0, camLive: 0.25, tz: 0 }); }   // 低く構えて、奥へ
    if (v.runNx && REC) { W.runD = 0.3 * 44 * v.trailDz; Object.assign(v, { tz: -0.45 * 44 * v.trailDz, zoom: 1.35, yawAmp: 0, camLive: 0.15 }); }   // 収録用：全体の位置から、そのまま降りながら奥へ（うしろへもどらない。回りこまない）
    else Object.assign(v, { pitch: Math.max(0.3, v.pitch - 0.15 - r() * 0.15), zoom: v.zoom * (1.08 + r() * 0.12) });   // 少し低く、少し寄る
  }],
  grid: [(W, r) => {   // グリッド：山脈を90度まわして、もう1つの山脈と重ねた正方形
    const v = W.v, N = 30, p = pick(r, [0, 1, 4, 5, 6, 8]);
    Object.assign(v, { kap: 0, poly: 0, trail: 1, trailN: N, trailDir: 1, trailDz: 2 / N, trailMode: 0, pitch: 0.7 + r() * 0.25, zoom: 0.95, bar: 0.3, fov: 34, mirror: 0, dual: 0, echo: 0,
      tz: -1.03, yawK: sgn(r) * (0.6 + r() * 0.3), yawAmp: 0.15, yawSpd: 0.12 * sgn(r), rollSpd: 0, spinSpd: 0, camLive: 0.4, hzOff: 1, refl: 0, floor: 0, grid: 0, ...STYLES[pick(r, ['line', 'line', 'thin'])] });
    W.lock = { roll: 0, spin: 0 };
    W.L = [{ a: 1, p, h: 1, m: 0, ...L0 }, { a: 1, p, h: 1, m: 0, ...L0, yr: 1 }, { ...W.L[2], a: 0, ...L0 }];
    [W.bgKind, W.bg] = darkBg(r);
  }, (W, r) => { W.v.pitch = 0.32 + r() * 0.15; W.v.yawK += 0.7 * sgn(r); W.v.zoom = 1.2; }],
  torus: [(W, r) => {   // 輪のまわりを巻く螺旋
    const v = W.v; Object.assign(v, { kap: PI, poly: 0, coilR: 0.12 + r() * 0.06, coilTurns: 5 + Math.floor(r() * 5), radial: 1, radSign: sgn(r), coilSpd: sgn(r) * (0.4 + r() * 0.4), strand: PI,
      bar: 0.45 + r() * 0.15, count: 50 + Math.floor(r() * 40), spine: 1, mirror: 0, dual: 0, echo: 0, pitch: 0.4 + r() * 0.4, zoom: 1, yawAmp: 0.6, yawSpd: 0.3, camLive: 0.8 });
    Object.assign(v, STYLES[pick(r, ['thin', 'dot', 'bar'])]); v.width = Math.min(v.width, 0.45);
    const nL = r() < 0.5 ? 2 : 1; W.L.forEach((L, j) => { L.a = j < (REC ? 2 : nL) ? 1 : 0; });   // 収録用：スペクトラム2つ
  }],
  sensu: [(W, r) => {   // 扇：とじた扇から（細い扇形）
    Object.assign(W.v, { kap: 0.55, poly: 0, sph: 0, mirror: 1, dual: 0, bar: 0.85, count: 64, ...STYLES.bar, width: 0.8, taper: 0, base: 0.75, spine: 1, peak: 0, echo: 0, cap: 0,
      glow: 0.7, stars: 0.6, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, pitch: 0.05, fov: 30, yawAmp: 0.25, yawSpd: 0.2, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.lock = { roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    W.L = [{ a: 1, p: P_SENSU, h: 2, m: 0, ...L0, oy: -0.3 }, { a: 1, p: P_HONE, h: 1, m: 0, ...L0, oy: -0.3, k: 15, kw: 1, kp1: 0, n: 11, bs: 2.4, wd: 0.22 },   // 骨：要から放射状に
      { a: 1, p: P_HONE, h: 1, m: 0, ...L0, oy: -0.3, k: 15, kw: 1, kp1: 1, n: 6, bs: 2.4, wd: 0.5 }];   // 持ち手：要の下に束ねた骨
    W.bgKind = W8(r, { paper: 1.2, black: 1, night: 1, warm: 0.8 }); W.bg = BGK[W.bgKind](r);
  }, (W, r) => { W.v.kap = 1.25 + r() * 0.2; W.v.zoom = 1.04; W.v.yawAmp = 0.3; W.v.rollK = 0; W.lock = { roll: 0, spin: 0 }; }],   // ぱっと開く
  sakura: [(W, r) => {   // 桜：5まいの花びらの花が一輪。ゆっくり回る
    const rs = sgn(r) * (0.15 + r() * 0.1);
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: 1, dual: 0, bar: 0.4, count: 110, ...STYLES[pick(r, ['bar', 'round', 'thin'])], taper: 0.6, base: 0.2, spine: 1, peak: 0, echo: 0, cap: 0,
      glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, pitch: 0.06, fov: 30, yawAmp: 0.3, yawSpd: 0.2, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.lock = { roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    W.L = [{ a: 1, p: pick(r, [P_SAKURA, P_SAKURA, P_SAKURA2]), h: 1, m: 0, ...L0, k: 14, kw: 1, kp2: 0.6, n: 170, rs, rw: 1 }, { ...W.L[1], a: 0, ...L0 }, { ...W.L[2], a: 0, ...L0 }];
    [W.bgKind, W.bg] = darkBg(r);
  }, (W, r) => { W.v.pitch = 0.3; W.v.yawAmp = 0.55; W.v.zoom = 1.06; W.lock = { roll: 0 }; }],
  snowflake: [(W, r) => {   // 雪の結晶：6本の腕。枝（棒）は腕から60度、外向き。腕ごとに、中心は低い音・先は高い音
    const rs = sgn(r) * (0.1 + r() * 0.08);
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: 0, dual: 0, bar: 0.42, count: 144, ...STYLES[pick(r, ['thin', 'bar', 'thin'])], taper: 0.5, base: 0.1, spine: 1, peak: 0, echo: 0, cap: 0,
      glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 0.92, zoomW: 1.06, pitch: 0.04, fov: 30, yawAmp: 0.25, yawSpd: 0.2, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.v.width = Math.min(W.v.width, 0.45);
    W.lock = { roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    W.L = [{ a: 1, p: P_SNOW, h: 1, m: 0, ...L0, k: 18, kw: 1, kp1: 6, kp2: 0.62, n: 144, rs, rw: 1 }, { ...W.L[1], a: 0, ...L0 }, { ...W.L[2], a: 0, ...L0 }];
    [W.bgKind, W.bg] = darkBg(r);
  }, (W, r) => { W.v.pitch = 0.32 + r() * 0.15; W.v.yawAmp = 0.5; W.v.zoom = 0.98; W.lock = { roll: 0 }; }],
  kaleido: [(W, r) => FEATURES.snowflake[0](W, r), (W, r) => {   // 万華鏡（雪の結晶の激レア）：鏡のように重なる模様。色がゆっくり回る
    const rs = W.L[0].rs || 0.12;
    Object.assign(W.v, { dual: 1, bar: 0.5, ...STYLES.thin, taper: 0.5, base: 0.1, pitch: 0.02, zoom: 1, zoomW: 1, yawAmp: 0.05, yawSpd: 0.1, glow: 1, camLive: 0.35 });
    W.L[0] = { ...W.L[0], hw: 1 };
    W.L[1] = { a: 1, p: pick(r, [P_SAKURA, P_AURORA2, P_GALAXY2]), h: 1.1, m: 2, ...L0, k: 18, kw: 1, kp1: 6, kp2: 0.42, n: 144, rot: PI / 6, rs: -rs * 1.6, rw: 1, hw: 1 };
    W.L[2] = { a: 1, p: pick(r, [P_GOLD, P_AURORA, P_RIPPLE]), h: 1.4, m: 1, ...L0, k: 22, kw: 1, kp1: 12, kp2: 0.74, n: 144, rs: rs * 0.5, rw: 1, hw: 1 };
    W.lock = { yaw: 0, roll: 0, spin: 0, twPh: 0, coilPh: 0 };
  }],
  galaxy: [(W, r) => {   // 銀河：うずまきの腕2本の円盤。腕の幅が音（中心は低い音で明るい）。ゆっくり回る
    const rs = sgn(r) * (0.12 + r() * 0.08), wn = 0.72 + r() * 0.25;
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: 0, dual: 1, bar: 0.34, count: 200, ...STYLES[pick(r, ['thin', 'dot', 'thin'])], taper: 0.4, base: 0.05, spine: 0, peak: 0, echo: 0, cap: 0,
      glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, zoomW: 0.72, pitch: 0.95, fov: 32, yawAmp: 0.3, yawSpd: 0.15, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.v.width = Math.min(W.v.width, 0.5);
    W.lock = { roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    W.L = [{ a: 1, p: P_GALAXY, h: 1, m: 0, ...L0, k: 19, kw: 1, kp1: 2, kp2: wn, n: 200, rs, rw: 1 },
      { a: 1, p: P_GALAXY2, h: 0.5, m: 2, ...L0, k: 19, kw: 1, kp1: 2, kp2: wn, n: 160, rot: PI / 2, rs, rw: 1 }, { ...W.L[2], a: 0, ...L0 }];
    W.bgKind = W8(r, { night: 1, deep: 1, black: 1, navy: 0.6 }); W.bg = BGK[W.bgKind](r);
  }, (W, r) => { W.v.pitch = 0.42 + r() * 0.12; W.v.zoom = 1.06; W.v.zoomW = 0.8; W.v.yawAmp = 0.5; W.lock = { roll: 0 }; }],   // ななめから
  donut: [(W, r) => {   // ドーナツ：輪の表面をらせんでおおう棒（上・外・内・下、すべての向き）。上半分はピンクのアイシング、下半分は生地
    const rs = sgn(r) * (0.18 + r() * 0.1);
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: 0, dual: 0, bar: 0.32, count: 150, ...STYLES[pick(r, ['thin', 'dot', 'thin'])], taper: 0.3, base: 0.12, spine: 1, peak: 0, echo: 0, cap: 0,
      glow: 0.8, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, zoomW: 0.78, pitch: 0.6 + r() * 0.15, fov: 30, yawAmp: 0.3, yawSpd: 0.2, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.v.width = Math.min(W.v.width, 0.45);
    W.lock = { roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    W.L = [{ a: 1, p: P_ICING, h: 1, m: 0, ...L0, k: 20, kw: 1, kp1: 2, kp2: 10, n: 440, rs, rw: 1 }, { a: 1, p: P_ICING, h: 0.9, m: 0, ...L0, k: 20, kw: 1, kp1: 3, kp2: 8, n: 340, rs, rw: 1 },   // アイシング（外側・内側の2枚）
      { a: 1, p: P_DOUGH, h: 0.8, m: 2, ...L0, k: 20, kw: 1, kp1: 1, kp2: 15, n: 470, rs, rw: 1 }];   // 生地
    W.bgKind = W8(r, { night: 1, black: 1, deep: 1, navy: 1, paper: 0.8, warm: 0.6 }); W.bg = BGK[W.bgKind](r);
  }, (W, r) => { W.v.pitch = 0.18 + r() * 0.1; W.v.zoom = 1.06; W.v.zoomW = 0.86; W.v.yawAmp = 0.5; W.lock = { roll: 0 }; }],   // 横から：アイシングと生地のさかいめ
  ripple: [(W, r) => {   // 波紋：水面の輪。いまの音が中心の輪。少し前の音ほど外の輪へ広がって、低くなる
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: 1, dual: 0, bar: 0.55, count: 120, ...STYLES[pick(r, ['thin', 'line', 'dot'])], taper: 0, base: 0.04, spine: 0, peak: 0, echo: 0, cap: 0,
      trail: 1, trailMode: 1, trailN: 16, trailExp: 0.16, trailSy: -1.1, trailDir: 1, trailDz: 0.1, fitK: 1, fitW: 1.05, fitH: 0.62, fitCy: 0,   // 広がった輪まで入るように、決まった枠で写す
      glow: 1, stars: 0.6, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1.5, pitch: 0.62, fov: 32, yawAmp: 0.3, yawSpd: 0.15, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.lock = { roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    W.L = [{ a: 1, p: P_RIPPLE, h: 1, m: 0, ...L0, k: 21, kw: 1, kp2: 0.25, n: 96 }, { ...W.L[1], a: 0, ...L0 }, { ...W.L[2], a: 0, ...L0 }];
    W.bgKind = W8(r, { sea: 1.4, night: 1, deep: 1 }); W.bg = BGK[W.bgKind](r);
  }, (W, r) => { W.v.pitch = 1.15; W.v.zoom = 1.45; W.v.fitH = 0.9; W.v.yawAmp = 0.4; W.lock = { roll: 0 }; }],   // 上から
  baran: [(W, r) => {   // バラン（お寿司の仕切りの葉）：とがった棒がすきまなく並ぶ。前と奥に2枚
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: r() < 0.5 ? 1 : 0, dual: 0, bar: 0.75 + r() * 0.2, count: 26 + Math.floor(r() * 14), ...STYLES.bar, width: 1, taper: 1, base: 0.3,
      spine: 0, peak: 0, echo: 0, cap: 0, glow: 0, stars: 0, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, layerDepth: 0.2,
      zoom: 1, pitch: 0.14, fov: 30, yawAmp: 0.4, yawSpd: 0.3, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.lock = { yaw: 0, roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    W.L = [{ a: 1, p: P_BARAN, h: 1, m: 0, ...L0, oy: -0.04 }, { a: 1, p: P_BARAN2, h: 1.2, m: 2, ...L0, oy: 0.06, us: 0.5 }, { ...W.L[2], a: 0, ...L0 }];
    W.bgKind = W8(r, { paper: 1.2, white: 0.6, black: 1, night: 1, sea: 0.4 }); W.bg = BGK[W.bgKind](r);
  }, (W, r) => {   // くるっと丸まって、輪のバランに
    Object.assign(W.v, { kap: PI, pitch: 0.5 + r() * 0.25, zoom: 1.05, yawAmp: 0.5, spinSpd: sgn(r) * (0.15 + r() * 0.15), layerDepth: 0.16 });
    W.L[0].oy = 0; W.L[1].oy = 0; W.lock = { roll: 0 }; W.carryOut = true;   // バランの見た目のまま、次の形へ
  }],
  kurage: [(W, r) => {   // クラゲ：傘はらせんの棒（ふちがひだ）、足は傘のふちから下へゆれる。2拍ごとに拍動
    Object.assign(W.v, { kap: 0, poly: 0, sph: 0, mirror: 0, dual: 0, bar: 0.5, count: 150, ...STYLES[pick(r, ['thin', 'dot', 'beam', 'thin'])], spine: 1, peak: 1, echo: 0, cap: 0,
      glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, pitch: 0.12 + r() * 0.12, fov: 32, yawAmp: 0.45, yawSpd: 0.25, rollSpd: 0, spinSpd: 0, camLive: 0.6 });
    W.v.width = Math.min(W.v.width, 0.45); W.v.taper = 0.8;
    W.lock = { roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    const rs = sgn(r) * (0.12 + r() * 0.1), kp1 = 1.3 + r() * 0.15;
    W.L = [{ a: 1, p: P_JELLY, h: 0.75, m: 0, ...L0, k: 1, kw: 1, kp1, kp2: 6 + r() * 3, n: 150, rs, rw: 1, oy: -0.05 },
           { a: 1, p: P_JELLY2, h: 2.3 + r() * 0.4, m: 1, ...L0, k: 2, kw: 1, kp1, kp2: 0.86, n: 30 + Math.floor(r() * 14), rs, rw: 1, oy: -0.05 },
           { a: r() < 0.65 ? 1 : 0, p: P_JELLY, h: 2.7, m: 3, ...L0, k: 2, kw: 1, kp1, kp2: 0.34, n: 20, rs, rw: 1, oy: -0.05 }];
    if (lack('sea_kurage') && r() < 0.45) { W.bgKind = 'sea'; W.bg = BGK.sea(r); } else [W.bgKind, W.bg] = darkBg(r);   // 海のクラゲがまだなら、海が出やすい
  }, (W, r) => {   // 少し上へ。下から見上げる
    W.v.pitch = -0.28 - r() * 0.15; W.v.yawAmp = 0.7; W.v.zoom = 1.08; W.L.forEach(L => { L.oy = 0.1; });
  }],
  fish: [(W, r) => {   // 魚：かんたんな輪郭の線から音の棒（目はなし）
    Object.assign(W.v, { kap: PI, poly: 0, sph: 0, mirror: 1, dual: 0, bar: 0.45 + r() * 0.15, count: 90 + Math.floor(r() * 40), ...STYLES[pick(r, ['thin', 'dot', 'bar', 'round'])], spine: 1, peak: 0, echo: 0, cap: 0,
      glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, pitch: 0.05, fov: 30, yawAmp: 0.25, yawSpd: 0.3, rollSpd: 0, spinSpd: 0, camLive: 0.5 });
    W.v.width = Math.min(W.v.width, 0.55);
    W.lock = { yaw: 0, roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    const x0 = -0.1;
    W.L = [{ a: 1, p: P_FISH, h: 1, m: 0, ...L0, k: 4, kw: 1, ox: x0 }, { a: 0, p: 4, h: 0.7, m: 2, ...L0, sc: 0.1, ox: x0 + 0.53, oy: 0.1 }, { ...W.L[2], a: 0, ...L0 }];
    [W.bgKind, W.bg] = darkBg(r);
  }, (W, r) => {   // くるっと向きを変えて泳ぐ
    const x0 = 0.1; W.L[0].ox = x0; W.L[1].ox = x0 + 0.53; W.v.yawK += sgn(r) * PI; W.v.yawAmp = 0.35; W.v.pitch = 0.12;
    W.lock = { yaw: PI, roll: 0, spin: 0 };
  }],
  gear: [(W, r) => {   // 歯車：3つの円のスペクトラムが噛み合って回る（歯の大きさはそろえる）
    const n0 = 16 + Math.floor(r() * 5), n = [n0, Math.round(n0 * (0.58 + r() * 0.1)), Math.round(n0 * (0.42 + r() * 0.06))], sc = n.map(k => k / n0);
    const bar = 0.16, base = 1.2, Ht = HW * bar * (base + 0.38), rad = sc.map(s => s / PI);   // 歯の長さは、ほぼ一定（音で少しのびる）
    const fl = sgn(r), a1 = fl * (0.25 + r() * 0.4), a2 = a1 - fl * (1.05 + r() * 0.4);
    const ctr = [[0, 0], [Math.cos(a1) * (rad[0] + rad[1] + Ht), Math.sin(a1) * (rad[0] + rad[1] + Ht)], [Math.cos(a2) * (rad[0] + rad[2] + Ht), Math.sin(a2) * (rad[0] + rad[2] + Ht)]];
    const mx = (ctr[0][0] + ctr[1][0] + ctr[2][0]) / 3, my = (ctr[0][1] + ctr[1][1] + ctr[2][1]) / 3;
    const fr = x => x - Math.floor(x), uAt = (b, rot) => ((PI / 2 - b + rot) / PI + 1) / 2;   // その向きの棒の位置（u）
    const rot = [r() * TAU, 0, 0], w0 = sgn(r) * (0.45 + r() * 0.25);
    for (const [k, a] of [[1, a1], [2, a2]]) { const f0 = fr(uAt(a, rot[0]) * n[0]), u1 = fr(0.5 - f0) / n[k]; rot[k] = PI * (2 * u1 - 1) - PI / 2 + a + PI; }   // 歯と歯のすきまが向かい合うように
    Object.assign(W.v, { kap: PI, poly: 0, sph: 0, mirror: 1, dual: 0, bar, count: n0, ...STYLES[pick(r, ['pillar', 'voxel', 'pillar', 'block'])], width: 0.46, taper: 0, base, spine: 1, peak: 0, echo: 0,
      cap: 0, glow: 1, stars: 1, floor: 0, refl: 0, grid: 0, scan: 0, ink: 0, hzOff: 1, zoom: 1, pitch: 0.18, fov: 30, yawAmp: 0.35, yawSpd: 0.25, rollSpd: 0, spinSpd: 0, camLive: 0.4 });
    W.lock = { roll: 0, spin: 0, twPh: 0, coilPh: 0 };
    const p = shuffle([P_STEEL, 6, P_COPPER, P_STEEL], r);
    W.L = [0, 1, 2].map(j => ({ a: 1, p: p[j], h: 1 / sc[j], m: [0, 2, 1][j], ...L0, sc: sc[j], ox: ctr[j][0] - mx, oy: ctr[j][1] - my, rot: rot[j], n: n[j], rs: w0 * n0 / n[j] * (j ? -1 : 1), rw: 1 }));
    [W.bgKind, W.bg] = darkBg(r);
  }, (W, r) => {   // 横から見て、厚みを見せる
    W.v.pitch = 0.5 + r() * 0.25; W.v.yawAmp = 0.75; W.v.yawSpd = 0.3; W.v.zoom = 1.08; W.lock = { spin: 0 };
  }],
  saturn: [(W, r) => {   // 土星（うにの派生）：まず星。輪はつぎに、星の表面から広がる
    Object.assign(W.v, { sph: 1, sphF: 0, squash: 1, sphTurns: 12 + r() * 4, bar: 0.42, count: 170, spine: 1, mirror: 0, dual: 0, kap: PI, poly: 0,
      spinSpd: sgn(r) * (0.15 + r() * 0.15), pitch: 0.2 + r() * 0.1, zoom: 1, yawAmp: 0.35, yawSpd: 0.2, hzOff: 1, camLive: 0.6, echo: 0, cap: 0, peak: 1, glow: 1, stars: 1, floor: 0, refl: 0, grid: 0 });
    Object.assign(W.v, STYLES[pick(r, ['thin', 'dot', 'thin'])]); W.v.width = Math.min(W.v.width, 0.5);
    W.lock = { roll: 0 };
    W.L = [{ a: 1, p: P_SATURN, h: 0.6, m: 0, ...L0 }, { a: 0, p: pick(r, [6, 4, P_SATURN]), h: 1.35, m: 2, ...L0, k: 3, kw: 1, kp1: 0.18 + r() * 0.1, kp2: 0.56, n: 220, rs: sgn(r) * 0.16, rw: 1 }, { ...W.L[2], a: 0, ...L0 }];
    [W.bgKind, W.bg] = darkBg(r);
    if (REC) { Object.assign(W.v, { yawK: W.v.yawK - 1.2, yawSpd: 0, yawAmp: 0.08, pitch: 0.05, zoom: 1.08, camLive: 0.3 }); W.lock = { roll: 0 }; }   // 収録用：星になりながら、横へ回りこんで低く
  }, (W, r) => { W.L[1].a = 1; W.L[1].kp2 = 0.92 + r() * 0.1; W.v.zoom = 0.95; W.v.yawAmp = 0.5; W.v.pitch = 0.22 + r() * 0.12; W.winAll = 'layers-long';
    if (REC) { Object.assign(W.v, { yawK: W.v.yawK + 2.6, yawSpd: 0, yawAmp: 0.08, pitch: 0.15, zoom: 1.75, camLive: 0.3 }); W.lock = { roll: 0 }; }   // 収録用：輪が広がるあいだに、ぐっと近づきながら反対側へ大きく回りこむ
  }],
};
// 魚の派生（それぞれ20%）：1小節目はふつうの魚、そのあと発達する
FEATURES.sailfish = [(W, r) => { FEATURES.fish[0](W, r); W.L[0].kp2 = 1; }, (W, r) => { FEATURES.fish[1](W, r); W.L[0].kp1 = 1; W.L[0].p = P_SAIL; W.v.zoom = 0.95; }];
FEATURES.oarfish = [(W, r) => { FEATURES.fish[0](W, r); W.L[0].kp2 = 2; }, (W, r) => { FEATURES.fish[1](W, r); W.L[0].kp1 = 1; W.L[0].p = P_OAR; W.L[0].h = 1.15; W.L[0].bs = 0.3; W.v.yawAmp = 0.2; }];   // とさかは音が小さくても長く
// 合体：分裂した並びのまま、つぎの形になる（ソフトクリームは1つずつフレーバーがちがう）
const FORCE_JACK = new URLSearchParams(location.search).get('jack') || '';   // 確認用
const FORCE_MARK = new URLSearchParams(location.search).get('mark') || '';
const FORCE_RUN = !!new URLSearchParams(location.search).get('run'), FORCE_TPLAIN = !!new URLSearchParams(location.search).get('tplain'), FORCE_PIANO = !!new URLSearchParams(location.search).get('piano'), FORCE_FX = !!new URLSearchParams(location.search).get('fx');   // 確認用   // 確認用：ff / rew（次の閉じた形を三角形のマークに）
const JACK = {
  cream: Object.assign((W, r) => { FEATURES.tornado[0](W, r); FEATURES.tornado[1](W, r);
    const rs = W.L[0].rs; W.L[1] = { ...W.L[2], kp1: PI, p: FLAVORS.choco }; W.L[2].p = FLAVORS.vanilla; W.L[0].rs = rs; W.flavor = 'all'; }, { feature: 'tornado', step: 1 }),
  snow: Object.assign((W, r) => { FEATURES.snowflake[0](W, r); W.v.yawAmp = 0.4; }, { feature: 'snowflake', step: 0 }),   // 雪の結晶が舞う
  hanabi: Object.assign((W, r) => FEATURES.hanabi[0](W, r), { feature: 'hanabi', step: 0 }),
  kurage: Object.assign((W, r) => FEATURES.kurage[0](W, r), { feature: 'kurage', step: 0 }),
  crown: Object.assign((W, r) => FEATURES.crown[0](W, r), { feature: 'crown', step: 0 }),
};
const FLAVOR_KEYS = ['vanilla', 'choco', 'strawberry', 'matcha', 'mix'];
const RARE = ['telescope', 'kaleido', 'sailfish', 'oarfish'];   // 別のグラフィックの中で、ときどき出る
const RETIRED = ['fish', 'sailfish', 'oarfish'];   // もう出さない（浮いて見えるので。前に撮った場面へもどれるよう、中身は残す）
const FEATURE_KEYS = Object.keys(FEATURES).filter(k => !RARE.includes(k) && !RETIRED.includes(k));
// 出る順番：全部を1回ずつシャッフルした並びをつなげる（同じものが続かないように）
const TWICE = ['uni', 'tornado', 'cylinder', 'snowflake', 'kurage'];   // レアの元になる形（分裂・ソフトクリーム・望遠鏡・万華鏡・海のクラゲ）は、ほかの2倍出る
const makeFeatureSeq = () => { const r = mulberry(SEED * 13 + 5), seq = [];
  for (let k = 0; k < 60; k++) seq.push(...shuffle([...FEATURE_KEYS.filter(n => n !== 'baran' || k % 2 === 0), ...TWICE], r));   // バランは半分の回数
  for (let i = 1; i < seq.length; i++) {   // 同じものが続けて出ない（同じ周の中でも重ならない）
    const bad = j => seq[j] === seq[j - 1] || (j > 1 && seq[j] === seq[j - 2]) || (j + 1 < seq.length && seq[j] === seq[j + 1]) || (j + 2 < seq.length && seq[j] === seq[j + 2]);
    if (!bad(i)) continue;
    for (let j = i + 3; j < Math.min(seq.length, i + 40); j++) { [seq[i], seq[j]] = [seq[j], seq[i]]; if (!bad(i) && !bad(j)) break; [seq[i], seq[j]] = [seq[j], seq[i]]; }
  }
  return seq; };
let FEATURE_SEQ = makeFeatureSeq();
const FP_CACHE = new Map();
function featurePlan(loop) {   // その周の特徴的なグラフィック：曲ごとに決まった場所に1つずつ（富士山・星座は別の枠）
  if (REC && SG.key === 'fuji') return { ...REC_FP };
  const key = SEED + '|' + SG.key + '|' + loop; if (FP_CACHE.has(key)) return FP_CACHE.get(key);   // その周の予定は、はじめに決めたまま（図鑑が埋まっても途中で変わらない）
  const m = featurePlan0(loop); FP_CACHE.set(key, m); if (FP_CACHE.size > 400) FP_CACHE.delete(FP_CACHE.keys().next().value); return m;
}
function featurePlan0(loop) {
  const force = new URLSearchParams(location.search).get('feature');
  const r = mulberry(SEED * 31 + loop * 101 + 7), m = {}, n = SG.slots.length;
  const r2 = mulberry(SEED * 57 + loop * 3 + 11);
  const names = force ? force.split(',') : SG.slots.map((_, k) => FEATURE_SEQ[(loop * n + k + SG.seqOff) % FEATURE_SEQ.length])
    .map(n => n === 'cylinder' && r2() < (lack('telescope') ? 0.45 : 0.1) ? 'telescope' : n === 'snowflake' && r2() < (lack('kaleido') ? 0.45 : 0.1) ? 'kaleido' : n);
  SG.slots.forEach((sl, k) => {
    const name = names[k]; if (!name || !FEATURES[name]) return;
    const len = FEATURES[name].length, starts = len >= 3 && sl.long ? sl.long : sl.starts, ok = starts.filter(b => b + 2 * (len - 1) <= sl.last);
    const b = pick(r, ok.length ? ok : [starts[0]]);
    for (let q = 0; q < len; q++) m[b + 2 * q] = [name, q];
  });
  return m;
}
// 重ね技が多すぎるとぐちゃぐちゃになるので、基本の目標点では立体の技は使わない・レイヤーは少なめに
function simplify(W) {
  const v = W.v, L = W.L, vis = () => L.filter(l => l.a > 0.5).length;
  v.bar = clamp(v.bar, 0.34, 1.3);
  if (vis() >= 3) { v.echo = 0; v.dual = 0; v.mirror = 0; v.layerDepth = 0; }
  if (v.dual > 0.5 && (v.mirror > 0.5 || v.echo > 0.5)) { v.mirror = 0; v.echo = 0; }
  if (v.yawAmp > 1.2 && v.thick < 0.5) v.yawAmp = 0.6;
  if (v.fov > 42) v.fov = 30 + W.r() * 10;
  if (vis() === 0) L[0].a = 1;
}

// ---------- 星座：1曲目に出てくる形からなれそうな星座を、スペクトラムの形にした音（富士山と同じように無理やりつくる） ----------
// pts：形（低い音 u=0 → 高い音 u=1 の高さ）、dual：下側にものびる（上下対称の形）、stars：星の位置 [u, 上1/下-1/線上0]、edges：星をつなぐ線
const MOTIFS = {   // いまは、曲を切りかえるきっかけの形だけ
  sankaku: { n: 'さんかく座', dual: 0, pts: [[0.08, 0], [0.5, 1], [0.92, 0]], stars: [[0.12, 0], [0.5, 1], [0.88, 0]], edges: [[0, 1], [1, 2], [2, 0]] },
};
for (const id in MOTIFS) Object.assign(MOTIFS[id], { song: 'hoshi', zk: 'cons:' + id });
// 和の形（3曲目）：七夕。天の川（低い帯）をはさんで、織姫（ベガ）と彦星（アルタイル）の高い星。金の線が川をわたって2つを結ぶ
MOTIFS.tanabata = { n: '七夕', dual: 0, song: 'wa', zk: 'wa:tanabata',
  pts: [[0.31, 0], [0.38, 0.02], [0.4, 1], [0.42, 0.02], [0.49, 0.03], [0.52, 0.3], [0.57, 0.4], [0.62, 0.34], [0.67, 0.42], [0.71, 0.3], [0.74, 0.03], [0.835, 0.02], [0.855, 0.9], [0.875, 0.02], [0.93, 0]],
  stars: [[0.4, 1, 1.9], [0.855, 1, 1.7], [0.56, 0.7], [0.63, 0.55], [0.69, 0.75]], edges: [[0, 1]] };   // 星の山は細くとがらせ（倍音の細かい高めの音域）、織姫・彦星の印は大きく。川の中の小さな星は線でつながない
// もう出さない（七夕に交代）：星の家紋。前に撮った場面へもどれるよう残す。スペクトラムが丸い紋になり、その中の星を線で結ぶと五芒星（晴明桔梗のような「丸に星」）
{
  const a = 0.2, circ = u => Math.sqrt(Math.max(0, 1 - ((u - 0.5) / a) ** 2)), rho = 0.78;
  const pts = Array.from({ length: 33 }, (_, i) => { const u = 0.5 - a + 2 * a * i / 32; return [u, circ(u)]; });
  const stars = [0, 1, 2, 3, 4].map(k => { const th = Math.PI / 2 + k * 2 * Math.PI / 5, u = 0.5 + a * rho * Math.cos(th), y = rho * Math.sin(th);
    return [u, y / Math.max(0.05, circ(u))]; });   // 高さは、その位置のシルエットに対する割合
  MOTIFS.kamon = { n: '星の家紋', dual: 1, bar: 0.9, pts, stars, edges: [[0, 2], [2, 4], [4, 1], [1, 3], [3, 0]], song: 'retired', zk: 'wa:kamon' };
}
for (const id in MOTIFS) {   // 形 → 鳴らす音の大きさ（山並みにする変換を逆算）→ 画面に出る形（星の高さに使う）
  const M = MOTIFS[id], xs = M.pts.map(p => p[0]), ys = M.pts.map(p => p[1]);
  const h = KF.map((_, k) => { const u = (k + 0.5) / K; if (u <= xs[0] || u >= xs[xs.length - 1]) return 0; let j = 1; while (xs[j] < u) j++; return ys[j - 1] + (ys[j] - ys[j - 1]) * (u - xs[j - 1]) / (xs[j] - xs[j - 1]); });
  M.db = h.map((v, k) => RANGE * Math.pow(Math.max(v, 1e-4), 1 / CURVE) - RANGE - SLOPE * Math.log2(KF[k] / 1000));
  M.disp = toMountain(M.db);
}
const MOTIF_SEQ = {};
const FORCE_CONS = (new URLSearchParams(location.search).get('cons') || '').split(',').filter(k => MOTIFS[k]);   // 確認用
function motifsOf(loop) {   // その周の「形の音」（ブレイクの最後の一拍に1つ）。星座・和は、きっかけの形が2周に1回出る
  const keys = Object.keys(MOTIFS).filter(k => MOTIFS[k].song === SG.key), tz = Object.keys(TRIGGERS[SG.key] || {});
  const trig = keys.filter(k => tz.includes(MOTIFS[k].zk)), rest = keys.filter(k => !trig.includes(k));
  const seq = MOTIF_SEQ[SG.key] || (MOTIF_SEQ[SG.key] = (() => { const r = mulberry(SEED * 17 + 3 + SG.seqOff), q = []; for (let k = 0; k < 40; k++) { const p = shuffle(rest.slice(), r); if (q.length && p[0] === q[q.length - 1]) p.push(p.shift()); q.push(...p); } return q; })());
  const force = FORCE_CONS.filter(k => MOTIFS[k].song === SG.key), h = Math.floor(loop / 2);
  const fq = REQ_M && REQ_M.motif && REQ_M.song === SG.key ? REQ_M : null;   // リクエストされた形の音（その1回だけ）
  return Object.entries(SG.scenes).map(([b, mb], k) => ({ bar: +b, t: T(mb, 3) + 0.07,
    id: SG.key === 'fuji' ? 'fuji' : fq && Math.abs(loop * DUR + T(mb, 3) + 0.07 - fq.tEv) < 0.05 ? fq.motif : force.length ? force[(loop + k) % force.length] : (!rest.length || loop % 2) ? trig[h % trig.length] : seq[h % seq.length] }));
}
// ---------- 1周の目標点。[小節, パート]（曲ごと） ----------
const WPS = new Map();
const wpTime = i => Math.floor(i / PLAN.length) * DUR + PLAN[pmod(i)][0] * BAR;
const motifAbs = i => Math.floor(i / PLAN.length) * DUR + T(SG.scenes[PLAN[pmod(i)][0]], 3) + 0.07;
const moodOf = m => ({ ...MOODS[m], ...(SG.moods[m] || {}) });
// 変化の時間：小節の頭をはさんで。次の変化は前の変化が終わってから（重ならない＝瞬間移動しない）
function spanOf(i) {
  const [bar, mood] = PLAN[pmod(i)], t = wpTime(i), tp = wpTime(i - 1), tn = wpTime(i + 1);
  let s = t - 0.55 * (t - tp), e = t + 0.4 * (tn - t);
  if (SG.fast.includes(bar) && i > 0) { s = t - SG.fastLead; e = t + 0.45 * BAR; }   // 形の音が消えてから一気に
  if (mood === 'poster' || mood === 'cons') e = motifAbs(i) + 0.05;          // カメラは、形の音と同時に正面へ
  if (REC && pmod(i) === 0 && i > 0) { s = t; e = t + 0.5; }   // 収録用：1周の終わりまで、山脈を駆け抜けたまま
  else if (REC && i > 0 && mood !== 'poster' && !SG.fast.includes(bar)) { s = t - (REC_LEAD[bar] ?? 1) * BAR; e = t + (REC_TAIL[bar] ?? 0) * BAR; }   // 収録用：1小節前から変わり、小節の頭でぴったりそろう
  return [s, e];
}
const LKEYS = ['a', 'h', 'm', 'ox', 'oy', 'sc', 'rot', 'us', 'k', 'kw', 'kp1', 'kp2', 'n', 'rs', 'rw', 'tp', 'bs', 'cr', 'yr', 'hw'];
function copyWP(P) { return { v: { ...P.v }, L: P.L.map(L => ({ ...L0, ...L })), bg: { ...P.bg, sky: P.bg.sky.slice(), gnd: P.bg.gnd.slice() }, bgKind: P.bgKind, lock: {}, win: {}, lockTall: null }; }
function wp(i) {
  if (i < 0) i = 0;
  let W = WPS.get(i); if (W) return W;
  const loop = Math.floor(i / PLAN.length), [bar, mood] = PLAN[pmod(i)], r = mulberry(SEED + i * 7919 + ({ fuji: 0, hoshi: 50021, wa: 90011 }[SG.key] || 0));
  const t = wpTime(i), RQ = REQ.get(i); let FP = featurePlan(loop);
  if (RQ) { FP = { ...FP }; if (RQ.fp) FP[bar] = RQ.fp; else delete FP[bar]; }   // リクエスト：この目標点は、呼ばれた形に
  if (i === 0) {   // 最初：ポスターに近い、静かな地平線
    W = { v: posterV(), L: POSTER_L(), bgKind: 'night', bg: BGK.night(), lock: {}, win: {} };
    Object.assign(W.v, STYLES[pick(r, ['line', 'bar', 'thin', 'beam'])]); W.v.cap = r() < 0.4 ? 1 : 0; W.v.count = pick(r, [64, 80, 100, 128]); W.v.camLive = 0.5;
    W.L[0].p = pick(r, [0, 1, 3]); if (r() < 0.5) { W.L[1].a = 1; W.L[1].p = pick(r, [1, 3, 4].filter(p => p !== W.L[0].p)); W.L[1].h = 1.05; }
    W.s = W.e = t;
  } else {
    const P = wp(i - 1); [W] = [copyWP(P)]; W.r = r; W.touched = new Set(); W.mood = mood;
    // 望遠鏡のあと：奥の星（レイヤー2）が、そのまま次の形（レイヤー0）に変わる。通りぬけた筒（レイヤー0）はレイヤー2へ移して消す
    if (REC && P.recDive && mood !== 'dropCam') W.lhide = [2];   // 収録用：くぐりぬけた筒は、もうカメラのうしろ
    else if (P.feature === 'telescope' && P.fstep === FEATURES.telescope.length - 1 && mood !== 'dropCam' && !(FP[bar] && FP[bar][0] === 'telescope')) {
      W.L = [{ ...P.L[2] }, { ...P.L[1] }, { ...P.L[0] }]; W.lsrc = [2, 1, 0];
    }
    const [s, e0] = spanOf(i), e = Math.min(e0, spanOf(i + 1)[0] - 0.02);
    W.s = s; W.e = e;
    if (mood === 'poster') {   // 富士山：見た目は小節14の前半までにポスターへ。カメラだけ、かくれた山の音と同時に正面へ
      W.v = { ...posterV(), yawK: P.v.yawK, rollK: P.v.rollK }; W.L = POSTER_L(); W.bgKind = 'night'; W.bg = BGK.night();
      stagger(W, P, ['color', 'shape', 'coil', 'twist', 'trail', 'fly', 'style', 'layers', 'fx', 'spin'], r, 0.5, 0.62);
      const fs = (motifAbs(i) - 0.32 - s) / (e - s), fe = (motifAbs(i) + 0.02 - s) / (e - s);
      W.win.cam = [fs, fe]; W.win.lock = [fs, fe];
      W.lock = { yaw: 0, roll: 0, spin: 0, twPh: 0, coilPh: 0 }; W.motifT = motifAbs(i); W.scene = 'fuji';
    } else if (mood === 'cons') {   // 星座：地平線（上下対称の形は、まん中に）。カメラは形の音と同時に正面へ
      const k = Object.keys(SG.scenes).map(Number).indexOf(bar), id = motifsOf(loop)[k].id, M = MOTIFS[id];
      W.v = { ...posterV(), yawK: P.v.yawK, rollK: P.v.rollK };
      Object.assign(W.v, STYLES[pick(r, ['bar', 'thin', 'line', 'bar', 'dot'])]);
      const two = M.dual > 0.5;
      Object.assign(W.v, { dual: M.dual, count: pick(r, [80, 96, 110]), bar: M.bar || (two ? 0.62 : 0.92), cap: two ? 0 : 1, glow: 1, stars: 1, floor: two ? 0 : 1, refl: two ? 0 : 1, grid: two ? 0 : 1, hzOff: two ? 1 : 0, zoom: two ? 1.02 : 1 });
      W.bgKind = pick(r, SG.look.bgs); W.bg = BGK[W.bgKind](r);
      if (!bgDark(W.bg)) { W.bg.cap = SG.key === 'wa' ? '#c8952a' : '#5d6f96'; W.consCol = SG.key === 'wa' ? [0.7, 0.48, 0.1] : [0.2, 0.26, 0.42]; }   // 明るい背景：頂は金箔、七夕の線は濃い金（紙の上でも見えるように）
      const pal = W.bgKind === 'paper' && SG.key === 'wa' ? pick(r, [11, 7]) : (p => p === 'sensu' ? P_SENSU : p)(pick(r, SG.look.pals));   // 紙には墨か朱
      W.L = [{ a: 1, p: pal, h: 1, m: 0, ...L0 }, { a: 0, p: 1, h: 1, m: 2, ...L0 }, { a: 0, p: 3, h: 1, m: 1, ...L0 }];
      stagger(W, P, ['color', 'shape', 'coil', 'twist', 'trail', 'fly', 'style', 'layers', 'fx', 'spin', 'split'], r, 0.5, 0.62);
      const lead = 1.1;   // 回っているカメラは、早めに正面へ戻しはじめる（急に振り向かないように）
      const fs = (motifAbs(i) - lead - s) / (e - s), fe = (motifAbs(i) + 0.02 - s) / (e - s);
      W.win.cam = [fs, fe]; W.win.lock = [fs, fe];
      W.lock = { yaw: 0, roll: 0, spin: 0, twPh: 0, coilPh: 0 }; W.motifT = motifAbs(i); W.scene = 'cons'; W.cons = id;
    } else if (mood === 'recCam') {   // 収録用：形はそのままで、カメラだけ決まった動き
      W.feature = P.feature; W.fstep = P.fstep; W.lockTall = P.lockTall; W.tallSwap = P.tallSwap;
      REC_CAM[bar](W); stagger(W, P, ['cam'], r, 0);
    } else if (mood === 'dropCam') {   // サビの間の小節：カメラだけ動く（特徴的なグラフィックの間はそのまま）
      W.feature = P.feature; W.fstep = P.fstep; W.flavor = P.flavor; W.lockTall = P.lockTall; W.tallSwap = P.tallSwap; W.carryOut = P.carryOut; W.carried = P.carried;
      W.baran = P.baran;
      if (P.mark) { W.mark = P.mark; W.markL1 = P.markL1; W.lock = { spin: 0, roll: 0, yaw: 0 }; }   // マークは向きを変えない
      else if (P.piano) { W.piano = true; W.pianoV = P.pianoV; W.pianoL = P.pianoL; W.lock = { roll: 0, spin: 0 }; }   // ピアノもそのまま
      else if (P.fx) { W.fx = true; W.fxV = P.fxV; W.fxL = P.fxL; W.lock = { roll: 0, spin: 0 }; }   // FXも
      else if (!P.feature || ['dna', 'uni', 'cylinder', 'torus', 'baran', 'kurage', 'gear', 'saturn', 'infinity', 'aurora', 'crown', 'sakura', 'snowflake', 'galaxy', 'donut'].includes(P.feature)) {
        const ms = ['orbit', 'roll', 'zoom', 'tilt', 'flip', 'roll'], n = 1 + (r() < 0.5 ? 1 : 0);
        shuffle(ms, r).slice(0, n).forEach(m => MOVES[m](W, r, moodOf('drop')));
      }
      stagger(W, P, ['cam'], r, 0.3);
    } else if (FP[bar]) {   // 特徴的なグラフィック
      const [name, k] = FP[bar];
      W.feature = name; W.fstep = k;
      if (RQ) { W.req = RQ.id; W.reqSplit = RQ.split; W.reqFlavor = RQ.flavor; }
      const midIn = k > 0 && P.feature !== name;   // 曲の切りかえなどで、途中の段から始まるとき
      if (k === 0 || midIn) { if (!P.feature || P.feature !== name) clearFeature(W); }
      else { W.lockTall = P.lockTall; W.tallSwap = P.tallSwap; }
      if (midIn) for (let q = 0; q < k; q++) FEATURES[name][q](W, r);   // 前の段から順にやりなおし、前の形と混ざらないように（花火にオーロラが混ざるなど）
      FEATURES[name][k](W, r);
      if (RQ && RQ.bg) { W.bgKind = RQ.bg; W.bg = BGK[RQ.bg](r); }   // 海のクラゲ
      delete W.reqSplit; delete W.reqFlavor;
      const order = k === 0 || midIn ? ['shape', 'coil', 'layers', 'style', 'trail', 'twist', 'fly', 'color', 'fx', 'cam', 'spin'] : ['layers', 'shape', 'cam', 'style', 'spin'];
      stagger(W, P, order, r, 0.5);
      if (W.winAll === 'layers-long') W.win.layers = [0, 1];   // 噛み合わせは、通り抜ける動きをゆっくり見せる
      if (W.lookIn) { W.win.cam = W.win.lock = [0, 1]; W.win.layers = [0.45, 0.95]; W.win.shape = [0.15, 0.8]; }   // 望遠鏡：はじめから終わりまでかけて、急に速くならずにのぞきこむ
      if (W.thru) { W.win.cam = W.win.lock = W.win.layers = [0, 1]; }
      if (W.recDive) { W.win.cam = W.win.lock = [0, 1]; W.win.layers = [0, 1]; W.win.shape = [0.3, 1]; }   // 収録用：筒をゆっくりくぐりながら星がほどけ、後半で巻きが増えて球に   // 望遠鏡の中を通る：星とカメラが一緒に進み、筒だけがうしろへ流れる
    } else {   // 基本の変化
      const M = moodOf(mood), order = [];
      W.v.camLive = M.camLive;
      const carry = !RQ && !!(P.feature && P.carryOut);   // 分裂・背中合わせ：その並びのまま次の形へ
      if (P.feature) { clearFeature(W, carry); order.push('layers', 'shape', 'trail', 'fly', 'coil', 'twist'); }   // 特徴的なグラフィックから、ふつうの形へ
      let jack = null;
      if (carry) {
        W.carried = true; W.tallSwap = P.tallSwap; W.lockTall = P.lockTall;
        if (P.feature === 'kami') W.L.forEach(l => Object.assign(l, { ox: 0, oy: 0, cr: 1 }));   // 背中合わせの2つを同じ中心で点対称に（三角形なら六芒星）
        if (P.feature === 'baran') {   // バランの見た目（とがった葉・緑・前と奥の2枚）のまま、形だけ変わる
          W.baran = true; Object.assign(W.v, { taper: 1, base: 0.3, width: 1, count: P.v.count, layerDepth: 0.16, smooth: 0, segA: 0, round: 0, tip: 0, fill: 1 });
          W.L = P.L.map((l, j) => ({ ...l, ox: 0, oy: 0, sc: 1, rot: 0, us: j === 1 ? 0.5 : 0, cr: 0 }));
        }
        // 合体：分裂したまま、特徴的なグラフィックへ（分裂が多いほど起きやすい）
        const n = W.v.cpW > 0.5 ? W.v.cpN : 0, pj = { 2: 0.15, 4: 0.25, 8: 0.35, 16: 0.5 }[n] || 0;
        if (n && (FORCE_JACK || r() < pj)) jack = FORCE_JACK && JACK[FORCE_JACK] ? FORCE_JACK : pick(r, Object.keys(JACK));
      }
      // 早回し・遅回し：ときどき（基本の変化の6%）、どこでも。2つの三角形が右向き（早回し）か左向き（遅回し）に並ぶマーク
      const basicP = !P.feature && !P.scene && !P.carried && !P.mark && !P.piano && !P.fx && (P.v.cpW || 0) < 0.5;
      const mark = RQ ? RQ.mark || null : jack || carry ? null : FORCE_MARK && basicP && i > 1 ? FORCE_MARK : basicP && !REC && r() < (lack('ff') || lack('rew') ? 0.1 : 0.06) ? (lack('ff') !== lack('rew') ? (lack('ff') ? 'ff' : 'rew') : r() < 0.5 ? 'ff' : 'rew') : null;
      // ピアノ：地平線の派生（激レア）。棒が鍵盤になり、鳴っている高さの鍵が沈む
      const hzP = basicP && Math.abs(P.v.kap) < 0.3 && (P.v.sph || 0) < 0.3 && (P.v.coilR || 0) < 0.15 && (P.v.radial || 0) < 0.2 && (P.v.trail || 0) < 0.2;
      const piano = RQ ? !!RQ.piano : !mark && !jack && !carry && !REC && (FORCE_PIANO ? basicP && i > 1 : hzP && r() < (lack('piano') ? 0.12 : 0.035));
      const fx = RQ ? !!RQ.fx : !mark && !jack && !carry && !REC && !piano && (FORCE_FX ? basicP && i > 1 : hzP && r() < (lack('fx') ? 0.09 : 0.022));   // FX：地平線の派生（激レア）
      if (jack) {
        JACK[jack](W, r); W.feature = JACK[jack].feature; W.fstep = JACK[jack].step; W.jack = jack;
        stagger(W, P, ['color', 'shape', 'layers', 'style', 'fx', 'cam'], r, 0.5);
      } else if (piano) {
        W.piano = true; W.pianoV = { ...P.v }; W.pianoL = P.L.map(l => ({ ...l }));
        Object.assign(W.v, { kap: 0, poly: 0, sph: 0, coilR: 0, radial: 0, trail: 0, fly: 0, mirror: 0, dual: 0, echo: 0, twist: 0, twSpd: 0, spinSpd: 0, rollSpd: 0, layerDepth: 0,
          cpW: 0, bar: 1, base: 0, width: 1, smooth: 0, segA: 0, round: 0, cap: 0, peak: 0, tip: 0, spine: 0, fill: 1, beam: 0, taper: 0, thick: 0, glow: 0, scan: 0, grain: 0,
          floor: 0, refl: 0, grid: 0, hzOff: 1, pitch: 0.62, fov: 30, zoom: 0.92, tx: 0, ty: 0, tz: 0, yawK: sgn(r) * (0.1 + r() * 0.08), rollK: 0, yawAmp: 0.18, yawSpd: 0.22, camLive: 0.25 });
        const K0 = { ...L0, a: 1, h: 1, m: 4, k: 16, kw: 1, n: 22, bs: 1, ox: 0, oy: 0, sc: 1, rot: 0, rs: 0, rw: 0, tp: 0, cr: 0, yr: 0 };
        W.L = [{ ...K0, p: P_KEYB, kp1: 1, us: 0.5, wd: 0.56 }, { ...K0, p: P_KEYW, kp1: 0, us: 0, wd: 0.88 }, { ...K0, p: P_KEYF, kp1: 2, us: 0, wd: 0.88 }];   // 黒鍵・白鍵・白鍵の前の面
        [W.bgKind, W.bg] = darkBg(r); if (W.bgKind === 'sea') { W.bgKind = 'night'; W.bg = BGK.night(r); }
        W.lock = { roll: 0, spin: 0 };
        stagger(W, P, ['shape', 'layers', 'style', 'color', 'cam'], r, 0.35);
      } else if (fx) {
        W.fx = true; W.fxSeed = Math.floor(r() * 1e9); W.fxV = { ...P.v }; W.fxL = P.L.map(l => ({ ...l }));
        Object.assign(W.v, { kap: 0, poly: 0, sph: 0, coilR: 0, radial: 0, trail: 0, fly: 0, mirror: 0, dual: 0, echo: 0, twist: 0, twSpd: 0, spinSpd: 0, rollSpd: 0, layerDepth: 0,
          cpW: 0, bar: 1, base: 0, width: 1, smooth: 0, segA: 0, round: 0, cap: 0, peak: 0, tip: 0, spine: 0, fill: 1, beam: 0, taper: 0, thick: 0, glow: 0.55, scan: 0, grain: 0,
          floor: 0, refl: 0, grid: 0, hzOff: 1, pitch: 0.04, fov: 34, zoom: 1, tx: 0, ty: 0, tz: 0, yawK: sgn(r) * (0.03 + r() * 0.05), rollK: 0, yawAmp: 0.06, yawSpd: 0.15, camLive: 0.2 });
        const K0 = { ...L0, a: 1, h: 1, m: 0, k: 17, kw: 1, n: FX_N, bs: 0.06, us: 0, ox: 0, oy: 0, sc: 1, rot: 0, rs: 0, rw: 0, tp: 0, cr: 0, yr: 0 };
        W.L = [{ ...K0, p: P_FXUP, kp1: 0, wd: 0.6 }, { ...K0, p: P_FXDN, kp1: 1, wd: 0.6 }, { ...K0, a: 0, p: P_FXWK, kp1: 2, wd: 0.12 }];   // 上がる足（緑）・下がる足（赤）
        W.bgKind = 'black'; W.bg = BGK.black(r);
        W.lock = { roll: 0, spin: 0 };
        stagger(W, P, ['shape', 'layers', 'style', 'color', 'cam'], r, 0.35);
      } else if (mark) {
        const d = 0.118, L = { ...W.L[0], a: 1, rot: 0, us: 0, sc: 1, cr: 1, oy: 0 };
        W.mark = mark; W.markL1 = { ...P.L[1] };
        Object.assign(W.v, { kap: Math.abs(P.v.kap) >= 0.95 * PI ? P.v.kap : 2 * PI, poly: 1, sides: 3, polyRot: mark === 'ff' ? -PI / 2 : PI / 2, spinSpd: 0, twist: 0, twSpd: 0, trail: 0, fly: 0, mirror: 0, echo: 0, layerDepth: 0, dual: 0,
          coilR: 0, radial: 0, sph: 0, bar: 0.34, count: 120, pitch: 0.04, fov: 28, zoom: 1, tx: 0, ty: 0, tz: 0, yawK: 0, rollK: 0, yawAmp: 0.04, camLive: 0.3 });   // 正面から、短い棒で「⏩」の形が読めるように
        Object.assign(W.v, STYLES[pick(r, ['bar', 'thin', 'outline', 'bar'])]);   // 頂点が右（左）を向く
        W.L = [{ ...L, ox: -d }, { ...L, ox: d }, { ...W.L[2], a: 0 }];
        W.lock = { spin: 0, roll: 0, yaw: 0 };
        stagger(W, P, ['shape', 'layers', 'cam'], r, 0.35);
      } else {
      if (carry) {}
      else if (P.fx) {   // FXのあとは、もとの見た目から
        Object.assign(W.v, P.fxV); W.L = P.fxL.map(l => ({ ...L0, ...l })); order.push('layers', 'shape', 'style', 'cam');
      }
      else if (P.piano) {   // ピアノのあとは、もとの見た目から
        Object.assign(W.v, P.pianoV); W.L = P.pianoL.map(l => ({ ...L0, ...l })); order.push('layers', 'shape', 'style', 'cam');
      }
      else if (P.mark) {   // マークのあとは、1つの三角形にもどる
        W.L = [{ ...W.L[0], ox: 0, cr: 0 }, { ...P.markL1 }, W.L[2]]; order.push('layers');
      }
      else if (P.carried) {   // その次の変化で、ゆっくり1つにまとまる
        W.v.cpW = 0; W.L.forEach(l => Object.assign(l, { ox: 0, oy: 0, sc: 1, rot: 0, us: 0, cr: 0 })); order.push('split', 'layers');
        if (P.baran) { Object.assign(W.v, { taper: 0, base: 0, layerDepth: 0 }); MOVES.color(W, r, M); W.L[1].a = 0; W.L[2].a = 0; W.touched.add('color'); order.push('style', 'color'); }   // バランから、ふつうの形へ
      }
      const run = m => { MOVES[m](W, r, M); for (const g of MOVE_GROUPS[m]) if (!order.includes(g)) order.push(g); if (m === 'bg' || m === 'color') W.touched.add('color'); };
      for (const f of M.force || []) run(f);
      const n = pick(r, M.n), w = { ...M.moves }; if (W.carried) { delete w.layers; delete w.mirror; } if (W.baran) { delete w.style; delete w.color; delete w.count; delete w.dual; } for (let k = 0; k < n; k++) { const m = W8(r, w); delete w[m]; run(m); }
      simplify(W);
      if (RQ && RQ.basic) {   // 基本の形のリクエスト：立体の技はなしで、その形に
        Object.assign(W.v, { sph: 0, coilR: 0, radial: 0, twist: 0, twSpd: 0, trail: 0, fly: 0, cpW: 0, polyRot: 0 }, RQ.basic); W.req = RQ.id;
        for (const g of ['shape', 'coil', 'twist', 'trail', 'fly', 'split']) if (!order.includes(g)) order.push(g);
      }
      if (W.baran) W.L.forEach((l, j) => { l.p = P.L[j].p; l.a = P.L[j].a; });   // バランの色と2枚はそのまま
      const v = W.v;
      if (REC && REC_SHAPE[bar]) Object.assign(v, REC_SHAPE[bar]);   // 収録用：形を決めておく
      if (Math.abs(v.kap) < 0.95 * PI) v.poly = 0;
      fixPals(W, M);
      if (Math.abs(v.kap) < 0.5 && !v.spinSpd && W.lock.spin === undefined) W.lock.spin = 0;   // 地平線は水平に戻す
      if (!v.twSpd && Math.abs(v.twist) < 0.05 && W.lock.twPh === undefined) W.lock.twPh = 0;
      if (!v.coilSpd && v.coilR < 0.01 && v.radial < 0.01 && W.lock.coilPh === undefined) W.lock.coilPh = 0;
      stagger(W, P, order, r, mood === 'drop' ? 0.45 : 0.6);
      }
    }
  }
  if (REC && i > 0 && REC_WIN[bar]) Object.assign(W.win, REC_WIN[bar]);
  if (W.lsrc && !W.recDive) {   // 通りぬけた筒は、カメラのうしろで消える。カメラが先に引いて回りこみ、星はそのあとで次の形へ（形の中にカメラが入らないように）
    W.L[2] = { ...W.L[2], a: 0, oy: TELE_PASS }; W.lhide = [2];   // 筒はもうカメラのうしろ：はじめから消しておく（カメラの枠にも入れない）
    W.win.cam = W.win.lock = [0, 0.7]; W.win.layers = [0.08, 0.6]; W.win.shape = [0.4, 1];
    if (REC) { W.win.cam = W.win.lock = [0, 0.6]; W.win.layers = [0, 0.45]; W.win.shape = [0.25, 0.8]; }   // 収録用：通りぬけたらすぐ変わり始める
    W.vFrom = { sphTurns: 1 };   // 星（1周）はまず1巻きのらせんになり、そのあと巻きが増えて次の形へ（ぐちゃっと伸びないように）。この時は星しか見えていないので、巻き数をそろえなおしても見た目は変わらない
  }
  W.tBar = t; delete W.r; delete W.touched;
  WPS.set(i, W);
  for (const k of WPS.keys()) if (k < i - 6) WPS.delete(k);
  return W;
}
function stagger(W, P, order, r, spread, maxEnd = 1) {   // 変わったグループに、少しずつずらした時間の窓をわりあてる
  W.v.sea = W.bgKind === 'sea' ? 1 : 0;
  const changed = new Set();
  for (const p in W.v) if (W.v[p] !== P.v[p]) changed.add(GROUP_OF[p]);
  if (W.L.some((L, j) => L.p !== P.L[j].p) || JSON.stringify(W.bg) !== JSON.stringify(P.bg)) changed.add('color');
  if (W.L.some((L, j) => LKEYS.some(k => L[k] !== P.L[j][k]))) changed.add('layers');
  changed.delete(undefined);
  const list = order.filter(g => changed.has(g)); for (const g of changed) if (!list.includes(g)) list.push(g);
  list.forEach((g, k) => {
    const o = Math.min(0.55, (list.length > 1 ? k / (list.length - 1) : 0) * spread + r() * 0.08) * maxEnd, d = Math.min(maxEnd - o, (0.42 + r() * 0.35) * maxEnd);
    W.win[g] = [o, o + d];
  });
  W.win.lock = W.win.cam || [0.15, 0.95];
}

// ---------- その瞬間の状態を計算 ----------
const ease = x => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
let tc = 0, lastS = null;
const layerAng = [0, 0, 0];
const angFree = { yaw: 0, roll: 0, spin: 0, coilPh: 0, twPh: 0 }, angOff = { yaw: 0, roll: 0, spin: 0, coilPh: 0, twPh: 0 };
let angC = null;   // 角度を最後に進めたときの曲の時計
const lpos = (W, L) => curAspect === 'tall' && W.tallSwap ? { ...L, ox: (L.oy || 0) * 0.85, oy: L.ox || 0 } : L;   // 縦長では横ならびを縦ならびに
function stateOf(W) {   // 目標点を、混ぜやすい形（色はRGB）に
  return { v: W.v, bg: { sky: W.bg.sky.map(rgb), gnd: W.bg.gnd.map(rgb), ink: rgb(W.bg.ink), cap: rgb(W.bg.cap) },
           L: W.L.map(L => ({ ...lpos(W, L), c0: rgb(PALS[L.p].c[0]), c1: rgb(PALS[L.p].c[1]) })) };
}
function blend(F, B, c) {   // F（始まりの状態）から B（目標点）へ、時刻 c での状態
  const span = Math.max(1e-3, B.e - B.s), T = stateOf(B);
  const ex = g => { const w = B.win[g]; if (!w || F === T) return 1; const s = B.s + w[0] * span, e = B.s + w[1] * span; return ease((c - s) / Math.max(1e-3, e - s)); };
  const Fv = B.vFrom ? { ...F.v, ...B.vFrom } : F.v;   // 見えていない値だけ、始まりをそろえなおす（望遠鏡の星のあと）
  const v = {}; for (const g in GROUPS) { const x = ex(g); for (const p of GROUPS[g]) v[p] = lerp(Fv[p] ?? T.v[p], T.v[p], x); }
  v.cpN = T.v.cpW > 0 ? T.v.cpN : Fv.cpN ?? 1;   // 分裂の数は混ぜない
  const xc = ex('color'), xL = ex('layers');
  const bg = { sky: [0, 1, 2].map(k => mixC3(F.bg.sky[k], T.bg.sky[k], xc)), gnd: [0, 1].map(k => mixC3(F.bg.gnd[k], T.bg.gnd[k], xc)), ink: mixC3(F.bg.ink, T.bg.ink, xc), cap: mixC3(F.bg.cap, T.bg.cap, xc) };
  const L = T.L.map((Lb, j) => { const La0 = F.L[B.lsrc ? B.lsrc[j] : j], La = B.lhide && B.lhide.includes(j) ? { ...La0, a: 0 } : La0, o = { m: Lb.m, mFrom: La.m, mx: La.m === Lb.m ? 0 : xL, c0: mixC3(La.c0, Lb.c0, xc), c1: mixC3(La.c1, Lb.c1, xc) };
    for (const k of ['a', 'h', 'ox', 'oy', 'sc', 'rot', 'us', 'rs', 'rw', 'tp', 'bs', 'cr', 'yr', 'sfw', 'sF', 'sT', 'hw']) o[k] = lerp(La[k] ?? 0, Lb[k] ?? 0, xL);
    // レイヤーごとの形：ちがう形どうしは、いったん基本の形をとおってから
    const ka = La.kw > 0 ? La.k || 0 : 0, kb = Lb.kw > 0 ? Lb.k || 0 : 0, wa = ka ? La.kw : 0, wb = kb ? Lb.kw : 0;
    if (ka && kb && ka !== kb) { const h = xL < 0.5; o.k = h ? ka : kb; o.kw = h ? wa * (1 - 2 * xL) : wb * (2 * xL - 1); o.kp1 = h ? La.kp1 : Lb.kp1; o.kp2 = h ? La.kp2 : Lb.kp2; }
    else { o.k = kb || ka; o.kw = lerp(wa, wb, xL); o.kp1 = !kb ? La.kp1 : !ka ? Lb.kp1 : lerp(La.kp1, Lb.kp1, xL); o.kp2 = !kb ? La.kp2 : !ka ? Lb.kp2 : lerp(La.kp2, Lb.kp2, xL); }
    o.n = lerp(La.n > 0 ? La.n : v.count, Lb.n > 0 ? Lb.n : v.count, xL); o.wd = lerp(La.wd || 1, Lb.wd || 1, xL);   // wd：棒の太さの倍率（扇の骨）
    return o; });
  return { v, bg, L, ex };
}
function evalQ(c, dt, live) {
  if (live) while (c >= wp(tc + 1).s) {   // 次の目標点へ：いまの見た目から始める（重なっても瞬間移動しない）
    const A = wp(tc), N = wp(tc + 1), cur = blend(A.from || stateOf(tc > 0 ? wp(tc - 1) : A), A, c);
    N.from = { v: cur.v, bg: cur.bg, L: cur.L.map(l => ({ ...l, m: l.mx > 0.5 ? l.m : l.mFrom })) };
    if (N.lsrc) { const la = layerAng.slice(); N.lsrc.forEach((k, j) => { layerAng[j] = la[k]; }); }   // 望遠鏡の星がレイヤー0へ移る：回っている角度も一緒に
    tc++;
  }
  const B = wp(tc), F = B.from || stateOf(tc > 0 ? wp(tc - 1) : B), S = blend(tc > 0 ? F : stateOf(B), B, c);
  const Q = { ...S.v };
  // 回り続ける角度は、曲の時計で進める（キャプチャーで画面が一瞬止まっても、あとで「この場面へもどる」と同じ角度になる）
  const adt = !live ? 0 : angC == null || c < angC || c - angC > 1 ? dt : c - angC; if (live) angC = c;
  // 角度：キー（裏返る・回る）＋ 回り続けるぶん。富士山などでは、いちばん近いまっすぐの向きにそろえる
  const xl = S.ex('lock');
  for (const k in ANG) {
    const [key, spd] = ANG[k];
    if (live) angFree[k] += Q[spd] * adt;
    let a = (key ? Q[key] : 0) + (k === 'yaw' ? Q.yawAmp * Math.sin(angFree[k]) : angFree[k]) + angOff[k];
    if (B.lock && B.lock[k] !== undefined && xl > 0) {
      B.lockT = B.lockT || {}; B.lockD = B.lockD || {};
      const lv = B.lockTall && B.lockTall[k] !== undefined && curAspect === 'tall' ? B.lockTall[k] : B.lock[k];
      if (B.lockT[k] === undefined) B.lockT[k] = lv + Math.round((a - lv) / TAU) * TAU;
      if (xl < 1 || !live) a = lerp(a, B.lockT[k], xl);
      else if (!B.lockD[k]) { angOff[k] += B.lockT[k] - a; a = B.lockT[k]; B.lockD[k] = true; }
    }
    Q[k] = a;
  }
  { const FW = B.fx ? B : tc > 0 && wp(tc - 1).fx ? wp(tc - 1) : null;   // FXのチャートの形（その回の種で決まる）
    if (FW && FW.fxSeed !== fxSeedNow) { fxSeedNow = FW.fxSeed; fxArr = fxPathFor(FW.fxSeed); } }
  Q.bgc = S.bg; Q.piano = pianoP; Q.fx = fxArr;
  Q.L = S.L.map(l => ({ ...l, ra: MODE_ROW(l.mFrom, c), rb: MODE_ROW(l.m, c), rm: l.mx }));
  Q.L.forEach((l, j) => {   // レイヤーごとの回転（歯車・輪）。ゆっくり元にもどる
    if (live) layerAng[j] += (l.rs || 0) * adt;
    if (l.rw >= 0.999) layerAng[j] = ((layerAng[j] + PI) % TAU + TAU) % TAU - PI;
    if (l.rw <= 1e-4 && Math.abs(l.rs || 0) < 1e-4) layerAng[j] = 0;
    l.rot = (l.rot || 0) + layerAng[j] * (l.rw || 0);
  });
  Q.trailRows = []; for (let k = 1, kn = Math.min(TMAX2, Math.ceil(Q.trailN || TMAX)); k <= kn; k++) Q.trailRows[k] = rowAt(c - k * TRAIL_DT);
  // 山脈を駆け抜ける：その2小節のあいだ、カメラが奥へ進む（次の形になると、すっと手前へもどる）
  { const RW = B.run ? B : null, PR = !RW && tc > 0 && wp(tc - 1).run ? wp(tc - 1) : null;
    if (RW || PR) { const W0 = RW || PR, N = wp((RW ? tc : tc - 1) + 1), t0r = REC ? W0.s : W0.tBar, p = clamp((c - t0r) / Math.max(0.5, N.s - t0r)), fade = PR ? smooth01(N.s, N.s + 0.45 * (N.e - N.s), c) : 0;
      Q.tz = (Q.tz || 0) - W0.runD * (p * p * (3 - 2 * p)) * (1 - fade); } }
  // ふつうの竜巻を撮ったあと：次の形のまわりを、カメラが高速で3周する（注目したまま）
  if (live && orbit.arm && !B.scene && B.feature !== 'tornado' && c >= B.s) { orbit.arm = false; orbit.i = tc; }
  if (orbit.i !== null) { if (tc === orbit.i) { const N = wp(tc + 1), p = clamp((c - B.s) / Math.max(0.5, N.s - B.s)); Q.yaw += orbit.dir * TAU * 3 * (p * p * (3 - 2 * p)); Q.pitch += 0.18 * Math.sin(PI * p); } else if (tc > orbit.i) orbit.i = null; }
  // 爆弾の爆発：玉はすぐ消え、次の形はあとからふわっと出る。画面がゆれる
  const G = B.cpGrow ? B : tc > 0 && wp(tc - 1).cpGrow && B.carried ? wp(tc - 1) : null;
  if (G) {   // うにの分裂：1.75拍ごとに倍々（次の形へ変わり始めるまでに増えきる）
    const st = Math.round(Math.log2(Q.cpN || 2)), el = c - G.s - 0.25 * BEAT, k = clamp(Math.floor(el / (1.75 * BEAT)) + 1, 1, st);
    Q.cpN = 2 ** k; Q.cpPh = el < 0 ? 0 : clamp((el - (k - 1) * 1.75 * BEAT) / (1.1 * BEAT)); Q.cpW = Math.max(Q.cpW, G === B ? 1 : 0);
  } else Q.cpPh = 1;
  { const J = B.jack ? B : tc > 0 && wp(tc - 1).jack ? wp(tc - 1) : null;   // 合体のソフトクリーム：1つずつフレーバーがちがう
    if (J && J.jack === 'cream' && Q.cpW > 0.001 && Q.L[1] && Q.L[2]) {
      const sp = Math.max(0.1, (B.e - B.s) * 0.6), x = J === B ? clamp((c - B.s) / sp) : 1 - clamp((c - B.s) / sp), cl = (p, L) => [mixC3(L.c0, rgb(PALS[p].c[0]), x), mixC3(L.c1, rgb(PALS[p].c[1]), x)];
      Q.cpCols = []; for (let k = 0; k < 16; k++) { const f = FLAVOR_KEYS[k % 5]; Q.cpCols[k] = [null, cl(f === 'mix' ? FLAVORS.choco : FLAVORS[f], Q.L[1]), cl(f === 'mix' ? FLAVORS.vanilla : FLAVORS[f], Q.L[2])]; }
    } }
  if (Q.cpW > 0.001) { Q.cpRows = []; for (let k = 1; k < 16; k++) Q.cpRows[k] = rowAt(c - k * 0.04); }   // 分裂したものは少しずつ遅れて動く（波のように）
  Q.axis = 0;
  // カメラ：いつも少し動いている（手持ちのような）＋ 拍で寄る・揺れる
  const pos = ((c % DUR) + DUR) % DUR, bt = Math.floor(pos / BEAT), ph = pos - bt * BEAT, p = live ? SG.kicks(Math.floor(bt / 4)) * Math.exp(-ph / 0.1) : 0;
  const cl = Q.camLive || 0;
  if (live) { Q.zoom *= 1 + 0.06 * cl * Math.sin(c * 0.41 + 1.3); Q.pitch += 0.07 * cl * Math.sin(c * 0.27 + 0.4); Q.yaw += 0.07 * cl * Math.sin(c * 0.33); Q.roll += 0.03 * cl * Math.sin(c * 0.21 + 2); }
  Q.zoom *= 1 + (0.018 + 0.03 * Math.max(0, cl - 0.8)) * p; Q.roll += 0.012 * cl * p * (bt % 2 ? 1 : -1); Q.glow = Q.glow * (1 + 0.35 * p);
  let fl = 0; if (live) for (const [b, a] of SG.flashes) { const d = pos - b * BAR; if (d >= 0 && d < 1.2) fl = Math.max(fl, a * Math.exp(-d / 0.22)); }
  Q.flash = fl; Q.time = c;
  Q.cons = null; Q.motif = null;
  for (const i of [tc, tc - 1]) {   // 形の音のあと：星座は星を線でつなぐ（2秒ほど）。図鑑のために、いま何の形かも覚えておく
    if (i < 0) continue; const W = wp(i); if (!W.scene) continue;
    const d = c - W.motifT; if (d < -0.02 || d > 1.2) continue;
    Q.motif = { id: W.scene === 'fuji' ? 'fuji' : W.cons, d };
    if (W.scene === 'cons') { const M = MOTIFS[W.cons], a = clamp(d / 0.08) * (d < 0.62 ? 1 : Math.max(0, 1 - (d - 0.62) / 0.45));
      Q.cons = { id: W.cons, a, col: W.consCol || SG.lineCol, edges: M.edges, pts: M.stars.map(([u, sd, sz]) => [u, sd, sd ? M.disp[Math.min(K - 1, Math.floor(u * K))] : 0, sz || 1]) }; }   // sz：星の印の大きさ
    break;
  }
  lastS = S;
  { const pp = ph + (bt % 2) * BEAT; Q.pulse = live ? Math.exp(-pp / 0.34) * (1 - Math.exp(-pp / 0.05)) : 0; }   // クラゲの拍動（2拍ごと）
  if (live) { const F2 = burstsAt(c); Q.bursts = F2.bursts; for (const b of F2.bursts) Q.flash = Math.max(Q.flash, 0.04 * Math.max(0, 1 - b.age / 0.15)); }
  if (live && !REC) modeQ(Q, c, dt, B);
  return Q;
}
// ---------- 花火：拍ごとに咲いて、音に合わせて動きながら、落ちて消える。玉は立体 ----------
const HANABI_C = [['#fff1c4', '#ff8a2b'], ['#ffc4ef', '#ff2bd6'], ['#d4fdff', '#2be7ff'], ['#e6ffd0', '#36e86f'], ['#ffffff', '#ffd9a0'], ['#ead9ff', '#9d5cff'], ['#ffd0d0', '#ff3b3b'], ['#fffbe0', '#ffd23b']];   // [中心, 外側]
function featureW(t, name) {   // その時刻に、その特徴的なグラフィックがどれだけ出ているか（0〜1）
  let i = tc; while (i > 0 && wp(i).s > t) i--;
  const B = wp(i), A = i > 0 ? wp(i - 1) : B, w = B.win.layers, span = Math.max(1e-3, B.e - B.s);
  let x = 1; if (w && A !== B) { const s = B.s + w[0] * span, e = B.s + w[1] * span; x = ease((t - s) / Math.max(1e-3, e - s)); }
  return (A.feature === name ? 1 - x : 0) + (B.feature === name ? x : 0);
}
const orbit = { arm: false, i: null, dir: 1 };
function burstsAt(c) {
  const bursts = [], LIFE = 2.6, wide = curAspect === 'wide';
  // はじめの1発：玉（うにのような球）が消えるのと同時に、まん中で咲く（玉と花火のあいだに何もない時間ができないように）
  let b0 = null;   // はじめの1発の拍（その拍は、ふつうの1発を出さない）
  for (let i = tc; i >= Math.max(1, tc - 2); i--) {
    const H = wp(i), A = wp(i - 1);
    if (H.feature !== 'hanabi' || A.feature === 'hanabi' || !H.win.layers) continue;
    const span = Math.max(1e-3, H.e - H.s);
    b0 = Math.round((H.s + (H.win.layers[0] + 0.5 * (H.win.layers[1] - H.win.layers[0])) * span) / BEAT);   // 玉が消えるころの、いちばん近い拍で
    const t0 = b0 * BEAT, age = c - t0;
    if (age >= 0 && age <= LIFE) {
      const r = mulberry(SEED + i * 31 + 7), pal = HANABI_C[Math.floor(r() * HANABI_C.length)], grow = 1 - Math.exp(-age / 0.09), s = 0.5 * (0.35 + 0.65 * grow) * (1 + 0.12 * age);
      const a = age < 1.0 ? 1 : Math.exp(-(age - 1.0) / 0.5), hot = Math.max(0, 1 - age / 0.3);
      bursts.push({ x: 0, y: -0.06 * age * age, z: 0, s, a, age, row: rowAt(c), c0: mixC3(rgb(pal[0]), [1, 1, 1], hot * 0.5), c1: mixC3(rgb(pal[1]), [1, 1, 1], hot * 0.7), seg: 0, n: 160, w: 0.24, len: 1.8 });
    }
    break;
  }
  for (let b = Math.floor((c - LIFE) / BEAT); b <= Math.floor(c / BEAT); b++) {
    if (b0 !== null && b <= b0) continue;   // はじめの1発より前・同じ拍には出さない
    const r = mulberry(SEED + b * 977 + 13), nb = 1;   // 1拍に1発
    for (let q = 0; q < nb; q++) {
      const tq = b * BEAT + r() * 0.03;
      // 場所は、黄金比でずらして画面にまんべんなく散らす（続けて同じあたりに咲かない）
      const gx = ((0.13 + b * 0.6180339887 + q * 0.5) % 1 + 1) % 1, gy = ((0.29 + b * 0.7548776662 + q * 0.37) % 1 + 1) % 1;
      const x = ((gx * 2 - 1) * 0.92 + (r() - 0.5) * 0.1) * (wide ? 1.42 : 0.75), y = wide ? -0.42 + (gy * 0.9 + r() * 0.1) * 1.3 : -0.62 + (gy * 0.9 + r() * 0.1) * 1.7, z = (r() - 0.5) * 0.9, sz = (0.26 + r() * 0.3) * (wide ? 1 : 1.02);   // 画面の上から下まで広く
      const pal = HANABI_C[Math.floor(r() * HANABI_C.length)], seg = r() < 0.5 ? 1 : 0, n = 110 + Math.floor(r() * 60), w = 0.2 + r() * 0.16, len = 1.5 + r() * 0.5, lag = r() * 0.22, mode = r();
      const age = c - tq;
      if (age < 0 || age > LIFE || featureW(tq, 'hanabi') < 0.5) continue;
      const grow = 1 - Math.exp(-age / 0.11), s = sz * (0.22 + 0.78 * grow) * (1 + 0.12 * age);
      const a = (age < 0.8 ? 1 : Math.exp(-(age - 0.8) / 0.4)) * (age > 0.9 ? 0.72 + 0.28 * Math.sin(age * 37 + b * 3.1 + q) : 1);   // 1拍ごとに咲くので、少し早めに消える（重なりすぎないように）
      const hot = Math.max(0, 1 - age / 0.3);
      const row = mode < 0.6 ? rowAt(c - lag) : mode < 0.8 ? 1 : 2;   // 咲いている間も、いまの音に合わせて動く
      bursts.push({ x, y: y - 0.06 * age * age, z, s, a, age, row, c0: mixC3(rgb(pal[0]), [1, 1, 1], hot * 0.5), c1: mixC3(rgb(pal[1]), [1, 1, 1], hot * 0.7), seg, n, w, len });
    }
  }
  return { bursts };
}

// =====================================================
//  画面
// =====================================================
const cv = $('gl');
let E = null;
try { E = engInit(cv); } catch (e) { console.error(e); E = null; }
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); E = null; });
cv.addEventListener('webglcontextrestored', () => { try { E = engInit(cv); histN = 0; } catch (e) {} });
let curAspect = viewAspect(), lastQ = null, scaleLv = 0;
const SCALES = [1, 0.8, 0.66, 0.5];
function viewAspect() { return RECUI ? 'wide' : innerHeight > innerWidth * 1.05 ? 'tall' : 'wide'; }
function fit() {
  const A = ASPECTS[curAspect], r = $('stage').getBoundingClientRect();
  const k = RECUI ? Math.max(0.01, Math.min(r.width / A.w, r.height / A.h)) : Math.max(0.01, Math.min((r.width - 24) / A.w, (r.height - 6) / A.h));
  $('frame').style.width = Math.round(A.w * k) + 'px'; $('frame').style.height = Math.round(A.h * k) + 'px';
  sizeCanvas();
  if (RECUI && $('recInfo')) {   // 収録の枠の大きさ（枠の外に、すき間があるときだけ出す）
    const fw = Math.round(A.w * k), fh = Math.round(A.h * k), d = devicePixelRatio || 1, room = (r.height - fh) / 2;
    $('recInfo').textContent = `収録の枠 16:9 ・ ${Math.round(fw * d)} × ${Math.round(fh * d)} px（白い線の内側）`; $('recInfo').hidden = room < 26;
  }
}
function sizeCanvas() {
  if (RENDER) { if (cv.width !== RW || cv.height !== RH) { cv.width = RW; cv.height = RH; return true; } return false; }
  const A = ASPECTS[curAspect], fw = parseFloat($('frame').style.width) || 300;
  const d = Math.min(devicePixelRatio || 1, 2) * SCALES[scaleLv], w = Math.max(64, Math.round(fw * d)), h = Math.round(w * A.h / A.w);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; return true; }
  return false;
}
new ResizeObserver(fit).observe($('stage'));
addEventListener('resize', () => { const a = viewAspect(); if (a !== curAspect) { curAspect = a; fit(); } });

// 曲の進みぐあい。押すと、そのパートの最初へ
let progSpans = [];
function buildProg() { progSpans.forEach(el => el.remove()); progSpans = SG.SECTIONS.map(s => { const el = document.createElement('span'); el.style.flex = s.to - s.from; $('prog').appendChild(el); return el; }); progSec = -1; }
function resetDirector() { for (const W of WPS.values()) { delete W.from; delete W.lockT; delete W.lockD; } }
function jumpTo(pos) {
  if (!playing) return;
  const loopStart = Math.floor(clockNow() / DUR) * DUR;
  stopAudio(); clockBase = loopStart + pos;
  resetDirector();
  tc = Math.max(0, Math.floor(loopStart / DUR) * PLAN.length - 1); while (clockBase >= wp(tc + 1).s) tc++;
  startAudio(); lastRender = 0;
}
$('prog').addEventListener('click', e => {
  const r = $('prog').getBoundingClientRect(), bar = clamp((e.clientX - r.left) / r.width) * SG.BARS;
  const sec = SG.SECTIONS.find(s => bar < s.to) || SG.SECTIONS[0];
  jumpTo(sec.from * BAR);
});
let progSec = -1;
function progFrame(c) {
  const pos = c % DUR, bar = pos / BAR, si = SG.SECTIONS.findIndex(s => bar < s.to);
  $('fill').style.transform = `scaleX(${(pos / DUR).toFixed(4)})`;
  if (si !== progSec) { progSec = si; progSpans.forEach((el, k) => el.classList.toggle('on', k === si)); }
}
buildProg();
// 早回し・遅回し：半音ずつ（上下5まで）。次の小節の頭で、テンポとキーが一緒に変わる
const SEMI_MAX = 5;
function shiftKey(d) {
  if (!playing) return 0;
  const cur = pendingRate ? pendingRate.semis : semis, next = Math.max(-SEMI_MAX, Math.min(SEMI_MAX, cur + d));
  if (next === cur) return 0;
  const nr = Math.pow(2, next / 12), srcs = [songSrc, pendingSwitch && pendingSwitch.src].filter(Boolean);
  if (pendingRate) { pendingRate.rate = nr; pendingRate.semis = next; for (const s of srcs) { s.playbackRate.cancelScheduledValues(pendingRate.at); s.playbackRate.setValueAtTime(nr, pendingRate.at); } return d; }
  const c = clockNow(); let tb = Math.ceil((c + 0.004) / BAR) * BAR, at = t0 + (tb - clockBase) / rate;
  if (at < actx.currentTime + 0.004) { at = actx.currentTime + 0.004; tb = clockBase + (at - t0) * rate; }
  pendingRate = { tb, at, rate: nr, semis: next };
  for (const s of srcs) s.playbackRate.setValueAtTime(nr, at);
  for (const n of motifNodes) if (n._key && n._at >= at - 0.01) { try { n.stop(); } catch (e) {} motifDone.delete(n._key); }   // 形の音は、新しい速さで予約しなおす
  return d;
}
// ---------- その場面へもどる：キャプチャーのときに「設計図」を保存し、図鑑からメインの画面をその場面へ ----------
// 設計図：小節の頭ごとの状態（目標点の番号・角度・速さ）と、そのまわりの目標点。ビジュアルはこれと曲の音から毎回つくるので、同じ場面がもう一度流れる
const SNAPS = [];
function sceneTick(c) {
  const b = Math.floor(c / BAR); if (SNAPS.length && SNAPS[SNAPS.length - 1].bar === b) return;
  SNAPS.push({ bar: b, clock: c, tc, song: SG.key, seed: SEED, semis, ang: { ...angFree }, off: { ...angOff }, lay: layerAng.slice(), locks: lockState(), orb: { ...orbit } }); if (SNAPS.length > 6) SNAPS.shift();
}
// カメラを「まっすぐにそろえる」途中の状態（いまの目標点と1つ前のぶん）。もどったときに、その時点の状態からやりなおす
function lockState() { const o = {}; for (const i of [tc - 1, tc]) { const W = WPS.get(i); if (W && (W.lockT || W.lockD)) o[i] = { lockT: W.lockT ? { ...W.lockT } : undefined, lockD: W.lockD ? { ...W.lockD } : undefined }; } return o; }
const bpJSON = o => JSON.parse(JSON.stringify(o, (k, v) => ArrayBuffer.isView(v) ? Array.from(v) : v instanceof Set ? [...v] : v));
function blueprint(c, now) {
  const st = now ? null : [...SNAPS].reverse().find(q => q.clock <= c - BAR * 0.75 && q.song === SG.key && q.seed === SEED && q.semis === semis);   // 1小節ほど前から
  const base = st || { clock: c, tc, song: SG.key, seed: SEED, semis, ang: { ...angFree }, off: { ...angOff }, lay: layerAng.slice(), locks: lockState(), orb: { ...orbit } };
  const wps = []; for (let i = Math.max(0, base.tc - 1); i <= tc + 2; i++) wps.push([i, wp(i)]);
  try { return bpJSON({ v: 1, ...base, wps }); } catch (e) { return null; }
}
let backBP = null;
async function gotoScene(bp, back) {
  if (!bp || !E || !bp.wps) return;
  if (!songBufs[bp.song]) { try { await loadSong(bp.song); } catch (e) { toast('曲を読み込めませんでした'); return; } }
  backBP = back ? null : blueprint(clockNow(), true);   // いまの場面を覚えておく
  if (playing) stopAudio();
  Object.assign(orbit, { arm: false, i: null }, bp.orb || {});   // ふつうの竜巻のあとの周回も、その時点の状態に
  if (bp.seed !== SEED) { SEED = bp.seed; FEATURE_SEQ = makeFeatureSeq(); for (const k in MOTIF_SEQ) delete MOTIF_SEQ[k]; }
  REQ.clear(); REQ_M = null;   // まだ出ていないリクエストは取り消す
  setSongVars(bp.song); document.body.dataset.song = bp.song;
  WPS.clear();
  for (const [i, W] of bp.wps) {   // まっすぐにそろえる処理は、その時点の状態から（古い記録は、そろえなおす）
    const w = JSON.parse(JSON.stringify(W)); delete w.lockT; delete w.lockD;
    const ls = bp.locks && bp.locks[i]; if (ls) { if (ls.lockT) w.lockT = ls.lockT; if (ls.lockD) w.lockD = ls.lockD; }
    WPS.set(i, w);
  }
  tc = bp.tc; clockBase = bp.clock; semis = bp.semis; rate = Math.pow(2, semis / 12); pendingRate = null;
  Object.assign(angFree, bp.ang); for (const k in angOff) angOff[k] = bp.off ? bp.off[k] || 0 : 0; (bp.lay || []).forEach((v, j) => { layerAng[j] = v; }); angC = bp.clock;
  motifDone.clear(); SNAPS.length = 0; buildProg();
  play();
  document.body.classList.toggle('canBack', !!backBP);
  toast(back ? 'もとの場面にもどりました' : '撮った場面にもどりました');
}
// はじめるとき：曲を決めて、最初から
function useSong(key) {
  if (playing) stopAudio();
  setSongVars(key); WPS.clear(); tc = 0; clockBase = 0; buildProg();
  document.body.dataset.song = key;
}
// 曲の切りかえ：次の小節の頭で、次の曲の同じ位置へ（拍はそのまま。音は先に予約して、ずれずにつなぐ）
let pendingSwitch = null;
function switchTo(key) {
  if (!playing || key === SG.key || !SONGS[key]) return;
  if (!songBufs[key]) { loadSong(key).then(() => switchTo(key)).catch(() => toast('曲を読み込めませんでした')); return; }
  const c = clockNow();
  let tb = Math.ceil((c + 0.004) / BAR) * BAR;
  if (Math.round((tb % DUR) / BAR) === 15) tb += BAR;   // 形の音の小節の途中では切りかえない（サビの頭で）
  const at = audioAt(tb), rr = pendingRate && tb >= pendingRate.tb ? pendingRate.rate : rate, st = Math.max(at, actx.currentTime + 0.004), off = (tb + (st - at) * rr) % DUR;
  const src = actx.createBufferSource(); src.buffer = songBufs[key]; src.loop = true; src.loopStart = 0; src.loopEnd = Math.min(DUR, src.buffer.duration);
  src.playbackRate.value = rr; if (pendingRate && pendingRate.tb > tb) src.playbackRate.setValueAtTime(pendingRate.rate, pendingRate.at);   // 速さは引き継ぐ
  src.connect(analyser); src.start(st, off);
  if (songSrc) { try { songSrc.stop(st); } catch (e) {} }
  if (pendingSwitch && pendingSwitch.src) { try { pendingSwitch.src.stop(); } catch (e) {} }
  for (const n of motifNodes) if (n._at !== undefined && n._at >= st - 0.01) { try { n.stop(st); } catch (e) {} }   // 前の曲の、まだ鳴っていない形の音
  pendingSwitch = { key, tb, src };
}
function switchTick(c) {   // 小節の頭をこえたら、見た目の作り方も新しい曲へ（いまの目標点はそのまま、次から）
  if (!pendingSwitch || c < pendingSwitch.tb) return;
  const { key, src } = pendingSwitch; pendingSwitch = null;
  songSrc = src; setSongVars(key);
  for (const i of [...WPS.keys()]) if (i > tc) WPS.delete(i);
  document.body.dataset.song = key; buildProg();
}

// =====================================================
//  毎フレーム
// =====================================================
const CAPS = [0, 1 / 31, 1 / 21];
let lastRender = 0, capLevel = 0, gapEma = 1 / 60, adaptAt = 0, jsEma = 0;
function frame(now) {
  if (RENDER) return;   // 書き出しのときは、renderRun が1コマずつ進める
  requestAnimationFrame(frame);
  if (document.hidden || stopped || !E || !actx) return;
  if (!playing && document.body.classList.contains('paused')) { if (sizeCanvas() && lastQ) engRender(E, lastQ, cv.width, cv.height, null); return; }   // 一時停止中：その瞬間のまま止める
  const t = now / 1000;
  if (lastRender && t - lastRender < CAPS[capLevel] - 0.004) return;
  const dt = lastRender ? Math.min(0.1, t - lastRender) : 1 / 60; lastRender = t;
  const j0 = performance.now();
  let Q;
  if (playing) {
    const c = clockNow();
    switchTick(c); updateCurves(dt, c); motifTick(); Q = evalQ(c, dt, true); progFrame(c); sceneTick(c); fujiTrack(c, Q);
    if (RECUI) recFrame(c);
    if (window.__camRec) window.__camRec.push([c, tc, Q.yaw, Q.pitch, Q.roll, Q.spin || 0, Q.zoom, Q.tx || 0, Q.ty || 0, Q.tz || 0, dt]);   // 確認用
  } else { idleCurves(t, dt); Q = evalQ(0, 0, false); Q.time = t; Q.L.forEach(L => { L.ra = L.rb = 0; L.rm = 0; }); }
  sizeCanvas();
  engRender(E, Q, cv.width, cv.height, null);
  lastQ = Q;
  jsEma += (performance.now() - j0 - jsEma) * 0.1;
  if (playing) {
    gapEma += (dt - gapEma) * 0.08;
    if (t - adaptAt > 2 && !window.__lockCap) {   // 重い端末では、まず細かさを、それでも重ければ回数を下げる
      adaptAt = t;
      const target = Math.max(1 / 60, CAPS[capLevel]) * 1.4;
      if (gapEma > target) { if (scaleLv < SCALES.length - 1) scaleLv++; else if (capLevel < 2) capLevel++; gapEma = Math.max(1 / 60, CAPS[capLevel]); }
    }
  }
}

// =====================================================
//  はじめる・キャプチャー・図鑑（音とビジュアルは止まらない）
// =====================================================
function play() {
  stopped = false; document.body.classList.remove('intro', 'paused'); document.body.classList.add('playing'); $('pauseBtn').querySelector('b').textContent = '一時停止';
  if (!RENDER && actx.state !== 'running') actx.resume().catch(() => {});   // iPhoneで画面を切りかえたあとなど
  startAudio(); playing = true; lastRender = 0; adaptAt = performance.now() / 1000;
  if (!RENDER) requestAnimationFrame(fit);
}
$('startBtn').addEventListener('click', async () => {
  if (!E) return;
  try { await actx.resume(); } catch (e) {}
  if (!songBufs.fuji) { $('startBtn').disabled = true; try { await loadSong('fuji'); } catch (e) { $('loadMsg').textContent = '曲を読み込めませんでした。電波のよいところでもう一度お試しください'; $('loadMsg').classList.add('err'); $('startBtn').disabled = false; return; } }
  useSong('fuji'); clockBase = 0; tc = 0;
  play();
});
// ---------- 収録用（?rec=1）：ボタンなし。クリックかスペースで、1秒黒のあと1周（60秒）。最後の1小節で絵も音もフェードアウト ----------
const READY_TXT = '<b>クリック（またはスペース）で収録スタート</b><small>1秒黒い画面のあと、富士山の曲が1周（60秒）流れて、最後はフェードアウトして止まります<br>F キーで全画面 ・ 何度やっても同じ流れです</small>';
let recState = 'loading';
function recMsg(html) { const m = $('recMsg'); if (!m) return; m.innerHTML = html || ''; m.hidden = !html; }
if (RECUI) {
  document.body.classList.add('rec'); window.__lockCap = true;
  const blk = document.createElement('div'); blk.id = 'recBlack'; $('frame').appendChild(blk);
  const msg = document.createElement('div'); msg.id = 'recMsg'; $('frame').appendChild(msg); recMsg('<b>読みこみ中…</b>');
  const info = document.createElement('div'); info.id = 'recInfo'; document.body.appendChild(info);
  addEventListener('click', () => recClick());
  requestAnimationFrame(fit);
}
async function recClick() {
  if (recState === 'ready') {
    if (!E || !songBufs.fuji) return;
    recState = 'starting'; recMsg('');
    try { await actx.resume(); } catch (e) {}
    useSong('fuji'); clockBase = 0; tc = 0; scaleLv = 0; capLevel = 0;
    setTimeout(() => {
      play(); recState = 'playing'; $('recBlack').style.opacity = 0;
      const a0 = audioAt(DUR - BAR), a1 = audioAt(DUR);   // 音も最後の1小節でフェードアウト
      master.gain.cancelScheduledValues(0); master.gain.setValueAtTime(1, a0); master.gain.linearRampToValueAtTime(0, a1);
    }, 1000);
  } else if (recState === 'ended') location.reload();
}
function recFrame(c) {
  if (recState !== 'playing') return;
  $('recBlack').style.opacity = clamp((c - (DUR - BAR)) / BAR);
  if (c >= DUR) {
    recState = 'ended'; stopAudio(); playing = false; $('recBlack').style.opacity = 1;
    setTimeout(() => recMsg('<small>もう一度収録するときは、クリック（ページを読みなおします）</small>'), 1500);
  }
}
// ほかのアプリに切りかえたら一時停止。もどったら「つづける」
function pause() { if (!playing) return; stopAudio(); playing = false; document.body.classList.add('paused'); $('pauseBtn').querySelector('b').textContent = '再生'; }
document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !RECUI) pause(); });   // 収録中は止めない
$('pauseBtn').addEventListener('click', () => { if (playing) pause(); else if (document.body.classList.contains('paused')) { if (viewAspect() !== curAspect) curAspect = viewAspect(); play(); } });
$('resumeBtn').addEventListener('click', () => { if (viewAspect() !== curAspect) curAspect = viewAspect(); play(); });

// ---------- 図鑑：レアリティごとの欄（暗くて名前だけ）→ キャプチャーすると画像で埋まる ----------
const FEAT_NAMES = [['dna', 'DNA'], ['hanabi', '花火'], ['kami', 'すれちがい'], ['uni', 'うに'], ['cylinder', 'ばね'], ['tornado', '竜巻'], ['tunnel', 'トンネル'], ['terrain', '山脈'],
  ['torus', 'ばねの輪'], ['baran', 'バラン'], ['kurage', 'クラゲ'], ['gear', '歯車'], ['saturn', '土星'], ['infinity', '無限ループ'], ['aurora', 'オーロラ'],
  ['crown', '王冠'], ['sensu', '扇'], ['sakura', '桜'], ['grid', 'グリッド'], ['snowflake', '雪の結晶'], ['galaxy', '銀河'], ['donut', 'ドーナツ'], ['ripple', '波紋']];
const ZK_GROUPS = [
  { n: '★ ノーマル', items: [['b:hz', '地平線'], ['b:arc', '弧'], ['b:circle', '円'], ['b:incircle', '内向きの円'], ['b:tri', '三角形'], ['b:sq', '四角形'], ['b:penta', '五角形'], ['b:hexa', '六角形'], ['b:octa', '八角形']] },
  { n: '★★ ちょいレア', items: [['fuji', '山'], ...FEAT_NAMES] },
  { n: '★★★ レア', items: [['ff', '加速'], ['rew', '減速'], ['uni_split', '分裂'],
    ...FLAVOR_KEYS.map(f => ['cream_' + f, `ソフトクリーム（${{ vanilla: 'バニラ', choco: 'チョコ', strawberry: 'いちご', matcha: '抹茶', mix: 'ミックス' }[f]}）`]),
    ...Object.values(MOTIFS).filter(M => M.song !== 'retired').map(M => [M.zk, M.n])] },
  { n: '★★★★ 激レア', items: [['piano', 'ピアノ'], ['fx', 'チャート'], ['telescope', '望遠鏡'], ['uni16', '16分裂'], ['fuji_hidden', '富士山'], ['sea_kurage', '海のクラゲ'], ['kaleido', '万華鏡']] },
];
const ZK_NAME = Object.fromEntries(ZK_GROUPS.flatMap(g => g.items.map(([id, n]) => [id, n])));
const ZK_TOTAL = Object.keys(ZK_NAME).length, OTHER_MAX = 12;
const ZK = new Map();   // id → { id, full, thumb, aspect, ink, at, song, seen }
const urlOf = new Map();
const thumbURL = rec => { let u = urlOf.get(rec.thumb); if (!u) { u = URL.createObjectURL(rec.thumb); urlOf.set(rec.thumb, u); } return u; };
// 端末に保存（IndexedDB）。使えないときは、開いている間だけ
let zkDB = null;
const idb = () => new Promise(res => { try { const q = indexedDB.open('asg-zukan', 1); q.onupgradeneeded = () => q.result.createObjectStore('shots', { keyPath: 'id' }); q.onsuccess = () => res(q.result); q.onerror = () => res(null); } catch (e) { res(null); } });
const tx = (mode, fn) => new Promise(res => { if (!zkDB) return res(null); try { const t = zkDB.transaction('shots', mode), st = t.objectStore('shots'), q = fn(st); t.oncomplete = () => res(q && q.result); t.onerror = () => res(null); } catch (e) { res(null); } });
async function zkLoad() { zkDB = await idb(); const all = (await tx('readonly', st => st.getAll())) || []; for (const r of all) ZK.set(r.id, r); zkCount(); }
function zkCount() { const n = [...ZK.keys()].filter(k => ZK_NAME[k]).length; $('zkCount').textContent = `${n}/${ZK_TOTAL}`; $('zkHead').textContent = `${n} / ${ZK_TOTAL}`; $('zkBtn').classList.toggle('hasNew', [...ZK.values()].some(r => !r.seen));
  const done = n >= ZK_TOTAL; if (zkWasDone === false && done) $('unlock').classList.add('show'); zkWasDone = done; }   // 50枚そろった瞬間：特別なモードが解放
let zkWasDone = null;
const zkDone = () => Object.keys(ZK_NAME).every(k => ZK.has(k));

// ---------- 特別なモード（図鑑コンプリートで解放。いくつでも同時に） ----------
const MODE_NAMES = [['all16', 'オール16分裂'], ['game', 'ゲーミング'], ['req', 'リクエスト']];
const MODES = (() => { try { return { all16: false, game: false, req: false, ...JSON.parse(localStorage.getItem('asg-modes') || '{}') }; } catch (e) { return { all16: false, game: false, req: false }; } })();
const saveModes = () => { try { localStorage.setItem('asg-modes', JSON.stringify(MODES)); } catch (e) {} };
let m16 = 0, mGame = 0;
const NO16 = ['tunnel', 'terrain', 'grid', 'ripple'];   // 時間の奥行き（過去のコピー）で見せる形は、分裂すると読めない
function modeQ(Q, c, dt, B) {
  const on = zkDone(), k = Math.min(1, (dt || 1 / 60) * 2.5);
  mGame += ((on && MODES.game ? 1 : 0) - mGame) * k; Q.game = mGame;   // ゲーミング：棒が虹色に流れる
  const ok = on && MODES.all16 && !B.scene && !B.run && !NO16.includes(B.feature) && !(B.feature === 'telescope' && B.fstep >= 1) && (Q.trail || 0) < 0.3 && (Q.fly || 0) < 0.3;   // トンネル・山脈・望遠鏡の中・富士山／星座の場面はそのまま
  m16 += ((ok ? 1 : 0) - m16) * k;
  if (m16 > 0.002) {
    if (Q.cpN !== 16) { Q.cpN = 16; Q.cpPh = 1; }
    Q.cpW = Math.max(Q.cpW || 0, m16);
    if (!Q.cpRows) { Q.cpRows = []; for (let j = 1; j < 16; j++) Q.cpRows[j] = rowAt(c - j * 0.04); }
    Q.pitch *= 1 - 0.65 * m16;   // 16個の並びが画面からはみ出さないように、正面に近く
  }
}
// リクエスト：図鑑の形を、次の小節から呼ぶ（曲の場面の形は、その曲の次の「形の音」で）
const BASIC_REQ = { 'b:hz': { kap: 0, poly: 0 }, 'b:arc': { kap: 1.6, poly: 0 }, 'b:circle': { kap: PI, poly: 0 }, 'b:incircle': { kap: -PI, poly: 0 },
  'b:tri': { kap: PI, poly: 1, sides: 3 }, 'b:sq': { kap: PI, poly: 1, sides: 4 }, 'b:penta': { kap: PI, poly: 1, sides: 5 }, 'b:hexa': { kap: PI, poly: 1, sides: 6 }, 'b:octa': { kap: PI, poly: 1, sides: 8 } };
function reqSpec(id) {
  if (BASIC_REQ[id]) return { basic: BASIC_REQ[id] };
  if (id === 'ff' || id === 'rew') return { mark: id };
  if (id === 'piano') return { piano: true };
  if (id === 'fx') return { fx: true };
  if (id === 'fuji' || id === 'fuji_hidden') return { song: 'fuji' };
  const mk = Object.keys(MOTIFS).find(k => MOTIFS[k].zk === id && MOTIFS[k].song !== 'retired'); if (mk) return { song: MOTIFS[mk].song, motif: mk };
  if (id === 'uni_split') return { feature: 'uni', split: 4 };
  if (id === 'uni16') return { feature: 'uni', split: 16 };
  if (id.startsWith('cream_')) return { feature: 'tornado', flavor: id.slice(6) };
  if (id === 'sea_kurage') return { feature: 'kurage', bg: 'sea' };
  if (FEATURES[id] && !RETIRED.includes(id)) return { feature: id };
  return null;
}
function jumpSong(key, pos) {   // リクエスト：その曲の、この周のその位置へすぐ移る
  if (!playing || !songBufs[key]) return false;
  const loopStart = Math.floor(clockNow() / DUR) * DUR, i0 = Math.floor(loopStart / DUR) * PLAN.length;
  stopAudio();
  if (key !== SG.key) { setSongVars(key); document.body.dataset.song = key; buildProg(); }
  clockBase = loopStart + pos;
  for (const i of [...WPS.keys()]) if (i >= i0) WPS.delete(i);
  REQ.clear(); resetDirector();
  tc = Math.max(0, i0 - 1); while (clockBase >= wp(tc + 1).s) tc++;
  startAudio(); lastRender = 0; return true;
}
function requestSubject(id) {   // → 出るまでの秒数（だいたい）。呼べないときは null
  const sp = reqSpec(id); if (!sp || REC || !playing) return null;
  const c = clockNow();
  for (const i of [...REQ.keys()]) if (i <= tc) REQ.delete(i);
  if (sp.song) {   // 富士山・星座・和の形：その曲のブレイクへ移って、その「形の音」で（もうブレイクにいるなら、そのまま）
    const pos = c - Math.floor(c / DUR) * DUR, soon = SG.key === sp.song && pos >= T(11) && pos < T(13);
    if (!soon && !jumpSong(sp.song, T(12))) return null;
    const c2 = clockNow(); REQ_M = { id, song: sp.song, motif: sp.motif, tEv: Math.floor(c2 / DUR) * DUR + T(15, 3) + 0.07 };
    for (const i of [...WPS.keys()]) if (i > tc) WPS.delete(i);
    return REQ_M.tEv - c2;
  }
  const steps = sp.feature ? FEATURES[sp.feature].length : 1;
  for (let i0 = tc + (wp(tc + 1).s - c > 0.35 ? 1 : 2); i0 < tc + 40; i0++) {   // 場面（富士山・星座）とカメラだけの小節は、さけて
    const idx = []; let j = i0, ok = true;
    for (let q = 0; q < steps && ok; q++) {
      while (q > 0 && PLAN[pmod(j)][1] === 'dropCam') j++;
      const md = PLAN[pmod(j)][1]; if (md === 'dropCam' || md === 'poster' || md === 'cons' || md === 'recCam' || (j === 0)) ok = false; else idx.push(j++);
    }
    if (!ok) continue;
    for (const i of [...REQ.keys()]) if (i >= i0) REQ.delete(i);   // まだ出ていない前のリクエストは、新しいほうにおきかえる
    idx.forEach((i, q) => REQ.set(i, { id, ...sp, fp: sp.feature ? [sp.feature, q] : null }));
    for (const i of [...WPS.keys()]) if (i >= i0) WPS.delete(i);
    return Math.max(0, wp(i0).s - c);
  }
  return null;
}
function renderModes(box) {   // 図鑑のいちばん上：特別なモードの切りかえ（コンプリート前は、予告だけ）
  const d = document.createElement('div'); d.className = 'zmodes';
  if (!zkDone()) { d.innerHTML = '<p class="zmLock">図鑑を全部そろえると、特別なモードが3つ解放されます</p>'; box.appendChild(d); return; }
  d.innerHTML = '<h3>特別なモード<small>いくつでも同時にえらべます</small></h3>';
  const row = document.createElement('div'); row.className = 'zmRow';
  for (const [k, n] of MODE_NAMES) {
    const b = document.createElement('button'); b.className = 'zm' + (MODES[k] ? ' on' : ''); b.textContent = n; b.setAttribute('aria-pressed', MODES[k] ? 'true' : 'false');
    b.addEventListener('click', () => { MODES[k] = !MODES[k]; saveModes(); b.classList.toggle('on', MODES[k]); b.setAttribute('aria-pressed', MODES[k] ? 'true' : 'false'); note.hidden = !MODES.req; });
    row.appendChild(b);
  }
  const note = document.createElement('p'); note.className = 'zmNote'; note.textContent = 'リクエスト：図鑑の絵をタップして「これを呼ぶ」'; note.hidden = !MODES.req;
  d.appendChild(row); d.appendChild(note); box.appendChild(d);
}
// いま画面にあるのは何の形か（いくつも写っていれば、全部）
// かくれた富士：画面のスペクトラムが富士山の形とほぼ同じで、カメラが正面にもどりきっているときだけ
let FUJI_DISP = null;
const wrapA = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
function fujiFit() { const T = FUJI_DISP || (FUJI_DISP = toMountain(FUJI_DB)); let se = 0, mx = 0; for (let k = 0; k < K; k++) { const e = dispC[k] - T[k]; se += e * e; mx = Math.max(mx, dispC[k]); } return { rmse: Math.sqrt(se / K), mx }; }
function fujiLike(Q) { const f = fujiFit(); return f.mx > 0.6 && f.rmse < FUJI_RMSE && wrapA(Q.yaw) < 0.08 && wrapA(Q.roll) < 0.05 && wrapA(Q.spin || 0) < 0.05 && Math.abs(Q.kap) < 0.1; }
const FUJI_RMSE = 0.06;   // 富士山の形との差（0〜1）。小さいほど厳しい
// 富士山（かくれた山）の撮りやすさ：山の音の前後0.5秒に押せば、山がいちばんきれいに出た瞬間を撮る（早く押したら、その瞬間まで待つ）
let fujiBest = null;
function fujiMotifAt(c) { if (SG.key !== 'fuji' || REC) return null; const tM = Math.floor(c / DUR) * DUR + T(15, 3) + 0.07; return Math.abs(c - tM) < 1 ? tM : Math.abs(c - tM - DUR) < 1 ? tM + DUR : null; }
function fujiTrack(c, Q) {
  const m = Q.motif; if (!m || m.id !== 'fuji' || m.d < -0.05 || m.d > 0.6) return;
  if (!fujiLike(Q)) return;
  const f = fujiFit(), tM = c - m.d;
  if (!fujiBest || Math.abs(fujiBest.tM - tM) > 0.5 || f.rmse < fujiBest.rmse) fujiBest = { rmse: f.rmse, Q, disp: dispC.slice(), c, tM };
}
const waitClock = t => new Promise(res => { const f = () => (!playing || clockNow() >= t) ? res() : setTimeout(f, 30); f(); });
function subjectsAt(c, Q) {
  const out = new Set(), add = id => { if (id && ZK_NAME[id]) out.add(id); };
  if (Q.motif) { const { id, d } = Q.motif; if (id === 'fuji') { if (d >= -0.02 && d < 0.45 && fujiLike(Q)) add('fuji_hidden'); } else if (d >= -0.02 && d < 1.0) add(MOTIFS[id].zk); }
  const B = wp(tc), A = tc > 0 ? wp(tc - 1) : null, x = clamp((c - B.s) / Math.max(1e-3, B.e - B.s)), W = x >= 0.5 || !A ? B : A;
  if (W.scene === 'fuji' && (W !== B || x > 0.6)) add('fuji');
  if (W.mark && (W !== B || x > 0.6)) { add(W.mark); return [...out]; }   // 早回し・遅回しのマーク
  if (W.piano && (W !== B || x > 0.6)) { add('piano'); return [...out]; }
  if (W.fx && (W !== B || x > 0.6)) { add('fx'); return [...out]; }
  const f = W.feature, cpOn = (Q.cpW || 0) > 0.5 && (Q.cpPh ?? 1) > 0.5;
  if (f) {
    if (W.jack) { if (W.jack === 'cream') { for (let k = 0; k < Math.min(5, Q.cpN || 1); k++) add('cream_' + FLAVOR_KEYS[k]); } else add(f); }   // 合体：写っているものの欄が一度に埋まる
    else if (f === 'tornado' && W.fstep === 1 && W.flavor) add('cream_' + W.flavor);
    else if (f === 'telescope') add(W.fstep >= 1 ? 'telescope' : 'cylinder');
    else if (f === 'kaleido') add(W.fstep >= 1 ? 'kaleido' : 'snowflake');
    else if (f === 'uni') { add('uni'); if (cpOn) add(Q.cpN >= 16 ? 'uni16' : 'uni_split'); }
    else add(f);
    if (W.bgKind === 'sea') {   // 海の背景のときだけの激レア
      if (f === 'kurage' || W.jack === 'kurage') add('sea_kurage');
    }
  } else if (!W.scene && Q.sph < 0.3 && Q.coilR < 0.15 && Q.radial < 0.2 && Math.abs(Q.twist || 0) < 0.4 && (Q.trail || 0) < 0.35 && (Q.fly || 0) < 0.3) {   // 基本の形
    const k = Math.abs(Q.kap);
    add(k < 0.35 ? 'b:hz' : k < 2.5 ? 'b:arc' : Q.poly > 0.6 ? { 3: 'b:tri', 4: 'b:sq', 5: 'b:penta', 6: 'b:hexa', 8: 'b:octa' }[Math.round(Q.sides)] : Q.kap < 0 ? 'b:incircle' : 'b:circle');
  }
  return [...out];
}
const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('img')), type, q));
function scaled(src, long) { const k = Math.min(1, long / Math.max(src.width, src.height)), c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c; }
let capBusy = false;
async function capture() {
  if (!playing || !lastQ || !E || capBusy) return;
  capBusy = true;
  let Q = lastQ, sids = subjectsAt(clockNow(), Q), snap = null;
  { const c0 = clockNow(), tM = fujiMotifAt(c0);   // 富士山（かくれた山）の前後0.5秒：いちばんきれいに出た瞬間を撮る
    if (tM != null && c0 >= tM - 0.55 && c0 <= tM + 0.6 && (wp(tc).scene === 'fuji' || (tc > 0 && wp(tc - 1).scene === 'fuji'))) {
      if (c0 < tM + 0.32) await waitClock(tM + 0.32);
      if (fujiBest && Math.abs(fujiBest.tM - tM) < 0.1) { snap = fujiBest; Q = snap.Q; sids = [...new Set([...sids, 'fuji', 'fuji_hidden'])]; }
      else { Q = lastQ; sids = subjectsAt(clockNow(), Q); }
      if (!playing) { capBusy = false; return; }
    } }
  const aspect = curAspect, A = ASPECTS[aspect];
  const to = sids.map(id => (TRIGGERS[SG.key] || {})[id]).find(Boolean);
  if (to) switchTo(to);   // きっかけの形：次の小節の頭で、べつの曲へ（撮る処理より先に予約）
  const mk = sids.includes('ff') ? 1 : sids.includes('rew') ? -1 : 0, shifted = mk ? shiftKey(mk) : 0;   // 早回し・遅回し
  { const TW = wp(tc), cNow = clockNow();
    if (sids.includes('tornado') && TW.feature === 'tornado' && TW.v.tplain) { orbit.arm = true; orbit.i = null; orbit.dir = Math.random() < 0.5 ? -1 : 1; } }   // ふつうの竜巻：次の形のまわりを高速で
  const bp = blueprint(snap ? snap.c : clockNow());   // その場面の設計図（図鑑から、もどれるように）
  $('frame').classList.remove('shutter'); void $('frame').offsetWidth; $('frame').classList.add('shutter');
  try {
    let c = null;
    if (snap) engCurves(E, [[0, snap.disp]]);   // その瞬間の山の形で描く
    for (const sc of RENDER ? [1] : touchy ? [1.5, 1] : [2, 1.5, 1]) { try { c = engSnapshot(E, Q, Math.round(A.w * sc), Math.round(A.h * sc)); break; } catch (e) { c = null; } }
    if (snap) engCurves(E, [[0, dispC]]);   // スマホは少し小さめ（止まって見えないように）
    if (!c) throw new Error('snap');
    const tc2 = scaled(c, 420);
    flyToZukan(RENDER ? scaled(c, 1280).toDataURL('image/jpeg', 0.9) : tc2.toDataURL('image/jpeg', 0.8));
    const [full, thumb] = await Promise.all([toBlob(c, 'image/jpeg', 0.92), toBlob(tc2, 'image/jpeg', 0.84)]);
    const ids = sids.length ? sids : ['other:' + Date.now()], fresh = ids.filter(id => ZK_NAME[id] && !ZK.has(id)), at = Date.now();
    for (const id of ids) {
      const rec = { id, full, thumb, aspect, ink: toHex(Q.bgc.ink.map(v => v * 255)), at, song: SG.key, seen: false, bp };
      const old = ZK.get(id); if (old && urlOf.has(old.thumb)) { URL.revokeObjectURL(urlOf.get(old.thumb)); urlOf.delete(old.thumb); }
      ZK.set(id, rec); await tx('readwrite', st => st.put(rec));
    }
    if (!sids.length) {   // 「その他」は新しい12枚まで
      const others = [...ZK.values()].filter(r => !ZK_NAME[r.id]).sort((a, b) => b.at - a.at);
      for (const r of others.slice(OTHER_MAX)) { ZK.delete(r.id); await tx('readwrite', st => st.delete(r.id)); }
    }
    setTimeout(() => { zkCount(); $('zkBtn').classList.remove('bump'); void $('zkBtn').offsetWidth; $('zkBtn').classList.add('bump');
      toast(!sids.length ? '「その他」に入りました' : fresh.length > 1 ? `図鑑に${fresh.length}種類が入りました！（${fresh.map(id => ZK_NAME[id]).slice(0, 3).join('・')}${fresh.length > 3 ? '…' : ''}）`
        : fresh.length ? `図鑑に「${ZK_NAME[fresh[0]]}」が入りました！` : `「${ZK_NAME[sids[0]]}」の写真を新しくしました`);
      if ($('zukan').classList.contains('show')) renderZukan();
      if (to) setTimeout(() => toast(`♪「${SONGS[to].name}」の曲へ`), 1500);
      if (mk) setTimeout(() => { const sm = pendingRate ? pendingRate.semis : semis, bpm = Math.round(112 * Math.pow(2, sm / 12));
        toast(shifted ? `${mk > 0 ? '⏩ 加速' : '⏪ 減速'}：キー${sm > 0 ? '+' : ''}${sm}・テンポ${bpm}` : mk > 0 ? '⏩ これ以上は速くなりません' : '⏪ これ以上はおそくなりません'); }, to ? 3000 : 1500);
    }, 560);
  } catch (e) { toast('キャプチャーできませんでした。もう一度お試しください'); }
  capBusy = false;
}
function flyToZukan(src) {   // 撮った画像が、図鑑のボタンへ吸いこまれる
  const fr = $('frame').getBoundingClientRect(), br = $('zkBtn').getBoundingClientRect(), im = document.createElement('img');
  im.src = src; im.className = 'flyShot'; Object.assign(im.style, { left: fr.left + 'px', top: fr.top + 'px', width: fr.width + 'px', height: fr.height + 'px' });
  document.body.appendChild(im);
  const dx = br.left + br.width / 2 - (fr.left + fr.width / 2), dy = br.top + br.height / 2 - (fr.top + fr.height / 2), k = Math.max(0.04, br.width / fr.width * 0.7);
  const an = im.animate([
    { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, borderRadius: '4px' },
    { transform: `translate(${dx * 0.18}px, ${dy * 0.05 - 24}px) scale(0.62) rotate(-4deg)`, opacity: 1, offset: 0.35, borderRadius: '8px' },
    { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(-14deg)`, opacity: 0.25, borderRadius: '50%' },
  ], { duration: 620, easing: 'cubic-bezier(.45,0,.85,.35)' });
  an.onfinish = () => im.remove();
}
$('capBtn').addEventListener('click', capture);
addEventListener('keydown', e => {   // パソコン：スペースキーでもキャプチャー
  if (RECUI) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); recClick(); } else if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } return; }
  if (e.key === ' ' && playing && !$('zukan').classList.contains('show') && !/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); capture(); }
});
// ---------- 図鑑を開く（音とビジュアルは動いたまま） ----------
function renderZukan() {
  const box = $('zkGrid'); box.innerHTML = '';
  renderModes(box);
  const tileOf = (id, name) => {
    const rec = ZK.get(id), b = document.createElement('button'); b.className = 'zt' + (rec ? ' got' : '') + (rec && !rec.seen ? ' new' : '');
    if (rec) { const im = document.createElement('img'); im.src = thumbURL(rec); im.alt = name; b.appendChild(im); b.addEventListener('click', () => openShot(id)); }
    else b.disabled = true;
    const t = document.createElement('span'); t.textContent = name; b.appendChild(t); return b;
  };
  for (const g of ZK_GROUPS) {
    const n = g.items.filter(([id]) => ZK.has(id)).length, h = document.createElement('h3'); h.innerHTML = `${esc(g.n)}<small>${n} / ${g.items.length}</small>`; box.appendChild(h);
    const grid = document.createElement('div'); grid.className = 'zg'; g.items.forEach(([id, name]) => grid.appendChild(tileOf(id, name))); box.appendChild(grid);
  }
  const others = [...ZK.values()].filter(r => !ZK_NAME[r.id]).sort((a, b) => b.at - a.at), h = document.createElement('h3');
  h.innerHTML = `その他<small>図鑑にない瞬間（新しい${OTHER_MAX}枚まで）</small>`; box.appendChild(h);
  const grid = document.createElement('div'); grid.className = 'zg';
  if (!others.length) { const p = document.createElement('p'); p.className = 'zEmpty'; p.textContent = 'まだありません'; box.appendChild(p); }
  others.forEach(r => grid.appendChild(tileOf(r.id, new Date(r.at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })))); box.appendChild(grid);
}
function openZukan() { renderZukan(); $('zukan').classList.add('show'); $('zukan').classList.remove('detail'); $('zkBody').scrollTop = 0; }
function closeZukan() { $('zukan').classList.remove('show', 'detail'); cur = null; }
$('zkBtn').addEventListener('click', openZukan);
$('zkClose').addEventListener('click', closeZukan);
$('zukan').addEventListener('click', e => { if (e.target.id === 'zukan') closeZukan(); });

// ---------- 埋まった欄：タイトルを付けて保存・投稿 ----------
let cur = null, stillBlob = null, stillURL = null, stillTitle = null, posted = null, fullURL = null;
async function openShot(id) {
  const rec = ZK.get(id); if (!rec) return;
  cur = rec; stillBlob = null; stillTitle = null; posted = null;
  if (!rec.seen) { rec.seen = true; tx('readwrite', st => st.put(rec)); zkCount(); }
  if (fullURL) URL.revokeObjectURL(fullURL); fullURL = URL.createObjectURL(rec.full);
  $('zdImg').src = fullURL; $('zdName').textContent = ZK_NAME[id] || 'その他';
  $('zdDate').textContent = new Date(rec.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + `・${(SONGS[rec.song] || SONGS.fuji).name}の曲`;
  $('zdGo').hidden = !(rec.bp && rec.bp.wps);
  $('zdReq').hidden = !(MODES.req && zkDone() && ZK_NAME[id] && reqSpec(id));   // リクエストモード：この形を呼ぶ
  $('title').value = ''; $('sPost').textContent = '投稿'; setNote(''); $('sheet').classList.remove('asking');
  $('zukan').classList.add('detail'); $('zkBody').scrollTop = 0;
}
$('zdBack').addEventListener('click', () => { $('zukan').classList.remove('detail'); cur = null; renderZukan(); });
$('zdGo').addEventListener('click', () => { const bp = cur && cur.bp; if (!bp) return; $('zukan').classList.remove('detail'); cur = null; closeZukan(); gotoScene(bp); });
$('zdReq').addEventListener('click', async () => {
  const id = cur && cur.id; if (!id) return;
  const sp = reqSpec(id); if (sp && sp.song && !songBufs[sp.song]) { try { await loadSong(sp.song); } catch (e) { toast('曲を読み込めませんでした'); return; } }
  const go = () => { const w = requestSubject(id); if (w == null) { toast('いまは呼べません'); return; } toast(w > 6 ? `「${ZK_NAME[id]}」を呼びました（あと約${Math.round(w)}秒）` : `「${ZK_NAME[id]}」を呼びました`); };
  $('zukan').classList.remove('detail'); cur = null; closeZukan();
  if (!playing && !stopped) { if (viewAspect() !== curAspect) curAspect = viewAspect(); play(); setTimeout(go, 400); } else go();
});
$('unlockGo').addEventListener('click', () => { $('unlock').classList.remove('show'); openZukan(); });
$('unlockLater').addEventListener('click', () => $('unlock').classList.remove('show'));
$('backBtn').addEventListener('click', () => { const bp = backBP; document.body.classList.remove('canBack'); if (bp) gotoScene(bp, true); });
// ---------- タイトル（画像の左下） ----------
const CAP_FONT = 'Hiragino Sans, Yu Gothic, sans-serif';
function captionSvg(aspect, ink, title, size) {
  const A = ASPECTS[aspect], W = A.w, H = A.h, u = H / 1000, f = v => +(+v).toFixed(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"${size ? ` width="${W}" height="${H}"` : ''}><text x="${f(W * 0.04)}" y="${f(H - 36 * u)}" fill="${ink}" font-family="${CAP_FONT}" font-size="${f(26 * u)}" font-weight="600" letter-spacing="${f(3 * u)}">${esc(title)}</text></svg>`;
}
function svgToImage(svg) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const img = new Image(); img.src = url;
  return img.decode().then(() => img).finally(() => setTimeout(() => URL.revokeObjectURL(url), 1000));
}
async function composeBlob(rec, title) {   // 撮った画像＋タイトル → PNG
  const base = new Image(); base.src = URL.createObjectURL(rec.full); await base.decode();
  const W = base.naturalWidth, H = base.naturalHeight, A = ASPECTS[rec.aspect];
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.drawImage(base, 0, 0); URL.revokeObjectURL(base.src);
  if (title) g.drawImage(await svgToImage(captionSvg(rec.aspect, rec.ink, title, true).replace(`width="${A.w}" height="${A.h}"`, `width="${W}" height="${H}"`)), 0, 0, W, H);
  return await toBlob(c, 'image/png');
}
async function ensureBlob() {
  const t = $('title').value.trim();
  if (stillBlob && stillTitle === t) return stillBlob;
  setNote('画像をつくっています…');
  try { const b = await composeBlob(cur, t); stillBlob = b; stillTitle = t; if (stillURL) URL.revokeObjectURL(stillURL); stillURL = URL.createObjectURL(b); setNote(''); return b; }
  catch (e) { setNote('画像をつくれませんでした。もう一度お試しください', true); return null; }
}
$('title').addEventListener('input', () => { stillBlob = null; posted = null; $('sPost').textContent = '投稿'; });
$('title').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
function fileName() {
  const d = new Date(), p = v => String(v).padStart(2, '0');
  const nm = ($('title').value.trim() || (cur && ZK_NAME[cur.id]) || 'AudioSpectGraphic').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 40) || 'AudioSpectGraphic';
  return `${nm}_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`;
}
function setNote(t, err) { const n = $('sNote'); n.textContent = t; n.classList.toggle('err', !!err); }
const touchy = matchMedia('(pointer: coarse)').matches;
$('sSave').addEventListener('click', async () => {
  if (!cur) return;
  const b = await ensureBlob(); if (!b) return;
  const name = fileName();
  if (touchy && navigator.canShare) {   // スマホ：共有メニューから「画像を保存」で写真に入れられる
    const file = new File([b], name, { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); setNote('できました'); return; }
      catch (e) {
        if (e.name === 'AbortError') { setNote('キャンセルしました'); return; }
        if (e.name === 'NotAllowedError') { setNote('もう一度「保存」を押してください'); return; }
      }
    }
  }
  const a = document.createElement('a'); a.href = stillURL; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setNote(touchy ? '保存しました（うまくいかないときは、画像を長押しして保存）' : '保存しました');
});
const HASHTAG = '#SOUNDVISUAL展';
$('sShare').addEventListener('click', async () => {   // SNSでシェア：スマホは画像とハッシュタグを共有メニューへ。パソコン（や共有できないとき）はハッシュタグをコピー
  if (!cur) return;
  const t = ($('title').value.trim() ? $('title').value.trim() + ' ' : '') + HASHTAG;
  if (touchy && navigator.canShare) {
    const b = await ensureBlob(); if (!b) return;
    const file = new File([b], fileName(), { type: 'image/png' });
    if (navigator.canShare({ files: [file], text: t })) {
      try { await navigator.share({ files: [file], text: t }); setNote('シェアしました'); return; }
      catch (e) {
        if (e.name === 'AbortError') { setNote('キャンセルしました'); return; }
        if (e.name === 'NotAllowedError') { setNote('もう一度「SNSでシェア」を押してください'); return; }
      }
    }
  }
  try { await navigator.clipboard.writeText(HASHTAG); setNote(`${HASHTAG} をコピーしました。保存した画像といっしょにSNSへどうぞ`); }
  catch (e) { setNote(`SNSにのせるときは ${HASHTAG} をつけてね`); }
});

// =====================================================
//  投稿・ギャラリー（Supabase）
// =====================================================
const SB_URL = 'https://jbcjokohlqlcbhtyxlaq.supabase.co';
const SB_KEY = 'sb_publishable_9L3GzA-k2jnncFgGC3Tplw_Tf_1xDVQ';   // 公開用のキー（読み取りだけ。書き込みは post 関数が確認してから行う）
const POST_FN = SB_URL + '/functions/v1/post';
const GAL = { openAt: null, closeAt: null, items: [], total: 0, loading: false, admin: '' };
const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
function periodText() { return GAL.openAt ? `${md(new Date(GAL.openAt))}〜${md(new Date(GAL.closeAt - 1))}` : '展示の会期中'; }
function postState() {
  if (!GAL.openAt) return 'unknown';
  const now = Date.now();
  return now < GAL.openAt ? 'before' : now >= GAL.closeAt ? 'after' : 'open';
}
async function loadSettings() {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/settings?select=open_at,close_at`, { headers: { apikey: SB_KEY } });
    const [st] = await r.json();
    GAL.openAt = Date.parse(st.open_at); GAL.closeAt = Date.parse(st.close_at);
  } catch (e) { /* つながらないときは投稿時にサーバーが判断する */ }
  const show = postState() === 'open' || postState() === 'after' || location.hash === '#admin';
  $('galFromStart').hidden = $('hGal').hidden = !show;
}
$('sPost').addEventListener('click', () => {
  if (posted && posted === stillBlob) { openGallery(); return; }   // 投稿ずみなら見に行く
  const st = postState();
  if (st === 'before') { setNote(`投稿は会期中（${periodText()}）にできます`); return; }
  if (st === 'after') { setNote('投稿の受付は終了しました'); return; }
  const t = $('title').value.trim();
  $('postTitle').textContent = t ? `タイトル：${t}` : 'タイトル：なし（上の欄で付けられます）';
  setNote(''); $('sheet').classList.add('asking');
});
$('pNo').addEventListener('click', () => { $('sheet').classList.remove('asking'); setNote(''); });
async function makePostImages(url) {   // 拡大用（長辺1200px）と一覧用（長辺480px）に縮めて圧縮
  const img = new Image(); img.src = url; await img.decode();
  const draw = (src, sw, sh, long) => {
    const k = Math.min(1, long / Math.max(sw, sh)), c = document.createElement('canvas');
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c;
  };
  const enc = async (c, max) => {
    for (const q of [0.76, 0.66, 0.56, 0.46]) {
      let b = await new Promise(r => c.toBlob(r, 'image/webp', q));
      if (!b || b.type !== 'image/webp') b = await new Promise(r => c.toBlob(r, 'image/jpeg', q + 0.08));   // WebPを作れないブラウザ（Safariなど）はJPEG
      if (b && b.size <= max) return b;
    }
    throw new Error('too_large');
  };
  const cf = draw(img, img.naturalWidth, img.naturalHeight, 1200), ct = draw(cf, cf.width, cf.height, 480);
  return { full: await enc(cf, 600000), thumb: await enc(ct, 140000), w: cf.width, h: cf.height };
}
$('pYes').addEventListener('click', async () => {
  if (!cur) return;
  $('pYes').disabled = $('pNo').disabled = true;
  try {
    const blob = await ensureBlob(); if (!blob) throw new Error('img');
    setNote('送信しています…');
    const im = await makePostImages(stillURL);
    const fd = new FormData();
    fd.append('title', $('title').value.trim()); fd.append('w', im.w); fd.append('h', im.h);
    const ext = im.full.type === 'image/webp' ? 'webp' : 'jpg';
    fd.append('full', im.full, 'full.' + ext); fd.append('thumb', im.thumb, 'thumb.' + ext);
    const r = await fetch(POST_FN, { method: 'POST', headers: { apikey: SB_KEY }, body: fd });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw Object.assign(new Error('post'), { msg: j.message });
    posted = blob; GAL.items = []; GAL.total = 0;
    $('sheet').classList.remove('asking'); $('sPost').textContent = 'ギャラリー';
    setNote('投稿しました！「ギャラリー」からみんなの作品が見られます');
  } catch (e) {
    setNote(e.msg || '送信できませんでした。電波のよいところでもう一度お試しください', true);
  } finally { $('pYes').disabled = $('pNo').disabled = false; }
});
$('hGal').addEventListener('click', () => openGallery());
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2600); }

// ---------- 起動 ----------
if (!RENDER) initAudio();
if (!E) { $('loadMsg').innerHTML = 'このブラウザでは表示できません（WebGL2が必要です）。<br>新しいブラウザでお試しください'; $('loadMsg').classList.add('err'); }
if (!RENDER) loadSong('fuji').then(() => { if (E) $('startBtn').disabled = false; if (RECUI && E) { recState = 'ready'; recMsg(READY_TXT); } $('loadMsg').textContent = ''; Object.keys(SONGS).forEach(k => loadSong(k).catch(() => {})); })   // ほかの曲も先に読み込んでおく（切りかえを待たせない）
  .catch(() => { $('loadMsg').textContent = '曲を読み込めませんでした。電波のよいところでページを読み込みなおしてください'; $('loadMsg').classList.add('err'); });
loadSettings();
zkLoad();
fit();
requestAnimationFrame(frame);

// ---------- 動画の書き出し（?render=1）----------
// OfflineAudioContext の中で曲を鳴らし、1コマごとに止めて（suspend）解析→描画→画素を送る。音も最後に書き出す
async function renderRun(o) {
  const sr = 48000, fps = o.fps || 60;
  RW = o.w || 1920; RH = o.h || 1080; curAspect = 'wide'; ASPECTS.wide = { w: RW, h: RH }; document.body.classList.add('render'); sizeCanvas();
  if (o.seed != null && o.seed !== SEED) { SEED = o.seed; FEATURE_SEQ = makeFeatureSeq(); for (const k in MOTIF_SEQ) delete MOTIF_SEQ[k]; }
  initAudio(new OfflineAudioContext(2, Math.ceil(o.len * sr), sr));
  for (const k of Object.keys(SONGS)) await loadSong(k);
  useSong('fuji'); clockBase = 0; tc = 0; play();
  const gl = cv.getContext('webgl2'), px = o.dry ? null : new Uint8Array(RW * RH * 4);
  const log = [], acts = (o.script || []).map(a => ({ ...a })), qt = t => Math.round(t * sr / 128) * 128 / sr;
  let n = 0, ai = 0, since = null, lastTc = -1, lastSong = '', endClock = null, holdFrom = null, lastFire = 0;
  const tweens = [];
  const animSync = vms => {   // 画面の動き（写真が吸いこまれる・図鑑が開く・タップ）を、書き出しの時刻にそろえる
    for (const a of document.getAnimations()) {
      if (a.__v0 == null) { a.__v0 = vms; a.pause(); }
      const t = vms - a.__v0, end = a.effect ? a.effect.getComputedTiming().endTime : 0;
      if (t >= end && end !== Infinity) { if (a.playState !== 'finished') a.finish(); const tg = a.effect && a.effect.target; if (tg && (tg.classList.contains('tapFx') || tg.classList.contains('flyShot'))) tg.remove(); }
      else a.currentTime = t;
    }
    for (let k = tweens.length - 1; k >= 0; k--) { const w = tweens[k], p = Math.min(1, (vms / 1000 - w.t0) / w.dur), e = p * p * (3 - 2 * p); w.el[w.prop] = w.from + (w.to - w.from) * e; if (p >= 1) tweens.splice(k, 1); }
  };
  const uiActive = () => !!document.querySelector('.flyShot, .tapFx') || $('zukan').classList.contains('show') ||
    document.getAnimations().some(a => a.animationName === 'shutter' && a.playState !== 'finished');
  const pick = sel => sel.startsWith('alt:') ? [...document.querySelectorAll('#zkGrid .zt.got img')].find(im => im.alt === sel.slice(4))?.parentElement : document.querySelector(sel);
  const decodeAll = () => Promise.all([...document.querySelectorAll('#zukan img')].filter(im => im.src).map(im => im.decode().catch(() => {})));
  const oneFrame = async () => {
    const c = clockNow();
    switchTick(c); updateCurves(1 / fps, c); motifTick(); const Q = evalQ(c, 1 / fps, true); sceneTick(c); lastQ = Q;
    const from = o.from || 0, to = o.to || 1e9;
    animSync(n / fps * 1000);
    if (window.gc && n % 20 === 0) window.gc();   // 1コマごとに大きな画素データを送るので、こまめに片づける
    if (!o.dry && n >= from - 20 && n < to) {
      engRender(E, Q, RW, RH, null);
      if (n >= from) {
        if (o.forceShot || uiActive()) await window.uiShot(o.name || 'video');   // 画面の上の動きがあるコマは、ページごと撮る
        else { gl.readPixels(0, 0, RW, RH, gl.RGBA, gl.UNSIGNED_BYTE, px); const r = await fetch('/frame?f=' + (o.name || 'video'), { method: 'POST', body: px }); if (!r.ok) throw new Error('post'); }
      }
    }
    else if (o.shots && o.shots.includes(n)) { const sp = new Uint8Array(RW * RH * 4); engRender(E, Q, RW, RH, null); gl.readPixels(0, 0, RW, RH, gl.RGBA, gl.UNSIGNED_BYTE, sp); await fetch('/shot?n=' + n, { method: 'POST', body: sp }); }
    if (tc !== lastTc || SG.key !== lastSong) { const W = wp(tc); log.push({ n, t: +(n / fps).toFixed(3), c: +c.toFixed(3), song: SG.key, bar: +((c % DUR) / BAR).toFixed(2), tc, f: W.feature || '', st: W.fstep, mark: W.mark || '', jack: W.jack || '', tp: W.v && W.v.tplain ? 1 : 0, run: W.run ? 1 : 0, rate: +rate.toFixed(4) }); lastTc = tc; lastSong = SG.key; }
    if (o.camLog) log.push({ cam: [n, +c.toFixed(4), tc, +Q.yaw.toFixed(4), +Q.pitch.toFixed(4), +Q.roll.toFixed(4), +(Q.spin || 0).toFixed(4), +Q.zoom.toFixed(4), +(Q.tx || 0).toFixed(4), +(Q.ty || 0).toFixed(4), +(Q.tz || 0).toFixed(4), +(Q.fov || 0).toFixed(3), SG.key] });
    if (o.probe && o.probe.includes(n)) log.push({ probe: n, c: +c.toFixed(3), tc, yaw: +Q.yaw.toFixed(3), roll: +Q.roll.toFixed(3), pitch: +Q.pitch.toFixed(3), spin: +(Q.spin || 0).toFixed(3), kap: +Q.kap.toFixed(3), zoom: +Q.zoom.toFixed(3), mirror: +(Q.mirror || 0).toFixed(2), lock: JSON.stringify(wp(tc).lock || {}), lockT: wp(tc).lockT, ang: JSON.stringify(angFree) });
    // 台本：順番に1つずつ
    const a = acts[ai];
    if (a) {
      const bar = (c % DUR) / BAR;
      const tNow = n / fps, when = (!a.song || SG.key === a.song) && (a.after == null || tNow >= a.after) && (a.delay == null || tNow >= lastFire + a.delay) &&
        (a.bar == null || (bar >= a.bar - 1e-6 && bar < a.bar + 0.5));
      if (a.type === 'capture') {
        const re = a.want ? new RegExp(a.want) : null, ok = when && (!re || subjectsAt(c, Q).some(id => re.test(id)));
        if (ok) { if (holdFrom == null) holdFrom = tNow; } else holdFrom = null;
        if (ok && tNow - holdFrom >= (a.hold || 0)) { const sids = subjectsAt(c, Q); await capture(); log.push({ ev: 'capture', n, t: +tNow.toFixed(3), c: +c.toFixed(3), song: SG.key, want: a.want, sids }); ai++; holdFrom = null; lastFire = tNow; }
      } else if (a.type === 'click' && when) {
        const el = pick(a.sel); if (!el) throw new Error('no el ' + a.sel);
        if (a.sel === '#zdGo') { const bp = cur && cur.bp; if (!bp) throw new Error('no bp'); endClock = (Math.floor(bp.clock / DUR) + 1) * DUR; log.push({ ev: 'goto', n, t: +tNow.toFixed(3), c: +c.toFixed(3), to: bp.clock, endClock }); }
        el.click(); await new Promise(r => setTimeout(r, 30)); await decodeAll();
        log.push({ ev: 'click', sel: a.sel, n, t: +tNow.toFixed(3) }); ai++; lastFire = tNow;
      } else if (a.type === 'tap' && when) {
        const el = pick(a.sel); if (!el) throw new Error('no el ' + a.sel); const r = el.getBoundingClientRect(), d = document.createElement('div');
        d.className = 'tapFx'; d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + r.height / 2) + 'px'; document.body.appendChild(d);
        log.push({ ev: 'tap', sel: a.sel, n, t: +tNow.toFixed(3) }); ai++; lastFire = tNow;
      } else if (a.type === 'scroll' && when) {
        const box = $('zkBody'), el = pick(a.sel); if (!el) throw new Error('no el ' + a.sel);
        const to2 = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - (a.pad || 40)));
        tweens.push({ el: box, prop: 'scrollTop', from: box.scrollTop, to: to2, t0: tNow, dur: a.dur || 0.7 });
        log.push({ ev: 'scroll', n, t: +tNow.toFixed(3), to: to2 }); ai++; lastFire = tNow;
      } else if (a.type === 'bp' && when) {   // 確認用：その場の設計図をとっておく
        (window.__bps = window.__bps || []).push(blueprint(c, !!a.now)); log.push({ ev: 'bp', n, t: +tNow.toFixed(3), c: +c.toFixed(3), k: window.__bps.length - 1, bpc: window.__bps[window.__bps.length - 1]?.clock }); ai++; lastFire = tNow;
      } else if (a.type === 'gotoBp' && when) {
        const bp = window.__bps[a.k]; gotoScene(bp); log.push({ ev: 'gotoBp', n, t: +tNow.toFixed(3), k: a.k, to: bp.clock }); ai++; lastFire = tNow;
      } else if (a.type === 'goto') {
        if ((!a.song || SG.key === a.song) && Math.floor(bar + 1e-6) === a.bar && (a.after == null || n / fps >= a.after)) {
          const rec = ZK.get(a.id); if (!rec || !rec.bp) throw new Error('no bp ' + a.id);
          gotoScene(rec.bp); endClock = (Math.floor(rec.bp.clock / DUR) + 1) * DUR;
          log.push({ ev: 'goto', n, t: +(n / fps).toFixed(3), c: +c.toFixed(3), to: rec.bp.clock, endClock }); ai++;
        }
      }
    }
    n++;
  };
  if (!o.dry) await fetch('/begin?f=' + (o.name || 'video'), { method: 'POST' });
  await oneFrame();
  const done = await new Promise((resolve, reject) => {
    const step = () => { oneFrame().then(() => {
      const fin = (endClock != null && clockNow() >= endClock - 1e-6) || n / fps >= o.len - 0.5 || (o.maxFrames && n >= o.maxFrames) || (o.to && n >= o.to);
      if (fin) { log.push({ ev: 'end', n, t: +(n / fps).toFixed(3), c: +clockNow().toFixed(3) }); resolve(n); actx.resume(); }
      else { actx.suspend(qt(n / fps)).then(step); actx.resume(); }
    }).catch(reject); };
    actx.suspend(qt(1 / fps)).then(step);
    actx.startRendering().then(buf => { window.__renderBuf = buf; });
  });
  while (!window.__renderBuf) await new Promise(r => setTimeout(r, 50));
  if (o.noAudio) { await fetch('/log?f=' + (o.name || 'video'), { method: 'POST', body: JSON.stringify(log) }); return { frames: done, log }; }
  const buf = window.__renderBuf, len = Math.min(buf.length, Math.ceil(done / fps * sr) + 1), L = buf.getChannelData(0), R = buf.getChannelData(1);
  const wav = new DataView(new ArrayBuffer(44 + len * 4)), ws = (o2, str) => { for (let i = 0; i < str.length; i++) wav.setUint8(o2 + i, str.charCodeAt(i)); };
  ws(0, 'RIFF'); wav.setUint32(4, 36 + len * 4, true); ws(8, 'WAVE'); ws(12, 'fmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 2, true);
  wav.setUint32(24, sr, true); wav.setUint32(28, sr * 4, true); wav.setUint16(32, 4, true); wav.setUint16(34, 16, true); ws(36, 'data'); wav.setUint32(40, len * 4, true);
  for (let i = 0; i < len; i++) { wav.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); wav.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  if (!o.noAudio) await fetch('/audio', { method: 'POST', body: wav.buffer });
  await fetch('/log?f=' + (o.name || 'video'), { method: 'POST', body: JSON.stringify(log) });
  return { frames: done, log };
}
window.renderRun = renderRun;

// テスト用
window.__asg = {
  get SONG() { return SG; }, get PLAN() { return PLAN; }, MOODS, MOTIFS, motifsOf, switchTo, shiftKey, fujiFit, gotoScene, blueprint: () => blueprint(clockNow()), zkRec: id => ZK.get(id), orbit: () => ({ ...orbit }), renderAt: c => { lastQ = evalQ(c, 1 / 60, true); engRender(E, lastQ, cv.width, cv.height, null); }, rateInfo: () => ({ rate, semis, pending: pendingRate && { ...pendingRate } }), pending: () => pendingSwitch && { key: pendingSwitch.key, tb: pendingSwitch.tb }, subjectsAt: () => subjectsAt(clockNow(), lastQ), JACK, useSong, songBufs, wp, evalQ, FUJI, CFG, STYLES,
  state: () => ({ playing, stopped, clock: clockNow(), zk: ZK.size, tc, aspect: curAspect, capLevel, scaleLv, gapEma, jsEma, ctx: actx && actx.state, cw: cv.width, ch: cv.height }),
  curves: () => ({ disp: Array.from(dispC), db: liveDb.slice() }),
  capture, zk: () => [...ZK.keys()], openZukan, openShot, lastQ: () => lastQ,
  modes: MODES, req: id => requestSubject(id), reqSpec, REQ, get REQM() { return REQ_M; }, zkDone, ZK_NAME,
  setHave: f => { haveFn = f || (id => ZK.has(id)); FP_CACHE.clear(); },
  fujiFit,
  seekAbs(sec) { this.seek(sec - Math.floor(clockNow() / DUR) * DUR); },
  seek(sec) { const was = playing; if (was) stopAudio(); playing = false; clockBase = Math.floor(clockBase / DUR) * DUR + sec; resetDirector(); tc = 0; while (clockBase >= wp(tc + 1).s) tc++; if (was) { startAudio(); playing = true; } },
  jumpTo, featurePlan, FEATURE_SEQ,
  play, setCap: v => { capLevel = v; }, setScale: v => { scaleLv = v; }, lock: v => { window.__lockCap = v; },
};
