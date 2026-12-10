// ============================================================
// KAELITH RUUN — CORE GAME
// Player, creatures, harvesting, combat, farming, building,
// survival, time, weather, lighting, rendering, saving.
// ============================================================
'use strict';

const SAVE_KEY = 'kaelith_ruun_v3';
const INV_SIZE = 24;
const HOTBAR = 6;
const REACH = 22;

const Game = {
    running: false,
    paused: false,
    canvas: null, ctx: null,
    lightCv: null, lightCtx: null,
    cw: 0, ch: 0, zoom: 4,
    cam: { x: 0, y: 0 },

    player: null,
    creatures: [],
    drops: [],
    particles: [],
    texts: [],
    shakes: new Map(),

    time: 0,          // 0..1 through the day; 0 = 06:00
    day: 1,
    rain: { on: false, start: -1, end: -1, drops: [] },
    stats: null,
    objective: 0,
    target: null,
    seekIdx: -1,
    _seekT: 0,
    _spawnT: 0,
    _saveT: 0,
    _lastTs: 0,
    keys: {},
    joy: { x: 0, y: 0 },
    actionHeld: false,
    _actionFresh: false,

    // ════════════════════════════════════════
    // LIFECYCLE
    // ════════════════════════════════════════
    newGame(seed) {
        seed = seed || (Math.floor(Math.random() * 1e9) + 1);
        World.generate(seed);
        this.player = this.makePlayer();
        this.creatures = []; this.drops = []; this.particles = []; this.texts = [];
        this.time = 0.05; this.day = 1;
        this.rain = { on: false, start: -1, end: -1, drops: [] };
        this.stats = { crafted: {}, placed: {}, harvested: {}, killed: {}, tilled: 0, planted: 0, discovered: {} };
        this.objective = 0;
        this.scheduleRain();
        World.reveal(World.spawn.x, World.spawn.y, 10);
        this.save();
    },

    makePlayer() {
        return {
            x: World.spawn.x * TILE + 8, y: World.spawn.y * TILE + 8,
            hp: 100, maxHp: 100, hunger: 100,
            xp: 0, level: 1,
            facing: { x: 0, y: 1 }, dir: 'down',
            moving: false, walkT: 0, frame: 0,
            iframes: 0, hurtT: 0, swingT: 0, swingItem: null,
            actionCd: 0, regenT: 0, starveT: 0,
            inv: new Array(INV_SIZE).fill(null),
            sel: -1,
            spawn: { x: World.spawn.x, y: World.spawn.y }
        };
    },

    start() {
        this.canvas = document.getElementById('game');
        this.ctx = this.canvas.getContext('2d');
        this.lightCv = document.createElement('canvas');
        this.lightCtx = this.lightCv.getContext('2d');
        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.cam.x = this.player.x; this.cam.y = this.player.y;
        this.running = true;
        this._lastTs = performance.now();
        requestAnimationFrame((t) => this.frame(t));
    },

    resize() {
        if (!this.canvas) return;
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        const w = this.canvas.clientWidth || window.innerWidth;
        const h = this.canvas.clientHeight || window.innerHeight;
        this._cssW = this.canvas.clientWidth; this._cssH = this.canvas.clientHeight;
        this.cw = Math.max(2, Math.floor(w * dpr));
        this.ch = Math.max(2, Math.floor(h * dpr));
        this.canvas.width = this.cw; this.canvas.height = this.ch;
        const short = Math.min(this.cw, this.ch);
        this.zoom = Math.max(2, Math.floor(short / (TILE * 12)));
        this.lightCv.width = Math.ceil(this.cw / 4);
        this.lightCv.height = Math.ceil(this.ch / 4);
    },

    frame(ts) {
        if (!this.running) return;
        requestAnimationFrame((t) => this.frame(t));
        let dt = (ts - this._lastTs) / 1000;
        this._lastTs = ts;
        if (!(dt > 0)) dt = 0;
        dt = Math.min(dt, 0.05);
        try {
            if (this.canvas.clientWidth !== this._cssW || this.canvas.clientHeight !== this._cssH) this.resize();
            if (!this.paused) this.update(dt);
            this.render();
            UI.update(dt);
        } catch (e) {
            console.error(e);
            if (!this._errShown) { this._errShown = true; UI.toast('⚠ ' + e.message, 'bad'); }
        }
    },

    // ════════════════════════════════════════
    // INVENTORY
    // ════════════════════════════════════════
    stackSize(id) {
        const t = ITEMS[id] && ITEMS[id].type;
        return (t === 'tool' || t === 'weapon' || t === 'armor') ? 1 : 99;
    },

    count(id) {
        let n = 0;
        for (const s of this.player.inv) if (s && s.id === id) n += s.n;
        return n;
    },

    addItem(id, n) {
        if (!ITEMS[id]) return n;
        this.discover(id);
        const inv = this.player.inv, max = this.stackSize(id);
        for (const s of inv) {
            if (n <= 0) break;
            if (s && s.id === id && s.n < max) {
                const take = Math.min(n, max - s.n);
                s.n += take; n -= take;
            }
        }
        for (let i = 0; i < inv.length && n > 0; i++) {
            if (!inv[i]) {
                const take = Math.min(n, max);
                inv[i] = { id, n: take }; n -= take;
            }
        }
        UI.dirty = true;
        return n;
    },

    removeItem(id, n) {
        const inv = this.player.inv;
        for (let i = inv.length - 1; i >= 0 && n > 0; i--) {
            const s = inv[i];
            if (s && s.id === id) {
                const take = Math.min(n, s.n);
                s.n -= take; n -= take;
                if (s.n <= 0) inv[i] = null;
            }
        }
        UI.dirty = true;
    },

    discover(id) {
        if (!this.stats.discovered[id]) {
            this.stats.discovered[id] = 1;
            UI.dirty = true;
        }
    },

    selItem() {
        const p = this.player;
        if (p.sel < 0) return null;
        const s = p.inv[p.sel];
        return s ? s : null;
    },

    bestTool(kind) {
        let best = null;
        for (const s of this.player.inv) {
            if (!s) continue;
            const it = ITEMS[s.id];
            if (it.tool && it.tool.kind === kind && (!best || it.tool.tier > ITEMS[best].tool.tier)) best = s.id;
        }
        return best;
    },

    bestWeapon() {
        let best = null, dmg = 2;
        for (const s of this.player.inv) {
            if (!s) continue;
            const it = ITEMS[s.id];
            if (it.dmg && it.dmg > dmg) { dmg = it.dmg; best = s.id; }
        }
        return { id: best, dmg };
    },

    armor() {
        let def = 0;
        for (const s of this.player.inv) {
            if (s && ITEMS[s.id].def) def = Math.max(def, ITEMS[s.id].def);
        }
        return def;
    },

    // ════════════════════════════════════════
    // TIME & WEATHER
    // ════════════════════════════════════════
    hour() { return (this.time * 24 + 6) % 24; },

    daylight() {
        const h = this.hour();
        if (h >= 7 && h < 18) return 1;
        if (h >= 18 && h < 20.5) return 1 - (h - 18) / 2.5;
        if (h >= 4.5 && h < 7) return (h - 4.5) / 2.5;
        return 0;
    },

    isNight() { const h = this.hour(); return h >= 20 || h < 5; },

    scheduleRain() {
        // 30% of days get a shower
        if (Math.random() < 0.3) {
            const s = 0.1 + Math.random() * 0.6;
            this.rain.start = s;
            this.rain.end = Math.min(0.98, s + 0.12 + Math.random() * 0.2);
        } else {
            this.rain.start = -1; this.rain.end = -1;
        }
    },

    advanceTime(dt) {
        this.time += dt / DAY_LENGTH;
        if (this.time >= 1) {
            this.time -= 1;
            this.day++;
            this.scheduleRain();
            World.dawn(this.day, this.rain.on);
            UI.toast(`Day ${this.day}`, 'info');
            this.save();
        }
        const shouldRain = this.time >= this.rain.start && this.time < this.rain.end;
        if (shouldRain && !this.rain.on) {
            this.rain.on = true;
            for (const i of World.tilled) World.setWet(i, true);
            UI.toast('Rain begins — your fields drink.', 'info');
        } else if (!shouldRain && this.rain.on) {
            this.rain.on = false;
        }
    },

    // ════════════════════════════════════════
    // UPDATE
    // ════════════════════════════════════════
    update(dt) {
        const p = this.player;
        this.advanceTime(dt);
        this.updatePlayer(dt);
        this.updateSurvival(dt);
        this.updateCreatures(dt);
        this.updateSpawning(dt);
        this.updateDrops(dt);
        this.updateCrops(dt);
        this.updateStructures(dt);
        this.updateFx(dt);
        this.computeTarget();

        // held action button repeats
        if (this.actionHeld || this.keys[' ']) {
            this.doAction(!this._actionFresh);
            this._actionFresh = false;
        }

        // seek compass for the current objective
        this._seekT -= dt;
        if (this._seekT <= 0) { this._seekT = 1; this.updateSeek(); }

        World.reveal(Math.floor(p.x / TILE), Math.floor(p.y / TILE), 9);
        this.checkObjective();

        this._saveT += dt;
        if (this._saveT > 20) { this._saveT = 0; this.save(); }
    },

    updatePlayer(dt) {
        const p = this.player;
        if (p.actionCd > 0) p.actionCd -= dt;
        if (p.iframes > 0) p.iframes -= dt;
        p.hurtT = Math.max(-100, p.hurtT - dt); // >0 = flashing, <0 = seconds since last hurt
        if (p.swingT > 0) p.swingT -= dt;

        let mx = this.joy.x, my = this.joy.y;
        if (this.keys.w || this.keys.arrowup) my -= 1;
        if (this.keys.s || this.keys.arrowdown) my += 1;
        if (this.keys.a || this.keys.arrowleft) mx -= 1;
        if (this.keys.d || this.keys.arrowright) mx += 1;
        const mag = Math.hypot(mx, my);
        if (mag > 1) { mx /= mag; my /= mag; }
        p.moving = mag > 0.15;

        if (p.moving) {
            const fl = Math.hypot(mx, my) || 1;
            p.facing.x = mx / fl; p.facing.y = my / fl;
            p.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up');

            const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
            let speed = 74;
            const ti = TILE_INFO[World.tile(tx, ty)];
            if (ti.slow) speed *= ti.slow;
            if (World.floors.has(World.idx(tx, ty))) speed *= 1.2;
            const nx = p.x + mx * speed * dt, ny = p.y + my * speed * dt;
            if (!this.collides(nx, p.y, 5, 4)) p.x = nx;
            if (!this.collides(p.x, ny, 5, 4)) p.y = ny;

            p.walkT += dt;
            if (p.walkT > 0.14) { p.walkT = 0; p.frame = p.frame === 1 ? 2 : 1; }
        } else {
            p.frame = 0;
        }
        p.x = Math.max(8, Math.min(World.W * TILE - 8, p.x));
        p.y = Math.max(8, Math.min(World.H * TILE - 8, p.y));
    },

    collides(x, y, hw, hh, forCreature) {
        const pts = [[x - hw, y - hh], [x + hw, y - hh], [x - hw, y + hh], [x + hw, y + hh]];
        for (const [px, py] of pts) {
            if (World.blocked(Math.floor(px / TILE), Math.floor(py / TILE), forCreature)) return true;
        }
        return false;
    },

    updateSurvival(dt) {
        const p = this.player;
        p.hunger = Math.max(0, p.hunger - dt * (100 / (DAY_LENGTH * 1.2)));
        if (p.hunger <= 0) {
            p.starveT += dt;
            if (p.starveT >= 2) { p.starveT = 0; this.hurtPlayer(2, true); }
        } else if (p.hunger > 50 && p.hp < p.maxHp && p.hurtT <= -3) {
            p.regenT += dt;
            if (p.regenT >= 2.5) { p.regenT = 0; p.hp = Math.min(p.maxHp, p.hp + 1); }
        }
    },

    hurtPlayer(dmg, ignoreArmor) {
        const p = this.player;
        if (p.iframes > 0 && !ignoreArmor) return;
        const final = Math.max(1, Math.round(dmg - (ignoreArmor ? 0 : this.armor())));
        p.hp -= final;
        p.iframes = ignoreArmor ? 0 : 0.6;
        p.hurtT = 0.25;
        this.text(p.x, p.y - 18, '-' + final, '#ff6b5b');
        UI.hurtFlash();
        if (p.hp <= 0) this.die();
    },

    die() {
        const p = this.player;
        // everything you carried waits for you
        const items = p.inv.filter(Boolean).map(s => ({ id: s.id, n: s.n }));
        if (items.length) {
            let tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
            const spot = this.freeTileNear(tx, ty);
            if (spot) World.structures.set(World.idx(spot.x, spot.y), { type: 'grave', inv: items });
        }
        p.inv = new Array(INV_SIZE).fill(null);
        p.sel = -1;
        // respawn at bed if it still stands
        let sx = World.spawn.x, sy = World.spawn.y;
        const bed = World.structure(p.spawn.x, p.spawn.y);
        if (bed && bed.type === 'bed') {
            const f = this.freeTileNear(p.spawn.x, p.spawn.y + 1) || { x: p.spawn.x, y: p.spawn.y + 1 };
            sx = f.x; sy = f.y;
        }
        p.x = sx * TILE + 8; p.y = sy * TILE + 8;
        p.hp = Math.round(p.maxHp * 0.6);
        p.hunger = Math.max(p.hunger, 60);
        p.iframes = 2;
        this.creatures = this.creatures.filter(c => Math.hypot(c.x - p.x, c.y - p.y) > 14 * TILE);
        this.cam.x = p.x; this.cam.y = p.y;
        UI.fade('You fell. Your belongings wait where you died.');
        this.save();
    },

    freeTileNear(tx, ty) {
        for (let r = 0; r < 6; r++) {
            for (let oy = -r; oy <= r; oy++) {
                for (let ox = -r; ox <= r; ox++) {
                    const x = tx + ox, y = ty + oy;
                    if (!World.inBounds(x, y)) continue;
                    const i = World.idx(x, y);
                    if (!TILE_INFO[World.tiles[i]].walk) continue;
                    if (World.nodes[i] || World.structures.has(i)) continue;
                    return { x, y };
                }
            }
        }
        return null;
    },

    gainXp(n) {
        const p = this.player;
        p.xp += n;
        let need = 20 + p.level * 15;
        while (p.xp >= need) {
            p.xp -= need;
            p.level++;
            p.maxHp += 8;
            p.hp = p.maxHp;
            need = 20 + p.level * 15;
            UI.toast(`Level ${p.level}! Max HP +8`, 'good');
            this.burst(p.x, p.y - 8, '#f5c443', 16);
        }
        UI.dirty = true;
    },

    eat(id) {
        const it = ITEMS[id];
        if (!it || !it.food) return;
        const p = this.player;
        if (p.hunger >= 99 && it.food.hp <= 0) { UI.toast('You are not hungry.'); return; }
        this.removeItem(id, 1);
        p.hunger = Math.min(100, p.hunger + it.food.hunger);
        if (it.food.hp > 0) p.hp = Math.min(p.maxHp, p.hp + it.food.hp);
        else if (it.food.hp < 0) this.hurtPlayer(-it.food.hp, true);
        this.text(p.x, p.y - 20, `+${it.food.hunger} 🍖`, '#f5c443');
        UI.dirty = true;
    },

    // ════════════════════════════════════════
    // TARGETING
    // ════════════════════════════════════════
    mode() {
        const s = this.selItem();
        if (!s) return null;
        const it = ITEMS[s.id];
        if (it.mode) return it.mode;
        if (it.type === 'seed') return 'plant';
        if (it.type === 'place') return 'place';
        if (it.type === 'food') return 'eat';
        if (s.id === 'bonemeal') return 'fert';
        return null;
    },

    frontTile() {
        const p = this.player;
        return {
            x: Math.floor((p.x + p.facing.x * 13) / TILE),
            y: Math.floor((p.y - 2 + p.facing.y * 13) / TILE)
        };
    },

    computeTarget() {
        const p = this.player;
        const mode = this.mode();
        if (mode && mode !== 'eat') {
            const f = this.frontTile();
            this.target = { kind: 'tile', x: f.x, y: f.y, mode, ok: this.modeValid(mode, f.x, f.y) };
            return;
        }

        // creatures first
        let best = null, bestD = REACH + 10;
        for (const c of this.creatures) {
            if (c.dead) continue;
            const d = Math.hypot(c.x - p.x, c.y - p.y) - c.def.r;
            if (d < bestD) { bestD = d; best = c; }
        }
        if (best) { this.target = { kind: 'creature', c: best }; return; }

        // nodes / crops / structures near the facing probe
        const px = p.x + p.facing.x * 9, py = p.y - 2 + p.facing.y * 9;
        const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
        let tgt = null, td = 17;
        for (let y = pty - 1; y <= pty + 1; y++) {
            for (let x = ptx - 1; x <= ptx + 1; x++) {
                if (!World.inBounds(x, y)) continue;
                const i = World.idx(x, y);
                const cx = x * TILE + 8, cy = y * TILE + 8;
                const d = Math.hypot(cx - px, cy - py);
                if (d >= td) continue;
                const node = World.node(x, y);
                const crop = World.crops.get(i);
                const st = World.structures.get(i);
                if (node && !node.decor) { tgt = { kind: 'node', x, y, i, node }; td = d; }
                else if (crop && crop.stage >= CROPS[crop.crop].stages - 1) { tgt = { kind: 'crop', x, y, i, crop }; td = d; }
                else if (st) { tgt = { kind: 'structure', x, y, i, st }; td = d; }
                else if (World.floors.has(i) && d < 9) { tgt = { kind: 'floor', x, y, i }; td = d; }
            }
        }
        this.target = tgt;
    },

    modeValid(mode, x, y) {
        if (!World.inBounds(x, y)) return false;
        const i = World.idx(x, y);
        const t = World.tiles[i];
        const s = this.selItem();
        switch (mode) {
            case 'till':
                return (t === T.GRASS || t === T.FOREST || t === T.MUD) && !World.nodes[i] && !World.structures.has(i) && !World.floors.has(i);
            case 'plant':
                return t === T.SOIL && !World.crops.has(i);
            case 'water':
                return TILE_INFO[t].water || t === T.SOIL;
            case 'fert': {
                const c = World.crops.get(i);
                return !!c && c.stage < CROPS[c.crop].stages - 1;
            }
            case 'place':
                return !!s && this.canPlace(ITEMS[s.id].place, x, y);
        }
        return false;
    },

    canPlace(type, x, y) {
        if (!World.inBounds(x, y)) return false;
        const def = STRUCTURES[type];
        const i = World.idx(x, y);
        if (!TILE_INFO[World.tiles[i]].walk) return false;
        if (World.nodes[i]) return false;
        if (def.floor) return !World.floors.has(i) && World.tiles[i] !== T.SOIL;
        if (World.structures.has(i) || World.crops.has(i)) return false;
        if (World.tiles[i] === T.SOIL && type !== 'sprinkler') return false;
        if (def.solid || def.door) {
            // reject if the tile overlaps any part of the player's collision box
            const p = this.player;
            const tx0 = x * TILE, ty0 = y * TILE;
            const overlaps = (cx, cy, hw, hh) =>
                cx + hw > tx0 && cx - hw < tx0 + TILE && cy + hh > ty0 && cy - hh < ty0 + TILE;
            if (def.solid && overlaps(p.x, p.y, 5, 4)) return false;
            for (const c of this.creatures) {
                if (!c.dead && overlaps(c.x, c.y, c.def.r - 1, 3)) return false;
            }
        }
        if (type === 'auto_drill' && !this.adjacentOre(x, y)) return false;
        return true;
    },

    adjacentOre(x, y) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const n = World.node(x + dx, y + dy);
            if (n && n.ore) return n;
        }
        return null;
    },

    // What will the action button do right now? (for the UI)
    actionInfo() {
        const t = this.target;
        const s = this.selItem();
        const mode = this.mode();
        if (mode === 'eat') return { icon: s.id, label: 'Eat ' + ITEMS[s.id].name };
        if (mode && t) {
            const labels = { till: 'Till', plant: 'Plant', water: 'Water', fert: 'Fertilize', place: 'Place' };
            let label = labels[mode];
            if (mode === 'water' && World.inBounds(t.x, t.y) && TILE_INFO[World.tile(t.x, t.y)].water) label = 'Refill';
            return { icon: s.id, label: t.ok ? label : 'Can\'t ' + label.toLowerCase() + ' here', bad: !t.ok };
        }
        if (!t) {
            const w = this.bestWeapon();
            return { icon: w.id || null, label: '' };
        }
        if (t.kind === 'creature') {
            const w = this.bestWeapon();
            return { icon: w.id || null, label: 'Attack ' + t.c.def.name };
        }
        if (t.kind === 'node') {
            const n = t.node;
            if (n.need === 'hand') return { icon: null, label: 'Gather ' + n.name };
            const tool = this.bestTool(n.need);
            if (!tool) return { icon: null, label: `Need ${n.need === 'axe' ? 'an axe' : 'a pickaxe'}`, bad: true };
            if (ITEMS[tool].tool.tier < n.tier) return { icon: tool, label: `Need a stronger ${n.need === 'axe' ? 'axe' : 'pickaxe'}`, bad: true };
            return { icon: tool, label: (n.need === 'axe' ? 'Chop ' : 'Mine ') + n.name };
        }
        if (t.kind === 'crop') return { icon: null, label: 'Harvest ' + CROPS[t.crop.crop].name };
        if (t.kind === 'structure') return { icon: null, label: STRUCTURES[t.st.type].name };
        if (t.kind === 'floor') return { icon: null, label: 'Wood Floor' };
        return { icon: null, label: '' };
    },

    // ════════════════════════════════════════
    // ACTIONS
    // ════════════════════════════════════════
    pressAction() { this.actionHeld = true; this._actionFresh = true; },
    releaseAction() { this.actionHeld = false; },

    doAction(repeat) {
        const p = this.player;
        if (p.actionCd > 0) return;
        const t = this.target;
        const mode = this.mode();
        const s = this.selItem();

        if (mode === 'eat') {
            if (repeat) return;
            this.eat(s.id);
            p.actionCd = 0.35;
            return;
        }

        if (mode) {
            if (!t || !t.ok) { if (!repeat) UI.buzz(); p.actionCd = 0.25; return; }
            this.useMode(mode, t.x, t.y, s);
            p.actionCd = mode === 'place' ? 0.25 : 0.3;
            p.swingT = 0.2; p.swingItem = s.id;
            return;
        }

        if (!t) {
            // whiff
            p.swingT = 0.22; p.swingItem = this.bestWeapon().id;
            p.actionCd = 0.3;
            return;
        }

        if (t.kind === 'creature') {
            const w = this.bestWeapon();
            const reach = REACH + (w.id && ITEMS[w.id].reach ? ITEMS[w.id].reach : 0);
            const c = t.c;
            const d = Math.hypot(c.x - p.x, c.y - p.y) - c.def.r;
            // face the target
            const dx = c.x - p.x, dy = c.y - p.y, dl = Math.hypot(dx, dy) || 1;
            p.facing.x = dx / dl; p.facing.y = dy / dl;
            p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
            p.swingT = 0.22; p.swingItem = w.id;
            p.actionCd = 0.42;
            if (d <= reach) {
                const dmg = Math.round(w.dmg * (1 + (p.level - 1) * 0.04) * (0.9 + Math.random() * 0.2));
                this.hitCreature(c, dmg, dx / dl, dy / dl);
            }
            return;
        }

        if (t.kind === 'node') {
            const n = t.node;
            if (n.need === 'hand') {
                this.breakNode(t.x, t.y, n);
                p.actionCd = 0.28;
                p.swingT = 0.18; p.swingItem = null;
                return;
            }
            const tool = this.bestTool(n.need);
            if (!tool || ITEMS[tool].tool.tier < n.tier) {
                if (!repeat) UI.toast(tool ? `This needs a stronger ${n.need === 'axe' ? 'axe' : 'pickaxe'}.` : `You need ${n.need === 'axe' ? 'an axe' : 'a pickaxe'} for that.`, 'bad');
                p.actionCd = 0.5;
                return;
            }
            const power = ITEMS[tool].tool.power;
            const hp = (World.nodeHp.has(t.i) ? World.nodeHp.get(t.i) : n.hp) - power;
            p.swingT = 0.22; p.swingItem = tool;
            p.actionCd = 0.38;
            this.shakes.set(t.i, 0.18);
            const chip = n.need === 'axe' ? '#b97a4a' : (n.key === 'crystal_node' ? '#b48cff' : '#9aa1ad');
            this.burst(t.x * TILE + 8, t.y * TILE + 6, chip, 4);
            Sfx.play(n.need === 'axe' ? 'chop' : 'mine');
            if (hp <= 0) this.breakNode(t.x, t.y, n);
            else World.nodeHp.set(t.i, hp);
            return;
        }

        if (t.kind === 'crop') {
            this.harvestCrop(t.i, t.crop);
            p.actionCd = 0.3;
            return;
        }

        if ((t.kind === 'structure' || t.kind === 'floor') && !repeat) {
            UI.openStructure(t.i);
            p.actionCd = 0.3;
        }
    },

    breakNode(x, y, n) {
        const i = World.idx(x, y);
        for (const [id, lo, hi, chance] of n.drops) {
            if (chance !== undefined && Math.random() > chance) continue;
            const q = lo + Math.floor(Math.random() * (hi - lo + 1));
            if (q > 0) this.spawnDrop(id, q, x * TILE + 8, y * TILE + 8);
        }
        const after = n.after ? NODES[n.after].id : 0;
        World.setNode(i, after, this.day + (n.respawn || 3));
        this.stats.harvested[n.key] = (this.stats.harvested[n.key] || 0) + 1;
        this.gainXp(n.xp || 1);
        const col = n.need === 'axe' ? '#8a5636' : n.need === 'pick' ? '#858d9c' : '#79c25a';
        this.burst(x * TILE + 8, y * TILE + 8, col, n.need === 'hand' ? 5 : 10);
        Sfx.play(n.need === 'hand' ? 'pick' : 'break');
    },

    useMode(mode, x, y, s) {
        const i = World.idx(x, y);
        if (mode === 'till') {
            World.till(x, y);
            this.stats.tilled++;
            this.burst(x * TILE + 8, y * TILE + 10, '#6a4528', 6);
            Sfx.play('dig');
        } else if (mode === 'plant') {
            const it = ITEMS[s.id];
            World.crops.set(i, { crop: it.crop, stage: 0, prog: 0 });
            this.removeItem(s.id, 1);
            this.stats.planted++;
            this.burst(x * TILE + 8, y * TILE + 10, '#79c25a', 4);
            Sfx.play('pick');
            this.fixSelection();
        } else if (mode === 'water') {
            if (TILE_INFO[World.tiles[i]].water) {
                s.water = 20;
                UI.toast('Watering can filled (20 uses).', 'info');
                this.burst(x * TILE + 8, y * TILE + 8, '#86c9f2', 6);
            } else {
                if (!s.water) { UI.toast('The can is empty — fill it at water.', 'bad'); return; }
                // waters a plus-shaped patch
                for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const j = World.idx(x + dx, y + dy);
                    if (World.tilled.has(j)) World.setWet(j, true);
                }
                s.water--;
                this.burst(x * TILE + 8, y * TILE + 8, '#86c9f2', 8);
                Sfx.play('water');
            }
            UI.dirty = true;
        } else if (mode === 'fert') {
            const c = World.crops.get(i);
            c.stage = Math.min(CROPS[c.crop].stages - 1, c.stage + 1);
            c.prog = 0;
            this.removeItem('bonemeal', 1);
            this.burst(x * TILE + 8, y * TILE + 8, '#f2efe6', 8);
            this.fixSelection();
        } else if (mode === 'place') {
            const type = ITEMS[s.id].place;
            this.placeStructure(type, x, y);
            this.removeItem(s.id, 1);
            this.fixSelection();
        }
    },

    fixSelection() {
        const p = this.player;
        if (p.sel >= 0 && !p.inv[p.sel]) p.sel = -1;
        UI.dirty = true;
    },

    placeStructure(type, x, y) {
        const i = World.idx(x, y);
        const def = STRUCTURES[type];
        if (def.floor) {
            World.floors.add(i);
        } else {
            const st = { type };
            if (type === 'chest') st.inv = new Array(def.slots).fill(null);
            if (type === 'campfire') st.fuel = def.fuelMax * 0.6;
            if (type === 'auto_drill') {
                const ore = this.adjacentOre(x, y);
                st.ore = ore ? ore.ore : 'stone';
                st.store = 0; st.prog = 0;
            }
            World.structures.set(i, st);
        }
        this.stats.placed[type] = (this.stats.placed[type] || 0) + 1;
        this.burst(x * TILE + 8, y * TILE + 12, '#b97a4a', 6);
        Sfx.play('build');
        this.gainXp(2);
    },

    pickUpStructure(i) {
        const st = World.structures.get(i);
        if (st) {
            if (st.type === 'grave') return;
            // chest contents & drill storage spill out
            const x = i % World.W, y = Math.floor(i / World.W);
            if (st.inv) for (const s of st.inv) if (s) this.spawnDrop(s.id, s.n, x * TILE + 8, y * TILE + 8);
            if (st.store) this.spawnDrop(st.ore, st.store, x * TILE + 8, y * TILE + 8);
            World.structures.delete(i);
            const left = this.addItem(st.type, 1);
            if (left) this.spawnDrop(st.type, 1, x * TILE + 8, y * TILE + 8);
        } else if (World.floors.has(i)) {
            World.floors.delete(i);
            this.addItem('wood_floor', 1);
        }
        Sfx.play('pick');
    },

    // ════════════════════════════════════════
    // FARMING
    // ════════════════════════════════════════
    updateCrops(dt) {
        const hours = dt / HOUR;
        for (const [i, c] of World.crops) {
            const def = CROPS[c.crop];
            if (c.stage >= def.stages - 1) continue;
            if (!World.wet.has(i)) continue;
            c.prog += hours;
            if (c.prog >= def.hours) { c.prog = 0; c.stage++; }
        }
    },

    growCropsHours(h) {
        for (const [i, c] of World.crops) {
            const def = CROPS[c.crop];
            if (!World.wet.has(i)) continue;
            c.prog += h;
            while (c.prog >= def.hours && c.stage < def.stages - 1) { c.prog -= def.hours; c.stage++; }
        }
    },

    harvestCrop(i, c) {
        const def = CROPS[c.crop];
        const x = i % World.W, y = Math.floor(i / World.W);
        for (const [id, lo, hi, chance] of def.yield) {
            if (chance !== undefined && Math.random() > chance) continue;
            const q = lo + Math.floor(Math.random() * (hi - lo + 1));
            if (q > 0) this.spawnDrop(id, q, x * TILE + 8, y * TILE + 8);
        }
        World.crops.delete(i);
        this.stats.harvested['crop_' + c.crop] = (this.stats.harvested['crop_' + c.crop] || 0) + 1;
        this.gainXp(3);
        this.burst(x * TILE + 8, y * TILE + 8, def.color, 8);
        Sfx.play('pick');
    },

    // ════════════════════════════════════════
    // STRUCTURES (fuel, drills)
    // ════════════════════════════════════════
    updateStructures(dt) {
        const hours = dt / HOUR;
        for (const [i, st] of World.structures) {
            if (st.type === 'campfire' && st.fuel > 0) {
                st.fuel = Math.max(0, st.fuel - dt);
            } else if (st.type === 'auto_drill') {
                st.prog = (st.prog || 0) + hours;
                if (st.prog >= 1) {
                    st.prog -= 1;
                    if ((st.store || 0) < 40) st.store = (st.store || 0) + 1;
                }
            }
        }
    },

    stationsNear() {
        const p = this.player;
        const set = new Set(['hand']);
        const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
        for (let y = pty - 3; y <= pty + 3; y++) {
            for (let x = ptx - 3; x <= ptx + 3; x++) {
                const st = World.structure(x, y);
                if (!st) continue;
                const def = STRUCTURES[st.type];
                if (!def.station) continue;
                if (st.type === 'campfire' && !(st.fuel > 0)) continue;
                set.add(def.station);
            }
        }
        return set;
    },

    canCraft(r) {
        for (const [id, q] of Object.entries(r.in)) if (this.count(id) < q) return false;
        return true;
    },

    craft(r) {
        if (!this.canCraft(r)) return false;
        if (!this.stationsNear().has(r.at)) return false;
        for (const [id, q] of Object.entries(r.in)) this.removeItem(id, q);
        const left = this.addItem(r.out, r.n);
        if (left) this.spawnDrop(r.out, left, this.player.x, this.player.y);
        this.stats.crafted[r.out] = (this.stats.crafted[r.out] || 0) + r.n;
        this.gainXp(1 + Object.keys(r.in).length);
        Sfx.play('craft');
        return true;
    },

    refuel(i) {
        const st = World.structures.get(i);
        if (!st || st.type !== 'campfire') return;
        const max = STRUCTURES.campfire.fuelMax;
        if (st.fuel >= max - 1) { UI.toast('The fire is roaring already.'); return; }
        let fuelId = this.count('wood') ? 'wood' : this.count('stick') ? 'stick' : this.count('coal') ? 'coal' : null;
        if (!fuelId) { UI.toast('You need wood, sticks or coal to feed the fire.', 'bad'); return; }
        const amount = fuelId === 'coal' ? DAY_LENGTH * 0.6 : fuelId === 'wood' ? DAY_LENGTH * 0.33 : DAY_LENGTH * 0.1;
        this.removeItem(fuelId, 1);
        st.fuel = Math.min(max, st.fuel + amount);
        this.burst((i % World.W) * TILE + 8, Math.floor(i / World.W) * TILE + 6, '#f5c443', 8);
    },

    sleep(i) {
        const p = this.player;
        p.spawn = { x: i % World.W, y: Math.floor(i / World.W) };
        const h = this.hour();
        if (!(h >= 19 || h < 5)) {
            UI.toast('Respawn point set. You can only sleep at night.', 'info');
            return;
        }
        const near = this.creatures.some(c => !c.dead && c.def.mood === 'hostile' && Math.hypot(c.x - p.x, c.y - p.y) < 10 * TILE);
        if (near) { UI.toast('You can\'t sleep — enemies are near!', 'bad'); return; }
        // skip to 06:00
        const hoursSkipped = ((24 - h) + 6) % 24;
        this.growCropsHours(hoursSkipped);
        for (const [, st] of World.structures) {
            if (st.type === 'auto_drill') st.store = Math.min(40, (st.store || 0) + Math.floor(hoursSkipped));
            if (st.type === 'campfire') st.fuel = Math.max(0, st.fuel - hoursSkipped * HOUR);
        }
        this.time = 0.999;
        this.advanceTime(DAY_LENGTH * 0.002);
        this.time = 0;
        p.hp = p.maxHp;
        p.hunger = Math.max(5, p.hunger - 25);
        this.creatures = this.creatures.filter(c => c.def.mood !== 'hostile');
        UI.fade('You sleep soundly. Morning comes.');
        this.save();
    },

    // ════════════════════════════════════════
    // CREATURES
    // ════════════════════════════════════════
    spawnCreature(type, x, y) {
        const def = CREATURES[type];
        this.creatures.push({
            type, def, x, y, hp: def.hp,
            state: 'wander', t: 0, wx: 0, wy: 0,
            kx: 0, ky: 0, flash: 0, face: 1, angry: 0, windup: 0, cd: 0, dead: false, deadT: 0
        });
    },

    lightSources() {
        const out = [];
        for (const [i, st] of World.structures) {
            const def = STRUCTURES[st.type];
            if (!def.light) continue;
            if (st.type === 'campfire' && !(st.fuel > 0)) continue;
            out.push({ x: (i % World.W) * TILE + 8, y: Math.floor(i / World.W) * TILE + 8, r: def.light * TILE, fire: st.type === 'campfire' || st.type === 'torch' });
        }
        const s = this.selItem();
        if (s && s.id === 'torch') out.push({ x: this.player.x, y: this.player.y - 6, r: 4.5 * TILE, fire: true });
        return out;
    },

    nearLight(x, y, lights, pad) {
        for (const l of lights) if (Math.hypot(l.x - x, l.y - y) < l.r + (pad || 0)) return true;
        return false;
    },

    updateSpawning(dt) {
        this._spawnT -= dt;
        if (this._spawnT > 0) return;
        this._spawnT = 1.6;
        const p = this.player;
        const night = this.isNight();
        const cap = night ? 16 : 9;
        const alive = this.creatures.filter(c => !c.dead).length;
        if (alive >= cap) return;

        const lights = this.lightSources();
        for (let tries = 0; tries < 6; tries++) {
            const a = Math.random() * Math.PI * 2;
            const r = (13 + Math.random() * 8) * TILE;
            const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
            const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
            if (World.blocked(tx, ty, true)) continue;
            const t = World.tile(tx, ty);
            let table = SPAWN_TABLE[t];
            if (night && t !== T.ASH) table = (table || []).concat([['skeleton', 7]]);
            if (!table || !table.length) continue;
            const total = table.reduce((s, e) => s + e[1], 0);
            let roll = Math.random() * total, pick = table[0][0];
            for (const [k, w] of table) { roll -= w; if (roll <= 0) { pick = k; break; } }
            const def = CREATURES[pick];
            if (def.mood === 'hostile' && this.nearLight(x, y, lights, 3 * TILE)) continue;
            if (def.night && !night) continue;
            // the first day is gentle
            if (this.day === 1 && def.mood === 'hostile' && !night && Math.hypot(tx - World.spawn.x, ty - World.spawn.y) < 25) continue;
            this.spawnCreature(pick, x, y);
            return;
        }
    },

    hitCreature(c, dmg, nx, ny) {
        c.hp -= dmg;
        c.flash = 0.12;
        c.kx += nx * 140; c.ky += ny * 140;
        if (c.def.mood !== 'hostile') c.angry = 12;
        this.text(c.x, c.y - 18, String(dmg), '#ffffff');
        this.burst(c.x, c.y - 6, c.type === 'slime' ? '#79c25a' : c.type === 'skeleton' ? '#f2efe6' : '#d9473a', 5);
        Sfx.play('hit');
        if (c.hp <= 0 && !c.dead) {
            c.dead = true; c.deadT = 0.3;
            for (const [id, lo, hi, chance] of c.def.drops) {
                if (chance !== undefined && Math.random() > chance) continue;
                const q = lo + Math.floor(Math.random() * (hi - lo + 1));
                if (q > 0) this.spawnDrop(id, q, c.x, c.y);
            }
            this.stats.killed[c.type] = (this.stats.killed[c.type] || 0) + 1;
            this.gainXp(c.def.xp);
        }
    },

    moveCreature(c, vx, vy, dt) {
        const nx = c.x + vx * dt, ny = c.y + vy * dt;
        const r = c.def.r - 1;
        if (!this.collides(nx, c.y, r, 3, true)) c.x = nx; else c.wt = 0;
        if (!this.collides(c.x, ny, r, 3, true)) c.y = ny; else c.wt = 0;
    },

    updateCreatures(dt) {
        const p = this.player;
        const day = this.daylight() > 0.6;
        for (let k = this.creatures.length - 1; k >= 0; k--) {
            const c = this.creatures[k];
            if (c.dead) {
                c.deadT -= dt;
                if (c.deadT <= 0) this.creatures.splice(k, 1);
                continue;
            }
            const dx = p.x - c.x, dy = p.y - c.y;
            const dist = Math.hypot(dx, dy) || 1;
            if (dist > 34 * TILE) { this.creatures.splice(k, 1); continue; }

            if (c.flash > 0) c.flash -= dt;
            if (c.cd > 0) c.cd -= dt;
            if (c.angry > 0) c.angry -= dt;

            // skeletons burn at daybreak
            if (c.def.night && day) {
                c.hp -= 8 * dt;
                if (Math.random() < 0.3) this.burst(c.x, c.y - 8, '#555', 1);
                if (c.hp <= 0) { c.dead = true; c.deadT = 0.3; continue; }
            }

            // knockback
            if (Math.abs(c.kx) + Math.abs(c.ky) > 1) {
                this.moveCreature(c, c.kx, c.ky, dt);
                c.kx *= Math.pow(0.0005, dt); c.ky *= Math.pow(0.0005, dt);
            }

            const hostile = c.def.mood === 'hostile' || c.angry > 0;
            const aggro = c.def.aggro || 90;

            if (c.windup > 0) {
                c.windup -= dt;
                if (c.windup <= 0) {
                    if (dist < c.def.r + 16 && p.hp > 0) this.hurtPlayer(c.def.dmg);
                    c.cd = 0.9;
                }
                continue;
            }

            let vx = 0, vy = 0, spd = c.def.speed;
            if (c.def.mood === 'passive' && dist < 70) {
                vx = -dx / dist; vy = -dy / dist; spd *= 1.25;
            } else if (hostile && dist < aggro * (this.isNight() ? 1.3 : 1)) {
                if (dist < c.def.r + 10 && c.cd <= 0) {
                    c.windup = 0.45; // telegraph
                    continue;
                }
                vx = dx / dist; vy = dy / dist;
            } else {
                c.wt = (c.wt || 0) - dt;
                if (c.wt <= 0) {
                    c.wt = 1.5 + Math.random() * 3;
                    const a = Math.random() * Math.PI * 2;
                    const move = Math.random() < 0.6;
                    c.wx = move ? Math.cos(a) : 0; c.wy = move ? Math.sin(a) : 0;
                }
                vx = c.wx; vy = c.wy; spd *= 0.4;
            }
            if (vx) c.face = vx > 0 ? 1 : -1;
            if (vx || vy) this.moveCreature(c, vx * spd, vy * spd, dt);
        }
    },

    // ════════════════════════════════════════
    // DROPS & FX
    // ════════════════════════════════════════
    spawnDrop(id, n, x, y) {
        const a = Math.random() * Math.PI * 2;
        this.drops.push({ id, n, x, y, z: 0, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30, vz: 60, t: 0 });
    },

    updateDrops(dt) {
        const p = this.player;
        for (let k = this.drops.length - 1; k >= 0; k--) {
            const d = this.drops[k];
            d.t += dt;
            if (d.z > 0 || d.vz > 0) {
                d.vz -= 260 * dt; d.z += d.vz * dt;
                if (d.z < 0) { d.z = 0; d.vz = 0; }
                d.x += d.vx * dt; d.y += d.vy * dt;
                d.vx *= 0.92; d.vy *= 0.92;
            }
            if (d.t < 0.35) continue;
            const dx = p.x - d.x, dy = (p.y - 4) - d.y, dist = Math.hypot(dx, dy);
            if (dist < 30 && !d.full) {
                d.x += dx / dist * 160 * dt; d.y += dy / dist * 160 * dt;
            }
            if (dist < 7) {
                const left = this.addItem(d.id, d.n);
                if (left < d.n) {
                    this.text(p.x, p.y - 22 - (k % 3) * 6, `+${d.n - left} ${ITEMS[d.id].name}`, '#e8e0c8', true);
                    Sfx.play('pickup');
                }
                if (left <= 0) this.drops.splice(k, 1);
                else {
                    d.n = left; d.full = true;
                    if (!this._fullWarned) { this._fullWarned = true; UI.toast('Inventory full!', 'bad'); setTimeout(() => this._fullWarned = false, 4000); }
                }
            } else if (dist > 40) d.full = false;
            if (d.t > 300) this.drops.splice(k, 1);
        }
    },

    burst(x, y, color, n) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, s = 20 + Math.random() * 50;
            this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: 0.4 + Math.random() * 0.3, color, sz: Math.random() < 0.5 ? 1 : 2 });
        }
        if (this.particles.length > 300) this.particles.splice(0, this.particles.length - 300);
    },

    text(x, y, s, color, small) {
        this.texts.push({ x, y, s, color, t: 0, small: !!small });
        if (this.texts.length > 30) this.texts.shift();
    },

    updateFx(dt) {
        for (let k = this.particles.length - 1; k >= 0; k--) {
            const q = this.particles[k];
            q.life -= dt;
            if (q.life <= 0) { this.particles.splice(k, 1); continue; }
            q.vy += 140 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        }
        for (let k = this.texts.length - 1; k >= 0; k--) {
            const q = this.texts[k];
            q.t += dt; q.y -= 18 * dt;
            if (q.t > 1) this.texts.splice(k, 1);
        }
        for (const [i, t] of this.shakes) {
            if (t - dt <= 0) this.shakes.delete(i); else this.shakes.set(i, t - dt);
        }
        // rain particles
        if (this.rain.on) {
            const R = this.rain.drops;
            while (R.length < 90) R.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.6 });
            for (const r of R) { r.y += dt * 1.1 * r.s; r.x -= dt * 0.15 * r.s; if (r.y > 1) { r.y -= 1; r.x = Math.random() * 1.2; } }
        }
    },

    // ════════════════════════════════════════
    // OBJECTIVES
    // ════════════════════════════════════════
    objProgress(o) {
        if (!o) return 0;
        switch (o.kind) {
            case 'have': return this.count(o.target);
            case 'craft': return this.stats.crafted[o.target] || 0;
            case 'place': return this.stats.placed[o.target] || 0;
            case 'harvest':
                if (o.target === 'tree') return (this.stats.harvested.tree || 0) + (this.stats.harvested.pine || 0) + (this.stats.harvested.dead_tree || 0);
                return this.stats.harvested[o.target] || 0;
            case 'kill': return this.stats.killed[o.target] || 0;
            case 'till': return this.stats.tilled;
            case 'plant': return this.stats.planted;
        }
        return 0;
    },

    checkObjective() {
        const o = OBJECTIVES[this.objective];
        if (!o) return;
        if (this.objProgress(o) >= o.n) {
            this.objective++;
            this.gainXp(10);
            UI.toast('✔ ' + o.text, 'good');
            Sfx.play('quest');
            this.seekIdx = -1; this._seekT = 0;
            UI.dirty = true;
        }
    },

    updateSeek() {
        this.seekIdx = -1;
        const o = OBJECTIVES[this.objective];
        if (!o || !o.seek) return;
        const id = NODES[o.seek].id;
        const list = World.nodeLists[o.seek] || [];
        const p = this.player;
        const ptx = p.x / TILE, pty = p.y / TILE;
        let best = -1, bd = 1e9;
        for (const i of list) {
            if (World.nodes[i] !== id) continue;
            const x = i % World.W, y = Math.floor(i / World.W);
            const d = (x - ptx) * (x - ptx) + (y - pty) * (y - pty);
            if (d < bd) { bd = d; best = i; }
        }
        this.seekIdx = best;
    },

    // ════════════════════════════════════════
    // RENDER
    // ════════════════════════════════════════
    render() {
        const ctx = this.ctx, z = this.zoom, p = this.player;
        const cw = this.cw, ch = this.ch;

        // camera follows the player smoothly, clamped to the world
        this.cam.x += (p.x - this.cam.x) * 0.18;
        this.cam.y += (p.y - 8 - this.cam.y) * 0.18;
        const vw = cw / z, vh = ch / z;
        this.cam.x = Math.max(vw / 2, Math.min(World.W * TILE - vw / 2, this.cam.x));
        this.cam.y = Math.max(vh / 2, Math.min(World.H * TILE - vh / 2, this.cam.y));
        const ox = Math.round(cw / 2 - this.cam.x * z), oy = Math.round(ch / 2 - this.cam.y * z);

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#1c4178';
        ctx.fillRect(0, 0, cw, ch);
        ctx.imageSmoothingEnabled = false;
        ctx.setTransform(z, 0, 0, z, ox, oy);

        const x0 = Math.floor((this.cam.x - vw / 2) / TILE) - 1;
        const y0 = Math.floor((this.cam.y - vh / 2) / TILE) - 1;
        const x1 = Math.ceil((this.cam.x + vw / 2) / TILE) + 1;
        const y1 = Math.ceil((this.cam.y + vh / 2) / TILE) + 3;

        // terrain chunks
        const C = World.CHUNK;
        for (let cy = Math.floor(y0 / C); cy <= Math.floor(y1 / C); cy++) {
            for (let cx = Math.floor(x0 / C); cx <= Math.floor(x1 / C); cx++) {
                if (cx < 0 || cy < 0 || cx * C >= World.W || cy * C >= World.H) continue;
                ctx.drawImage(World.chunk(cx, cy), cx * C * TILE, cy * C * TILE);
            }
        }

        const now = performance.now() / 1000;

        // water shimmer + floors + crops (ground layer)
        for (let y = Math.max(0, y0); y <= Math.min(World.H - 1, y1); y++) {
            for (let x = Math.max(0, x0); x <= Math.min(World.W - 1, x1); x++) {
                const i = World.idx(x, y);
                const t = World.tiles[i];
                if (t === T.WATER || t === T.DEEP) {
                    const ph = (World.hash(x, y, 3) * 6.28 + now * 1.4);
                    const s = Math.sin(ph);
                    if (s > 0.6) {
                        ctx.fillStyle = 'rgba(200,230,255,0.35)';
                        const sx = Math.floor(World.hash(x, y, 9) * 12);
                        const sy = Math.floor(World.hash(x, y, 11) * 13);
                        ctx.fillRect(x * TILE + sx, y * TILE + sy, 3, 1);
                    }
                }
                if (World.floors.has(i)) ctx.drawImage(Art.get('wood_floor'), x * TILE, y * TILE);
                const crop = World.crops.get(i);
                if (crop) this.drawCrop(ctx, crop, x * TILE, y * TILE);
            }
        }

        // y-sorted world objects
        const list = [];
        for (let y = Math.max(0, y0); y <= Math.min(World.H - 1, y1); y++) {
            for (let x = Math.max(0, x0); x <= Math.min(World.W - 1, x1); x++) {
                const i = World.idx(x, y);
                const nid = World.nodes[i];
                if (nid) list.push({ y: y * TILE + 15, k: 0, x, ty: y, n: NODE_BY_ID[nid], i });
                const st = World.structures.get(i);
                if (st && !STRUCTURES[st.type].floor) list.push({ y: y * TILE + 15, k: 1, x, ty: y, st, i });
            }
        }
        for (const c of this.creatures) list.push({ y: c.y, k: 2, c });
        for (const d of this.drops) list.push({ y: d.y, k: 3, d });
        list.push({ y: p.y, k: 4 });
        list.sort((a, b) => a.y - b.y);

        for (const o of list) {
            if (o.k === 0) this.drawNode(ctx, o);
            else if (o.k === 1) this.drawStructure(ctx, o, now);
            else if (o.k === 2) this.drawCreature(ctx, o.c);
            else if (o.k === 3) this.drawDrop(ctx, o.d, now);
            else this.drawPlayer(ctx, now);
        }

        this.drawTargetMarker(ctx, now);

        // particles & floating text
        for (const q of this.particles) {
            ctx.fillStyle = q.color;
            ctx.globalAlpha = Math.min(1, q.life * 3);
            ctx.fillRect(Math.round(q.x), Math.round(q.y), q.sz, q.sz);
        }
        ctx.globalAlpha = 1;

        // lighting (screen space)
        this.drawLighting(ctx, ox, oy, z, now);

        // floating text above lighting so it stays readable
        ctx.setTransform(z, 0, 0, z, ox, oy);
        ctx.textAlign = 'center';
        for (const q of this.texts) {
            ctx.globalAlpha = Math.max(0, 1 - q.t);
            ctx.font = q.small ? '6px "Pixelify Sans", monospace' : 'bold 8px "Pixelify Sans", monospace';
            ctx.fillStyle = '#000';
            ctx.fillText(q.s, q.x + 0.5, q.y + 0.5);
            ctx.fillStyle = q.color;
            ctx.fillText(q.s, q.x, q.y);
        }
        ctx.globalAlpha = 1;

        this.drawSeekArrow(ctx, ox, oy, z, now);

        // rain
        if (this.rain.on) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.strokeStyle = 'rgba(170,200,240,0.45)';
            ctx.lineWidth = Math.max(1, z / 3);
            ctx.beginPath();
            for (const r of this.rain.drops) {
                const x = r.x * cw, y = r.y * ch;
                ctx.moveTo(x, y); ctx.lineTo(x - 3 * z, y + 10 * z);
            }
            ctx.stroke();
            ctx.fillStyle = 'rgba(30,40,70,0.12)';
            ctx.fillRect(0, 0, cw, ch);
        }
    },

    drawNode(ctx, o) {
        const n = o.n;
        const spr = Art.get(n.sprite);
        if (!spr) return;
        let sx = o.x * TILE + Math.floor((TILE - spr.width) / 2);
        const sy = o.ty * TILE + TILE - spr.height;
        const sh = this.shakes.get(o.i);
        if (sh) sx += Math.round(Math.sin(sh * 80) * 1.5);
        if (n.solid && !n.decor) {
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(o.x * TILE + 3, o.ty * TILE + 13, 10, 3);
        }
        ctx.drawImage(spr, sx, sy);
        // damage cracks
        const hp = World.nodeHp.get(o.i);
        if (hp !== undefined && n.hp) {
            const frac = 1 - hp / n.hp;
            ctx.fillStyle = 'rgba(20,15,25,0.55)';
            const bw = 12;
            ctx.fillRect(o.x * TILE + 2, sy - 4, bw, 2);
            ctx.fillStyle = '#f5c443';
            ctx.fillRect(o.x * TILE + 2, sy - 4, Math.round(bw * (1 - frac)), 2);
        }
    },

    drawStructure(ctx, o, now) {
        const st = o.st;
        const def = STRUCTURES[st.type];
        const spr = Art.get(def.sprite);
        const x = o.x * TILE, y = o.ty * TILE;
        if (spr) ctx.drawImage(spr, x + Math.floor((TILE - spr.width) / 2), y + TILE - spr.height);
        if (st.type === 'campfire' && st.fuel > 0) this.drawFlame(ctx, x + 8, y + 10, 1 + Math.min(1, st.fuel / (DAY_LENGTH * 0.3)) * 0.6, now);
        if (st.type === 'torch') this.drawFlame(ctx, x + 8, y + 6, 0.55, now);
        if (st.type === 'furnace') {
            ctx.fillStyle = `rgba(255,150,50,${0.4 + Math.sin(now * 6) * 0.15})`;
            ctx.fillRect(x + 5, y + 6, 6, 2);
        }
        if (st.type === 'auto_drill') {
            const bob = Math.sin(now * 20) > 0 ? 1 : 0;
            ctx.fillStyle = '#cfd6de';
            ctx.fillRect(x + 7, y + 11 + bob, 2, 2);
            if (st.store > 0) this.drawBadge(ctx, x + 12, y - 1, String(st.store));
        }
        if (st.type === 'chest' && st.inv && st.inv.some(Boolean)) { /* filled chests look the same */ }
        if (st.type === 'grave') {
            ctx.fillStyle = `rgba(245,196,67,${0.5 + Math.sin(now * 4) * 0.3})`;
            ctx.fillRect(x + 7, y - 2 + Math.round(Math.sin(now * 3) * 1.5), 2, 2);
        }
    },

    drawBadge(ctx, x, y, s) {
        ctx.font = '6px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#1b1626';
        ctx.fillRect(x - 5, y - 4, 10, 6);
        ctx.fillStyle = '#f5c443';
        ctx.fillText(s, x, y + 1);
    },

    drawFlame(ctx, x, y, scale, now) {
        const f = Math.floor(now * 10) % 3;
        const h = [6, 7, 5][f] * scale, w = 3 * scale;
        ctx.fillStyle = '#e07b2a';
        ctx.fillRect(Math.round(x - w), Math.round(y - h * 0.6), Math.round(w * 2), Math.round(h * 0.6));
        ctx.fillStyle = '#f5c443';
        ctx.fillRect(Math.round(x - w * 0.6), Math.round(y - h), Math.round(w * 1.2), Math.round(h * 0.7));
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(Math.round(x - 1), Math.round(y - h * 0.6), 2, Math.round(h * 0.4));
        if (Math.random() < 0.15) this.particles.push({ x: x + (Math.random() - 0.5) * 4, y: y - h, vx: (Math.random() - 0.5) * 10, vy: -30, life: 0.5, color: '#f5c443', sz: 1 });
    },

    drawCrop(ctx, c, x, y) {
        const def = CROPS[c.crop];
        const s = c.stage;
        const G = '#3f9447', L = '#79c25a', D = '#1f4a2a';
        const px = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + dx, y + dy, w, h); };
        if (s === 0) { px(7, 10, 2, 2, L); px(6, 9, 1, 1, L); px(9, 9, 1, 1, L); return; }
        if (s === 1) { px(7, 7, 2, 5, G); px(5, 6, 2, 2, L); px(9, 7, 2, 2, L); return; }
        if (s === 2) {
            px(4, 5, 8, 7, G); px(5, 4, 2, 2, L); px(9, 4, 2, 2, L); px(4, 11, 8, 1, D);
            if (c.crop === 'pumpkin') px(6, 9, 4, 3, '#a8c040');
            return;
        }
        // mature
        if (c.crop === 'wheat') {
            for (const ox of [3, 6, 9, 12]) { px(ox, 4, 1, 8, '#c9a227'); px(ox - 1, 2, 3, 4, def.color); }
        } else if (c.crop === 'carrot') {
            px(4, 3, 8, 6, G); px(5, 2, 2, 2, L); px(9, 2, 2, 2, L); px(6, 9, 4, 3, def.color);
        } else {
            px(2, 6, 12, 3, G); px(4, 7, 9, 6, def.color); px(4, 7, 9, 1, '#f5a050'); px(8, 6, 1, 2, D);
        }
        // ready sparkle
        const tw = (Math.floor(performance.now() / 300) + x) % 4 === 0;
        if (tw) px(13, 2, 1, 1, '#fff7c0');
    },

    drawCreature(ctx, c) {
        const key = c.type + (c.face > 0 ? '_r' : '') + (c.flash > 0 || c.windup > 0.25 ? '_hit' : '');
        const spr = Art.get(key) || Art.get(c.type);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(Math.round(c.x - 5), Math.round(c.y - 1), 10, 2);
        let bob = 0;
        if (c.type === 'slime') bob = Math.round(Math.abs(Math.sin(performance.now() / 180)) * -2);
        if (c.type === 'wraith') bob = Math.round(Math.sin(performance.now() / 300) * 2) - 3;
        ctx.save();
        if (c.dead) ctx.globalAlpha = Math.max(0, c.deadT / 0.3);
        if (c.windup > 0) {
            // telegraph: a red ring + lunge crouch
            ctx.strokeStyle = `rgba(255,80,60,${0.5 + c.windup})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(c.x, c.y - 4, c.def.r + 6 - c.windup * 6, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.drawImage(spr, Math.round(c.x - spr.width / 2), Math.round(c.y - spr.height + 2 + bob));
        ctx.restore();
        if (!c.dead && c.hp < c.def.hp) {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(Math.round(c.x - 7), Math.round(c.y - 18 + bob), 14, 2);
            ctx.fillStyle = c.def.mood === 'hostile' ? '#d9473a' : '#f5c443';
            ctx.fillRect(Math.round(c.x - 7), Math.round(c.y - 18 + bob), Math.round(14 * Math.max(0, c.hp / c.def.hp)), 2);
        }
    },

    drawDrop(ctx, d, now) {
        const spr = Art.icon(d.id);
        const bob = d.z > 0 ? 0 : Math.sin(now * 4 + d.x) * 1;
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(Math.round(d.x - 3), Math.round(d.y + 2), 6, 1);
        ctx.drawImage(spr, Math.round(d.x - 5), Math.round(d.y - 8 - d.z + bob), 10, 10);
    },

    drawPlayer(ctx, now) {
        const p = this.player;
        if (p.iframes > 0 && p.hurtT <= 0 && Math.floor(now * 16) % 2 === 0) return;
        const dir = p.dir;
        const spr = Art.get(`player_${dir}_${p.frame}`);
        const x = Math.round(p.x - 8), y = Math.round(p.y - 15 - (p.frame ? 1 : 0) * 0);

        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(Math.round(p.x - 5), Math.round(p.y), 10, 2);

        const held = p.swingT > 0 ? p.swingItem : this.heldItem();
        const behind = dir === 'up';
        if (held && behind) this.drawHeld(ctx, held);
        ctx.drawImage(p.hurtT > 0 ? Art.get(`player_hurt_${p.frame}`) : spr, x, y);
        if (held && !behind) this.drawHeld(ctx, held);
    },

    heldItem() {
        const s = this.selItem();
        if (s) return s.id;
        const t = this.target;
        if (t && t.kind === 'node' && t.node.need !== 'hand') return this.bestTool(t.node.need);
        return this.bestWeapon().id;
    },

    drawHeld(ctx, id) {
        const p = this.player;
        const icon = Art.icon(id);
        if (!icon) return;
        const side = p.dir === 'left' ? -1 : 1;
        let ang = 0;
        if (p.swingT > 0) {
            const k = 1 - p.swingT / 0.22;
            ang = (-1.6 + k * 2.6) * side;
        } else {
            ang = -0.4 * side;
        }
        const hx = p.dir === 'left' ? p.x - 5 : p.dir === 'right' ? p.x + 5 : p.x + 6;
        const hy = p.y - 6;
        ctx.save();
        ctx.translate(Math.round(hx), Math.round(hy));
        ctx.rotate(ang);
        if (side < 0) ctx.scale(-1, 1);
        ctx.drawImage(icon, -2, -10, 11, 11);
        ctx.restore();
    },

    drawTargetMarker(ctx, now) {
        const t = this.target;
        if (!t) return;
        let x, y, w, h;
        if (t.kind === 'creature') {
            x = t.c.x - 8; y = t.c.y - 16; w = 16; h = 16;
        } else {
            x = t.x * TILE; y = t.y * TILE; w = TILE; h = TILE;
        }
        if (t.kind === 'tile' && t.mode === 'place') {
            const s = this.selItem();
            if (s) {
                const def = STRUCTURES[ITEMS[s.id].place];
                const spr = Art.get(def.sprite);
                if (spr) {
                    ctx.globalAlpha = 0.55;
                    ctx.drawImage(spr, x + Math.floor((TILE - spr.width) / 2), y + TILE - spr.height);
                    ctx.globalAlpha = 1;
                }
            }
        }
        const pulse = Math.sin(now * 6) > 0 ? 1 : 0;
        const bad = t.kind === 'tile' && !t.ok;
        ctx.fillStyle = bad ? 'rgba(255,90,70,0.9)' : 'rgba(255,255,255,0.9)';
        const L = 3, o = pulse;
        ctx.fillRect(x - o, y - o, L, 1); ctx.fillRect(x - o, y - o, 1, L);
        ctx.fillRect(x + w - L + o, y - o, L, 1); ctx.fillRect(x + w - 1 + o, y - o, 1, L);
        ctx.fillRect(x - o, y + h - 1 + o, L, 1); ctx.fillRect(x - o, y + h - L + o, 1, L);
        ctx.fillRect(x + w - L + o, y + h - 1 + o, L, 1); ctx.fillRect(x + w - 1 + o, y + h - L + o, 1, L);
    },

    drawLighting(ctx, ox, oy, z, now) {
        const dark = 1 - this.daylight();
        const h = this.hour();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        // warm sunset grade
        if (h >= 16.5 && h < 20) {
            const k = h < 18.5 ? (h - 16.5) / 2 : 1 - (h - 18.5) / 1.5;
            ctx.fillStyle = `rgba(255,120,50,${0.14 * Math.max(0, k)})`;
            ctx.fillRect(0, 0, this.cw, this.ch);
        }
        if (dark <= 0.01) return;

        const L = this.lightCtx, lw = this.lightCv.width, lh = this.lightCv.height;
        const sc = lw / this.cw;
        L.globalCompositeOperation = 'source-over';
        L.clearRect(0, 0, lw, lh);
        L.fillStyle = `rgba(6,8,26,${0.88 * dark})`;
        L.fillRect(0, 0, lw, lh);
        L.globalCompositeOperation = 'destination-out';
        const lights = this.lightSources();
        lights.push({ x: this.player.x, y: this.player.y - 6, r: 1.6 * TILE }); // a little self-light
        for (const l of lights) {
            const flick = l.fire ? 1 + Math.sin(now * 9 + l.x) * 0.04 : 1;
            const sx = (l.x * z + ox) * sc, sy = (l.y * z + oy) * sc, r = l.r * z * sc * flick;
            if (sx < -r || sy < -r || sx > lw + r || sy > lh + r) continue;
            const g = L.createRadialGradient(sx, sy, 0, sx, sy, r);
            g.addColorStop(0, 'rgba(0,0,0,1)');
            g.addColorStop(0.55, 'rgba(0,0,0,0.85)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            L.fillStyle = g;
            L.beginPath(); L.arc(sx, sy, r, 0, Math.PI * 2); L.fill();
        }
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this.lightCv, 0, 0, this.cw, this.ch);
        ctx.imageSmoothingEnabled = false;
        // warm glow around fires
        ctx.globalCompositeOperation = 'lighter';
        for (const l of lights) {
            if (!l.fire) continue;
            const sx = l.x * z + ox, sy = l.y * z + oy, r = l.r * z * 0.7;
            const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
            g.addColorStop(0, `rgba(255,140,40,${0.22 * dark})`);
            g.addColorStop(1, 'rgba(255,140,40,0)');
            ctx.fillStyle = g;
            ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
        }
        ctx.globalCompositeOperation = 'source-over';
    },

    drawSeekArrow(ctx, ox, oy, z, now) {
        if (this.seekIdx < 0) return;
        const tx = (this.seekIdx % World.W) * TILE + 8, ty = Math.floor(this.seekIdx / World.W) * TILE + 8;
        const p = this.player;
        const d = Math.hypot(tx - p.x, ty - p.y) / TILE;
        if (d < 2) return;
        const sx = tx * z + ox, sy = ty * z + oy;
        const margin = 40 * (z / 3);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const onScreen = sx > margin && sy > margin && sx < this.cw - margin && sy < this.ch - margin;
        const bob = Math.sin(now * 5) * 3 * (z / 3);
        if (onScreen) {
            // bouncing chevron over the target
            ctx.fillStyle = '#f5c443';
            const s = 3 * z;
            ctx.beginPath();
            ctx.moveTo(sx - s, sy - 14 * z + bob);
            ctx.lineTo(sx + s, sy - 14 * z + bob);
            ctx.lineTo(sx, sy - 10 * z + bob);
            ctx.fill();
            return;
        }
        const cx = this.cw / 2, cy = this.ch / 2;
        const a = Math.atan2(sy - cy, sx - cx);
        const ex = Math.max(margin, Math.min(this.cw - margin, cx + Math.cos(a) * this.cw));
        const ey = Math.max(margin * 2.4, Math.min(this.ch - margin * 3.5, cy + Math.sin(a) * this.ch));
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(a);
        ctx.fillStyle = 'rgba(20,16,30,0.7)';
        ctx.beginPath(); ctx.arc(0, 0, 9 * z / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f5c443';
        ctx.beginPath();
        const s = 3 * z / 2;
        ctx.moveTo(s * 2, 0); ctx.lineTo(-s, -s * 1.4); ctx.lineTo(-s, s * 1.4);
        ctx.fill();
        ctx.restore();
        ctx.font = `bold ${Math.round(5 * z / 1.5)}px "Pixelify Sans", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f5c443';
        ctx.fillText(Math.round(d) + 'm', ex, ey + 11 * z / 1.5 + 6);
    },

    // ════════════════════════════════════════
    // SAVE / LOAD
    // ════════════════════════════════════════
    save() {
        if (!this.player) return;
        try {
            const p = this.player;
            const data = {
                v: 3,
                world: World.serialize(),
                player: {
                    x: p.x, y: p.y, hp: p.hp, maxHp: p.maxHp, hunger: p.hunger,
                    xp: p.xp, level: p.level, inv: p.inv, sel: p.sel, spawn: p.spawn,
                    facing: p.facing, dir: p.dir
                },
                drops: this.drops.filter(d => d.t < 300).map(d => ({ id: d.id, n: d.n, x: Math.round(d.x), y: Math.round(d.y), t: d.t })),
                time: this.time, day: this.day,
                rain: { start: this.rain.start, end: this.rain.end },
                stats: this.stats, objective: this.objective
            };
            localStorage.setItem(SAVE_KEY, JSON.stringify(data));
        } catch (e) { console.warn('save failed', e); }
    },

    hasSave() {
        try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
    },

    load() {
        try {
            const data = JSON.parse(localStorage.getItem(SAVE_KEY));
            if (!data || data.v !== 3) return false;
            World.deserialize(data.world);
            this.player = Object.assign(this.makePlayer(), data.player);
            this.player.inv = (data.player.inv || []).concat(new Array(INV_SIZE).fill(null)).slice(0, INV_SIZE);
            this.time = data.time; this.day = data.day;
            this.rain = { on: false, start: data.rain.start, end: data.rain.end, drops: [] };
            this.stats = Object.assign({ crafted: {}, placed: {}, harvested: {}, killed: {}, tilled: 0, planted: 0, discovered: {} }, data.stats);
            this.objective = data.objective || 0;
            this.creatures = []; this.particles = []; this.texts = [];
            this.drops = (data.drops || []).filter(d => ITEMS[d.id]).map(d => ({
                id: d.id, n: d.n, x: d.x, y: d.y, z: 0, vx: 0, vy: 0, vz: 0, t: Math.max(0.35, d.t || 0)
            }));
            return true;
        } catch (e) {
            console.warn('load failed', e);
            return false;
        }
    }
};

