// =====================================================
//  3D描画（WebGL2）
//  形の線（地平線・円・多角形・螺旋…）をCPUで計算し、棒・ブロック・点・面はGPUで「けずり出す」。
//  どの見た目もパラメータの途中の値をとれるので、切れ目なく変形していく。
//  画面に出す絵と保存する絵は、同じ状態を同じ方法で描いたもの（大きさだけちがう）
// =====================================================
const SAMP = 481;            // 形の線の細かさ（ドーナツを密にするため 241 → 481）
const HIST = 220;            // 過去の山並み（時間の奥行き・残響）
const ROWS = 4 + HIST;       // 0:いま 1:ゆっくり 2:ピーク 3:予備 4〜:過去
const TMAX = 20;             // 時間の奥行きのコピー数（ふつう）。山脈・グリッドは Q.trailN で増やす（最大 TMAX2）
const TMAX2 = 48;
const NSTAR = 4000;
const HW = 0.504;
const TAU_E = Math.PI * 2;            // 棒の高さの基準（地平線の長さ2に対して。ポスターと同じ比率）

// ---------- 行列（列優先） ----------
const M4 = {
  id() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), m = new Float32Array(16); m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; },
  look(e, c, up) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  rotY(a) { const m = M4.id(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; },
  trans(x, y, z) { const m = M4.id(); m[12] = x; m[13] = y; m[14] = z; return m; },
  rotZ(a) { const m = M4.id(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; },
  shift(x, y) { const m = M4.id(); m[12] = x; m[13] = y; return m; },
  mirrorY(y0) { const m = M4.id(); m[5] = -1; m[13] = 2 * y0; return m; },
  xf(m, p) { const x = p[0], y = p[1], z = p[2], w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w]; },
};
const rgb = h => hex2(h).map(v => v / 255);
const lum3 = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const hueRot = (c, a) => { const cs = Math.cos(a), sn = Math.sin(a) * 0.57735, m = (c[0] + c[1] + c[2]) / 3 * (1 - cs);   // 色相を回す（灰色の軸のまわり）
  return [clamp(c[0] * cs + (c[2] - c[1]) * sn + m), clamp(c[1] * cs + (c[0] - c[2]) * sn + m), clamp(c[2] * cs + (c[1] - c[0]) * sn + m)]; };
const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- シェーダー ----------
const GLSL_CURVE = `
uniform highp sampler2D tC;
uniform int uRA, uRB;
uniform float uRM, uMir, uFold, uFM, uFW;
float rc0(float u, int row) { float x = clamp(u, 0., 1.) * 479.; float i = floor(x); int a = int(i); int b = min(a + 1, 479);
  return mix(texelFetch(tC, ivec2(a, row), 0).r, texelFetch(tC, ivec2(b, row), 0).r, x - i); }
float rc(float u, int row) {   // 折りたたみ（雪の結晶・銀河・万華鏡）：腕ごとに、低い音から高い音まで
  float a = rc0(u, row);
  if (uFW > 0.) { float f = fract(clamp(u, 0., .99999) * uFold); a = mix(a, rc0(uFM > .5 ? 1. - abs(2. * f - 1.) : f, row), uFW); }
  return a;
}
float cv(float u) {
  float a = rc(u, uRA);
  if (uMir > 0.) a = mix(a, rc(abs(2. * u - 1.), uRA), uMir);
  if (uRM > 0.) { float b = rc(u, uRB); if (uMir > 0.) b = mix(b, rc(abs(2. * u - 1.), uRB), uMir); a = mix(a, b, uRM); }
  return a;
}`;
const SH = {
  barV: `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec2 aUS;
uniform mat4 uVP, uM;
uniform float uN, uH, uEnv, uPad, uDual, uDu, uShift, uBase;
uniform vec3 uOff;
out float vU; out float vY; out vec3 vW;
${GLSL_CURVE}
float bv(float u) { float bi = floor(clamp(u * uN + uShift, 0., uN - 1e-4)); return cv((bi + .5 - uShift) / uN); }
void main() {
  float u = aUS.x, s = aUS.y, h = uDu * .5;
  float e = max(max(cv(u), max(cv(u - h), cv(u + h))), max(cv(u - uDu), cv(u + uDu)));
  e = max(e, max(bv(u), max(bv(u - uDu), bv(u + uDu))));
  float len = (e + uBase) * uH * uEnv + uPad;
  float y = s > 0. ? len : -len * uDual;
  vec4 w = uM * vec4(aP + uOff + aN * y, 1.);
  vW = w.xyz; vU = u; vY = y;
  gl_Position = uVP * w;
}`,
  barF: `#version 300 es
precision highp float;
precision highp int;
in float vU; in float vY; in vec3 vW;
uniform float uN, uSm, uH, uDual, uW, uSegA, uSegP, uSegF, uRound, uCap, uPeak, uTip, uFill, uLen, uPx, uSpine, uShift, uBeam, uShade, uXA;
uniform vec3 uC0, uC1, uCapC, uPeakC;
uniform float uA, uFlat, uRefl, uFloorY, uRLen, uRipK, uTaper, uBase, uOcc, uOccR;
uniform vec3 uOccC, uEye;
uniform float uGame, uGT;
out vec4 o;
${GLSL_CURVE}
float hsh(float k) { return fract(sin(k * 127.1 + 311.7) * 43758.5453); }
vec3 hue3(float h) { return clamp(abs(fract(h + vec3(0., 2. / 3., 1. / 3.)) * 6. - 3.) - 1., 0., 1.); }
void main() {
  float x = vU * uN + uShift, bi = floor(x), uc = (bi + .5 - uShift) / uN;
  float v = uSm <= 0. ? cv(uc) : uSm >= 1. ? cv(vU) : mix(cv(uc), cv(vU), uSm);
  float base = uBase * uH * (vY < 0. ? uDual : 1.);
  float top = v * uH * (vY < 0. ? uDual : 1.) + base;
  float ay = abs(vY);
  float fy = max(fwidth(vY), 1e-6);
  float wE = mix(uW, 1., uSm);
  float bw = uLen / uN;
  float xb = (fract(x) - .5) * bw;
  float fx = max(fwidth(x) * bw, 1e-6);
  float tp = uTaper * clamp((ay - base) / max(top - base, 1e-5), 0., 1.);   // 先がとがる（バランの葉）
  float hx = .5 * bw * wE * (1. - tp);
  bool full = wE > .999 && uTaper < .001;
  float ax = full ? 1. : clamp((hx - abs(xb)) / fx + .5, 0., 1.);
  float segP = max(uSegP * bw, 1e-4);
  float ci = floor(ay / segP), ly = ay - (ci + .5) * segP;
  float hy = .5 * segP * mix(1., uSegF, uSegA);
  float r = uRound * uSegA * min(.5 * bw * wE, hy);
  vec2 q = vec2(full ? -1e3 : abs(xb) - hx + r, uSegA < .001 ? -1e3 : abs(ly) - hy + r);
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
  float body = clamp(-d / (uXA > .5 ? fx : max(fx, fy)) + .5, 0., 1.);   // FX：足のあいだの細い三角形が、たての長さのにじみで光らないように
  body *= mix(1., step((ci + .5) * segP + hy, top + fy), uSegA);
  float under = clamp((top - ay) / fy + .5, 0., 1.);
  body *= under * step(.002, v + uBase);
  vec3 col = uFlat > .5 ? uC1 : mix(uC0, uC1, clamp(ay / uH, 0., 1.));
  vec3 rb = hue3(vU * 1.25 - uGT), gC0 = mix(uC0, rb * .62, uGame), gC1 = mix(uC1, mix(rb, vec3(1.), .2), uGame);   // ゲーミング：虹色が流れる
  if (uGame > 0.) { float hh = uFlat > .5 ? 1. : clamp(ay / uH, 0., 1.); col = mix(col, mix(gC0, gC1, hh), uGame); }
  float capL = mix(.62 - pow(hsh(bi), 3.) * .3 - hsh(bi * 3.7) * .06, .62, uSm) * uH;
  col = mix(col, uCapC, uCap * (1. - uFlat) * smoothstep(capL - fy, capL + fy, ay));
  float tip = uTip * ax * under * clamp((ay - (top - 2.2 * uPx * fy)) / fy + .5, 0., 1.) * step(.002, v);
  float g0 = top + 4. * uPx * fy, g1 = g0 + 2.4 * uPx * fy;
  float pk = uPeak * ax * step(.02, v) * clamp((ay - g0) / fy + .5, 0., 1.) * clamp((g1 - ay) / fy + .5, 0., 1.);
  float ab = body * uFill;
  if (uBeam > 0.) { float tt = clamp(ay / max(top, 1e-4), 0., 1.); ab *= mix(1., (1. - pow(tt, .75)) * .92 + .08, uBeam); col = mix(col, mix(uC1, vec3(1.), .35), uBeam * (1. - tt) * .35); }
  col *= uShade;
  vec4 res = vec4(col * ab, ab);
  float spn = uSpine * clamp((2.6 * uPx * fy - ay) / fy + .5, 0., 1.);
  res = vec4(gC0 * spn, spn) + res * (1. - spn);
  res = vec4(gC1 * tip, tip) + res * (1. - tip);
  res = vec4(uPeakC * pk, pk) + res * (1. - pk);
  if (uRefl > 0.) {
    float dd = uFloorY - vW.y;
    if (dd < 0.) discard;
    float f = dd / uRLen, m = f < .6 ? mix(1., .7, f / .6) : mix(.7, 0., (f - .6) / .4);
    float yu = dd * uRipK;
    float k = (-3.12 + sqrt(3.12 * 3.12 + .32 * max(yu - 1.5, 0.))) / .16;
    float fk = max(fwidth(k), 1e-4);
    float rip = step(1.5, yu) * clamp((.7 - fract(k)) / fk + .5, 0., 1.) * clamp(fract(k) / fk + .5, 0., 1.);
    res *= max(m, 0.) * rip * uRefl;
  }
  if (uOcc > 0.) {   // 球（星）のうしろにかくれる部分
    vec3 dv = normalize(uEye - vW), cp = uOccC - vW; float tt = dot(cp, dv);
    float dd = length(cp - dv * tt), fw = max(fwidth(dd), 1e-5);
    res *= 1. - uOcc * step(0., tt) * clamp((uOccR - dd) / fw + .5, 0., 1.);
  }
  o = res * uA;
}`,
  quadV: `#version 300 es
layout(location=0) in vec2 aXY;
out vec2 vUv;
void main() { vUv = aXY * .5 + .5; gl_Position = vec4(aXY, 0., 1.); }`,
  bgF: `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv; out vec4 o;
uniform vec3 uS0, uS1, uS2;
uniform float uSea, uT, uAsp;
void main() { float t = 1. - vUv.y; vec3 c = t < .6 ? mix(uS0, uS1, t / .6) : mix(uS1, uS2, (t - .6) / .4);
  if (uSea > 0.) {   // 海：上から差しこむ光のすじと、水面のゆらぎ
    vec2 p = vec2((vUv.x - .5) * uAsp, vUv.y);
    float x = p.x + (1. - p.y) * .42;
    float r = pow(.5 + .5 * sin(x * 6. + sin(x * 2.3 + uT * .21) * 1.8 + uT * .13), 9.);
    r += .6 * pow(.5 + .5 * sin(x * 12.5 - uT * .17 + sin(x * 4.1 - uT * .3)), 13.);
    r += .35 * pow(.5 + .5 * sin(x * 23. + uT * .27 + sin(x * 7. + uT * .4)), 17.);
    r *= smoothstep(-.1, 1., p.y) * (.65 + .35 * sin(uT * .45 + x * 2.7));
    float w = sin(p.x * 31. + sin(p.y * 47. + uT * .9) * 2.2 + uT * 1.1) * sin(p.x * 19. - uT * .8 + p.y * 33.);
    float cs = pow(max(w, 0.), 3.) * smoothstep(.78, 1., p.y);
    c += vec3(.5, .86, 1.) * (r * .14 + cs * .16) * uSea;
  }
  o = vec4(c, 1.); }`,
  floorV: `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec2 aXZ;
uniform mat4 uVP; uniform float uY;
out vec3 vW;
void main() { vW = vec3(aXZ.x, uY, aXZ.y); gl_Position = uVP * vec4(vW, 1.); }`,
  floorF: `#version 300 es
precision highp float;
precision highp int;
in vec3 vW; out vec4 o;
uniform vec3 uG0, uG1, uGC;
uniform float uA, uGA, uGx, uGz, uZ0, uZ1, uPx, uXL;
float ln(float v, float g, float fw, float w) { float d = abs(fract(v / g + .5) - .5) * g; return 1. - smoothstep(.5 * w * fw - .5 * fw, .5 * w * fw + .5 * fw, d); }
void main() {
  float t = clamp((vW.z - uZ0) / (uZ1 - uZ0), 0., 1.);
  vec3 col = mix(uG0, uG1, t);
  float fxw = fwidth(vW.x), fzw = fwidth(vW.z), w = max(.9 * uPx, .6);
  float gx = ln(vW.x, uGx, fxw, w) * (1. - smoothstep(uXL - uGx, uXL, abs(vW.x))) * clamp(1.5 - fxw / uGx * 2., 0., 1.);
  float gz = ln(vW.z - uZ0, uGz, fzw, w) * clamp(1.5 - fzw / uGz * 2., 0., 1.) * step(uZ0 + uGz * .5, vW.z);
  float g = max(gx, gz) * uGA;
  col = mix(col, uGC, g);
  o = vec4(col * uA, uA);
}`,
  starV: `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 aP;
layout(location=1) in vec2 aR;
uniform mat4 uVP; uniform float uPx, uT, uMir, uY, uHalo;
out float vA; out float vS; out float vR;
void main() {
  vec3 p = aP;
  vA = .75 + .25 * sin(uT * (1.3 + aR.y * 2.) + aR.y * 40.);
  if (uMir > 0.) { if (p.y < uY) vA = 0.; p.y = 2. * uY - p.y; }
  float arm = (1.5 + aR.x * 3.) * uPx;
  vR = arm; vS = arm * 2. + 2. + (uHalo > 0. ? 6. * uPx : 0.);
  gl_PointSize = vS;
  gl_Position = uVP * vec4(p, 1.);
}`,
  starF: `#version 300 es
precision highp float;
precision highp int;
in float vA; in float vS; in float vR; out vec4 o;
uniform vec3 uC; uniform float uA, uPx, uHalo;
void main() {
  vec2 p = (gl_PointCoord - .5) * vS;
  float t = max(.5 * uPx, .5);
  float a = max(clamp(t * .5 - abs(p.y) + .5, 0., 1.) * clamp(vR - abs(p.x) + .5, 0., 1.), clamp(t * .5 - abs(p.x) + .5, 0., 1.) * clamp(vR - abs(p.y) + .5, 0., 1.));
  float h = uHalo * .18 * clamp(3. * uPx - length(p) + .5, 0., 1.);
  float al = max(a * uA, h) * vA;
  o = vec4(uC * al, al);
}`,
  lineV: `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 aP;
uniform mat4 uVP;
void main() { gl_Position = uVP * vec4(aP, 1.); }`,
  lineF: `#version 300 es
precision highp float;
precision highp int;
out vec4 o; uniform vec4 uC;
void main() { o = vec4(uC.rgb * uC.a, uC.a); }`,
  texV: `#version 300 es
layout(location=0) in vec4 aQ;
out vec2 vUv;
void main() { vUv = aQ.zw; gl_Position = vec4(aQ.xy, 0., 1.); }`,
  texF: `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv; out vec4 o; uniform sampler2D tT; uniform vec4 uC;
void main() { float a = texture(tT, vUv).a * uC.a; o = vec4(uC.rgb * a, a); }`,
  blurF: `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv; out vec4 o; uniform sampler2D tS; uniform vec2 uD;
void main() {
  vec4 s = vec4(0.); float ws = 0.;
  for (int k = -4; k <= 4; k++) { float w = exp(-float(k * k) / 8.); s += texture(tS, vUv + uD * float(k)) * w; ws += w; }
  o = s / ws;
}`,
  compF: `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv; out vec4 o;
uniform sampler2D tB, tS, tG, tN;
uniform float uGlow, uInk, uScan, uGrain, uFlash, uDark, uAsp;
uniform vec2 uRes;
void main() {
  vec2 d = vec2(0.);
  if (uInk > 0.) { vec2 n = texture(tN, vUv * vec2(uAsp, 1.) * vec2(1.6, 6.)).rg - .5; d = n * uInk * .01; }
  vec4 s = texture(tS, vUv + d);
  vec4 g = texture(tG, vUv + d) * uGlow;
  g = g + (1. - g.a) * g;
  vec4 sub = s + (1. - s.a) * g;
  vec3 col = sub.rgb + (1. - sub.a) * texture(tB, vUv).rgb;
  float yu = (1. - vUv.y) * 1000.;
  float sc = clamp(1.3 - mod(yu, 4.), 0., 1.);
  col *= 1. - uScan * sc * mix(.08, .35, uDark);
  if (uGrain > 0.) {
    vec2 gp = vUv * vec2(uAsp, 1.) * 1000. / 256.;
    vec2 gn = texture(tN, gp * .5 + .37).ba;
    float ga = (.35 + gn.y * .65) * mix(.2, .16, uDark) * uGrain;
    col = mix(col, vec3(gn.x), ga);
  }
  col = mix(col, vec3(1.), uFlash);
  o = vec4(col, 1.);
}`,
};

