// ============================================================
// KAELITH RUUN — WORLD
// Seeded island generation, biomes, resource nodes, structures,
// farmland, and everything the save needs to remember.
// ============================================================
'use strict';

const World = {
    seed: 1,
    W: WORLD_W, H: WORLD_H,
    tiles: null,       // Uint8Array current ground
    nodes: null,       // Uint8Array current node id (0 = none)
    origNodes: null,   // Uint8Array as generated (for respawn)
    nodeHp: new Map(), // idx -> remaining hp
    deltas: new Map(), // idx -> { t: nodeId|0, until: day }
    structures: new Map(), // idx -> { type, ...data }
    floors: new Set(),
    crops: new Map(),  // idx -> { crop, stage, prog }
    wet: new Set(),    // watered soil idx
    tilled: new Set(),
    explored: null,
    spawn: { x: 96, y: 96 },
    nodeLists: {},     // nodeKey -> [idx] for objective compass
    chunkCache: new Map(),
    CHUNK: 16,

    idx(x, y) { return y * this.W + x; },
    inBounds(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H; },

    // ── noise ──
    hash(x, y, s) {
        let h = (x * 374761393 + y * 668265263 + (s || this.seed) * 2147483647) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    },
    valueNoise(x, y, s) {
        const xi = Math.floor(x), yi = Math.floor(y);
        const xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        const a = this.hash(xi, yi, s), b = this.hash(xi + 1, yi, s);
        const c = this.hash(xi, yi + 1, s), d = this.hash(xi + 1, yi + 1, s);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    },
    fbm(x, y, s, oct) {
        let sum = 0, amp = 1, f = 1, norm = 0;
        for (let i = 0; i < (oct || 4); i++) {
            sum += this.valueNoise(x * f, y * f, s + i * 101) * amp;
            norm += amp; amp *= 0.5; f *= 2;
        }
        return sum / norm;
    },

    // ── generation ──
    generate(seed) {
        this.seed = seed;
        const W = this.W, H = this.H, N = W * H;
        this.tiles = new Uint8Array(N);
        this.nodes = new Uint8Array(N);
        this.explored = new Uint8Array(N);
        this.nodeHp.clear(); this.deltas.clear(); this.structures.clear();
        this.floors.clear(); this.crops.clear(); this.wet.clear(); this.tilled.clear();
        this.chunkCache.clear();

        const cx = W / 2, cy = H / 2;
        this.spawn = { x: Math.floor(cx), y: Math.floor(cy) };
        const rnd = Art.rng(seed * 7919 + 13);

        // terrain
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const dx = (x - cx) / (W / 2), dy = (y - cy) / (H / 2);
                const d = Math.sqrt(dx * dx + dy * dy);
                let e = this.fbm(x / 44, y / 44, seed, 5);
                e = e * 0.9 + 0.32 - d * d * 0.62;
                const m = this.fbm(x / 34 + 50, y / 34 + 50, seed + 17, 4);
                const ashN = this.fbm(x / 22 + 200, y / 22, seed + 31, 3);
                const ash = (x / W - 0.7) * 5 + (ashN - 0.5) * 1.6;

                let t;
                if (e < 0.30) t = T.DEEP;
                else if (e < 0.36) t = T.WATER;
                else if (e < 0.40) t = T.SAND;
                else if (ash > 0.5) t = T.ASH;
                else if (e > 0.68) t = T.STONE;
                else if (m > 0.6 && e < 0.56) t = T.MUD;
                else if (m > 0.47) t = T.FOREST;
                else t = T.GRASS;
                this.tiles[this.idx(x, y)] = t;
            }
        }

        // safe meadow around spawn
        this.paint(this.spawn.x, this.spawn.y, 10, (t, dd) => dd < 7 ? T.GRASS : (t === T.DEEP || t === T.WATER || t === T.STONE || t === T.ASH ? T.GRASS : t));

        // guaranteed regions, connected to spawn by causeways
        const ang1 = rnd() * Math.PI * 2;
        const rocky = this.landPoint(ang1, 24, 30);
        this.paint(rocky.x, rocky.y, 6, () => T.STONE);
        this.causeway(this.spawn, rocky);

        const ang2 = ang1 + Math.PI * (0.6 + rnd() * 0.8);
        const swamp = this.landPoint(ang2, 20, 28);
        this.paint(swamp.x, swamp.y, 6, (t) => T.MUD);
        this.causeway(this.spawn, swamp);

        const ang3 = ang1 + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.4);
        const deep = this.landPoint(ang3, 42, 54);
        this.paint(deep.x, deep.y, 6, () => T.STONE);
        this.causeway(rocky, deep);

        // ashlands anchor (east)
        const ashPt = { x: Math.floor(W * 0.82), y: Math.floor(cy + (rnd() - 0.5) * 30) };
        this.paint(ashPt.x, ashPt.y, 8, () => T.ASH);
        this.causeway(this.spawn, ashPt);

        // scatter nodes by biome
        for (let y = 1; y < H - 1; y++) {
            for (let x = 1; x < W - 1; x++) {
                const i = this.idx(x, y);
                const t = this.tiles[i];
                const table = BIOME_NODES[t];
                if (!table) continue;
                const dd = Math.hypot(x - this.spawn.x, y - this.spawn.y);
                if (dd < 2.5) continue;
                const r = this.hash(x, y, seed + 999);
                let acc = 0;
                for (const [key, chance] of table) {
                    acc += chance;
                    if (r < acc) { this.nodes[i] = NODES[key].id; break; }
                }
            }
        }

        // starter kit around spawn
        const ring = (key, count, rMin, rMax) => {
            let placed = 0, guard = 0;
            while (placed < count && guard++ < 400) {
                const a = rnd() * Math.PI * 2, rr = rMin + rnd() * (rMax - rMin);
                const x = Math.round(this.spawn.x + Math.cos(a) * rr);
                const y = Math.round(this.spawn.y + Math.sin(a) * rr);
                const i = this.idx(x, y);
                if (!this.inBounds(x, y) || this.nodes[i] || !TILE_INFO[this.tiles[i]].walk) continue;
                this.nodes[i] = NODES[key].id;
                placed++;
            }
        };
        ring('twigs', 7, 3, 8);
        ring('pebbles', 7, 3, 9);
        ring('grass_tuft', 8, 3, 9);
        ring('tree', 5, 5, 10);
        ring('berry_bush', 3, 4, 9);
        ring('boulder', 3, 6, 11);
        ring('wild_carrot', 2, 6, 12);

        // guaranteed deposits in the stamped regions
        const deposit = (pt, key, count, rad) => {
            let placed = 0, guard = 0;
            while (placed < count && guard++ < 400) {
                const x = pt.x + Math.round((rnd() - 0.5) * rad * 2);
                const y = pt.y + Math.round((rnd() - 0.5) * rad * 2);
                if (!this.inBounds(x, y)) continue;
                const i = this.idx(x, y);
                if (!TILE_INFO[this.tiles[i]].walk) continue;
                this.nodes[i] = NODES[key].id;
                placed++;
            }
        };
        deposit(rocky, 'copper_vein', 5, 4);
        deposit(rocky, 'coal_seam', 4, 4);
        deposit(rocky, 'boulder', 4, 5);
        deposit(swamp, 'clay_pit', 6, 4);
        deposit(swamp, 'wild_pumpkin', 2, 5);
        deposit(deep, 'iron_vein', 5, 4);
        deposit(deep, 'coal_seam', 3, 4);
        deposit(ashPt, 'crystal_node', 6, 6);
        deposit(ashPt, 'iron_vein', 3, 6);

        // nothing on causeway centre lines blocks the way
        this.origNodes = new Uint8Array(this.nodes);
        this.rebuildNodeLists();
    },

    // pick a land point at an angle between two radii from spawn
    landPoint(ang, rMin, rMax) {
        for (let r = rMin; r <= rMax + 20; r++) {
            const x = Math.round(this.spawn.x + Math.cos(ang) * r);
            const y = Math.round(this.spawn.y + Math.sin(ang) * r);
            if (!this.inBounds(x, y)) break;
            const t = this.tiles[this.idx(x, y)];
            if (r >= rMin && t !== T.DEEP && t !== T.WATER) return { x, y };
        }
        return {
            x: Math.round(this.spawn.x + Math.cos(ang) * rMin),
            y: Math.round(this.spawn.y + Math.sin(ang) * rMin)
        };
    },

    paint(px, py, rad, fn) {
        for (let y = py - rad; y <= py + rad; y++) {
            for (let x = px - rad; x <= px + rad; x++) {
                if (!this.inBounds(x, y)) continue;
                const dd = Math.hypot(x - px, y - py);
                const edge = rad - 1 + this.hash(x, y, this.seed + 5) * 2;
                if (dd > edge) continue;
                const i = this.idx(x, y);
                this.tiles[i] = fn(this.tiles[i], dd);
            }
        }
    },

    // a 3-wide land bridge so every key region is reachable on foot
    causeway(a, b) {
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
        for (let s = 0; s <= steps; s++) {
            const x = Math.round(a.x + (b.x - a.x) * s / steps);
            const y = Math.round(a.y + (b.y - a.y) * s / steps);
            for (let oy = -1; oy <= 1; oy++) {
                for (let ox = -1; ox <= 1; ox++) {
                    if (!this.inBounds(x + ox, y + oy)) continue;
                    const i = this.idx(x + ox, y + oy);
                    if (this.tiles[i] === T.DEEP || this.tiles[i] === T.WATER) this.tiles[i] = T.SAND;
                }
            }
        }
    },

    rebuildNodeLists() {
        this.nodeLists = {};
        for (let i = 0; i < this.nodes.length; i++) {
            const id = this.origNodes[i];
            if (!id) continue;
            const key = NODE_BY_ID[id].key;
            (this.nodeLists[key] = this.nodeLists[key] || []).push(i);
        }
    },

    // ── queries ──
    tile(x, y) {
        if (!this.inBounds(x, y)) return T.DEEP;
        return this.tiles[this.idx(x, y)];
    },
    node(x, y) {
        if (!this.inBounds(x, y)) return null;
        const id = this.nodes[this.idx(x, y)];
        return id ? NODE_BY_ID[id] : null;
    },
    structure(x, y) {
        if (!this.inBounds(x, y)) return null;
        return this.structures.get(this.idx(x, y)) || null;
    },

    // Is this tile blocked? creatures are also blocked by doors.
    blocked(x, y, forCreature) {
        if (!this.inBounds(x, y)) return true;
        const i = this.idx(x, y);
        if (!TILE_INFO[this.tiles[i]].walk) return true;
        const id = this.nodes[i];
        if (id && NODE_BY_ID[id].solid) return true;
        const st = this.structures.get(i);
        if (st) {
            const def = STRUCTURES[st.type];
            if (def.solid) return true;
            if (def.door && forCreature) return true;
        }
        return false;
    },

    // ── mutations ──
    setNode(i, nodeId, untilDay) {
        const orig = this.origNodes[i];
        this.nodes[i] = nodeId;
        this.nodeHp.delete(i);
        if (nodeId === orig) this.deltas.delete(i);
        else this.deltas.set(i, { t: nodeId, until: untilDay });
    },

    till(x, y) {
        const i = this.idx(x, y);
        this.tiles[i] = T.SOIL;
        this.tilled.add(i);
        this.invalidate(x, y);
    },

    untill(x, y) {
        const i = this.idx(x, y);
        this.tilled.delete(i);
        this.crops.delete(i);
        this.wet.delete(i);
        this.tiles[i] = T.GRASS;
        this.invalidate(x, y);
    },

    setWet(i, on) {
        const had = this.wet.has(i);
        if (on) this.wet.add(i); else this.wet.delete(i);
        if (had !== on) this.invalidate(i % this.W, Math.floor(i / this.W));
    },

    // Called once per new day
    dawn(day, raining) {
        // regrow nodes
        for (const [i, d] of this.deltas) {
            if (d.until && day >= d.until) {
                const x = i % this.W, y = Math.floor(i / this.W);
                if (this.structures.has(i) || this.tilled.has(i)) continue;
                if (Game.player && Math.floor(Game.player.x / TILE) === x && Math.floor(Game.player.y / TILE) === y) continue;
                this.nodes[i] = this.origNodes[i];
                this.deltas.delete(i);
                this.nodeHp.delete(i);
            }
        }
        // soil dries — rain and sprinklers re-water
        for (const i of Array.from(this.wet)) this.setWet(i, false);
        if (raining) for (const i of this.tilled) this.setWet(i, true);
        for (const [i, st] of this.structures) {
            if (st.type !== 'sprinkler') continue;
            const x = i % this.W, y = Math.floor(i / this.W);
            for (let oy = -2; oy <= 2; oy++) {
                for (let ox = -2; ox <= 2; ox++) {
                    if (Math.abs(ox) + Math.abs(oy) > 3) continue;
                    const j = this.idx(x + ox, y + oy);
                    if (this.tilled.has(j)) this.setWet(j, true);
                }
            }
        }
    },

    reveal(tx, ty, r) {
        for (let y = ty - r; y <= ty + r; y++) {
            for (let x = tx - r; x <= tx + r; x++) {
                if (!this.inBounds(x, y)) continue;
                if ((x - tx) * (x - tx) + (y - ty) * (y - ty) <= r * r) this.explored[this.idx(x, y)] = 1;
            }
        }
    },

    // ── chunk rendering ──
    invalidate(x, y) {
        const cx = Math.floor(x / this.CHUNK), cy = Math.floor(y / this.CHUNK);
        this.chunkCache.delete(cx + ',' + cy);
        // neighbouring chunk edges blend too
        if (x % this.CHUNK === 0) this.chunkCache.delete((cx - 1) + ',' + cy);
        if (x % this.CHUNK === this.CHUNK - 1) this.chunkCache.delete((cx + 1) + ',' + cy);
        if (y % this.CHUNK === 0) this.chunkCache.delete(cx + ',' + (cy - 1));
        if (y % this.CHUNK === this.CHUNK - 1) this.chunkCache.delete(cx + ',' + (cy + 1));
    },

    isWaterT(t) { return t === T.WATER || t === T.DEEP; },

    chunk(cx, cy) {
        const key = cx + ',' + cy;
        let cv = this.chunkCache.get(key);
        if (cv) return cv;
        const C = this.CHUNK;
        cv = document.createElement('canvas');
        cv.width = C * TILE; cv.height = C * TILE;
        const ctx = cv.getContext('2d');
        for (let ty = 0; ty < C; ty++) {
            for (let tx = 0; tx < C; tx++) {
                const x = cx * C + tx, y = cy * C + ty;
                if (!this.inBounds(x, y)) {
                    Art.drawTile(ctx, T.DEEP, tx * TILE, ty * TILE, x * 31 + y * 17);
                    continue;
                }
                const i = this.idx(x, y);
                const t = this.tiles[i];
                Art.drawTile(ctx, t, tx * TILE, ty * TILE, (x * 73856093) ^ (y * 19349663), this.wet.has(i));
                this.drawEdges(ctx, x, y, t, tx * TILE, ty * TILE);
            }
        }
        this.chunkCache.set(key, cv);
        return cv;
    },

    drawEdges(ctx, x, y, t, ox, oy) {
        const dirs = [[0, -1, 0], [1, 0, 1], [0, 1, 2], [-1, 0, 3]];
        const water = this.isWaterT(t);
        for (const [dx, dy, side] of dirs) {
            const nt = this.tile(x + dx, y + dy);
            if (nt === t) continue;
            if (water) {
                if (this.isWaterT(nt)) {
                    if (t === T.DEEP && nt === T.WATER) continue;
                    continue;
                }
                // shoreline foam
                ctx.fillStyle = '#d8eef8';
                this.edgeLine(ctx, ox, oy, side, 0);
                ctx.fillStyle = '#6aa2dc';
                this.edgeLine(ctx, ox, oy, side, 1);
            } else if (this.isWaterT(nt)) {
                // wet bank
                ctx.fillStyle = 'rgba(30,40,60,0.35)';
                this.edgeLine(ctx, ox, oy, side, 0);
            } else if (nt > t && nt !== T.SOIL && t !== T.SOIL) {
                // dither the neighbour's colour into this tile's edge
                const col = Art.TILE_COLORS[nt][0];
                ctx.fillStyle = col;
                for (let k = 0; k < 16; k++) {
                    for (let depth = 0; depth < 3; depth++) {
                        if (this.hash(x * 16 + k, y * 16 + depth + side * 5, 77) > (depth === 0 ? 0.35 : depth === 1 ? 0.7 : 0.9)) continue;
                        let px, py;
                        if (side === 0) { px = k; py = depth; }
                        else if (side === 2) { px = k; py = 15 - depth; }
                        else if (side === 1) { px = 15 - depth; py = k; }
                        else { px = depth; py = k; }
                        ctx.fillRect(ox + px, oy + py, 1, 1);
                    }
                }
            }
        }
    },

    edgeLine(ctx, ox, oy, side, depth) {
        if (side === 0) ctx.fillRect(ox, oy + depth, 16, 1);
        else if (side === 2) ctx.fillRect(ox, oy + 15 - depth, 16, 1);
        else if (side === 1) ctx.fillRect(ox + 15 - depth, oy, 1, 16);
        else ctx.fillRect(ox + depth, oy, 1, 16);
    },

    // ── save / load ──
    serialize() {
        const exp = [];
        // run-length encode explored bitmap
        let run = 0, val = 0;
        for (let i = 0; i < this.explored.length; i++) {
            if (this.explored[i] === val) run++;
            else { exp.push(run); run = 1; val = this.explored[i]; }
        }
        exp.push(run);
        return {
            seed: this.seed,
            tilled: Array.from(this.tilled),
            wet: Array.from(this.wet),
            deltas: Array.from(this.deltas, ([i, d]) => [i, d.t, d.until]),
            structures: Array.from(this.structures, ([i, s]) => [i, s]),
            floors: Array.from(this.floors),
            crops: Array.from(this.crops, ([i, c]) => [i, c]),
            explored: exp
        };
    },

    deserialize(s) {
        this.generate(s.seed);
        for (const i of s.tilled || []) { this.tilled.add(i); this.tiles[i] = T.SOIL; this.nodes[i] = 0; }
        for (const [i, t, until] of s.deltas || []) { this.nodes[i] = t; this.deltas.set(i, { t, until }); }
        for (const [i, st] of s.structures || []) { this.structures.set(i, st); this.nodes[i] = 0; }
        for (const i of s.floors || []) this.floors.add(i);
        for (const [i, c] of s.crops || []) this.crops.set(i, c);
        for (const i of s.wet || []) this.wet.add(i);
        if (s.explored) {
            let p = 0, val = 0;
            for (const run of s.explored) {
                if (val) this.explored.fill(1, p, p + run);
                p += run; val = 1 - val;
            }
        }
        this.chunkCache.clear();
    }
};