// ── tiny procedural sound effects (WebAudio, no assets) ──
const Sfx = {
    ctx: null, on: true, _last: {},
    ensure() {
        if (this.ctx) return;
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
    },
    play(kind) {
        if (!this.on || !this.ctx) return;
        const now = this.ctx.currentTime;
        if (this._last[kind] && now - this._last[kind] < 0.05) return;
        this._last[kind] = now;
        const presets = {
            chop: [180, 0.08, 'square', 0.06, -60],
            mine: [320, 0.07, 'square', 0.05, -120],
            break: [120, 0.18, 'sawtooth', 0.07, -60],
            pick: [520, 0.06, 'triangle', 0.06, 200],
            pickup: [760, 0.05, 'triangle', 0.04, 300],
            hit: [140, 0.1, 'square', 0.08, -80],
            craft: [440, 0.12, 'triangle', 0.06, 220],
            build: [220, 0.12, 'square', 0.06, -40],
            dig: [90, 0.1, 'sawtooth', 0.05, -20],
            water: [600, 0.12, 'sine', 0.04, -300],
            quest: [660, 0.25, 'triangle', 0.07, 330]
        };
        const pr = presets[kind];
        if (!pr) return;
        const [f, dur, type, vol, slide] = pr;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f, now);
        o.frequency.linearRampToValueAtTime(Math.max(40, f + slide), now + dur);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(now); o.stop(now + dur + 0.02);
    }
};