// ---------- 準備 ----------
function engInit(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const E = { gl, canvas, T: {} };
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) + '\n' + s.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, U };
  };
  E.P = {
    bar: prog(SH.barV, SH.barF), bg: prog(SH.quadV, SH.bgF), floor: prog(SH.floorV, SH.floorF), star: prog(SH.starV, SH.starF),
    line: prog(SH.lineV, SH.lineF), tex: prog(SH.texV, SH.texF), blur: prog(SH.quadV, SH.blurF), comp: prog(SH.quadV, SH.compF),
  };
  // 全面の三角形
  E.quad = gl.createVertexArray(); gl.bindVertexArray(E.quad);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // 形の帯（レイヤーごと）：位置・向きは毎フレーム、u と上下は固定
  const us = new Float32Array(SAMP * 4); for (let i = 0; i < SAMP; i++) { const u = i / (SAMP - 1); us.set([u, -1, u, 1], i * 4); }
  const usb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, usb); gl.bufferData(gl.ARRAY_BUFFER, us, gl.STATIC_DRAW);
  E.strips = [0, 1, 2].map(() => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const pb = gl.createBuffer(), nb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, SAMP * 2 * 12, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, SAMP * 2 * 12, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, usb); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
    return { vao, pb, nb, P: new Float32Array(SAMP * 6), N: new Float32Array(SAMP * 6) };
  });
  // 床
  E.floor = gl.createVertexArray(); gl.bindVertexArray(E.floor);
  const fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-80, 0, 80, 0, -80, 80, 80, 80]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  E.floorBuf = fb;
  // 星：遠くの球の上
  E.stars = gl.createVertexArray(); gl.bindVertexArray(E.stars);
  const sr = mulberry(7), sp = new Float32Array(NSTAR * 3), sa = new Float32Array(NSTAR * 2);
  for (let i = 0; i < NSTAR; i++) {
    const z = sr() * 2 - 1, t = sr() * Math.PI * 2, rr = Math.sqrt(1 - z * z);
    sp.set([rr * Math.cos(t) * 30, z * 30, rr * Math.sin(t) * 30], i * 3); sa.set([sr(), sr()], i * 2);
  }
  const spb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, spb); gl.bufferData(gl.ARRAY_BUFFER, sp, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  const sab = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sab); gl.bufferData(gl.ARRAY_BUFFER, sa, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
  // 線（目盛り）
  E.lines = gl.createVertexArray(); gl.bindVertexArray(E.lines);
  E.lineBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, E.lineBuf); gl.bufferData(gl.ARRAY_BUFFER, 4096 * 12, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  // 文字（目盛りの数字）
  E.texq = gl.createVertexArray(); gl.bindVertexArray(E.texq);
  E.texBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, E.texBuf); gl.bufferData(gl.ARRAY_BUFFER, 64 * 6 * 16, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  // スペクトラムの表（480 × ROWS）
  E.curveTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, E.curveTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, K, ROWS, 0, gl.RED, gl.FLOAT, new Float32Array(K * ROWS));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  // ノイズ（ざらつき・にじみ）：決まった種から作るので、保存した絵でも同じ
  const nr = mulberry(3), N = 256, nd = new Uint8Array(N * N * 4);
  const smoothN = (() => { const g = new Float32Array(N * N); for (let i = 0; i < g.length; i++) g[i] = nr(); const o = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) s += g[((y + dy + N) % N) * N + (x + dx + N) % N]; o[y * N + x] = s / 49; } return o; })();
  let mn = 1, mx = 0; smoothN.forEach(v => { mn = Math.min(mn, v); mx = Math.max(mx, v); });
  const smoothM = (() => { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = smoothN[((y * 3 + 17) % N) * N + (x * 5 + 31) % N]; return o; })();
  for (let i = 0; i < N * N; i++) nd.set([(smoothN[i] - mn) / (mx - mn) * 255, (smoothM[i] - mn) / (mx - mn) * 255, nr() * 255, nr() * 255], i * 4);
  E.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, E.noise);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, nd);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  E.labels = makeLabels(gl);
  return E;
}
// 目盛りの数字（100Hz 200 500 1kHz 2k 5k 10k）を1枚の画像に
const TICKS = (() => { const t = []; for (const dec of [100, 1000, 10000]) for (let m = 1; m <= 9; m++) { const fq = dec * m; if (fq < F_MIN || fq > F_MAX) continue;
  const major = m === 1 || m === 2 || m === 5; t.push({ pos: Math.log(fq / F_MIN) / Math.log(F_MAX / F_MIN), major, label: major ? (fq >= 1000 ? fq / 1000 + 'k' + (m === 1 && dec === 1000 ? 'Hz' : '') : fq + (fq === 100 ? 'Hz' : '')) : '' }); } return t; })();
function makeLabels(gl) {
  const labs = TICKS.filter(t => t.label), c = document.createElement('canvas'), cw = 128, ch = 40;
  c.width = cw; c.height = ch * labs.length; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.font = '500 26px Helvetica Neue, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  labs.forEach((t, i) => { t.row = i; g.fillText(t.label, cw / 2, ch * i + ch / 2 + 1); });
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { tex, n: labs.length, cw, ch, aspect: cw / ch };
}
function engTargets(E, w, h) {
  const gl = E.gl, key = w + 'x' + h;
  if (E.T.key === key) return E.T;
  for (const t of ['bg', 'sub', 'h1', 'h2', 'out']) if (E.T[t]) { gl.deleteTexture(E.T[t].tex); gl.deleteFramebuffer(E.T[t].fb); }
  const mk = (W, H) => { const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w: W, h: H }; };
  const hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
  E.T = { key, w, h, bg: mk(w, h), sub: mk(w, h), h1: mk(hw, hh), h2: mk(hw, hh), out: null };
  return E.T;
}
function engCurves(E, rows) {   // rows: [[行番号, Float32Array(480)]...]
  const gl = E.gl; gl.bindTexture(gl.TEXTURE_2D, E.curveTex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  for (const [r, d] of rows) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r, K, 1, gl.RED, gl.FLOAT, d);
}

