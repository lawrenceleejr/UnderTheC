// Runs the game's own shaders in node, as numbers, so that the tests can hold them against exact values without a
// graphics chip. It turns the part of GLSL that they use into JavaScript: a vector becomes an array, a matrix an array
// of columns. Textures are functions that the test gives.
import * as THREE from 'three';

/** What a browser does first: #define, #ifdef. */
function prepare(src, defines) {
  const on = [true], known = new Map(Object.entries(defines).map(([k, v]) => [k, { body: String(v) }])), out = [];
  const expand = (line) => {
    for (let n = 0; n < 8; n++) {
      let did = false;
      line = line.replace(/\b[A-Za-z_]\w*\b(\(([^()]*(?:\([^()]*\))?[^()]*)\))?/g, (all, call, inside) => {
        const name = all.match(/^\w+/)[0], d = known.get(name);
        if (!d) return call ? name + call.replace(/\b[A-Za-z_]\w*\b/g, (w) => { const e = known.get(w); return e && !e.args ? ((did = true), e.body) : w; }) : all;
        did = true;
        if (!d.args) return d.body + (call ?? '');
        const given = inside.split(','); return d.body.replace(/\b\w+\b/g, (w) => { const i = d.args.indexOf(w); return i < 0 ? w : given[i].trim(); });
      });
      if (!did) break;
    }
    return line;
  };
  for (const line of src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '').split('\n')) {
    const m = line.match(/^\s*#\s*(\w+)\s*(.*)/);
    if (!m) { if (on.every(Boolean)) out.push(known.size ? expand(line) : line); continue; }
    const [, word, rest] = m;
    if (word === 'ifdef') on.push(known.has(rest.trim())); else if (word === 'ifndef') on.push(!known.has(rest.trim()));
    else if (word === 'if') on.push(!!new Function(`return ${rest.replace(/defined\((\w+)\)/g, (_, k) => known.has(k))}`)());
    else if (word === 'else') on.push(!on.pop()); else if (word === 'endif') on.pop();
    else if (word === 'define' && on.every(Boolean)) { const [, name, args, body] = rest.match(/^(\w+)(\([^)]*\))?\s*(.*)$/); known.set(name, { args: args?.slice(1, -1).split(',').map((a) => a.trim()), body }); }
  }
  return out.join('\n');
}

