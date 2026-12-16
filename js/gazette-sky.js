// AXIOPHYS Science Gazette hero, drawn live from real data (2026-12-15).
// One WebGL2 canvas fills the hero at any window size and shape; the scene lays itself out
// inside it, so nothing is cropped. Every element is real data, placed where it really is:
//   Earth      the latest daily true-colour mosaic from the VIIRS instrument on NOAA-20 (NASA
//              GIBS), over NASA's Blue Marble where that day has no data, seen from a fixed point
//              in orbit; the Earth turns beneath it in real time.
//   Sky        NASA's Deep Star Maps 2020 (Gaia, Hipparcos and Tycho catalogues): the stars and the
//              Milky Way in their true directions for this viewpoint.
//   Andromeda  NASA's GALEX ultraviolet photograph of M31 (PIA15416), at its true position, size
//              and orientation.
//   Globe      the whole Earth now: land (OpenStreetMap coastlines) as dots, city lights (NASA
//              Black Marble) on the night side, and the day side and the Sun where they really are
//              at this moment, seen from the night side with the Sun just behind its rim.
// The logo position is published as CSS variables so the HTML logo sits under the globe.

const GIBS = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0'
  + '&CRS=EPSG:4326&BBOX=-90,-180,90,180&FORMAT=image/jpeg&LAYERS=VIIRS_NOAA20_CorrectedReflectance_TrueColor';
