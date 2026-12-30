import { bounds, move } from './markup.js';

// A group behaves as one object for picking, alignment and equal spacing.
export function units(shapes, indices = shapes.keys(), withinGroup = false) {
  const groups = new Map();
  for (const i of indices) {
    const s = shapes[i], key = withinGroup ? i : s.group ?? s;
    const b = bounds(s);
    if (s.tip) {
      b.l = Math.min(b.l, s.tip[0]);
      b.r = Math.max(b.r, s.tip[0]);
      b.t = Math.min(b.t, s.tip[1]);
      b.b = Math.max(b.b, s.tip[1]);
    }
    if (!groups.has(key)) groups.set(key, { ...b, ids: [] });
    const u = groups.get(key);
    u.ids.push(i);
    u.l = Math.min(u.l, b.l);
    u.t = Math.min(u.t, b.t);
    u.r = Math.max(u.r, b.r);
    u.b = Math.max(u.b, b.b);
  }
  return [...groups.values()];
}

export function arrange(shapes, items, command) {
  const [axis, mode] = command.split('-');
  const [a, b] = axis === 'x' ? ['l', 'r'] : ['t', 'b'];
  const span = u => u[b] - u[a];
  const lo = Math.min(...items.map(u => u[a])), hi = Math.max(...items.map(u => u[b]));
  const shift = (u, d) => {
    for (const i of u.ids) shapes[i] = move(shapes[i], axis === 'x' ? d : 0, axis === 'y' ? d : 0);
  };
  if (mode === 'space') {
    if (items.length < 3) return;
    const sorted = [...items].sort((u, v) => u[a] - v[a]);
    const gap = (sorted.at(-1)[b] - lo - sorted.reduce((n, u) => n + span(u), 0)) / (items.length - 1);
    let next = sorted[0][b] + gap;
    for (const u of sorted.slice(1, -1)) {
      shift(u, next - u[a]);
      next += span(u) + gap;
    }
  } else {
    for (const u of items) shift(u, mode === 'start' ? lo - u[a] : mode === 'end' ? hi - u[b] : (lo + hi - u[a] - u[b]) / 2);
  }
}

export function duplicate(source, offset, newId) {
  const ids = new Map();
  return source.map(s => {
    const copy = move(s, offset, offset);
    if (s.group != null) {
      if (!ids.has(s.group)) ids.set(s.group, newId());
      copy.group = ids.get(s.group);
    }
    return copy;
  });
}