const isMat = (a) => Array.isArray(a) && Array.isArray(a[0]);
const each = (f) => function on(...a) { const v = a.find(Array.isArray); return v ? v.map((_, i) => on(...a.map((x) => (Array.isArray(x) ? x[i] : x)))) : f(...a); };
const copy = (a) => (Array.isArray(a) ? a.map(copy) : a);
const dot = (a, b) => (Array.isArray(a) ? a.reduce((s, x, i) => s + x * b[i], 0) : a * b);
const length = (a) => Math.sqrt(dot(a, a)), transpose = (m) => m[0].map((_, i) => m.map((c) => c[i]));
const times = each((a, b) => a * b), clamp = each((x, a, b) => Math.min(Math.max(x, a), b));
const op = {
  '+': each((a, b) => a + b), '-': each((a, b) => a - b), '/': each((a, b) => a / b), int: each((a, b) => Math.trunc(a / b)), rest: each((a, b) => a % b),
  '*': (a, b) => (isMat(a) ? (isMat(b) ? b.map((c) => op['*'](a, c)) : a[0].map((_, i) => a.reduce((s, c, j) => s + c[i] * b[j], 0))) : isMat(b) && Array.isArray(a) ? b.map((c) => dot(a, c)) : times(a, b)),
};
const LETTERS = { x: 0, y: 1, z: 2, w: 3, r: 0, g: 1, b: 2, a: 3, s: 0, t: 1, p: 2, q: 3 };
const pick = (v, s) => (s.length === 1 ? v[LETTERS[s]] : [...s].map((c) => v[LETTERS[c]]));
const write = (v, s, x) => { [...s].forEach((c, i) => { v[LETTERS[c]] = s.length === 1 ? x : x[i]; }); return v; };
const vec = (n, whole) => (...a) => { let v = a.flat(2); if (v.length === 1) v = Array(n).fill(v[0]); v = v.slice(0, n).map(Number); return whole ? v.map(Math.trunc) : v; };
const mat = (n) => (...a) => { if (a.length === 1 && isMat(a[0])) return a[0].slice(0, n).map((c) => c.slice(0, n)); const v = a.flat(2); return Array.from({ length: n }, (_, i) => (v.length === 1 ? Array.from({ length: n }, (_, j) => (i === j ? v[0] : 0)) : v.slice(i * n, i * n + n))); };
const BUILT = {
  vec2: vec(2), vec3: vec(3), vec4: vec(4), ivec2: vec(2, true), ivec3: vec(3, true), uvec2: vec(2, true), uvec3: vec(3, true), uvec4: vec(4, true), mat2: mat(2), mat3: mat(3), mat4: mat(4), float: Number, int: (x) => Math.trunc(Number(x)), uint: (x) => Math.trunc(Number(x)) >>> 0, bool: Boolean,
  ...Object.fromEntries(['sin', 'cos', 'tan', 'asin', 'acos', 'sinh', 'asinh', 'exp', 'log', 'log2', 'sqrt', 'abs', 'floor', 'ceil', 'sign', 'pow', 'min', 'max'].map((k) => [k, each(Math[k])])),
  atan: each((y, x) => (x === undefined ? Math.atan(y) : Math.atan2(y, x))), exp2: each((x) => 2 ** x), inversesqrt: each((x) => 1 / Math.sqrt(x)), fract: each((x) => x - Math.floor(x)), mod: each((a, b) => a - b * Math.floor(a / b)),
  clamp, mix: each((a, b, k) => a * (1 - k) + b * k), step: each((e, x) => (x < e ? 0 : 1)), smoothstep: each((a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }),
  dot, length, distance: (a, b) => length(op['-'](a, b)), normalize: (a) => times(a, 1 / length(a)), cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  reflect: (i, n) => op['-'](i, times(n, 2 * dot(n, i))), transpose, fwidth: (x) => times(x, 0), dFdx: (x) => times(x, 0), dFdy: (x) => times(x, 0),
};
const TYPES = new Set(['void', 'float', 'int', 'uint', 'bool', 'vec2', 'vec3', 'vec4', 'ivec2', 'ivec3', 'ivec4', 'uvec2', 'uvec3', 'uvec4', 'mat2', 'mat3', 'mat4', 'sampler2D', 'sampler2DShadow', 'sampler3D']);
const ZERO = { float: '0', int: '0', uint: '0', uvec4: '[0,0,0,0]', bool: 'false', vec2: '[0,0]', vec3: '[0,0,0]', vec4: '[0,0,0,0]', ivec2: '[0,0]', ivec3: '[0,0,0]', mat3: '[[1,0,0],[0,1,0],[0,0,1]]', mat4: '[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]]' };
const SKIP = new Set(['const', 'highp', 'mediump', 'lowp', 'flat', 'uniform', 'varying', 'attribute', 'in']);