// =====================================================
//  形：パラメータ Q から、レイヤー（より糸）ごとの線と棒の向きを計算
// =====================================================
function polyF(th, k) {   // 多角形の半径の割合（角で1、辺の真ん中で cos(π/k)）
  const f = kk => { const seg = 2 * Math.PI / kk; let l = ((th % seg) + seg) % seg - seg / 2; return Math.cos(Math.PI / kk) / Math.cos(l); };
  const a = Math.floor(k), b = Math.ceil(k);
  return a === b ? f(a) : f(a) + (f(b) - f(a)) * (k - a);
}
// ---------- レイヤーごとの形 ----------
const RING_ROLL = 0.32;
function outline(p, iters) {   // 輪郭の点 → なめらかにして、同じ間隔の SAMP 点に（鼻先から反時計まわり）
  for (let it = 0; it < iters; it++) { const q = []; for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } p = q; }
  let s0 = 0; p.forEach((q, k) => { if (q[0] > p[s0][0]) s0 = k; }); p = p.slice(s0).concat(p.slice(0, s0)); p.push(p[0]);
  const cum = [0]; for (let k = 1; k < p.length; k++) cum.push(cum[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
  const L = cum[cum.length - 1], x = new Float32Array(SAMP), y = new Float32Array(SAMP), nx = new Float32Array(SAMP), ny = new Float32Array(SAMP);
  let k = 0;
  for (let i = 0; i < SAMP; i++) { const d = L * i / (SAMP - 1); while (k < p.length - 2 && cum[k + 1] < d) k++; const t = (d - cum[k]) / (cum[k + 1] - cum[k] || 1); x[i] = p[k][0] + (p[k + 1][0] - p[k][0]) * t; y[i] = p[k][1] + (p[k + 1][1] - p[k][1]) * t; }
  for (let i = 0; i < SAMP; i++) { const a = i === 0 ? SAMP - 2 : i - 1, b = i === SAMP - 1 ? 1 : i + 1; let tx = x[b] - x[a], ty = y[b] - y[a]; const l = Math.hypot(tx, ty) || 1; nx[i] = ty / l; ny[i] = -tx / l; }
  return { x, y, nx, ny };
}
// 魚の輪郭（かんたんなイラスト）：鼻 → 背中 → しっぽ → おなか → 鼻
const FISH = outline([[1, 0], [0.85, 0.22], [0.55, 0.36], [0.15, 0.40], [-0.2, 0.33], [-0.48, 0.18], [-0.62, 0.08], [-0.9, 0.38], [-1, 0.42], [-0.86, 0],
  [-1, -0.42], [-0.9, -0.38], [-0.62, -0.08], [-0.48, -0.18], [-0.2, -0.30], [0.15, -0.34], [0.55, -0.30], [0.85, -0.18]], 3);
// バショウカジキ：細長い吻、頭のうしろから続く帆のような背びれ（ふちは波打つ）、深い三日月形の尾、長い腹びれ
const SAIL = outline([[1.0, 0], [0.64, 0.028], [0.5, 0.085], [0.42, 0.13], [0.38, 0.5], [0.33, 0.64], [0.24, 0.6], [0.16, 0.66], [0.06, 0.58], [-0.04, 0.6], [-0.14, 0.5], [-0.24, 0.46], [-0.33, 0.32], [-0.4, 0.17],
  [-0.52, 0.1], [-0.66, 0.05], [-0.8, 0.2], [-0.92, 0.36], [-1.0, 0.44], [-0.9, 0.18], [-0.82, 0], [-0.9, -0.18], [-1.0, -0.44], [-0.92, -0.36], [-0.8, -0.2], [-0.66, -0.05],
  [-0.5, -0.1], [-0.36, -0.2], [-0.3, -0.12], [-0.05, -0.16], [0.2, -0.17], [0.14, -0.44], [0.26, -0.2], [0.42, -0.11], [0.56, -0.04], [0.64, -0.022]], 1);
// リュウグウノツカイ：とても細長い帯のような体、頭にとさか、尾は細くとがる
const OAR = outline([[1.0, 0], [0.95, 0.1], [0.84, 0.16], [0.6, 0.17], [0.2, 0.16], [-0.4, 0.14], [-1.0, 0.11], [-1.6, 0.08], [-2.1, 0.045], [-2.4, 0],
  [-2.1, -0.03], [-1.6, -0.06], [-1.0, -0.09], [-0.4, -0.12], [0.2, -0.14], [0.6, -0.15], [0.84, -0.14], [0.95, -0.07]], 2);
const KOUT = new Float32Array(7);
// 魚の派生：バショウカジキ（背びれと吻がのびる）・リュウグウノツカイ（長くのびて、ゆらゆら）
function fishShape(Q, LL, out) {   // 魚 → 派生（バショウカジキ・リュウグウノツカイ）へ、輪郭ごと変わる
  const F = FISH, va = Math.round(LL.kp2 || 0), e = va ? clamp(LL.kp1 || 0) : 0, Tg = va === 1 ? SAIL : va === 2 ? OAR : null, tm = Q.time || 0;
  const f = out.fish || (out.fish = { x: new Float32Array(SAMP), y: new Float32Array(SAMP), z: new Float32Array(SAMP), nx: new Float32Array(SAMP), ny: new Float32Array(SAMP), km: new Float32Array(SAMP) });
  for (let i = 0; i < SAMP; i++) {
    let x = F.x[i], y = F.y[i];
    if (Tg && e > 0) { x += (Tg.x[i] - x) * e; y += (Tg.y[i] - y) * e; }
    if (va === 1 && e > 0 && y > 0.2) y += e * 0.025 * Math.sin(tm * 3 + x * 7);   // 帆がそよぐ
    if (va === 2 && e > 0) y += e * 0.12 * Math.sin(tm * 2.1 - x * 1.9) * smooth01(0.6, -0.2, x);   // 体をくねらせて、ゆらゆら
    f.x[i] = x; f.y[i] = y;
    const tw = Math.max(0, -x - 0.05) / 1.05; f.z[i] = 0.17 * Math.pow(Math.min(1, tw), 1.6) * Math.sin(tm * 4.2 - x * 2.5) * (1 - (va === 2 ? e : 0));
  }
  for (let i = 0; i < SAMP; i++) {
    const a = i === 0 ? SAMP - 2 : i - 1, b = i === SAMP - 1 ? 1 : i + 1; let tx = f.x[b] - f.x[a], ty = f.y[b] - f.y[a]; const l = Math.hypot(tx, ty) || 1;
    f.nx[i] = ty / l; f.ny[i] = -tx / l;
    const a5 = (i - 5 + SAMP - 1) % (SAMP - 1), b5 = (i + 5) % (SAMP - 1), cr = (f.x[i] - f.x[a5]) * (f.y[b5] - f.y[i]) - (f.y[i] - f.y[a5]) * (f.x[b5] - f.x[i]);
    f.km[i] = cr < 0 ? Math.max(0.15, 1 + cr * 900) : 1;
  }
  const t = f.km.slice(); for (let i = 0; i < SAMP; i++) f.km[i] = Math.min(t[i], t[(i + 1) % (SAMP - 1)], t[(i + 3) % (SAMP - 1)], t[(i + SAMP - 2) % (SAMP - 1)], t[(i + SAMP - 4) % (SAMP - 1)]);
  for (let it = 0; it < 3; it++) { const q = f.km.slice(); for (let i = 0; i < SAMP; i++) f.km[i] = (q[(i + SAMP - 2) % (SAMP - 1)] + 2 * q[i] + q[(i + 1) % (SAMP - 1)]) / 4; }
  if (e > 0) for (let i = 0; i < SAMP; i++) {
    const x = f.x[i], y = f.y[i], top = y > 0;
    if (va === 1) { if (x > 0.5) f.km[i] *= 1 - 0.75 * e; else if (!top && x > -0.6) f.km[i] *= 1 - 0.4 * e; }   // 吻とおなかの棒は短く（帆と尾を目立たせる）
    else { f.km[i] *= top ? 1 - 0.55 * e + e * 3.6 * Math.exp(-(((x - 0.7) / 0.14) ** 2)) : (1 - 0.7 * e) * (1 + e * 5 * Math.exp(-(((x - 0.6) / 0.06) ** 2))); }   // 頭のとさかと、腹びれ（長い糸）
  }
}
// うにの分裂：1→2→4→8→16 と倍々に。子は親の場所から生まれて、自分の場所へ
const CP_S = { 1: 1, 2: 0.62, 4: 0.5, 8: 0.36, 16: 0.27 };
function cpGrid(n, asp) { const t = asp < 1; return n === 2 ? (t ? [1, 2] : [2, 1]) : n === 4 ? [2, 2] : n === 8 ? (t ? [2, 4] : [4, 2]) : n >= 16 ? [4, 4] : [1, 1]; }
function cpSlots(n, asp) {
  const [cols, rows] = cpGrid(n, asp), s = CP_S[n] || 0.27, g = 2 * 0.78 * s * 1.15, r = mulberry(n * 31 + 7), out = [];
  for (let k = 0; k < cols * rows; k++) { const cx = k % cols, cy = Math.floor(k / cols);
    out.push([(cx - (cols - 1) / 2) * g + (r() - 0.5) * 0.25 * g, ((rows - 1) / 2 - cy) * g + (r() - 0.5) * 0.25 * g, n > 1 ? (r() - 0.5) * 1.1 * g : 0]); }
  return { s, pos: out, cols, rows };
}
function cpLayout(n, asp, p = 1) {   // p：いちばん新しい分裂の進み具合（0：親の場所 → 1：自分の場所）
  const A = cpSlots(n, asp); if (p >= 1 || n < 2) return { s: A.s, pos: A.pos, a: A.pos.map(() => 1) };
  const B = cpSlots(n / 2, asp), e = p * p * (3 - 2 * p), byCol = A.cols > B.cols, pos = [], a = [];
  for (let k = 0; k < A.pos.length; k++) {
    const cx = k % A.cols, cy = Math.floor(k / A.cols), px = byCol ? cx >> 1 : cx, py = byCol ? cy : cy >> 1, q = B.pos[py * B.cols + px];
    pos.push([0, 1, 2].map(d => q[d] + (A.pos[k][d] - q[d]) * e)); a.push((byCol ? cx : cy) & 1 ? smooth01(0, 0.3, p) : 1);
  }
  return { s: B.s + (A.s - B.s) * e, pos, a };
}
const DONUT = new Map();
const DPH = [[-0.2, Math.PI + 0.2], [2 * Math.PI - 0.2, Math.PI + 0.2], [-0.2, Math.PI / 2], [Math.PI / 2, Math.PI + 0.2]];   // ドーナツの面の範囲：0 アイシング全体・1 生地・2 アイシングの外側・3 アイシングの内側
const donutPh = (part, u) => { const d = DPH[part] || DPH[0]; return d[0] + (d[1] - d[0]) * u; };
function donutTh(part, T, Rm, rt) {   // ドーナツのらせん：内側の細い輪でも、棒の間隔がそろうように角度を進める
  const key = part + '|' + T.toFixed(3); let a = DONUT.get(key); if (a) return a;
  a = new Float32Array(SAMP); const w = new Float32Array(SAMP); let s = 0;
  for (let i = 0; i < SAMP; i++) { const u = i / (SAMP - 1), ph = donutPh(part, u); w[i] = 1 / (Rm + rt * Math.cos(ph)); }
  for (let i = 1; i < SAMP; i++) { s += 0.5 * (w[i] + w[i - 1]); a[i] = s; }
  for (let i = 0; i < SAMP; i++) a[i] *= TAU_E * T / s;
  DONUT.set(key, a); return a;
}
function kindAt(Q, LL, k, i, u, lr, j) {   // [x, y, z, nx, ny, nz, 棒の長さの倍率]
  const o = KOUT, R = 0.55, pl = Q.pulse || 0, tm = Q.time || 0;
  if (k === 1) {   // クラゲの傘：らせん状に棒がならび、ふちに向かって長く（ひだ）
    const tmx = LL.kp1 || 1.35, turns = LL.kp2 || 7, f = 0.06 + 0.94 * u, th = tmx * f, ph = TAU_E * turns * u + lr;
    const rim = smooth01(0.72, 1, f), wav = 1 + 0.05 * rim * Math.sin(9 * ph + tm * 1.3);
    const rr = R * (1 - 0.1 * pl) * wav, ry = R * (1 + 0.07 * pl);
    o[0] = rr * Math.sin(th) * Math.cos(ph); o[1] = ry * Math.cos(th); o[2] = rr * Math.sin(th) * Math.sin(ph);
    const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th) - 0.9 * rim * rim, nz = Math.sin(th) * Math.sin(ph), nl = Math.hypot(nx, ny, nz) || 1;
    o[3] = nx / nl; o[4] = ny / nl; o[5] = nz / nl; o[6] = 0.3 + 0.7 * f * f;
  } else if (k === 2) {   // クラゲの足：傘のふちから下へ。ゆらゆら
    const tmx = LL.kp1 || 1.35, rf = LL.kp2 || 0.85, ph = TAU_E * u + lr;
    const rr = R * Math.sin(tmx) * rf * (1 - 0.1 * pl), y0 = R * (1 + 0.07 * pl) * Math.cos(tmx) + (1 - rf) * 0.12;
    o[0] = rr * Math.cos(ph); o[1] = y0; o[2] = rr * Math.sin(ph);
    const sw = 0.34 * Math.sin(tm * 1.4 + 3 * ph + 2 * Math.sin(11 * ph) + j * 1.7), fl = 0.2 * rf + 0.12 * pl + 0.1 * Math.sin(7 * ph + tm * 0.9);
    const nx = Math.cos(ph) * fl - Math.sin(ph) * sw, ny = -1, nz = Math.sin(ph) * fl + Math.cos(ph) * sw, nl = Math.hypot(nx, ny, nz);
    o[3] = nx / nl; o[4] = ny / nl; o[5] = nz / nl; o[6] = 1;
  } else if (k === 3) {   // 土星の輪：傾いた輪の上に、外向きの棒
    const t = LL.kp1 ?? 0.4, Rg = LL.kp2 || 0.95, ph = TAU_E * u + lr, ct = Math.cos(t), st = Math.sin(t), cr = Math.cos(RING_ROLL), sr = Math.sin(RING_ROLL);
    const x = Math.cos(ph), y = -Math.sin(ph) * st, z = Math.sin(ph) * ct, xx = x * cr - y * sr, yy = x * sr + y * cr;
    o[0] = Rg * xx; o[1] = Rg * yy; o[2] = Rg * z; o[3] = xx; o[4] = yy; o[5] = z; o[6] = 1;
  } else if (k === 5) {   // ∞：チェーンソーのように、歯（棒）が線にそって回る。まん中で交差する所は前後にずらす
    const a = 1.0, t = TAU_E * u + lr, P = tt => { const s = Math.sin(tt), c = Math.cos(tt), d = 1 + s * s; return [a * c / d, 1.35 * a * s * c / d]; };
    const p0 = P(t), p1 = P(t + 1e-3); let tx = p1[0] - p0[0], ty = p1[1] - p0[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const sg = clamp(p0[0] / 0.16, -1, 1);
    o[0] = p0[0]; o[1] = p0[1]; o[2] = 0.15 * Math.sin(t); o[3] = ty * Math.sign(sg || 1); o[4] = -tx * Math.sign(sg || 1); o[5] = 0; o[6] = Math.abs(sg);
  } else if (k === 6) {   // ソフトクリームのコーン：らせん2本（逆まわり）で格子もよう
    const yA = -0.95, yT = 0.12, Rk = 0.36, dir = LL.kp1 < 0 ? -1 : 1, ph = TAU_E * (LL.kp2 || 6) * u * dir + lr, rr = 0.012 + Rk * u;
    const al = Math.atan2(Rk, yT - yA), cp = Math.cos(ph), sp = Math.sin(ph);
    o[0] = rr * cp; o[1] = yA + (yT - yA) * u; o[2] = rr * sp; o[3] = Math.cos(al) * cp; o[4] = -Math.sin(al); o[5] = Math.cos(al) * sp; o[6] = 0.4 + 0.6 * u;
  } else if (k === 7) {   // ソフトクリームのクリーム：上にいくほど細くなるらせん（ミックスは2本）
    const y0 = 0.1, H = 0.98, R0 = 0.42, T = LL.kp2 || 3.6, ph = TAU_E * T * u + (LL.kp1 || 0) + lr;
    const rr = R0 * Math.pow(1 - u, 0.8) + 0.01, yy = y0 + H * Math.pow(u, 0.9) + 0.03 * Math.sin(tm * 2 + u * 9) * u, cp = Math.cos(ph), sp = Math.sin(ph);
    const up = 0.35 + 0.9 * u * u, nl = Math.hypot(1, up);
    o[0] = rr * cp; o[1] = yy; o[2] = rr * sp; o[3] = cp / nl; o[4] = up / nl; o[5] = sp / nl; o[6] = 1 - 0.55 * u;
  } else if (k === 8) {   // 望遠鏡の奥の星：五角形から内向きの棒。辺のまん中ほど長く → 星の形の穴
    const seg = TAU_E / 5, th = TAU_E * u + lr, m = Math.floor(th / seg), f = th / seg - m, rr = (LL.kp1 || 0.34) * polyF(th, 5), ca = (m + 0.5) * seg;
    o[0] = rr * Math.sin(th); o[1] = LL.kp2 || -0.86; o[2] = rr * Math.cos(th); o[3] = -Math.sin(ca); o[4] = 0; o[5] = -Math.cos(ca); o[6] = 0.06 + 0.94 * (1 - Math.abs(2 * f - 1));
  } else if (k === 9) {   // オーロラ：空にうねる帯から、光の柱が上へ。帯はゆっくり波打つ
    const x = -1.7 + 3.4 * u, ph = LL.kp1 || 0, z = 0.36 * Math.sin(1.7 * x + 0.35 * tm + ph) + 0.16 * Math.sin(3.1 * x - 0.6 * tm + 2 * ph) - (LL.kp2 || 0);
    const y = 0.06 * Math.sin(2.3 * x + 0.45 * tm + ph), lean = 0.12 * Math.sin(1.3 * x - 0.5 * tm + ph), nl = Math.hypot(lean, 1);
    o[0] = x; o[1] = y; o[2] = z; o[3] = lean / nl; o[4] = 1 / nl; o[5] = 0; o[6] = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(5.3 * x + 0.9 * tm + ph));
  } else if (k === 10) {   // 王冠：水平な輪から、上へとがった棒。いくつかの山（先は宝石のように光る）
    const R = LL.kp2 || 0.55, np = LL.kp1 || 0, ph = TAU_E * u + lr, cp = Math.cos(ph), sp = Math.sin(ph), nl = Math.hypot(0.14, 1);
    o[0] = R * cp; o[1] = -0.22; o[2] = R * sp; o[3] = 0.14 * cp / nl; o[4] = 1 / nl; o[5] = 0.14 * sp / nl;
    o[6] = np ? 0.3 + 0.7 * Math.pow(Math.abs(Math.cos(ph * np / 2)), 2.5) : 1;
  } else if (k === 11) {   // 新体操のリボン：長い帯が空中でらせんや波を描いて舞う（帯の幅は音で波打つ）
    const sm = clamp(LL.kp2 || 0), ph = LL.kp1 || 0, P = s => { const env = 0.22 + 0.78 * s, w = TAU_E * 1.45 * s - 2.1 * tm + ph;
      return [1.8 * (s - 0.5) + 0.14 * Math.sin(w * 0.5), env * (0.42 * Math.sin(w) * (1 - sm) + 0.5 * Math.sin(w * 0.8) * sm), env * 0.36 * Math.cos(w) * (1 - sm)]; };
    const p = P(u), q = P(Math.min(1, u + 0.004)), r0 = u >= 0.996 ? P(u - 0.004) : null;
    let tx = r0 ? p[0] - r0[0] : q[0] - p[0], ty = r0 ? p[1] - r0[1] : q[1] - p[1], tz = r0 ? p[2] - r0[2] : q[2] - p[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const tw = TAU_E * 0.6 * u - 1.1 * tm + ph; let ax = 0, ay = Math.cos(tw), az = Math.sin(tw); const d = ax * tx + ay * ty + az * tz; ax -= d * tx; ay -= d * ty; az -= d * tz; const al = Math.hypot(ax, ay, az) || 1;
    o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; o[3] = ax / al; o[4] = ay / al; o[5] = az / al; o[6] = 0.55 + 0.45 * smooth01(0, 0.08, u);
  } else if (k === 12) {   // 寿司のシャリ：横長のだ円体をらせんでおおう（つぶつぶの米）
    const T = 9, th = Math.PI * (0.04 + 0.92 * u), ph = TAU_E * T * u + lr, sx = 0.55, sy = 0.2, sz = 0.3;
    const nx0 = Math.sin(th) * Math.cos(ph), ny0 = Math.cos(th), nz0 = Math.sin(th) * Math.sin(ph);
    o[0] = sx * nx0; o[1] = sy * ny0; o[2] = sz * nz0; const nl = Math.hypot(nx0 / sx, ny0 / sy, nz0 / sz); o[3] = nx0 / sx / nl; o[4] = ny0 / sy / nl; o[5] = nz0 / sz / nl; o[6] = ny0 > -0.2 ? 1 : 0.4;
  } else if (k === 13) {   // 寿司のネタ：シャリの上をおおう切り身（左右に何度も往復して面にする）
    const rows = 7, f = u * rows, r = Math.floor(Math.min(rows - 1e-6, f)), t = f - r, xx = (r % 2 ? 1 - t : t) * 2 - 1;
    const x = 0.62 * xx, zz = (r / (rows - 1)) * 2 - 1, z = 0.32 * zz, bump = Math.max(0, 1 - xx * xx * 0.55 - zz * zz * 0.5);
    o[0] = x; o[1] = 0.2 * Math.sqrt(bump) + 0.035; o[2] = z; o[3] = 0; o[4] = 1; o[5] = 0; o[6] = 1;
  } else if (k === 15) {   // 扇の骨（kp1=0）と持ち手（kp1=1）：要（扇の中心）から放射状の棒。長さは紙の手前まで（音でわずかにゆれる）
    const kap = Math.abs(Q.kap) > 1e-3 ? Q.kap : 1e-3, cx = 0;
    const yoff = -(Math.cos(kap) - 1) / (2 * kap), cy0 = -1 / kap + yoff, Rr = 1 / Math.abs(kap);
    const handle = (LL.kp1 || 0) > 0.5, a = handle ? Math.PI + 0.22 * (2 * u - 1) : kap * (2 * u - 1), r0 = Rr * (handle ? 0.012 : 0.035);
    const len = handle ? Rr * 0.3 : Rr * 0.93 - r0, dx = Math.sin(a), dy = Math.cos(a);
    o[0] = cx + dx * r0; o[1] = cy0 + dy * r0; o[2] = 0.004; o[3] = dx; o[4] = dy; o[5] = 0;
    o[6] = len / Math.max(1e-3, (0.5 + (Q.base || 0) + (LL.bs || 0)) * HW * (Q.bar || 1) * (LL.h || 1));
  } else if (k === 16) {   // ピアノ：白鍵（kp1=0）・黒鍵（1）・白鍵の前の面（2）。鍵は奥のはしを軸に、鳴っている高さほど手前が沈む
    const NW = 22, WS = [0, 2, 4, 5, 7, 9, 11], part = LL.kp1 || 0, pr = Q.piano, x = -1.1 + 2.2 * u;
    const den = Math.max(1e-3, ((Q.base || 0) + (LL.bs || 0)) * HW * (Q.bar || 1) * (LL.h || 1));
    let semi, len = 0.62, y0 = 0, z0 = -0.31, show = 1;
    if (part === 1) {   // 黒鍵：白鍵のさかいめ（棒を半分ずらして置く）。E-F・B-C のさかいめには無い
      const bi = Math.round(u * NW), wl = bi - 1, wm = ((wl % 7) + 7) % 7;
      show = bi > 0 && bi < NW && wm !== 2 && wm !== 6 ? 1 : 0;
      semi = 12 * Math.floor(wl / 7) + WS[wm] + 1; len = 0.38; y0 = 0.034;
    } else { const w = Math.min(NW - 1, Math.floor(u * NW)); semi = 12 * Math.floor(w / 7) + WS[w % 7]; }
    const p = pr ? pr[Math.max(0, Math.min(pr.length - 1, semi))] || 0 : 0, th = 0.15 * p, cs = Math.cos(th), sn = Math.sin(th);
    if (part === 2) { o[0] = x; o[1] = y0 - len * sn; o[2] = z0 + len * cs; o[3] = 0; o[4] = -cs; o[5] = -sn; o[6] = 0.055 / den; }
    else { o[0] = x; o[1] = y0; o[2] = z0; o[3] = 0; o[4] = -sn; o[5] = cs; o[6] = show * len / den; }
  } else if (k === 17) {   // FX：ローソク足。上がる足（kp1=0・緑）・下がる足（1・赤）。位置と向きは決まっていて（Q.fx：始値・向き）、足は音の大きさのぶんのびる
    const NC = 48, j = Math.min(NC - 1, Math.floor(u * NC)), f = Q.fx, part = LL.kp1 || 0, x = -1.15 + 2.3 * u;
    // 足のさかいめの点は、1本前の足の位置で長さ0にする（足と足のあいだに細い線が出ないように）
    const first = j > 0 && Math.round(u * (SAMP - 1)) % ((SAMP - 1) / NC) === 0;
    const op = f ? f[(first ? j - 1 : j) * 2] : 0, dir = f ? f[j * 2 + 1] : 1, show = part === 2 || first ? 0 : (part === 0) === (dir > 0) ? 1 : 0;
    o[0] = x; o[1] = op; o[2] = 0; o[3] = 0; o[4] = dir > 0 ? 1 : -1; o[5] = 0; o[6] = show * 0.16 / (HW * (Q.bar || 1) * (LL.h || 1));
  } else if (k === 18) {   // 雪の結晶：腕（6本）にそって外へ行き（左の枝）、もどる（右の枝）。枝は腕から60度、外向き。腕ごとに低い音（中心）→高い音（先）
    const A = Math.max(3, Math.round(LL.kp1 || 6)), S = 2 * A, f = Math.min(S - 1e-6, u * S), sg = Math.floor(f), t = f - sg, back = sg & 1;
    const rp = back ? 1 - t : t, Rr = LL.kp2 || 0.62, r0 = 0.07, rr = r0 + (Rr - r0) * rp, a = TAU_E * (sg >> 1) / A + lr, dx = Math.sin(a), dy = Math.cos(a), sb = back ? -1 : 1;
    o[0] = rr * dx; o[1] = rr * dy; o[2] = 0; o[3] = 0.5 * dx - 0.866 * sb * dy; o[4] = 0.5 * dy + 0.866 * sb * dx; o[5] = 0;
    o[6] = smooth01(0.01, 0.1, rp) * (1 - smooth01(0.93, 1, rp)) * (0.22 + 0.78 * Math.pow(Math.sin(Math.PI * Math.min(1, rp * 1.08)), 0.75));
  } else if (k === 19) {   // 銀河：円盤（水平）の上の、うずまきの腕（2本）。棒は腕に垂直（両側へ）。中心は低い音
    const A = Math.max(1, Math.round(LL.kp1 || 2)), f = Math.min(A - 1e-6, u * A), t = f - Math.floor(f), Wn = LL.kp2 || 0.8, r0 = 0.05, Rr = 0.82;
    const rr = r0 + (Rr - r0) * Math.pow(t, 0.85), th = TAU_E * Math.floor(f) / A + TAU_E * Wn * t + lr, c = Math.cos(th), sn = Math.sin(th);
    const dr = (Rr - r0) * 0.85 * Math.pow(Math.max(t, 1e-3), -0.15), dth = TAU_E * Wn, tx = dr * c - rr * dth * sn, tz = dr * sn + rr * dth * c, tl = Math.hypot(tx, tz) || 1;
    let nx = -tz / tl, nz = tx / tl; if (nx * c + nz * sn < 0) { nx = -nx; nz = -nz; }
    o[0] = rr * c; o[1] = 0.012 * Math.sin(5 * th + tm * 0.7) * t; o[2] = rr * sn; o[3] = nx; o[4] = 0; o[5] = nz;
    o[6] = (0.3 + 0.7 * Math.pow(1 - t, 1.3)) * smooth01(0, 0.025, t) * (1 - smooth01(0.95, 1, t));
  } else if (k === 20) {   // ドーナツ：輪（トーラス）の表面をらせんでおおう。上半分はアイシング（kp1=0）、下半分は生地（kp1=1）。棒は面に垂直（上・外・内・下、すべての向き）
    const Rm = 0.5, rt = 0.25, part = Math.max(0, Math.min(3, Math.round(LL.kp1 || 0))), T = LL.kp2 || 7, th0 = donutTh(part, T, Rm, rt);
    const ph = donutPh(part, u), th = th0[i] + lr, cf = Math.cos(ph), sf = Math.sin(ph), ct = Math.cos(th), st = Math.sin(th);
    o[0] = (Rm + rt * cf) * ct; o[1] = rt * sf; o[2] = (Rm + rt * cf) * st; o[3] = cf * ct; o[4] = sf; o[5] = cf * st; o[6] = smooth01(0, 0.012, u) * (1 - smooth01(0.988, 1, u));
  } else if (k === 21) {   // 波紋：水面の輪。棒は上へ（少し外へ）
    const Rr = LL.kp2 || 0.3, ph = TAU_E * u + lr, cp = Math.cos(ph), sp = Math.sin(ph), nl = Math.hypot(0.12, 1);
    o[0] = Rr * cp; o[1] = 0; o[2] = Rr * sp; o[3] = 0.12 * cp / nl; o[4] = 1 / nl; o[5] = 0.12 * sp / nl; o[6] = 1;
  } else if (k === 22) {   // 万華鏡の輪：正面の円。スペクトラムを折りたたんで、鏡のように並べる
    const Rr = LL.kp2 || 0.7, th = TAU_E * u + lr, sx = Math.sin(th), cy = Math.cos(th);
    o[0] = Rr * sx; o[1] = Rr * cy; o[2] = 0; o[3] = sx; o[4] = cy; o[5] = 0; o[6] = 1;
  } else if (k === 14) {   // 桜：5まいの花びら（先に小さな切れこみ）から外向きの棒
    const R = LL.kp2 || 0.5, th = TAU_E * u + lr, rr = th => { const sv = Math.abs(Math.sin(2.5 * th)), fr = (2.5 * th / Math.PI) % 1, nt = Math.exp(-(((fr - 0.5) / 0.045) ** 2));
      return R * (0.42 + 0.58 * Math.pow(sv, 0.55) - 0.16 * nt); };
    const r0 = rr(th), r1 = rr(th + 1e-3), x0 = r0 * Math.sin(th), y0 = r0 * Math.cos(th), x1 = r1 * Math.sin(th + 1e-3), y1 = r1 * Math.cos(th + 1e-3);
    let tx = x1 - x0, ty = y1 - y0; const tl = Math.hypot(tx, ty) || 1;
    o[0] = x0; o[1] = y0; o[2] = 0.05 * Math.sin(th * 5 + tm); o[3] = -ty / tl; o[4] = tx / tl; o[5] = 0; o[6] = 0.6 + 0.4 * Math.pow(Math.abs(Math.sin(2.5 * th)), 2);
  } else {   // 魚：輪郭にそって外向きの棒。しっぽがゆれる（派生：バショウカジキ・リュウグウノツカイ）
    const F = LL._fish, S = 0.95, c = Math.cos(lr), s = Math.sin(lr);
    const x = F.x[i] * S, y = F.y[i] * S + 0.035 * Math.max(0, -FISH.x[i] - 0.05) / 1.05 * Math.sin(tm * 4.2 - FISH.x[i] * 2.5 + 1);
    o[0] = x * c - y * s; o[1] = x * s + y * c; o[2] = F.z[i];
    o[3] = F.nx[i] * c - F.ny[i] * s; o[4] = F.nx[i] * s + F.ny[i] * c; o[5] = 0;
    o[6] = F.km[i];
  }
  return o;
}
function shapeOf(Q, j, out) {
  const P = out.P, N = out.N, kap = Q.kap, ak = Math.abs(kap);
  const pa = Q.poly * smooth01(0.5, 0.95, ak / Math.PI);
  const yoff = ak < 1e-4 ? 0 : -(Math.cos(kap) - 1) / (2 * kap);
  const cy = ak < 1e-4 ? -1e9 : -1 / kap + yoff;
  const px = new Float32Array(SAMP), py = new Float32Array(SAMP), nx = new Float32Array(SAMP), ny = new Float32Array(SAMP);
  for (let i = 0; i < SAMP; i++) {
    const s = 2 * i / (SAMP - 1) - 1;
    if (ak < 1e-4) { px[i] = s; py[i] = -kap * s * s / 2; const l = Math.hypot(kap * s, 1); nx[i] = kap * s / l; ny[i] = 1 / l; }
    else { const a = kap * s; px[i] = Math.sin(a) / kap; py[i] = (Math.cos(a) - 1) / kap + yoff; nx[i] = Math.sin(a); ny[i] = Math.cos(a); }
    if (pa > 0) {
      const rx = px[i], ry = py[i] - cy, th = Math.atan2(rx, ry), r = 1 + (polyF(th + Q.polyRot, Q.sides) - 1) * pa;
      px[i] = rx * r; py[i] = cy + ry * r;
    }
  }
  const hk = out.hk || (out.hk = new Float32Array(SAMP)); hk.fill(1);   // 棒の長さの倍率
  if (pa > 0) {   // 多角形：棒は辺に垂直に。角のまわりの棒は短くして、扇のように開かないように
    const LLp = Q.L[j] || {}, nb = Math.max(8, LLp.n > 0 ? LLp.n : Q.count), dA = 2 * ak / nb;   // 棒1本ぶんの角度
    const ka = Math.max(3, Math.floor(Q.sides)), kb = Math.max(3, Math.ceil(Q.sides)), kt = Q.sides - Math.floor(Q.sides);
    const cd = (th, k) => { const seg = 2 * Math.PI / k, m = ((th % seg) + seg) % seg; return Math.min(m, seg - m); };
    const tnx = new Float32Array(SAMP), tny = new Float32Array(SAMP);
    for (let i = 0; i < SAMP; i++) {
      const a = Math.max(0, i - 1), b = Math.min(SAMP - 1, i + 1);
      let tx = px[b] - px[a], ty = py[b] - py[a]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      let qx = -ty, qy = tx; if (qx * nx[i] + qy * ny[i] < 0) { qx = -qx; qy = -qy; }
      const mx = nx[i] + (qx - nx[i]) * pa, my = ny[i] + (qy - ny[i]) * pa, ml = Math.hypot(mx, my) || 1;
      tnx[i] = mx / ml; tny[i] = my / ml;
      const th = Math.atan2(px[i], py[i] - cy) + Q.polyRot;
      const ca = smooth01(0.3 * dA, 1.25 * dA, cd(th, ka)), cb = smooth01(0.3 * dA, 1.25 * dA, cd(th, kb));
      hk[i] = 1 + ((ca + (cb - ca) * kt) - 1) * pa;
    }
    for (let i = 0; i < SAMP; i++) { nx[i] = tnx[i]; ny[i] = tny[i]; }
  }
  const cs = Math.cos(Q.spin), sn = Math.sin(Q.spin);
  const ph = j * Q.strand, coil = Q.coilR, tw = Q.twist * 2 * Math.PI, rad = Q.radial, rs = Q.radSign;
  const lz = -j * Q.layerDepth, LL = Q.L[j] || {}, lsc = LL.sc ?? 1, lox = LL.ox || 0, loy = LL.oy || 0;
  const lr = LL.rot || 0, lc = Math.cos(lr), ls = Math.sin(lr);
  const pv = (LL.cr || 0) * (ak >= Math.PI ? cy : 0), pvx = -pv * Math.sin(Q.spin), pvy = pv * Math.cos(Q.spin);   // 閉じた形は、形の中心のまわりに回す（背中合わせ→六芒星）
  const sfw = clamp(LL.sfw || 0), sph = Q.sph || 0, sForm = (Q.sphF || 0) + ((LL.sF || 0) - (Q.sphF || 0)) * sfw, sT = (Q.sphTurns || 10) + ((LL.sT || 10) - (Q.sphTurns || 10)) * sfw, SR = 0.55;   // sfw：このレイヤーだけ、自分の筒・球の形をたもつ（望遠鏡の筒をくぐる間に、星が球になる）
  const kk = LL.k || 0, kw = kk ? clamp(LL.kw || 0) : 0;
  if (kk === 4 && kw > 0) { fishShape(Q, LL, out); LL._fish = out.fish; }
  for (let i = 0; i < SAMP; i++) {
    const u = i / (SAMP - 1);
    // 回転（平面の中で）
    const x0 = px[i] * cs - py[i] * sn, y0 = px[i] * sn + py[i] * cs, ax0 = nx[i] * cs - ny[i] * sn, ay0 = nx[i] * sn + ny[i] * cs;
    const x = (x0 - pvx) * lc - (y0 - pvy) * ls + pvx, y = (x0 - pvx) * ls + (y0 - pvy) * lc + pvy, ax = ax0 * lc - ay0 * ls, ay = ax0 * ls + ay0 * lc;   // 面の中の法線（棒の向き）。奥行き方向は (0,0,1)
    const psi = 2 * Math.PI * Q.coilTurns * u + Q.coilPh + ph;
    const cp = Math.cos(psi), sp = Math.sin(psi);
    const rX = ax * cp, rY = ay * cp, rZ = sp;                        // 螺旋の外向き
    const phi = tw * u + Q.twPh + ph * rad;
    const cf = Math.cos(phi), sf = Math.sin(phi);
    let bx = ax * cf, by = ay * cf, bz = sf;                          // ねじれた棒の向き
    bx += (rX * rs - bx) * rad; by += (rY * rs - by) * rad; bz += (rZ * rs - bz) * rad;
    const bl = Math.hypot(bx, by, bz) || 1;
    let X = x + coil * rX, Y = y + coil * rY, Z = coil * rZ + lz, NX = bx / bl, NY = by / bl, NZ = bz / bl;
    if (sph > 0) {   // 球（うに）→ 円柱のらせん → 竜巻
      const ph2 = TAU_E * sT * u + Q.spin + j * (Q.strand || 0);
      const th = Math.PI * (0.06 + 0.88 * u), cp2 = Math.cos(ph2), sp2 = Math.sin(ph2);
      const shp = [[SR * Math.sin(th), -SR * Math.cos(th)], [SR * 0.75, -SR * 1.25 + 2.5 * SR * u], [SR * (0.12 + u), -SR * 1.3 + 2.6 * SR * u]];
      const nrm = [[Math.sin(th), -Math.cos(th)], [1, 0], [0.93, -0.36]];
      const fa = Math.min(1, sForm), fb = Math.max(0, sForm - 1);
      const rr = sForm <= 1 ? shp[0][0] + (shp[1][0] - shp[0][0]) * fa : shp[1][0] + (shp[2][0] - shp[1][0]) * fb;
      const yy = sForm <= 1 ? shp[0][1] + (shp[1][1] - shp[0][1]) * fa : shp[1][1] + (shp[2][1] - shp[1][1]) * fb;
      const nr = sForm <= 1 ? nrm[0][0] + (nrm[1][0] - nrm[0][0]) * fa : nrm[1][0] + (nrm[2][0] - nrm[1][0]) * fb;
      const ny2 = sForm <= 1 ? nrm[0][1] + (nrm[1][1] - nrm[0][1]) * fa : nrm[1][1] + (nrm[2][1] - nrm[1][1]) * fb;
      X += (rr * cp2 - X) * sph; Y += (yy - Y) * sph; Z += (rr * sp2 - Z) * sph;
      NX += (nr * cp2 - NX) * sph; NY += (ny2 - NY) * sph; NZ += (nr * sp2 - NZ) * sph;
      const nl = Math.hypot(NX, NY, NZ) || 1; NX /= nl; NY /= nl; NZ /= nl;
    }
    if (kw > 0) {   // レイヤーごとの形（クラゲの傘・足、土星の輪、魚）
      const K = kindAt(Q, LL, kk, i, u, lr, j);
      X += (K[0] - X) * kw; Y += (K[1] - Y) * kw; Z += (K[2] - Z) * kw;
      NX += (K[3] - NX) * kw; NY += (K[4] - NY) * kw; NZ += (K[5] - NZ) * kw;
      const nl = Math.hypot(NX, NY, NZ) || 1; NX /= nl; NY /= nl; NZ /= nl;
      hk[i] *= 1 + (K[6] - 1) * kw;
    }
    const sq = Q.squash ?? 1;
    if (sq !== 1) { Y *= sq; NY /= sq; const nl = Math.hypot(NX, NY, NZ) || 1; NX /= nl; NY /= nl; NZ /= nl; }
    const o = i * 6; X = X * lsc + lox; Y = Y * lsc + loy; Z *= lsc;
    const hm = hk[i]; NX *= hm; NY *= hm; NZ *= hm;
    P[o] = P[o + 3] = X; P[o + 1] = P[o + 4] = Y; P[o + 2] = P[o + 5] = Z;
    N[o] = N[o + 3] = NX; N[o + 1] = N[o + 4] = NY; N[o + 2] = N[o + 5] = NZ;
  }
  out.k = kw > 0 ? kk : 0; out.kw = kw; out.ctr = [lox, loy, 0];
  if (kk === 3) { const t = LL.kp1 ?? 0.4, rho = RING_ROLL; out.rn = [-Math.cos(t) * Math.sin(rho), Math.cos(t) * Math.cos(rho), Math.sin(t)]; }
  // 線の長さ（棒の幅の基準）
  let len = 0; for (let i = 1; i < SAMP; i++) { const o = i * 6, p = o - 6; len += Math.hypot(P[o] - P[p], P[o + 1] - P[p + 1], P[o + 2] - P[p + 2]); }
  out.len = len;
  return out;
}

// =====================================================
//  カメラ
// =====================================================
const PI_H = Math.PI / 2;
function camOf(Q, shapes, asp) {
  // 形の大きさ（音で揺れないように、棒の高さは最大値で見積もる）。見えているレイヤーをすべて入れる
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, rx0 = 1e9, rx1 = -1e9, ry0 = 1e9, ry1 = -1e9;
  const cr = Math.cos(Q.roll), sr = Math.sin(Q.roll);
  const box = [];
  shapes.forEach((sh, j) => {
    const L = Q.L[j], wgt = j === 0 ? 1 : smooth01(0.05, 0.7, L.a);
    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9, bz0 = 1e9, bz1 = -1e9, qx0 = 1e9, qx1 = -1e9, qy0 = 1e9, qy1 = -1e9;
    const P = sh.P, N = sh.N, hm = L.k === 16 && L.kw > 0.5 ? HW * Q.bar * L.h * (L.sc ?? 1) * ((Q.base || 0) + (L.bs || 0))   // ピアノの鍵：長さは音で変わらない
      : HW * Q.bar * Math.max(L.h, Q.hMax * (j ? 0 : 1)) * (L.sc ?? 1) * (1 + (Q.base || 0) + (L.bs || 0));
    for (let i = 0; i < SAMP; i += 4) {
      const o = i * 6;
      for (const k of [0, 1]) {
        const x = P[o] + N[o] * hm * k, y = P[o + 1] + N[o + 1] * hm * k, z = P[o + 2] + N[o + 2] * hm * k;
        bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z);
        const qx = x * cr + y * sr, qy = -x * sr + y * cr;
        qx0 = Math.min(qx0, qx); qx1 = Math.max(qx1, qx); qy0 = Math.min(qy0, qy); qy1 = Math.max(qy1, qy);
      }
    }
    if (wgt <= 0) return;
    if (j === 0) { [x0, x1, y0, y1, z0, z1, rx0, rx1, ry0, ry1] = [bx0, bx1, by0, by1, bz0, bz1, qx0, qx1, qy0, qy1]; return; }
    const mix = (a, b) => a + (b - a) * wgt;
    x0 = mix(x0, Math.min(x0, bx0)); x1 = mix(x1, Math.max(x1, bx1)); y0 = mix(y0, Math.min(y0, by0)); y1 = mix(y1, Math.max(y1, by1)); z0 = mix(z0, Math.min(z0, bz0)); z1 = mix(z1, Math.max(z1, bz1));
    rx0 = mix(rx0, Math.min(rx0, qx0)); rx1 = mix(rx1, Math.max(rx1, qx1)); ry0 = mix(ry0, Math.min(ry0, qy0)); ry1 = mix(ry1, Math.max(ry1, qy1));
  });
  const cw = Q.cpW || 0;
  if (cw > 0.001 && Q.cpN > 1) {   // 分裂：並んだぶんも入れる
    const C = cpLayout(Q.cpN, asp, Q.cpPh ?? 1), sc = 1 + (C.s - 1) * cw; let a = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
    for (const p of C.pos) { const px = p[0] * cw, py = p[1] * cw, pz = p[2] * cw, qx = px * cr + py * sr, qy = -px * sr + py * cr;
      a = [Math.min(a[0], sc * x0 + px), Math.max(a[1], sc * x1 + px), Math.min(a[2], sc * y0 + py), Math.max(a[3], sc * y1 + py), Math.min(a[4], sc * z0 + pz), Math.max(a[5], sc * z1 + pz),
           Math.min(a[6], sc * rx0 + qx), Math.max(a[7], sc * rx1 + qx), Math.min(a[8], sc * ry0 + qy), Math.max(a[9], sc * ry1 + qy)]; }
    [x0, x1, y0, y1, z0, z1, rx0, rx1, ry0, ry1] = a;
  }
  const hz = Q.hz, fov = Q.fov * Math.PI / 180, tf = Math.tan(fov / 2);
  const cx = (x0 + x1) / 2, cyy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  let halfW = Math.max((rx1 - rx0) / 2, 0.05), halfH = Math.max((ry1 - ry0) / 2, 0.05);
  const fk = Q.fitK || 0;
  if (fk > 0) { const ft = asp > 1 ? 1 : Q.fitT || 1; halfW += ((asp > 1 ? Q.fitW : Q.fitH * 0.6 * ft) - halfW) * fk; halfH += ((asp > 1 ? Q.fitH : Q.fitW * 0.82 * ft) - halfH) * fk; }   // fitT：縦長だけ少し引く
  // 地平線のときはポスターと同じ：横幅いっぱい・地平線を画面の決まった高さに
  const dW = 1 / (0.967 * asp * tf);
  const dS = Math.max(halfW / (asp * tf), halfH / tf) / 0.86;
  let d = (dW + (dS - dW) * (1 - hz)) / Q.zoom / (asp > 1 ? Q.zoomW || 1 : 1) / (asp < 1 ? 1 + 0.22 * hz : 1);   // zoomW：横長だけの寄り引き（上から見る円盤は、奥行きのぶん縦にはみ出すので）   // 縦長の地平線はポスターと同じく少し大きく
  const tgt = [(cx * (1 - fk) + 0 * fk) * (1 - hz) + Q.tx, (cyy * (1 - fk) + (Q.fitCy || 0) * fk) * (1 - hz) + Q.ty, (cz * (1 - fk)) * (1 - hz) + Q.tz];
  if (Q.fly > 0) d += (Q.flyD - d) * Q.fly;
  const yaw = Q.yaw, pit = clamp(Q.pitch, -PI_H, PI_H);   // 真上・真下からも見られる（望遠鏡をまっすぐのぞく）
  const eye = [tgt[0] + d * Math.sin(yaw) * Math.cos(pit), tgt[1] + d * Math.sin(pit), tgt[2] + d * Math.cos(yaw) * Math.cos(pit)];
  const up = [-Math.sin(pit) * Math.sin(yaw), Math.cos(pit), -Math.sin(pit) * Math.cos(yaw)];   // 向きから決まる上（真上・真下でもくずれない。ふつうの角度では今までと同じ）
  const V = M4.mul(M4.rotZ(Q.roll), M4.look(eye, tgt, up));
  const shiftY = (asp > 1 ? -0.24 : -0.0266) * hz;
  const Pm = M4.mul(M4.shift(0, shiftY), M4.persp(fov, asp, 0.01, 200));
  return { VP: M4.mul(Pm, V), eye, tgt, d, tf, fov };
}

