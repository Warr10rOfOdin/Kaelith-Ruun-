// Regression test: every generated world must be completable.
// For N seeds, checks that each progression resource exists and is
// reachable on foot from spawn, and that data references are valid.
// Run: node tests/world-check.js [seeds]
'use strict';
const fs = require('fs');
const path = require('path');

global.document = { createElement: () => ({ getContext: () => ({}) }) };
global.Game = { player: null };
for (const f of ['data', 'art', 'world']) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'game', f + '.js'), 'utf8');
    (0, eval)(src.replace(/^const (\w+) =/gm, 'globalThis.$1 ='));
}

let failures = 0;
const fail = (msg) => { failures++; console.log('FAIL', msg); };

// ── data integrity ──
for (const r of RECIPES) {
    if (!ITEMS[r.out]) fail('recipe output ' + r.out);
    for (const k of Object.keys(r.in)) if (!ITEMS[k]) fail('recipe input ' + k);
    if (!STATION_NAMES[r.at]) fail('recipe station ' + r.at);
}
for (const [k, it] of Object.entries(ITEMS)) {
    if (it.place && !STRUCTURES[it.place]) fail('place target ' + k);
    if (it.crop && !CROPS[it.crop]) fail('crop target ' + k);
}
const sources = new Set();
RECIPES.forEach(r => sources.add(r.out));
Object.values(NODES).forEach(n => (n.drops || []).forEach(d => sources.add(d[0])));
Object.values(CREATURES).forEach(c => c.drops.forEach(d => sources.add(d[0])));
Object.values(CROPS).forEach(c => c.yield.forEach(d => sources.add(d[0])));
for (const k of Object.keys(ITEMS)) if (!sources.has(k)) fail('unobtainable item ' + k);
for (const o of OBJECTIVES) if (o.seek && !NODES[o.seek]) fail('objective seeks unknown node ' + o.seek);

// ── world reachability ──
const NEED = ['twigs', 'pebbles', 'grass_tuft', 'tree', 'boulder', 'copper_vein', 'coal_seam', 'clay_pit', 'iron_vein', 'crystal_node'];
const seeds = parseInt(process.argv[2] || '25', 10);
for (let s = 1; s <= seeds; s++) {
    World.generate(s * 7919);
    const W = World.W, dist = new Int32Array(W * World.H).fill(-1);
    const start = World.idx(World.spawn.x, World.spawn.y);
    if (World.blocked(World.spawn.x, World.spawn.y)) fail(`seed ${s}: spawn blocked`);
    const q = [start]; dist[start] = 0;
    for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % W, y = (i / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (!World.inBounds(x + dx, y + dy)) continue;
            const j = World.idx(x + dx, y + dy);
            if (dist[j] >= 0 || !TILE_INFO[World.tiles[j]].walk) continue;
            dist[j] = dist[i] + 1; q.push(j);
        }
    }
    for (const key of NEED) {
        const ok = (World.nodeLists[key] || []).some(i => {
            const x = i % W, y = (i / W) | 0;
            return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
                World.inBounds(x + dx, y + dy) && dist[World.idx(x + dx, y + dy)] >= 0);
        });
        if (!ok) fail(`seed ${s}: no reachable ${key}`);
    }
}

console.log(failures ? `${failures} failure(s)` : `OK — data valid, ${seeds} worlds completable`);
process.exit(failures ? 1 : 0);