function translate(src) {
  const tokens = src.match(/\d+u\b|\d+\.\d*(?:e[-+]?\d+)?|\.\d+(?:e[-+]?\d+)?|\d+(?:e[-+]?\d+)?|[A-Za-z_]\w*|[-+*/<>=!&|]=|&&|\|\||\+\+|--|>>|<<|[^\s\w]/g);
  let at = 0;
  const peek = (k = 0) => tokens[at + k], next = () => tokens[at++], is = (t) => (peek() === t ? (at++, true) : false), want = (t) => { const g = next(); if (g !== t) throw new Error(`${t} expected, not ${g}, in: ${tokens.slice(at - 12, at + 6).join(' ')}`); };
  const functions = new Map(), scopes = [new Map()], globals = [], J = (name) => `$${name}`;
  const look = (name) => { for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].has(name)) return scopes[i].get(name); return undefined; };
  const E = (js, type = '?', set = null) => ({ js, type, set }); // set: how to write to it
  const kind = (a, b) => (a.type === 'int' && b.type === 'int' ? 'int' : '?');

  const primary = () => {
    const t = next();
    if (t === '(') { const e = expression(); want(')'); return E(`(${e.js})`, e.type); }
    if (/^[\d.]/.test(t)) return E(String(parseFloat(t)), /^\d+u?$/.test(t) ? 'int' : '?');
    if (t === 'true' || t === 'false') return E(t, 'bool');
    if (peek() !== '(') return E(J(t), look(t) ?? '?', (v) => `${J(t)} = ${v}`);
    at++; const args = []; while (!is(')')) { args.push(assignment()); is(','); }
    const f = functions.get(`${t}/${args.length}`);
    if (f) return E(`${J(t)}_${args.length}(${args.map((a, i) => (f.out[i] ? `{ get: () => ${a.js}, set: (_v) => { ${a.set('_v')}; } }` : `copy(${a.js})`)).join(', ')})`, f.type);
    return E(`B.${t}(${args.map((a) => a.js).join(', ')})`, t === 'int' ? 'int' : '?');
  };
  const postfix = () => {
    let e = primary();
    for (;;) {
      if (is('.')) { const s = next(), o = e; e = E(`pick(${o.js}, '${s}')`, '?', (v) => o.set(`write(copy(${o.js}), '${s}', ${v})`)); }
      else if (is('[')) { const i = expression(), o = e; want(']'); e = E(`${o.js}[${i.js}]`, o.type, (v) => `${o.js}[${i.js}] = ${v}`); }
      else if (peek() === '++' || peek() === '--') { const s = next(); e = E(`(${e.set(`${e.js} ${s[0]} 1`)})`, e.type); }
      else return e;
    }
  };
  const unary = () => { if (is('-')) { const e = unary(); return E(`neg(${e.js})`, e.type); } if (is('!')) return E(`!${unary().js}`, 'bool'); if (is('+')) return unary(); return postfix(); };
  const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
  const binary = (n) => {
    if (n === LEVELS.length) return unary();
    let a = binary(n + 1);
    while (LEVELS[n].includes(peek())) { const s = next(), b = binary(n + 1); a = s === '%' ? E(`op.rest(${a.js}, ${b.js})`, 'int') : '+-*/'.includes(s) ? E(s === '/' && kind(a, b) === 'int' ? `op.int(${a.js}, ${b.js})` : `op['${s}'](${a.js}, ${b.js})`, kind(a, b)) : E(`(${a.js} ${s === '==' ? '===' : s === '!=' ? '!==' : s} ${b.js})`, '<>&&||==!='.includes(s) && s !== '&' && s !== '|' && s !== '<<' && s !== '>>' ? 'bool' : 'int'); }
    return a;
  };
  const ternary = () => { const c = binary(0); if (!is('?')) return c; const a = assignment(); want(':'); const b = assignment(); return E(`(${c.js} ? ${a.js} : ${b.js})`, kind(a, b)); };
  const assignment = () => {
    const a = ternary(), t = peek();
    if (t === '=') { at++; const b = assignment(); return E(`(${a.set(`copy(${b.js})`)})`, a.type); }
    if (['+=', '-=', '*=', '/='].includes(t)) { at++; const b = assignment(); return E(`(${a.set(`op['${t[0]}'](${a.js}, ${b.js})`)})`, a.type); }
    return a;
  };
  const expression = () => { let e = assignment(); while (is(',')) { const b = assignment(); e = E(`(${e.js}, ${b.js})`, b.type); } return e; };

  const declared = (type, word) => {
    const parts = [];
    do {
      const name = next(); let js = ZERO[type] ?? 'null';
      if (is('[')) { const n = expression(); want(']'); js = `Array.from({ length: ${n.js} }, () => (${js}))`; }
      scopes.at(-1).set(name, type); if (is('=')) js = `copy(${assignment().js})`;
      if (scopes.length === 1) globals.push(name);
      parts.push(`${J(name)} = ${js}`);
    } while (is(','));
    return `${word} ${parts.join(', ')}`;
  };
  const isType = () => { let k = 0; while (SKIP.has(peek(k))) k++; return TYPES.has(peek(k)) && peek(k + 1) !== '('; };
  const statement = () => {
    if (is('{')) { scopes.push(new Map()); let s = '{'; while (!is('}')) s += statement(); scopes.pop(); return `${s}}`; }
    if (is(';')) return ';';
    if (is('if')) { want('('); const c = expression(); want(')'); const a = statement(); return `if (${c.js}) {${a}}${is('else') ? ` else {${statement()}}` : ''}\n`; }
    if (is('while')) { want('('); const c = expression(); want(')'); return `while (${c.js}) {${statement()}}`; }
    if (is('for')) {
      want('('); scopes.push(new Map()); const a = peek() === ';' ? '' : isType() ? (skip(), declared(next(), 'let')) : expression().js; want(';');
      const c = peek() === ';' ? '' : expression().js; want(';'); const s = peek() === ')' ? '' : expression().js; want(')');
      const b = statement(); scopes.pop(); return `{ ${a}; for (; ${c}; ${s}) {${b}} }\n`;
    }
    if (is('return')) { if (is(';')) return 'return;'; const e = expression(); want(';'); return `return copy(${e.js});`; }
    for (const w of ['break', 'continue']) if (is(w)) { want(';'); return `${w};`; }
    if (is('discard')) { want(';'); return 'throw new Error("discard");'; }
    const js = isType() ? (skip(), declared(next(), 'let')) : expression().js; want(';'); return `${js};\n`;
  };
  const skip = () => { while (SKIP.has(peek())) at++; };

  let js = '';
  while (at < tokens.length) {
    if (is(';')) continue;
    if (is('precision')) { while (next() !== ';'); continue; }
    if (is('layout')) { while (next() !== ')'); is('out'); continue; }
    skip(); const type = next(); if (!TYPES.has(type)) throw new Error(`a type expected, not ${type}: ${tokens.slice(at - 9, at + 5).join(' ')}`);
    if (peek(1) !== '(') { js += `${declared(type, 'let')};\n`; want(';'); continue; }
    const name = next(), args = [], out = []; next(); scopes.push(new Map());
    while (!is(')')) { let o = false; while (SKIP.has(peek()) || peek() === 'out' || peek() === 'inout') o = ['out', 'inout'].includes(next()) || o; const t = next(); if (t === 'void') continue; const n = next(); if (is('[')) { expression(); want(']'); } scopes.at(-1).set(n, t); args.push(n); out.push(o); is(','); }
    functions.set(`${name}/${args.length}`, { type, out });
    const change = args.filter((_, i) => out[i]), body = statement(); scopes.pop();
    js += `function ${J(name)}_${args.length}(${args.map((a, i) => (out[i] ? `_${a}` : J(a))).join(', ')}) { ${change.map((a) => `let ${J(a)} = copy(_${a}.get());`).join(' ')} try ${body} finally { ${change.map((a) => `_${a}.set(${J(a)});`).join(' ')} } }\n`;
  }
  const calls = [...functions].map(([k, f]) => { const [name, n] = k.split('/'); return `${JSON.stringify(k)}: (...a) => { const out = ${JSON.stringify(f.out)}, v = a.slice(); const r = ${J(name)}_${n}(...a.map((x, i) => (out[i] ? { get: () => v[i], set: (q) => { v[i] = q; } } : x))); return out.some(Boolean) ? [r, ...v.filter((_, i) => out[i])] : r; }`; });
  return `${js}\nreturn { calls: { ${calls.join(',\n')} }, set(o) { ${globals.map((g) => `if (${JSON.stringify(g)} in o) ${J(g)} = o[${JSON.stringify(g)}];`).join(' ')} }, get(k) { switch (k) { ${globals.map((g) => `case ${JSON.stringify(g)}: return ${J(g)};`).join(' ')} } } };`;
}