// =====================================================
//  描く：Q（その瞬間の状態）→ 画面（または保存用の画像）
// =====================================================
function engDerive(Q, asp) {   // 形から自動で決まるもの（床・地平線らしさ・暗さ）
  const lum = lum3(Q.bgc.sky[1]);
  Q.dark = smooth01(0.72, 0.5, lum);
  Q.hz = (1 - (Q.hzOff || 0)) * (1 - (Q.sph || 0)) * (1 - smooth01(0, 0.55 * Math.PI, Math.abs(Q.kap))) * (1 - smooth01(0.02, 0.12, Q.coilR)) * (1 - Q.fly) * (1 - smooth01(0.04, 0.35, Math.abs(Math.sin(Q.spin)))) * smooth01(0.5, 0.95, Math.cos(Q.roll));   // 傾いた・逆さの地平線には床を出さない
  Q.hz *= 1 - smooth01(0, 0.3, Q.cpW || 0);
  Q.floorA = Q.floor * Q.hz;
  Q.floorY = 0; Q.floorZ0 = 0;
  Q.gridX = 0.0248; Q.gridZ = (asp > 1 ? 2.8 : 5.2) / 26;
  Q.hMax = Math.max(...Q.L.map(L => L.h * Math.min(1, L.a * 3)), 0.3);
  return Q;
}
function engRender(E, Q, W, H, target) {
  const gl = E.gl, T = engTargets(E, W, H), asp = W / H, px = H / 1000;
  engDerive(Q, asp);
  const shapes = [0, 1, 2].map(j => shapeOf(Q, j, E.strips[j]));
  const cam = camOf(Q, shapes, asp), VP = cam.VP;
  const dark = Q.dark, BG = Q.bgc;
  const hz = Q.hz, floorA = Q.floorA, floorY = Q.floorY;
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const use = (P) => { gl.useProgram(P.p); return P.U; };
  const curveBind = (U) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, E.curveTex); gl.uniform1i(U.tC, 0); };

  // ---------- 背景・星・床 ----------
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.bg.fb); gl.viewport(0, 0, W, H);
  let U = use(E.P.bg); gl.uniform3fv(U.uS0, BG.sky[0]); gl.uniform3fv(U.uS1, BG.sky[1]); gl.uniform3fv(U.uS2, BG.sky[2]);
  gl.uniform1f(U.uSea, Q.sea || 0); gl.uniform1f(U.uT, Q.time || 0); gl.uniform1f(U.uAsp, asp);
  gl.bindVertexArray(E.quad); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND);
  const acc = Q.L[0].c0, starC = BG.ink.map((v, k) => v + (mixC3(Q.L[0].c1, [1, 1, 1], 0.4)[k] - v) * dark);
  const drawStars = (mir, a) => {
    if (a <= 0.003) return;
    const U = use(E.P.star);
    gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform1f(U.uPx, px); gl.uniform1f(U.uT, Q.time); gl.uniform1f(U.uMir, mir); gl.uniform1f(U.uY, floorY);
    gl.uniform1f(U.uHalo, Q.glow * dark > 0.5 ? 1 : 0); gl.uniform3fv(U.uC, starC); gl.uniform1f(U.uA, a);
    gl.bindVertexArray(E.stars); gl.drawArrays(gl.POINTS, 0, NSTAR);
  };
  drawStars(0, Q.stars * (0.35 + 0.45 * dark));
  if (floorA > 0.003) {
    U = use(E.P.floor);
    gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform1f(U.uY, floorY);
    gl.uniform3fv(U.uG0, BG.gnd[0]); gl.uniform3fv(U.uG1, BG.gnd[1]);
    gl.uniform3fv(U.uGC, dark > 0.5 ? acc : BG.ink); gl.uniform1f(U.uA, floorA);
    gl.uniform1f(U.uGA, Q.grid * floorA * (0.18 + 0.17 * dark));
    gl.uniform1f(U.uGx, Q.gridX); gl.uniform1f(U.uGz, Q.gridZ); gl.uniform1f(U.uZ0, Q.floorZ0); gl.uniform1f(U.uZ1, Q.floorZ0 + cam.d * 1.2);
    gl.uniform1f(U.uPx, px); gl.uniform1f(U.uXL, 0.36);
    gl.bindVertexArray(E.floor);
    const z0 = Q.floorZ0; gl.bindBuffer(gl.ARRAY_BUFFER, E.floorBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([-80, z0, 80, z0, -80, z0 + 80, 80, z0 + 80]));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    drawStars(1, Q.stars * Q.refl * floorA * (0.35 + 0.45 * dark) * 0.55);
  }

  // ---------- 本体（音のかたち） ----------
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.sub.fb); gl.viewport(0, 0, W, H);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  U = use(E.P.bar); curveBind(U);
  gl.uniformMatrix4fv(U.uVP, false, VP);
  gl.uniform1f(U.uDu, 1 / (SAMP - 1)); gl.uniform1f(U.uPx, px);
  gl.uniform1f(U.uN, Q.count); gl.uniform1f(U.uSm, Q.smooth); gl.uniform1f(U.uMir, Q.mirror); gl.uniform1f(U.uDual, Q.dual);
  gl.uniform1f(U.uW, Q.width); gl.uniform1f(U.uSegA, Q.segA); gl.uniform1f(U.uSegP, Q.segP); gl.uniform1f(U.uSegF, Q.segF); gl.uniform1f(U.uRound, Q.round);
  gl.uniform1f(U.uTip, Q.tip); gl.uniform1f(U.uFill, Q.fill); gl.uniform1f(U.uSpine, Q.spine || 0); gl.uniform1f(U.uBeam, Q.beam || 0);
  gl.uniform1f(U.uGame, clamp(Q.game || 0)); gl.uniform1f(U.uGT, (Q.time || 0) * 0.22); gl.uniform1f(U.uFW, 0);   // ゲーミング（虹色）
  gl.uniform1f(U.uTaper, Q.taper || 0); gl.uniform1f(U.uBase, Q.base || 0); gl.uniform3fv(U.uEye, cam.eye);
  const capC = BG.cap, ripK = 1000 / (2 * cam.d * cam.tf);
  const I = M4.id(), MIR = M4.mirrorY(floorY);
  // 土星：輪は見る向きで太さが変わる（手前と奥が太く、横が細い＝三日月）。星のうしろは、かくれる
  const ringJ = shapes.findIndex((sh, j) => j > 0 && sh.k === 3 && sh.kw > 0.01 && Q.L[j].a > 0.003);
  const occ = [0, 0, 0]; let occC = [0, 0, 0], occR = 0;
  if (ringJ > 0) {
    const sh = shapes[ringJ], n = sh.rn, P = sh.P, N = sh.N, e = cam.eye, w = sh.kw;
    for (let i = 0; i < SAMP; i++) {
      const o = i * 6; let vx = e[0] - P[o], vy = e[1] - P[o + 1], vz = e[2] - P[o + 2]; const vn = vx * n[0] + vy * n[1] + vz * n[2];
      vx -= vn * n[0]; vy -= vn * n[1]; vz -= vn * n[2]; const vl = Math.hypot(vx, vy, vz) || 1;
      const nl = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1, d = Math.abs((N[o] * vx + N[o + 1] * vy + N[o + 2] * vz) / (nl * vl));
      const ve = Math.abs(vn) / (Math.hypot(e[0] - P[o], e[1] - P[o + 1], e[2] - P[o + 2]) || 1), ap = Math.sqrt(Math.max(0, 1 - d * d * (1 - ve * ve)));   // 画面での見かけの長さ
      const m = 1 + (Math.min(2.6, (0.1 + 0.9 * Math.pow(d, 0.85)) / Math.max(ap, 0.3)) - 1) * w;   // 見かけで「まん中が太く、はしが細い」に
      for (const q of [o, o + 3]) { N[q] *= m; N[q + 1] *= m; N[q + 2] *= m; }
    }
    const L0 = Q.L[0], s0 = shapes[0]; occC = s0.ctr; occR = 0.55 * (L0.sc ?? 1) * 0.96;
    occ[0] = occ[ringJ] = w * clamp(Q.sph || 0);
  }
  // 分裂のならび
  let copies = [{ m: null }];
  const cpW = Q.cpW || 0;
  if (cpW > 0.001 && Q.cpN > 1) {
    const C = cpLayout(Q.cpN, asp, Q.cpPh ?? 1), sc = 1 + (C.s - 1) * cpW, rows = Q.cpRows || [];
    copies = C.pos.map((p, k) => { const m = M4.id(); m[0] = m[5] = m[10] = sc; m[12] = p[0] * cpW; m[13] = p[1] * cpW; m[14] = p[2] * cpW;
      return { m, cols: Q.cpCols && Q.cpCols[k], a: (k === 0 ? 1 : smooth01(0, 0.35, cpW)) * C.a[k], row: k ? rows[k] : undefined, swap: k % 2 === 1, depth: M4.xf(VP, [p[0] * cpW, p[1] * cpW, p[2] * cpW])[2] }; });
    copies.sort((p, q) => q.depth - p.depth);
  }
  const order = ringJ > 0 && shapes[ringJ].kw > 0.5 ? [2, 1, 0].filter(j => j !== ringJ).concat([ringJ]) : [2, 1, 0];
  const draw = (j, o) => {
    const L = Q.L[j], sh = shapes[j];
    gl.uniform1f(U.uN, L.n > 0 ? L.n : Q.count); gl.uniform1f(U.uOcc, o.refl ? 0 : occ[j]); gl.uniform3fv(U.uOccC, occC); gl.uniform1f(U.uOccR, occR);
    gl.uniform1i(U.uRA, o.ra ?? L.ra); gl.uniform1i(U.uRB, o.rb ?? L.rb); gl.uniform1f(U.uRM, o.rm ?? L.rm); gl.uniform1f(U.uShift, L.us || 0); gl.uniform1f(U.uShade, o.shade ?? 1);
    gl.uniform1f(U.uH, HW * Q.bar * L.h * (L.sc ?? 1) * (o.hm || 1)); gl.uniform1f(U.uEnv, o.env || 1); gl.uniform1f(U.uPad, HW * 0.06);
    gl.uniform1f(U.uLen, sh.len); gl.uniform3fv(U.uOff, o.off || [0, 0, 0]); gl.uniform1f(U.uW, Q.width * (L.wd || 1)); gl.uniform1f(U.uXA, L.k === 17 ? 1 : 0);
    let c0 = o.c0 || (o.swap ? mixC3(L.c1, L.c0, 0.35) : L.c0), c1 = o.c1 || (o.swap ? mixC3(L.c0, L.c1, 0.35) : L.c1);
    if ((L.hw || 0) > 0.003) { const ha = (Q.time || 0) * 0.45 + j * 2.1; c0 = mixC3(c0, hueRot(c0, ha), L.hw); c1 = mixC3(c1, hueRot(c1, ha), L.hw); }   // 万華鏡：色がゆっくり回る
    const kf = L.k === 18 || L.k === 19 || L.k === 22 ? clamp(L.kw || 0) : 0;   // 雪の結晶・銀河・万華鏡：スペクトラムを腕ごとに折りたたむ
    gl.uniform1f(U.uFW, kf); if (kf > 0) { gl.uniform1f(U.uFold, Math.max(1, Math.round(L.kp1 || (L.k === 19 ? 2 : 6)))); gl.uniform1f(U.uFM, L.k === 19 ? 0 : 1); }   // 分裂したものは色を少し入れかえる（合体のときは、それぞれの色）
    gl.uniform1f(U.uTaper, clamp((Q.taper || 0) + (L.tp || 0))); gl.uniform1f(U.uBase, (Q.base || 0) + (L.bs || 0));
    gl.uniform3fv(U.uC0, c0); gl.uniform3fv(U.uC1, c1); gl.uniform3fv(U.uCapC, capC);
    gl.uniform3fv(U.uPeakC, dark > 0.5 ? mixC3(c1, [1, 1, 1], 0.5) : c1);
    gl.uniform1f(U.uCap, o.flat ? 0 : Q.cap); gl.uniform1f(U.uPeak, o.flat ? 0 : Q.peak); gl.uniform1f(U.uSpine, o.flat || o.refl ? 0 : Q.spine || 0);
    gl.uniform1f(U.uFlat, o.flat ? 1 : 0); gl.uniform1f(U.uA, o.a);
    const RY = L.yr > 0.001 ? M4.mul(M4.trans(0, 0, zc), M4.mul(M4.rotY(L.yr * Math.PI / 2), M4.trans(0, 0, -zc))) : null, mY = RY ? (o.m ? M4.mul(RY, o.m) : RY) : o.m;   // グリッド：90度まわした山脈
    gl.uniform1f(U.uRefl, o.refl || 0); gl.uniformMatrix4fv(U.uM, false, o.refl ? MIR : mY || I);
    gl.uniform1f(U.uFloorY, floorY); gl.uniform1f(U.uRLen, HW * 1.08); gl.uniform1f(U.uRipK, ripK);
    gl.bindVertexArray(sh.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, SAMP * 2);
  };
  for (let j = 0; j < 3; j++) { const sh = shapes[j], gl2 = gl; gl2.bindBuffer(gl.ARRAY_BUFFER, E.strips[j].pb); gl2.bufferSubData(gl.ARRAY_BUFFER, 0, sh.P); gl2.bindBuffer(gl.ARRAY_BUFFER, E.strips[j].nb); gl2.bufferSubData(gl.ARRAY_BUFFER, 0, sh.N); }
  const reflA = Q.refl * floorA * (dark > 0.5 ? 0.5 : 0.3) * (1 - Q.trail);
  // 時間の奥行き（過去の山並みのコピー）：遠いものから
  const TN = Math.min(TMAX2, Q.trailN || TMAX), nT = Q.trail * TN, trailRows = Q.trailRows || [];
  const zc = -0.5 * (nT + 1) * Q.trailDz;   // グリッドの中心（奥行きのまん中）
  for (const j of order) {
    const L = Q.L[j]; if (L.a <= 0.003) continue;
    if (nT > 0.01 && copies.length === 1) {
      const list = [];
      for (let k = Math.ceil(nT); k >= 1; k--) {
        const tm = Q.trailMode || 0, z = -Q.trailDir * k * Q.trailDz * (1 - tm), a = L.a * Math.min(1, nT - k + 1) * Math.pow(1 - k / (TN + 2), 1.2 + tm * 1.8) * (1 - 0.45 * tm);
        const sc = 1 + tm * k * (Q.trailExp || 0.05), sy = Math.pow(sc, Q.trailSy || 1), cx = L.ox || 0, cy = L.oy || 0;   // trailSy：広がった輪ほど低く（波紋）
        const m = M4.id(); m[0] = m[10] = sc; m[5] = sy; m[12] = cx * (1 - sc); m[13] = cy * (1 - sy);
        const p = M4.xf(VP, [cx, cy, z]); list.push({ k, z, a, m, depth: p[2] });
      }
      list.sort((p, q) => q.depth - p.depth);
      for (const it of list) { const row = trailRows[it.k] ?? 4; if (it.a > 0.003 && it.depth > 0.01) draw(j, { a: it.a, off: [0, 0, it.z], m: it.m, ra: row, rb: row, rm: 0 }); }
    }
    for (const cp of copies) {   // 分裂したときは、小さく並べて何度も描く（遠いものから）
      const cc = cp.cols && cp.cols[j], cd = (o) => draw(j, cp.m ? { ...o, a: o.a * cp.a, m: o.m ? M4.mul(cp.m, o.m) : cp.m, ra: cp.row ?? o.ra, rb: cp.row ?? o.rb, rm: cp.row !== undefined ? 0 : o.rm, swap: !cc && cp.swap, c0: cc && cc[0], c1: cc && cc[1] } : o);
      if (reflA > 0.003 && !cp.m) draw(j, { a: L.a, refl: reflA });
      if (Q.echo > 0.003) { cd({ a: L.a * 0.12 * Q.echo, hm: 1.24, flat: 1 }); cd({ a: L.a * 0.25 * Q.echo, hm: 1.12, flat: 1 }); }
      const th = Q.thick || 0;
      if (th > 0.003) { const S = 9, zs = cam.eye[2] >= cam.tgt[2] ? -1 : 1; for (let k = S - 1; k >= 1; k--) cd({ a: L.a, off: [0, 0, zs * th * 0.1 * k / (S - 1)], shade: 0.34 + 0.5 * (1 - k / (S - 1)) }); }   // 厚み（カメラから見て奥へ重ねて立体に）
      cd({ a: L.a });
    }
  }
  // 花火：咲いた瞬間の音の形が、広がって、落ちながら消えていく
  if (Q.bursts && Q.bursts.length) {
    gl.uniform1f(U.uMir, 1); gl.uniform1f(U.uSm, 0); gl.uniform1f(U.uTip, 0); gl.uniform1f(U.uFill, 1); gl.uniform1f(U.uSpine, 0); gl.uniform1f(U.uBeam, 0); gl.uniform1f(U.uDual, 0); gl.uniform1f(U.uXA, 0);
    gl.uniform1f(U.uSegP, 2.4); gl.uniform1f(U.uSegF, 0.45); gl.uniform1f(U.uTaper, 0); gl.uniform1f(U.uBase, 0); gl.uniform1f(U.uOcc, 0); gl.uniform1f(U.uFW, 0);
    const sh = shapes[0], l0 = Q.L[0].sc || 1;
    for (const b of Q.bursts) {
      gl.uniform1f(U.uN, b.n); gl.uniform1f(U.uW, b.w); gl.uniform1f(U.uSegA, b.seg); gl.uniform1f(U.uRound, b.seg);
      for (const [k, f, af] of [[2, 0.72, 0.16], [1, 0.86, 0.32], [0, 1, 1]]) {
        if (b.a * af < 0.01) continue;
        const m = M4.id(), s2 = b.s * f / l0; m[0] = m[5] = m[10] = s2; m[12] = b.x; m[13] = b.y; m[14] = b.z || 0;
        gl.uniform1i(U.uRA, b.row); gl.uniform1i(U.uRB, b.row); gl.uniform1f(U.uRM, 0); gl.uniform1f(U.uShift, 0); gl.uniform1f(U.uShade, 1);
        gl.uniform1f(U.uH, HW * b.len * l0); gl.uniform1f(U.uEnv, 1); gl.uniform1f(U.uPad, HW * 0.06); gl.uniform1f(U.uLen, sh.len); gl.uniform3fv(U.uOff, [0, 0, 0]);
        gl.uniform3fv(U.uC0, b.c0); gl.uniform3fv(U.uC1, b.c1); gl.uniform3fv(U.uCapC, capC); gl.uniform3fv(U.uPeakC, mixC3(b.c1, [1, 1, 1], 0.6));
        gl.uniform1f(U.uCap, 0); gl.uniform1f(U.uPeak, k ? 0 : 1); gl.uniform1f(U.uFlat, k ? 1 : 0); gl.uniform1f(U.uA, b.a * af);
        gl.uniform1f(U.uRefl, 0); gl.bindVertexArray(sh.vao);
        for (const cp of copies) {   // 分裂したまま花火：並んだぶんだけ咲く
          gl.uniformMatrix4fv(U.uM, false, cp.m ? M4.mul(cp.m, m) : m); gl.uniform1f(U.uA, b.a * af * (cp.a ?? 1));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, SAMP * 2);
        }
      }
    }
  }
  if (Q.streaks && Q.streaks.length) for (const st of Q.streaks) drawSegs(E, VP, W, H, [[st.p0, st.p1]], st.c, st.a, px * 2.2);
  if (Q.cons && Q.cons.a > 0.003) {   // 星座：形の音が鳴ったとき、シルエットの上の星を線でつなぐ
    const sh = shapes[0], L = Q.L[0], P = sh.P, N = sh.N, H0 = HW * Q.bar * L.h * (L.sc ?? 1), ca = Q.cons.a;
    const at = (u, sd, v) => { const f = clamp(u) * (SAMP - 1), i = Math.min(SAMP - 2, Math.floor(f)), t = f - i, o = i * 6, q = o + 6, hh = sd * v * H0 * (sd < 0 ? Q.dual || 0 : 1);
      return [0, 1, 2].map(d => P[o + d] + (P[q + d] - P[o + d]) * t + N[o + d] * hh); };
    const pts = Q.cons.pts.map(([u, sd, v]) => at(u, sd, v)), col = Q.cons.col || [0.86, 0.94, 1];
    drawSegs(E, VP, W, H, Q.cons.edges.map(([a, b]) => [pts[a], pts[b]]), col, 0.85 * ca, px * 2.2);
    const I = M4.id(), cr = [];
    pts.forEach((p, k) => { const c = M4.xf(VP, p); if (c[2] <= 0) return; const tw = (1 + 0.25 * Math.sin((Q.time || 0) * 5 + k * 2.1)) * (Q.cons.pts[k][3] || 1), rx = 15 * px * tw * 2 / W, ry = 15 * px * tw * 2 / H;   // 大きい星（織姫・彦星）は印も大きく
      cr.push([[c[0] - rx, c[1], 0], [c[0] + rx, c[1], 0]], [[c[0], c[1] - ry, 0], [c[0], c[1] + ry, 0]]); });
    drawSegs(E, I, W, H, cr, [1, 1, 1], 0.95 * ca, px * 1.3);
    drawSegs(E, I, W, H, cr.map(([a, b]) => [[(a[0] * 3 + b[0]) / 4, (a[1] * 3 + b[1]) / 4, 0], [(a[0] + b[0] * 3) / 4, (a[1] + b[1] * 3) / 4, 0]]), [1, 1, 1], ca, px * 4.6);
  }
  // 目盛り（地平線のときの数字・線）


  // ---------- グロー ----------
  const glow = Q.glow * dark;
  if (glow > 0.003) {
    U = use(E.P.blur); gl.disable(gl.BLEND);
    gl.bindVertexArray(E.quad); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(U.tS, 0);
    const sig = 4 * px / 2, st = sig / 2;   // 半分の大きさで、ぼかし幅は画面の高さに比例
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.h1.fb); gl.viewport(0, 0, T.h1.w, T.h1.h); gl.bindTexture(gl.TEXTURE_2D, T.sub.tex); gl.uniform2f(U.uD, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.h2.fb); gl.bindTexture(gl.TEXTURE_2D, T.h1.tex); gl.uniform2f(U.uD, st / T.h1.w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.h1.fb); gl.bindTexture(gl.TEXTURE_2D, T.h2.tex); gl.uniform2f(U.uD, 0, st / T.h1.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
  }

  // ---------- 仕上げ ----------
  gl.bindFramebuffer(gl.FRAMEBUFFER, target || null); gl.viewport(0, 0, W, H);
  U = use(E.P.comp); gl.disable(gl.BLEND);
  const tx = (unit, tex, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U[name], unit); };
  tx(0, T.bg.tex, 'tB'); tx(1, T.sub.tex, 'tS'); tx(2, T.h1.tex, 'tG'); tx(3, E.noise, 'tN');
  gl.uniform1f(U.uGlow, glow > 0.003 ? glow : 0); gl.uniform1f(U.uInk, Q.ink * 0.9); gl.uniform1f(U.uScan, Q.scan); gl.uniform1f(U.uGrain, Q.grain);
  gl.uniform1f(U.uFlash, Q.flash); gl.uniform1f(U.uDark, dark); gl.uniform1f(U.uAsp, asp); gl.uniform2f(U.uRes, W, H);
  gl.bindVertexArray(E.quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND); gl.bindVertexArray(null);
  return cam;
}
const mixC3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function drawSegs(E, VP, W, H, list, col, alpha, wpx) {
  const gl = E.gl, v = [];
  for (const [p0, p1] of list) {
    const a0 = M4.xf(VP, p0), a1 = M4.xf(VP, p1); if (a0[2] <= 0 || a1[2] <= 0) continue;
    let dx = (a1[0] - a0[0]) * W, dy = (a1[1] - a0[1]) * H; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const ox = -dy * wpx / W, oy = dx * wpx / H;
    v.push(a0[0] + ox, a0[1] + oy, 0, a0[0] - ox, a0[1] - oy, 0, a1[0] + ox, a1[1] + oy, 0, a0[0] - ox, a0[1] - oy, 0, a1[0] - ox, a1[1] - oy, 0, a1[0] + ox, a1[1] + oy, 0);
  }
  if (!v.length) return;
  const U = E.P.line.U; gl.useProgram(E.P.line.p); gl.uniformMatrix4fv(U.uVP, false, M4.id());
  gl.bindVertexArray(E.lines); gl.bindBuffer(gl.ARRAY_BUFFER, E.lineBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(v));
  gl.uniform4f(U.uC, col[0], col[1], col[2], alpha); gl.drawArrays(gl.TRIANGLES, 0, v.length / 3);
  gl.useProgram(E.P.bar.p);
}
// 目盛り：形の線にそって、周波数の位置に短い線と数字（形といっしょに変形する）
function drawAxis(E, Q, VP, sh, px, W, H, a, dark) {
  const gl = E.gl, P = sh.P, N = sh.N, glowLine = Q.glow * dark > 0.5;
  const col = glowLine ? Q.L[0].c1 : Q.bgc.ink;
  const at = (u) => { const f = u * (SAMP - 1), i = Math.min(SAMP - 2, Math.floor(f)), t = f - i, o = i * 6, q = o + 6;
    return { p: [P[o] + (P[q] - P[o]) * t, P[o + 1] + (P[q + 1] - P[o + 1]) * t, P[o + 2] + (P[q + 2] - P[o + 2]) * t], n: [N[o], N[o + 1], N[o + 2]] }; };
  // 線は画面上の太さで（帯を三角形で）
  const v = [], seg = (p0, p1, wpx) => {
    const a0 = M4.xf(VP, p0), a1 = M4.xf(VP, p1); if (a0[2] <= 0 || a1[2] <= 0) return;
    let dx = (a1[0] - a0[0]) * W, dy = (a1[1] - a0[1]) * H; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const ox = -dy * wpx / W, oy = dx * wpx / H, inv = M => M;
    const q = [[a0[0] + ox, a0[1] + oy], [a0[0] - ox, a0[1] - oy], [a1[0] + ox, a1[1] + oy], [a1[0] - ox, a1[1] - oy]];
    v.push(...q[0], 0, ...q[1], 0, ...q[2], 0, ...q[1], 0, ...q[3], 0, ...q[2], 0);
  };
  for (let i = 0; i < SAMP - 1; i += 2) { const o = i * 6, q = Math.min(SAMP - 1, i + 2) * 6; seg([P[o], P[o + 1], P[o + 2]], [P[q], P[q + 1], P[q + 2]], px * (glowLine ? 1 : 0.5)); }
  const hu = HW / 243.7;   // 1u（ポスターでの1/1000）をワールドに
  const labelsAt = [];
  for (const t of TICKS) {
    const s = at(t.pos), len = (t.major ? 7 : 3.85) * hu;
    const p0 = [s.p[0] - s.n[0] * 3 * hu, s.p[1] - s.n[1] * 3 * hu, s.p[2] - s.n[2] * 3 * hu];
    const p1 = [p0[0] - s.n[0] * len, p0[1] - s.n[1] * len, p0[2] - s.n[2] * len];
    seg(p0, p1, px * 0.5);
    if (t.label) labelsAt.push({ t, p: [s.p[0] - s.n[0] * 17 * hu, s.p[1] - s.n[1] * 17 * hu, s.p[2] - s.n[2] * 17 * hu] });
  }
  const U = E.P.line.U; gl.useProgram(E.P.line.p);
  gl.uniformMatrix4fv(U.uVP, false, M4.id());
  gl.bindVertexArray(E.lines); gl.bindBuffer(gl.ARRAY_BUFFER, E.lineBuf);
  const arr = new Float32Array(v.slice(0, 4096 * 3)); gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr);
  gl.uniform4f(U.uC, col[0], col[1], col[2], a * (glowLine ? 0.95 : 0.55)); gl.drawArrays(gl.TRIANGLES, 0, arr.length / 3);
  // 数字
  const L = E.labels, qv = [], hpx = 10.5 * px;   // 文字の高さ（px）
  for (const { t, p } of labelsAt) {
    const c = M4.xf(VP, p); if (c[2] <= 0) continue;
    const hy = hpx / H * 2 * (L.ch / 26) * 0.5, hx = hy * L.aspect * H / W;
    const v0 = (t.row + 1) / L.n, v1 = t.row / L.n;
    qv.push(c[0] - hx, c[1] - hy, 0, v0, c[0] + hx, c[1] - hy, 1, v0, c[0] - hx, c[1] + hy, 0, v1, c[0] + hx, c[1] - hy, 1, v0, c[0] + hx, c[1] + hy, 1, v1, c[0] - hx, c[1] + hy, 0, v1);
  }
  if (qv.length) {
    gl.useProgram(E.P.tex.p); const T = E.P.tex.U;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.tex); gl.uniform1i(T.tT, 0);
    gl.uniform4f(T.uC, col[0], col[1], col[2], a * 0.7);
    gl.bindVertexArray(E.texq); gl.bindBuffer(gl.ARRAY_BUFFER, E.texBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(qv));
    gl.drawArrays(gl.TRIANGLES, 0, qv.length / 4);
  }
}

function engSnapshot(E, Q, W, H) {
  const gl = E.gl, tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(fb); gl.deleteTexture(tex); throw new Error('fbo'); }
  engRender(E, Q, W, H, fb);
  const px = new Uint8Array(W * H * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(tex);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), im = g.createImageData(W, H), row = W * 4;
  for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * row, (H - y) * row), y * row);
  g.putImageData(im, 0, 0);
  return c;
}