const DEG = Math.PI / 180;
const M31 = { ra: 10.6847 * DEG, dec: 41.2690 * DEG };
// Sky crop of the star map (fractions of the full equirectangular map: u0, v0, width, height).
export const SKY_BOX = [0.419373, 0.077759, 0.227844, 0.355591];
// GALEX image of M31 (1280 x 953): nucleus pixel, pixels per degree, and the image directions of
// celestial north and east (fitted from the disk's position angle and the companion NGC 205).
const M31_IMG = { w: 1280, h: 953, cx: 640, cy: 470, scale: 332, north: [.976, .200], east: [.200, -.976] };

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uPx;
uniform mat3 uCam, uQ; uniform float uCx, uF;
out vec4 o;
const float PI = 3.14159265;
vec2 cssPx(){ return vec2(gl_FragCoord.x, uRes.y*uPx - gl_FragCoord.y) / uPx; }
vec3 rayWorld(vec2 p){ return normalize(uCam*vec3(p.x - uCx, uRes.y*.5 - p.y, -uF)); }
`;

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

// Static sky, drawn once per resize: the camera is fixed relative to the stars.
const SKY = COMMON + `
uniform sampler2D uStars, uM31;
uniform vec4 uBox;
uniform vec3 uMc, uMn, uMe;
uniform vec4 uMimg; uniform vec4 uMax; uniform vec2 uMsize;
void main(){
  vec3 d = uQ*rayWorld(cssPx());
  float ra = atan(d.y, d.x), dec = asin(clamp(d.z, -1., 1.));
  vec2 m = vec2(fract(.5 - ra/(2.*PI)), .5 - dec/PI);
  vec2 uv = (m - uBox.xy)/uBox.zw;
  vec3 col = vec3(0);
  if (all(greaterThanEqual(uv, vec2(0))) && all(lessThanEqual(uv, vec2(1)))) col = texture(uStars, uv).rgb;
  // Andromeda: gnomonic projection about its nucleus, in degrees
  float k = dot(d, uMc);
  if (k > .99){
    vec2 xe = vec2(dot(d, uMe), dot(d, uMn))/k/0.0174533;
    vec2 ip = uMimg.xy + uMimg.z*(xe.x*uMax.zw + xe.y*uMax.xy);
    vec2 iu = ip/uMsize;
    if (all(greaterThan(iu, vec2(0))) && all(lessThan(iu, vec2(1)))){
      vec3 g = texture(uM31, iu).rgb;
      vec2 q = ip - uMimg.xy;
      vec2 ax = normalize(vec2(.892, -.443));
      float along = dot(q, ax), across = dot(q, vec2(-ax.y, ax.x));
      float disk = 1. - smoothstep(.75, 1., length(vec2(along/470., across/150.)));
      float comp = 1. - smoothstep(.6, 1., length(ip - vec2(746., 643.))/46.);
      float a = max(disk, comp)*smoothstep(.04, .16, max(g.r, max(g.g, g.b)));
      col = 1. - (1. - col)*(1. - g*a*uMimg.w);
    }
  }
  o = vec4(col, 1.);
}`;

// Moving scene, every frame.
const SCENE = COMMON + `
uniform sampler2D uSky, uBase, uDaily, uLand, uNight;
uniform float uTime, uDailyMix, uGmst;
uniform vec3 uHemi; uniform mat3 uGlobe; uniform vec3 uSunE;
uniform float uAlt, uAtm;
vec3 toEcef(vec3 e){ float c = cos(uGmst), s = sin(uGmst); return vec3(e.x*c + e.y*s, -e.x*s + e.y*c, e.z); }
vec2 geoUV(float lon, float lat){
  float u = lon/(2.*PI) + .5, v = .5 - lat/PI;
  float uA = fract(u), uB = fract(u + .5) - .5;
  return vec2(fwidth(uA) <= fwidth(uB) + 1e-6 ? uA : uB, v);
}
vec3 flare(vec2 p, vec2 f, float R){
  vec2 v = p - f; float d = length(v);
  float core = exp(-d*d/pow(R*.016, 2.))*2.4 + exp(-d/(R*.075))*.55 + exp(-d/(R*.32))*.12;
  float rays = exp(-abs(v.y)/1.1)*exp(-abs(v.x)/(R*.55)) + exp(-abs(v.x)/1.1)*exp(-abs(v.y)/(R*.30))*.6;
  vec2 w = mat2(.7071, .7071, -.7071, .7071)*v;
  rays += (exp(-abs(w.y)/.9)*exp(-abs(w.x)/(R*.22)) + exp(-abs(w.x)/.9)*exp(-abs(w.y)/(R*.22)))*.35;
  return vec3(.85,.95,1.)*(core + rays*.9);
}
void main(){
  vec2 p = cssPx();
  vec3 col = texture(uSky, gl_FragCoord.xy/(uRes*uPx)).rgb;
  // the globe: Earth now, from its night side, the Sun just behind the upper-right rim
  vec2 d = (p - uHemi.xy)/uHemi.z; float r = length(d), R = uHemi.z;
  float fade = smoothstep(.10, -.32, d.y);
  if (r < 1.){
    float z = sqrt(1. - r*r); vec3 nv = vec3(d.x, -d.y, z);
    vec3 e = uGlobe*nv; vec3 f = toEcef(e);
    float lat = asin(clamp(f.z, -1., 1.)), lon = atan(f.y, f.x);
    float D = radians(2.0);
    float clat = floor(lat/D + .5)*D;
    float Dl = D/max(cos(clat), .06);
    float clon = floor(lon/Dl + .5)*Dl;
    float ad = length(vec2(lat - clat, (lon - clon)*cos(lat)))/D;
    float aa = fwidth(ad)*.9 + .02;
    float dotm = 1. - smoothstep(.27 - aa, .27 + aa, ad);
    vec2 cuv = vec2(fract(clon/(2.*PI) + .5), .5 - clat/PI);
    float land = textureLod(uLand, cuv, 0.).r;
    float city = textureLod(uNight, cuv, 0.).r;
    float day = smoothstep(-.03, .10, dot(e, uSunE));
    float glow = mix(.22 + 2.2*smoothstep(.12, .7, city), 1.15, day);
    vec3 body = mix(vec3(.008,.024,.055), vec3(.020,.070,.150), pow(1. - z, 1.6));
    vec3 globe = body + dotm*(land*vec3(.36,.78,1.)*glow + (1. - land)*vec3(.10,.24,.45)*.10*(1. + day));
    col = mix(col, globe, fade);
  }
  { float ex = (r - 1.)*R, ang = atan(-d.y, d.x);
    vec3 limb = uGlobe*vec3(cos(ang), sin(ang), 0.);
    float lit = pow(max(dot(limb, uSunE), 0.), 2.) + .12;
    float line = exp(-ex*ex/(1.9*1.9));
    float halo = ex > 0. ? exp(-ex/(R*.055)) : exp(ex/(R*.030))*.55;
    col += vec3(.32,.84,1.)*(line*1.8 + halo*.55)*lit*fade; }
  // Earth below, seen from orbit, with its atmosphere
  vec3 rd = rayWorld(p);
  vec3 ro = vec3(0., 1. + uAlt, 0.);
  float b = dot(ro, rd), c = dot(ro, ro) - 1., disc = b*b - c;
  float tc = -b; vec3 pc = ro + rd*tc; float altc = length(pc) - 1.;
  if (disc > 0. && -b - sqrt(disc) > 0.){
    float t = -b - sqrt(disc); vec3 n = ro + rd*t;
    vec3 f = toEcef(uQ*n);
    vec2 uv = geoUV(atan(f.y, f.x), asin(clamp(f.z, -1., 1.)));
    vec3 base = texture(uBase, uv).rgb, dayc = texture(uDaily, uv).rgb;
    float w = uDailyMix*smoothstep(.035, .10, max(dayc.r, max(dayc.g, dayc.b)));
    vec3 lin = pow(mix(base, dayc, w), vec3(2.2))*1.25;
    float Ra = 1. + uAtm, ce = dot(ro, ro) - Ra*Ra;
    float tEntry = -b - sqrt(max(b*b - ce, 0.));
    float haze = 1. - exp(-(t - max(tEntry, 0.))/uAtm*.055);
    lin = mix(lin, vec3(.14,.38,.95), haze);
    col = pow(lin, vec3(1./2.2));
  } else if (tc > 0. && altc < uAtm*4.){
    float gl = exp(-max(altc, 0.)/(uAtm*.32)) + .35*exp(-max(altc, 0.)/(uAtm*1.4));
    col += vec3(.24,.60,1.)*gl;
  }
  vec2 fp = uHemi.xy + R*vec2(cos(radians(40.)), -sin(radians(40.)));
  col += flare(p, fp, R);
  col = col/(1. + .12*col);
  o = vec4(col, 1.);
}`;

function program(gl, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

function texture(gl, aniso, img, { wrap = true, mips = true } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([4, 12, 30, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (img && mips) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return t;
}

const loadImage = (src, cors) => new Promise((ok, fail) => {
  const im = new Image(); if (cors) im.crossOrigin = 'anonymous';
  im.onload = () => ok(im); im.onerror = fail; im.src = src;
});

// A day's mosaic is usable when most of it has data (the rest is polar night and orbit gaps).
function hasData(img) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 64, 32);
  const px = x.getImageData(0, 0, 64, 32).data; let n = 0;
  for (let i = 0; i < px.length; i += 4) if (Math.max(px[i], px[i + 1], px[i + 2]) > 10) n++;
  return n / (64 * 32) > .5;
}

// ---- small vector algebra (matrices are column-major, as WebGL expects) ----
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const rx = a => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)];
const apply = (M, v) => [0, 1, 2].map(r => M[r] * v[0] + M[3 + r] * v[1] + M[6 + r] * v[2]);
const applyT = (M, v) => [0, 1, 2].map(c => M[c * 3] * v[0] + M[c * 3 + 1] * v[1] + M[c * 3 + 2] * v[2]);
const radec = (ra, dec) => [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
// Rotation taking a1 to b1 exactly and a2 towards b2 (the TRIAD method).
function triad(a1, a2, b1, b2) {
  const t = [norm(a1)]; t.push(norm(cross(t[0], a2))); t.push(cross(t[0], t[1]));
  const s = [norm(b1)]; s.push(norm(cross(s[0], b2))); s.push(cross(s[0], s[1]));
  const M = new Array(9).fill(0);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) M[c * 3 + r] += s[k][r] * t[k][c];
  return M;
}

// ---- astronomy (low-precision formulas from the Astronomical Almanac; ample for display) ----
export function astro(ms) {
  const n = ms / 864e5 + 2440587.5 - 2451545;
  const gmst = (((280.46061837 + 360.98564736629 * n) % 360) + 360) % 360 * DEG;
  const L = (280.460 + .9856474 * n) * DEG, g = (357.528 + .9856003 * n) * DEG;
  const lam = L + (1.915 * Math.sin(g) + .020 * Math.sin(2 * g)) * DEG, eps = (23.439 - 4e-7 * n) * DEG;
  return { gmst, sun: [Math.cos(lam), Math.cos(eps) * Math.sin(lam), Math.sin(eps) * Math.sin(lam)] };
}

// Earth camera: orbit altitude h (Earth radii) chosen so the horizon passes through two screen
// points, its crest (ex, ey) and a point (xs, ys) further left; the lens is shifted so the crest
// sits at x = ex.
function earthCamera(W, H, ex, ey, xs, ys) {
  const F = Math.max(W, H) / 2 / Math.tan(19 * DEG);
  const build = h => {
    const dip = Math.acos(1 / (1 + h));
    const M = rx(Math.atan((ey - H / 2) / F) - dip);
    const proj = az => {
      const dc = applyT(M, [Math.sin(az) * Math.cos(dip), -Math.sin(dip), -Math.cos(az) * Math.cos(dip)]);
      return dc[2] < 0 ? [ex + F * dc[0] / -dc[2], H / 2 - F * dc[1] / -dc[2]] : null;
    };
    let yAt = null, prev = proj(0);
    for (let az = -0.004; az > -1.5 && prev; az -= 0.004) {
      const cur = proj(az); if (!cur) break;
      if (cur[0] <= xs) { const f = (xs - prev[0]) / (cur[0] - prev[0]); yAt = prev[1] + f * (cur[1] - prev[1]); break; }
      prev = cur;
    }
    return { M, h, yAt: yAt ?? H * 4 };
  };
  let lo = 0.004, hi = 3;
  for (let i = 0; i < 40; i++) { const mid = Math.sqrt(lo * hi); if (build(mid).yAt < ys) lo = mid; else hi = mid; }
  return { ...build(Math.sqrt(lo * hi)), F, cx: ex };
}

// Orientation of the camera among the stars (world -> equatorial): Andromeda appears at the
// galaxy spot, and the point below the camera lies 12 degrees south of the equator, so the
// Milky Way arches across the open sky and the ground below is the tropics.
function skyOrientation(cam, W, H, gx, gy) {
  const a1 = norm(apply(cam.M, [gx - cam.cx, H / 2 - gy, -cam.F]));
  const up = [0, 1, 0], m = radec(M31.ra, M31.dec), zd = -12 * DEG;
  const cosT = dot(a1, up);
  const cosD = Math.max(-1, Math.min(1, (cosT - Math.sin(zd) * Math.sin(M31.dec)) / (Math.cos(zd) * Math.cos(M31.dec))));
  return triad(a1, up, m, radec(M31.ra + Math.acos(cosD), zd));
}

export function layout(W, H, menu) {
  const wide = W / H >= 1.15;
  let L;
  if (wide) {
    const hr = Math.min(.18 * W, .33 * H);
    const hy = Math.max(.12 * H, 64) + hr;
    // As wide as the space under the globe allows, inside the window's right edge.
    const lw = Math.min(2.4 * hr, .5 * W - 24);
    L = { hx: .75 * W, hy, hr, lw, lx: .75 * W, ly: hy + .02 * hr + lw * .0853,
      // a short window's menu column fills the left side, so the galaxy moves between it and the globe
      gx: (H < 480 ? .42 : .24) * W, gy: .2 * H, ex: .93 * W, ey: .75 * H, xs: .16 * W, ys: H };
  } else {
    const top = menu + 12;
    const hr = Math.min(.40 * W, .21 * H);
    const hy = top + .12 * H + hr;
    const lw = Math.min(.9 * W, 640);
    L = { hx: .60 * W, hy, hr, lw, lx: .5 * W, ly: hy + .08 * hr + lw * .0853,
      gx: .26 * W, gy: top + .07 * H, ex: .74 * W, ey: H - Math.min(.22 * H, .55 * W), xs: 0 };
    L.ys = L.ey + .10 * H;
  }
  return L;
}

// Directions (RA, Dec in degrees) of the frame's edges, for checking the star-map crop.
export function skyEdges(W, H, menu) {
  const L = layout(W, H, menu), cam = earthCamera(W, H, L.ex, L.ey, L.xs, L.ys), Q = skyOrientation(cam, W, H, L.gx, L.gy);
  const out = [];
  for (let i = 0; i <= 20; i++) for (const [x, y] of [[i * W / 20, 0], [i * W / 20, H], [0, i * H / 20], [W, i * H / 20]]) {
    const d = apply(Q, norm(apply(cam.M, [x - cam.cx, H / 2 - y, -cam.F])));
    out.push([((Math.atan2(d[1], d[0]) / DEG) + 360) % 360, Math.asin(d[2]) / DEG]);
  }
  return out;
}

export function initGazetteSky(frame, canvas, { onDate } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  let sky, scene;
  try { sky = program(gl, SKY); scene = program(gl, SCENE); } catch (e) { console.warn(e); return null; }
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const blank = () => texture(gl, aniso);
  const tex = { base: blank(), daily: blank(), land: blank(), night: blank(), stars: blank(), m31: blank(), sky: null };
  let fbo = null, W = 0, H = 0, px = 1, L = null, cam = null, Q = null, dailyMix = 0, dailyTarget = 0;
  let playing = false, raf = 0, lastDraw = 0, frozenAt = Date.now();
  const big = Math.max(screen.width, screen.height) * Math.min(devicePixelRatio, 2) > 2200;
  const v = 'sky3';
  const load = (src, key, opts, then) => loadImage(src).then(im => { tex[key] = texture(gl, aniso, im, opts); then?.(); draw(); });
  load(`media/gazette/earth-base-${big ? 4096 : 2048}.jpg?v=${v}`, 'base');
  load(`media/gazette/land-mask.png?v=${v}`, 'land', { mips: false });
  load(`media/gazette/night-lights-2048.jpg?v=${v}`, 'night', { mips: false });
  load(`media/gazette/sky-stars-${big ? 'hi' : 'lo'}.jpg?v=${v}`, 'stars', { wrap: false }, () => renderSky());
  load(`media/gazette/andromeda-galex.jpg?v=${v}`, 'm31', { wrap: false }, () => renderSky());
  (async () => {
    const size = big ? 'WIDTH=4096&HEIGHT=2048' : 'WIDTH=2048&HEIGHT=1024';
    for (let back = 1; back <= 4; back++) {
      const day = new Date(Date.now() - back * 864e5).toISOString().slice(0, 10);
      try {
        const im = await loadImage(`${GIBS}&${size}&TIME=${day}`, true);
        if (!hasData(im)) continue;
        tex.daily = texture(gl, aniso, im); dailyTarget = 1; onDate?.(day); if (!playing) { dailyMix = 1; draw(); }
        return;
      } catch { /* try the day before */ }
    }
  })();

  function renderSky() {
    if (!L || !fbo) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(sky.p); const u = sky.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.stars); gl.uniform1i(u.uStars, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.m31); gl.uniform1i(u.uM31, 1);
    gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uPx, px);
    gl.uniformMatrix3fv(u.uCam, false, cam.M); gl.uniformMatrix3fv(u.uQ, false, Q);
    gl.uniform1f(u.uCx, cam.cx); gl.uniform1f(u.uF, cam.F);
    gl.uniform4f(u.uBox, ...SKY_BOX);
    const c = radec(M31.ra, M31.dec), n = norm([-Math.sin(M31.dec) * Math.cos(M31.ra), -Math.sin(M31.dec) * Math.sin(M31.ra), Math.cos(M31.dec)]);
    gl.uniform3f(u.uMc, ...c); gl.uniform3f(u.uMn, ...n); gl.uniform3f(u.uMe, -Math.sin(M31.ra), Math.cos(M31.ra), 0);
    gl.uniform4f(u.uMimg, M31_IMG.cx, M31_IMG.cy, M31_IMG.scale, 1.0);
    gl.uniform4f(u.uMax, ...M31_IMG.north, ...M31_IMG.east);
    gl.uniform2f(u.uMsize, M31_IMG.w, M31_IMG.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function resize() {
    const r = frame.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    px = Math.min(devicePixelRatio || 1, 1.5);
    if (W * H * px * px > 3.0e6) px = Math.sqrt(3.0e6 / (W * H));
    canvas.width = Math.round(W * px); canvas.height = Math.round(H * px);
    const menu = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gazette-category-h')) || 48;
    L = layout(W, H, menu);
    cam = earthCamera(W, H, L.ex, L.ey, L.xs, L.ys);
    Q = skyOrientation(cam, W, H, L.gx, L.gy);
    canvas.layout = L;
    // Keep 75% of the previous halfway rise: 37.5% from centre toward the apex.
    document.documentElement.style.setProperty('--gazette-title-y', `${H * .5 + (L.hy - L.hr - H * .5) * .375}px`);
    frame.style.setProperty('--lx', `${L.lx}px`); frame.style.setProperty('--ly', `${L.ly}px`);
    frame.style.setProperty('--lw', `${L.lw}px`);
    if (tex.sky) gl.deleteTexture(tex.sky); if (fbo) gl.deleteFramebuffer(fbo);
    tex.sky = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.sky);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.sky, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    renderSky();
    draw();
  }

  function draw() {
    if (!L || !tex.sky) return;
    const now = playing ? Date.now() : frozenAt;
    const { gmst, sun } = astro(now);
    const u = scene.u;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(scene.p);
    [['uSky', tex.sky], ['uBase', tex.base], ['uDaily', tex.daily], ['uLand', tex.land], ['uNight', tex.night]].forEach(([k, tx], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); gl.uniform1i(u[k], i);
    });
    gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uPx, px);
    gl.uniform1f(u.uDailyMix, dailyMix); gl.uniform1f(u.uGmst, gmst);
    gl.uniformMatrix3fv(u.uCam, false, cam.M); gl.uniformMatrix3fv(u.uQ, false, Q);
    gl.uniform1f(u.uCx, cam.cx); gl.uniform1f(u.uF, cam.F); gl.uniform1f(u.uAlt, cam.h); gl.uniform1f(u.uAtm, .018);
    gl.uniform3f(u.uHemi, L.hx, L.hy, L.hr);
    // the globe is seen from the night side, with the Sun just behind its rim, up and to the right
    const g = 6 * DEG, sView = [Math.cos(40 * DEG) * Math.cos(g), Math.sin(40 * DEG) * Math.cos(g), -Math.sin(g)];
    gl.uniformMatrix3fv(u.uGlobe, false, triad(sView, [0, 1, 0], sun, [0, 0, 1]));
    gl.uniform3f(u.uSunE, ...sun);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - lastDraw < 100) return; // the Earth turns slowly: ten frames a second is smooth
    lastDraw = t;
    if (dailyMix < dailyTarget) dailyMix = Math.min(dailyTarget, dailyMix + .08);
    draw();
  }

  new ResizeObserver(resize).observe(frame);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); frame.parentElement.classList.add('gazette-hero--still'); });

  return {
    get playing() { return playing; },
    play() { if (playing) return; playing = true; raf = requestAnimationFrame(loop); },
    pause() { if (!playing) return; frozenAt = Date.now(); playing = false; cancelAnimationFrame(raf); dailyMix = dailyTarget; draw(); },
  };
}