const plain = (v) => (v?.isMatrix3 ? [0, 3, 6].map((i) => v.elements.slice(i, i + 3)) : v?.isMatrix4 ? [0, 4, 8, 12].map((i) => v.elements.slice(i, i + 4)) : v?.toArray && !ArrayBuffer.isView(v) ? v.toArray() : ArrayBuffer.isView(v) || Array.isArray(v) ? [...v].map(plain) : v);

/** A shader as an object: call('name', …) gives what the function gives, or [that, the out parameters …]. `with_`: functions that
 *  take the place of those of GLSL, like texture(). set({ name: value }) also takes what three.js has for uniforms. */
export function shader(source, { defines = {}, with_ = {} } = {}) {
  const text = prepare(source, defines), before = 'uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform vec3 cameraPosition; attribute vec3 position, normal; attribute vec2 uv; vec4 gl_Position, gl_FragColor, gl_FragCoord; float gl_PointSize; bool gl_FrontFacing; vec2 gl_PointCoord;\n';
  const made = new Function('B', 'op', 'copy', 'pick', 'write', 'neg', translate(before + text))({ ...BUILT, texture: () => [0, 0, 0, 0], texture2D: () => [0, 0, 0, 0], textureLod: () => [0, 0, 0, 0], texelFetch: () => [0, 0, 0, 0], textureSize: () => [1, 1], ...with_ }, op, copy, pick, write, (a) => op['*'](a, -1));
  return {
    set(o) { made.set(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, plain(v)]))); return this; },
    take(uniforms) { return this.set(Object.fromEntries(Object.entries(uniforms).filter(([, u]) => u.value !== null && !u.value?.isTexture).map(([k, u]) => [k, u.value]))); },
    get: made.get, call: (name, ...a) => made.calls[`${name}/${a.length}`](...a),
  };
}
export { THREE };
