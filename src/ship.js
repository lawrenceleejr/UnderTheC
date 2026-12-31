// Your ship from outside, as a field of distances for the ray tracer in space.js. x is up, y forwards, z to its left;
// it is about 1.7 long. Only drawn when one sees oneself fall into a hole, stretched by the hole.
export const SHIP = /* glsl */ `
float limb(vec3 p, vec3 a, vec3 b, float r) { vec3 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)) - r; }
float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
vec3 aboard(vec3 p) { return vec3(p.x * 0.85 + p.z * 0.527, -p.y, p.z * 0.85 - p.x * 0.527); } // turned a little, so that one sees its roof
float hull(vec3 s) {
  float w = 0.35 - 0.13 * smoothstep(0.10, 0.95, s.y) - 0.03 * smoothstep(-0.45, -0.90, s.y), z = abs(s.z);
  float d = smax(z + 0.26 * max(s.x + 0.06, 0.0), z + 0.70 * max(-0.06 - s.x, 0.0), 0.02) - w; // the walls lean in above and below a belt
  d = smax(d, s.x - 0.235, 0.07);
  d = smax(d, -0.205 - s.x, 0.04);
  d = smax(d, dot(s, vec3(0.80, 0.60, 0.0)) - 0.355, 0.035); // the windshield
  d = smax(d, dot(s, vec3(-0.62, 0.785, 0.0)) - 0.725, 0.07); // the chin
  d = smax(d, s.y - 0.84, 0.06);
  d = smax(d, dot(s, vec3(0.20, -0.98, 0.0)) - 0.76, 0.03); // the stern
  return 0.88 * d;
}
/** How far the ship is, and which part of it: 0 hull, 1 engine, 2 trim. */
vec2 craft(vec3 s) {
  vec3 a = vec3(s.xy, abs(s.z)); vec2 d = vec2(hull(s), 0.0);
  // Engines at the ends of short swept wings.
  vec3 e = a - vec3(-0.255, 0.0, 0.485); float r = length(e.xz);
  float cone = 0.082 - 0.030 * smoothstep(-0.45, -0.88, s.y) + 0.007 * smoothstep(0.012, 0.004, abs(s.y - 0.36)) + 0.005 * smoothstep(0.030, 0.022, abs(s.y + 0.42));
  float engine = 0.85 * smax(r - cone, max(s.y - 0.43, -0.86 - s.y), 0.03);
  engine = min(engine, length(vec3(e.x, (s.y - 0.41) * 0.8, e.z)) - 0.070);
  vec3 g = a - vec3(-0.20 - 0.14 * (a.z - 0.30), -0.18 - 0.5 * (a.z - 0.30), 0.38);
  float wing = 0.8 * box(g, vec3(0.018, 0.24, 0.13), 0.012);
  if (engine < d.x) d = vec2(engine, 1.0);
  if (wing < d.x) d = vec2(wing, 2.0);
  // On the roof a spine, two intakes and a dome; under it the skids; at the stern the exhausts.
  float trim = box(s - vec3(0.232, -0.40, 0.0), vec3(0.028, 0.30, 0.075), 0.02);
  trim = min(trim, box(a - vec3(0.225, -0.46, 0.165), vec3(0.030, 0.13, 0.035), 0.012));
  trim = min(trim, length(s - vec3(0.222, 0.055, 0.0)) - 0.042);
  trim = min(trim, limb(a, vec3(-0.245, -0.50, 0.17), vec3(-0.245, 0.42, 0.15), 0.014));
  trim = min(trim, box(a - vec3(0.02, -0.80, 0.13), vec3(0.055, 0.035, 0.085), 0.015));
  return trim < d.x ? vec2(trim, 2.0) : d;
}
float man(vec3 p) { return craft(aboard(p)).x; }
/** How much of a pixel, px wide, is covered by a line of half width w, d away from its middle; and by what lies below d = 0. */
float seam(float d, float w, float px) { return clamp((w - d) / px + 0.5, 0.0, 1.0) - clamp((-w - d) / px + 0.5, 0.0, 1.0); }
float below(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
/** In the light of the sun, the stars and its own lamps. o: from the hole. Its light gets redder and dimmer the deeper
 *  it is; it would be too dark to see, so only half of that is shown. */
vec3 suit(vec3 o, vec3 v, float D, float px) {
  vec3 s = aboard(onBody(o)); vec2 id = craft(s); float e = 0.0010 * length(o), d = id.x;
  vec3 n = normalize(vec3(man(onBody(o + vec3(e, 0, 0))) - d, man(onBody(o + vec3(0, e, 0))) - d, man(onBody(o + vec3(0, 0, e))) - d));
  // Light and view in the ship's own frame, for shadows from its parts.
  vec3 ns = normalize(vec3(craft(s + vec3(0.002, 0, 0)).x - d, craft(s + vec3(0, 0.002, 0)).x - d, craft(s + vec3(0, 0, 0.002)).x - d));
  vec3 out_ = uManOut.xyz, left = uManOn.xyz, side = cross(out_, left), l = aboard(vec3(dot(uSun, side), dot(uSun, out_), dot(uSun, left)));
  float lit = 1.0, near = 0.012; for (int i = 0; i < 14; i++) { float q = craft(s + ns * 0.004 + l * near).x; lit = min(lit, 9.0 * q / near); near += clamp(q, 0.015, 0.12); if (lit < 0.01) break; }
  lit = clamp(lit, 0.0, 1.0);
  float open = clamp(0.35 + craft(s + ns * 0.03).x / 0.03 * 0.30 + craft(s + ns * 0.10).x / 0.10 * 0.35, 0.0, 1.0);
  vec3 c, glow = vec3(0.0); float gloss = 0.35, glass = 0.0;
  if (id.y < 0.5) {
    vec2 at = abs(ns.z) > 0.6 ? vec2(s.y, s.x) : abs(ns.x) > 0.5 ? vec2(s.y, s.z + 3.0) : vec2(s.x + 5.0, s.z);
    vec2 cell = at / vec2(0.21, 0.115); cell.x += 0.5 * mod(floor(cell.y), 2.0);
    vec2 edge = (0.5 - abs(fract(cell) - 0.5)) * vec2(0.21, 0.115);
    c = vec3(0.60, 0.62, 0.64) * (0.90 + 0.16 * hash(vec3(floor(cell), 1.0))) * (0.92 + 0.16 * textureLod(uGrain, at * 1.7, 1.0).r);
    c *= 1.0 - 0.45 * seam(min(edge.x, edge.y), 0.0028, px);
    float slope = dot(s, vec3(0.80, 0.60, 0.0)) - 0.355, up = s.x * 0.6 - s.y * 0.8;
    if (slope > -0.03 && ns.y > 0.3 && ns.x > 0.3) { // four panes in a dark frame
      vec2 w = vec2(abs(s.z), s.x - 0.055); float frame = below(max(w.x - 0.205, abs(w.y) - 0.118), px);
      glass = below(max(w.x - 0.191, abs(w.y) - 0.103), px) * (1.0 - seam(abs(w.x - 0.098), 0.0065, px)) * (1.0 - seam(w.x, 0.0065, px));
      c = mix(c, vec3(0.05), frame);
    } else if (abs(ns.z) > 0.6) {
      float belt = seam(abs(s.x + 0.055), 0.018, px), thin = seam(abs(s.x + 0.090), 0.0065, px);
      c = mix(c, vec3(0.62, 0.06, 0.035), max(belt, thin) * step(s.y, 0.70));
      float nth = floor(s.y / 0.135), in_ = (fract(s.y / 0.135) - 0.5) * 0.135; vec2 q = max(abs(vec2(in_, s.x - 0.075)) - vec2(0.030, 0.026), 0.0); float w = length(q) - 0.012;
      if (nth > -4.5 && nth < 1.5 && nth != -3.0) { c = mix(c, vec3(0.05), below(w - 0.010, px)); glass = below(w, px); }
      float door = max(abs(s.y + 0.335) - 0.058, abs(s.x - 0.01) - 0.150); c *= 1.0 - 0.75 * seam(abs(door), 0.004, px);
    }
    if (ns.y < -0.6) c *= 0.75;
  } else if (id.y < 1.5) {
    float r = length(vec2(s.x + 0.255, abs(s.z) - 0.485));
    c = vec3(0.34, 0.36, 0.39) * (0.9 + 0.2 * textureLod(uGrain, s.yz * 2.0, 1.0).r); gloss = 0.22;
    c *= 1.0 - 0.5 * seam(abs(abs(s.y + 0.03) - 0.24), 0.0026, px);
    if (s.y > 0.425) { c = vec3(0.10, 0.02, 0.01); glow = vec3(2.2, 0.34, 0.07) * (0.35 + 0.65 * max(dot(n, -v), 0.0)); gloss = 0.1; }
    else if (abs(s.x + 0.255) < 0.026 && s.y > -0.34 && s.y < 0.28) { float fin = smoothstep(0.25, 0.40, abs(fract(s.y * 26.0) - 0.5)); c *= 0.25; glow = vec3(0.12, 0.62, 1.9) * (0.15 + 0.85 * fin) * smoothstep(0.026, 0.018, abs(s.x + 0.255)); }
    if (s.y < -0.845) glow = vec3(0.3, 0.8, 2.0) * smoothstep(0.045, 0.02, r) * 1.5;
  } else {
    c = vec3(0.23, 0.24, 0.26) * (0.85 + 0.3 * textureLod(uGrain, s.yz * 2.5, 1.0).r);
    if (s.x > 0.2 && s.y < -0.1) c *= 0.55 + 0.45 * smoothstep(0.20, 0.32, abs(fract(s.y * 28.0) - 0.5));
    if (s.y < -0.80) glow = vec3(2.4, 0.85, 0.25) * smoothstep(0.05, 0.02, abs(s.x - 0.02)) * smoothstep(0.08, 0.05, abs(abs(s.z) - 0.13));
  }
  vec3 h = normalize(uSun - v), to = reflect(v, n); float k = max(dot(n, uSun), 0.0) * lit, f = 0.04 + 0.96 * pow(1.0 - max(dot(n, -v), 0.0), 5.0);
  float a2 = pow(gloss, 4.0), nh = max(dot(n, h), 0.0), q = nh * nh * (a2 - 1.0) + 1.0;
  vec3 L = c * (2.6 * k + (0.13 + 0.42 * max(dot(n, -v), 0.0)) * open) + k * min(a2 / (3.14 * q * q), 30.0) * 0.12 + galaxy(to, 1.0, 4.0) * (f + 0.10) * 5.0 * open;
  vec3 room = vec3(1.0, 0.66, 0.32) * (0.55 + 0.35 * textureLod(uGrain, s.yz * 0.8, 2.0).g);
  L = mix(L, room + galaxy(to, 1.0, 2.0) * (0.1 + f) * 6.0 + 2.0 * k * pow(max(dot(to, uSun), 0.0), 90.0), glass) + glow;
  float m = uMass[0], r = length(o), dim = clamp(sqrt(max(1.0 - 4.0 * m / (r * (1.0 + m / r) * (1.0 + m / r)), 0.0)), 0.52, 1.0);
  return shift(L, vec2(0.8, 0.2) * dot(L, LUM), dim * min(D, 1.2)) / (dim * dim) * 0.62;
}`;
