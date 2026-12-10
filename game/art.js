// ============================================================
// KAELITH RUUN — PIXEL ART
// Hand-authored ASCII sprites + procedural terrain. Every
// sprite is rasterised once into a cached canvas.
// ============================================================
'use strict';

const PAL = {
    K: '#1b1626', x: '#3a3448',
    b: '#5e3a28', B: '#8a5636', n: '#b97a4a',
    d: '#1f4a2a', g: '#2f6d3a', G: '#3f9447', l: '#79c25a',
    s: '#555c6b', S: '#858d9c', w: '#c4cad4', W: '#f2efe6',
    u: '#28508f', U: '#3f78c2', c: '#86c9f2',
    y: '#d7c08a', Y: '#ecdcae',
    r: '#8e2a2a', R: '#d9473a',
    o: '#e07b2a', O: '#f5c443',
    p: '#f0b48c', P: '#c4835e',
    v: '#4d2f78', V: '#8b62cf',
    q: '#a8532a', Q: '#e08b52',
    i: '#7d8794', I: '#cfd6de',
    m: '#7a5232', M: '#a8774a',
    e: '#b8d0d8'
};

// Material colour slots for recolourable templates (1 = main, 2 = shade, 3 = shine)
const MAT = {
    flint:   { 1: '#6b7078', 2: '#454a52', 3: '#a6adb6' },
    copper:  { 1: '#d9824a', 2: '#9e4f26', 3: '#f4b98a' },
    iron:    { 1: '#b9c2cc', 2: '#7d8794', 3: '#eef2f6' },
    crystal: { 1: '#9b6ff0', 2: '#5e3aa8', 3: '#e0ccff' },
    leather: { 1: '#8a5a34', 2: '#5e3a20', 3: '#b78657' },
    wood:    { 1: '#8a5636', 2: '#5e3a28', 3: '#b97a4a' }
};

const Art = {
    cache: {},

    // Rasterise ASCII rows to a canvas. `extra` overrides palette chars.
    px(rows, extra) {
        const h = rows.length;
        let w = 0;
        for (const r of rows) w = Math.max(w, r.length);
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        for (let y = 0; y < h; y++) {
            const row = rows[y];
            for (let x = 0; x < row.length; x++) {
                const ch = row[x];
                if (ch === '.' || ch === ' ') continue;
                const col = (extra && extra[ch]) || PAL[ch];
                if (!col) continue;
                ctx.fillStyle = col;
                ctx.fillRect(x, y, 1, 1);
            }
        }
        return cv;
    },

    get(key) { return this.cache[key] || null; },

    flipX(cv) {
        const o = document.createElement('canvas');
        o.width = cv.width; o.height = cv.height;
        const ctx = o.getContext('2d');
        ctx.translate(cv.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(cv, 0, 0);
        return o;
    },

    tint(cv, color, alpha) {
        const o = document.createElement('canvas');
        o.width = cv.width; o.height = cv.height;
        const ctx = o.getContext('2d');
        ctx.drawImage(cv, 0, 0);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, o.width, o.height);
        return o;
    },

    init() {
        const S = SPRITES;
        const c = this.cache;

        // ── world nodes ──
        c.tree = this.px(S.tree);
        c.pine = this.px(S.pine);
        c.dead_tree = this.px(S.dead_tree);
        c.stump = this.px(S.stump);
        c.boulder = this.px(S.rock, { '*': PAL.S });
        c.coal_seam = this.px(S.rock, { '*': '#141018', S: '#6a707c', w: '#9aa1ad' });
        c.copper_vein = this.px(S.rock, { '*': '#e8935a' });
        c.iron_vein = this.px(S.rock, { '*': '#d0a088', S: '#8e8078', w: '#b8aaa0', s: '#5e524c' });
        c.crystal_node = this.px(S.crystal);
        c.clay_pit = this.px(S.clay_pit);
        c.pebbles = this.px(S.pebbles);
        c.twigs = this.px(S.twigs);
        c.grass_tuft = this.px(S.grass_tuft);
        c.reeds = this.px(S.reeds);
        c.berry_bush = this.px(S.bush);
        c.bush_bare = this.px(S.bush, { R: PAL.G });
        c.wild_carrot = this.px(S.wild_carrot);
        c.wild_pumpkin = this.px(S.pumpkin);
        c.mushroom_node = this.px(S.mushroom);

        // ── structures ──
        c.torch = this.px(S.torch);
        c.campfire = this.px(S.campfire);
        c.workbench = this.px(S.workbench);
        c.furnace = this.px(S.furnace);
        c.anvil = this.px(S.anvil);
        c.cooking_pot = this.px(S.pot);
        c.chest = this.px(S.chest);
        c.bed = this.px(S.bed);
        c.wood_wall = this.px(S.wall);
        c.stone_wall = this.px(S.wall, { n: PAL.w, B: PAL.S, b: PAL.s });
        c.wood_door = this.px(S.door);
        c.wood_floor = this.px(S.floor);
        c.fence = this.px(S.fence);
        c.sprinkler = this.px(S.sprinkler);
        c.auto_drill = this.px(S.drill);
        c.grave = this.px(S.grave);

        // ── creatures (authored facing left; right = flipped) ──
        for (const k of ['rabbit', 'boar', 'wolf', 'slime', 'skeleton', 'wraith']) {
            c[k] = this.px(S[k]);
            c[k + '_r'] = this.flipX(c[k]);
            c[k + '_hit'] = this.tint(c[k], '#ffffff', 0.85);
            c[k + '_r_hit'] = this.flipX(c[k + '_hit']);
        }

        // ── player ──
        for (const dir of ['down', 'up', 'side']) {
            for (let f = 0; f < 3; f++) {
                const rows = S['player_' + dir].concat(S.legs[f]);
                c[`player_${dir}_${f}`] = this.px(rows);
            }
        }
        for (let f = 0; f < 3; f++) {
            c[`player_left_${f}`] = this.flipX(c[`player_side_${f}`]);
            c[`player_right_${f}`] = c[`player_side_${f}`];
            c[`player_hurt_${f}`] = this.tint(c[`player_down_${f}`], '#ff4040', 0.6);
        }

        this.buildIcons();
    },

    // ── item icons ──
    buildIcons() {
        const S = SPRITES;
        const c = this.cache;
        const I = (key, cv) => { c['icon_' + key] = cv; };
        const tpl = (rows, mat, extra) => this.px(rows, Object.assign({}, mat, extra || {}));

        I('stick', this.px(S.i_stick));
        I('fiber', this.px(S.i_fiber));
        I('flint', this.px(S.i_flint));
        I('stone', tpl(S.i_ore, { 1: PAL.S }));
        I('log', this.px(S.i_log));
        I('clay', this.px(S.i_clay));
        I('coal', tpl(S.i_ore, { 1: '#141018' }, { S: '#4a4552', w: '#6e6878', s: '#2c2834' }));
        I('ore_copper', tpl(S.i_ore, { 1: '#e8935a' }));
        I('ore_iron', tpl(S.i_ore, { 1: '#d0a088' }, { S: '#8e8078', w: '#b8aaa0' }));
        I('crystal', this.px(S.i_crystal));
        I('hide', this.px(S.i_hide));
        I('bone', this.px(S.i_bone));
        I('gel', this.px(S.i_gel));
        I('wheat', this.px(S.i_wheat));
        I('rope', this.px(S.i_rope));
        I('plank', this.px(S.i_plank));
        I('brick', this.px(S.i_brick));
        I('bar_copper', tpl(S.i_bar, MAT.copper));
        I('bar_iron', tpl(S.i_bar, MAT.iron));
        I('leather', tpl(S.i_leather, MAT.leather));
        I('bonemeal', tpl(S.i_bag, { 1: '#e9e4d4', 2: '#b9b2a0' }));
        I('berries', this.px(S.i_berries));
        I('mushroom', this.px(S.mushroom));
        I('carrot', this.px(S.i_carrot));
        I('pumpkin', this.px(S.pumpkin));
        I('meat', this.px(S.i_meat));
        I('cooked_meat', this.px(S.i_meat, { R: '#8a4a2a', r: '#5a2e1a', p: '#b87a4a' }));
        I('roast_carrot', this.px(S.i_carrot, { o: '#b85a1a', O: '#d88a3a' }));
        I('skewer', this.px(S.i_skewer));
        I('bread', this.px(S.i_bread));
        I('baked_pumpkin', this.px(S.pumpkin, { o: '#b0581e', O: '#d8892e' }));
        I('stew', this.px(S.i_bowl, { 1: '#9a5a2a', 2: '#d88a3a', 3: '#6a8a3a' }));
        I('pie', this.px(S.i_pie));
        I('seeds_wheat', tpl(S.i_bag, { 1: '#d8c08a', 2: '#e6c35a' }));
        I('seeds_carrot', tpl(S.i_bag, { 1: '#d8c08a', 2: '#e88a36' }));
        I('seeds_pumpkin', tpl(S.i_bag, { 1: '#d8c08a', 2: '#c0601a' }));

        I('axe_flint', tpl(S.i_axe, MAT.flint));
        I('pick_flint', tpl(S.i_pick, MAT.flint));
        I('axe_copper', tpl(S.i_axe, MAT.copper));
        I('pick_copper', tpl(S.i_pick, MAT.copper));
        I('axe_iron', tpl(S.i_axe, MAT.iron));
        I('pick_iron', tpl(S.i_pick, MAT.iron));
        I('hoe', tpl(S.i_hoe, MAT.wood));
        I('can', tpl(S.i_can, MAT.copper));
        I('club', this.px(S.i_club));
        I('spear', tpl(S.i_spear, MAT.flint));
        I('sword_copper', tpl(S.i_sword, MAT.copper));
        I('sword_iron', tpl(S.i_sword, MAT.iron));
        I('sword_crystal', tpl(S.i_sword, MAT.crystal));
        I('armor_leather', tpl(S.i_armor, MAT.leather));
        I('armor_copper', tpl(S.i_armor, MAT.copper));
        I('armor_iron', tpl(S.i_armor, MAT.iron));
        I('torch', this.px(S.i_torch));
        I('hand', this.px(S.i_hand));

        // structure icons reuse the structure sprite, fitted to 16x16
        for (const k of Object.keys(STRUCTURES)) {
            const src = c[STRUCTURES[k].sprite];
            if (!src) continue;
            const cv = document.createElement('canvas');
            cv.width = 16; cv.height = 16;
            const ctx = cv.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            const sc = Math.min(16 / src.width, 16 / src.height);
            const w = Math.round(src.width * sc), h = Math.round(src.height * sc);
            ctx.drawImage(src, Math.floor((16 - w) / 2), 16 - h, w, h);
            I('s_' + k, cv);
        }
        c['icon_torch'] = c['icon_torch'] || c['icon_s_torch'];
    },

    icon(itemId) {
        const item = ITEMS[itemId];
        if (!item) return this.cache.icon_hand;
        return this.cache['icon_' + item.icon] || this.cache.icon_hand;
    },

    _iconURLs: {},
    iconURL(itemId) {
        if (this._iconURLs[itemId]) return this._iconURLs[itemId];
        const cv = this.icon(itemId);
        let url = '';
        try { url = cv.toDataURL(); } catch (e) { url = ''; }
        this._iconURLs[itemId] = url;
        return url;
    },
    iconKeyURL(key) {
        const k = 'k_' + key;
        if (this._iconURLs[k]) return this._iconURLs[k];
        const cv = this.cache['icon_' + key];
        let url = '';
        try { url = cv ? cv.toDataURL() : ''; } catch (e) { url = ''; }
        this._iconURLs[k] = url;
        return url;
    },

    // ── procedural terrain textures ──
    TILE_COLORS: {
        [T.DEEP]:   ['#214c8a', '#1c4178', '#2a5a9c'],
        [T.WATER]:  ['#2f68b0', '#28599a', '#4b86cc'],
        [T.SAND]:   ['#dcc48c', '#c9ae72', '#ecdcae'],
        [T.GRASS]:  ['#3d8a44', '#337a3b', '#52a556'],
        [T.FOREST]: ['#2c6236', '#24532d', '#3a7a40'],
        [T.MUD]:    ['#4f5236', '#41442c', '#5f6440'],
        [T.STONE]:  ['#6c7280', '#5a5f6b', '#858c99'],
        [T.ASH]:    ['#3f3a3d', '#332f31', '#4d4649'],
        [T.SOIL]:   ['#6a4528', '#553620', '#7a5532']
    },

    rng(seed) {
        let s = seed >>> 0;
        return () => {
            s = (s + 0x6D2B79F5) >>> 0;
            let t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    },

    // Draw one terrain tile into ctx at (ox, oy)
    drawTile(ctx, type, ox, oy, seed, wet) {
        const cols = this.TILE_COLORS[type] || this.TILE_COLORS[T.GRASS];
        const r = this.rng(seed);
        ctx.fillStyle = cols[0];
        ctx.fillRect(ox, oy, 16, 16);

        if (type === T.SOIL) {
            const base = wet ? '#4a3019' : cols[0];
            const furrow = wet ? '#36220f' : cols[1];
            const ridge = wet ? '#5a3a20' : cols[2];
            ctx.fillStyle = base; ctx.fillRect(ox, oy, 16, 16);
            for (let y = 1; y < 16; y += 4) {
                ctx.fillStyle = furrow; ctx.fillRect(ox + 1, oy + y, 14, 1);
                ctx.fillStyle = ridge; ctx.fillRect(ox + 1, oy + y + 1, 14, 1);
            }
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.fillRect(ox, oy, 16, 1); ctx.fillRect(ox, oy, 1, 16);
            return;
        }

        const n = type === T.WATER || type === T.DEEP ? 10 : 22;
        for (let i = 0; i < n; i++) {
            ctx.fillStyle = cols[r() < 0.5 ? 1 : 2];
            const x = Math.floor(r() * 16), y = Math.floor(r() * 16);
            ctx.fillRect(ox + x, oy + y, r() < 0.3 ? 2 : 1, 1);
        }

        if (type === T.GRASS || type === T.FOREST) {
            // grass blades
            ctx.fillStyle = cols[2];
            for (let i = 0; i < 4; i++) {
                const x = Math.floor(r() * 15), y = 2 + Math.floor(r() * 13);
                ctx.fillRect(ox + x, oy + y, 1, 2);
                ctx.fillRect(ox + x + 1, oy + y - 1, 1, 1);
            }
            if (type === T.GRASS && r() < 0.12) {
                ctx.fillStyle = r() < 0.5 ? '#f2efe6' : '#f5c443';
                ctx.fillRect(ox + 3 + Math.floor(r() * 10), oy + 3 + Math.floor(r() * 10), 1, 1);
            }
            if (type === T.FOREST && r() < 0.3) {
                ctx.fillStyle = '#6b5a2a';
                ctx.fillRect(ox + Math.floor(r() * 14), oy + Math.floor(r() * 14), 2, 1);
            }
        } else if (type === T.STONE) {
            ctx.fillStyle = cols[1];
            const x = Math.floor(r() * 10), y = Math.floor(r() * 12);
            ctx.fillRect(ox + x, oy + y, 4, 1);
            ctx.fillRect(ox + x + 3, oy + y + 1, 1, 2);
        } else if (type === T.ASH && r() < 0.2) {
            ctx.fillStyle = '#c0582a';
            ctx.fillRect(ox + Math.floor(r() * 15), oy + Math.floor(r() * 15), 1, 1);
        } else if (type === T.MUD && r() < 0.35) {
            ctx.fillStyle = '#3a4a48';
            ctx.fillRect(ox + 2 + Math.floor(r() * 9), oy + 3 + Math.floor(r() * 9), 4, 2);
        }
    }
};

// ============================================================
// SPRITE SHEETS (ASCII). '.' = transparent.
// ============================================================
const SPRITES = {
    tree: [
        '.....KKKKKK.....',
        '...KKdgGGGdKK...',
        '..KdgGGGlGGGdK..',
        '.KdGGlGGGGGlGdK.',
        '.KgGGGGGGlGGGgK.',
        'KdGlGGGGGGGGGGdK',
        'KdGGGGlGGGGGlGdK',
        'KdgGGGGGGGGGGgdK',
        '.KdGGlGGGGGGGdK.',
        '.KddGGGGGlGGddK.',
        '..KdddgGGgdddK..',
        '...KKddddddKK...',
        '.....KKbBKK.....',
        '......KbBK......',
        '......KbBK......',
        '.....KbbBBK.....',
        '....KKKKKKKK....'
    ],
    pine: [
        '.......KK.......',
        '......KdgK......',
        '.....KdGGdK.....',
        '....KdGlGGdK....',
        '.....KdGGdK.....',
        '....KdGGGGdK....',
        '...KdGlGGGGdK...',
        '....KdGGGGdK....',
        '...KdGGGlGGdK...',
        '..KdGGGGGGGGdK..',
        '...KddGGGGddK...',
        '..KdGGGlGGGGdK..',
        '.KdGGGGGGGGlGdK.',
        '.KdddgGGGGgdddK.',
        '..KKKKKbBKKKKK..',
        '......KbBK......',
        '.....KKKKKK.....'
    ],
    dead_tree: [
        '...K......K.....',
        '..KbK....KbK....',
        '...KbK..KbK..K..',
        '....KbKKbK..KbK.',
        '.K...KbbK..KbK..',
        'KbK..KbbK.KbK...',
        '.KbK.KbbKKbK....',
        '..KbKKbbbbK.....',
        '...KbbbbbK......',
        '.....KbbK.......',
        '.....KbBK.......',
        '.....KbBK.......',
        '....KbbBBK......',
        '...KKKKKKKK.....'
    ],
    stump: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '.....KKKKKK.....',
        '....KnMnnMnK....',
        '....KbnMMnbK....',
        '....KbBbbBbK....',
        '...KbbBbbBbbK...',
        '...KKKKKKKKKK...',
        '................'
    ],
    rock: [
        '................',
        '................',
        '................',
        '.....KKKKK......',
        '...KKSSwSSKK....',
        '..KSS*wSSS*SK...',
        '..KSSSSS*SSsK...',
        '.KS*wSSSSSSssK..',
        '.KSSSS*SSS*sssK.',
        '.KsSSSSSSsssssK.',
        '.Ks*SSSS*ss*ssK.',
        '.KxssssssssxxxK.',
        '..KKxxxxxxxxKK..',
        '....KKKKKKKK....',
        '................',
        '................'
    ],
    crystal: [
        '.......K........',
        '......KVK.......',
        '......KVK..K....',
        '...K..KWVK.KVK..',
        '..KVK.KVVK.KVK..',
        '..KWVKKVVKKVVK..',
        '..KVVKVWVVKVK...',
        '...KVKVVVVKVK...',
        '...KvVVVVVvVK...',
        '....KvvVvvvK....',
        '...KxxxxxxxxK...',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................'
    ],
    clay_pit: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '....KKKKKKK.....',
        '...KMPPMPPPK....',
        '..KPPMPPPMPPK...',
        '..KPPPPMPPPPK...',
        '...KKKKKKKKK....',
        '................',
        '................',
        '................',
        '................'
    ],
    pebbles: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '.........KK.....',
        '...KK...KSwK....',
        '..KSwK..KSSK....',
        '..KSsK...KK.KK..',
        '...KK......KxsK.',
        '...........KKK..',
        '................',
        '................'
    ],
    twigs: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '.........K......',
        '....K...KnK.....',
        '...KnK.KnK......',
        '....KnKnK..KK...',
        '.....KnK..KnnK..',
        '....KnKnKKnK....',
        '...KnK.KnnK.....',
        '....K...KK......',
        '................'
    ],
    grass_tuft: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '.......K........',
        '...K..KlK..K....',
        '..KlK.KlK.KlK...',
        '..KGlKKGKKlGK...',
        '...KGlGGGlGK....',
        '...KdGGGGGdK....',
        '....KdddddK.....',
        '.....KKKKK......',
        '................',
        '................',
        '................'
    ],
    reeds: [
        '................',
        '................',
        '...K.......K....',
        '..KMK..K..KMK...',
        '..KMK.KMK.KMK...',
        '..KlK.KMK.KlK...',
        '..KlK.KlK.KlK...',
        '..KGK.KlK.KGK...',
        '..KGKKKGKKKGK...',
        '..KGlKGGGKlGK...',
        '...KGGGGGGGK....',
        '...KdGGGGGdK....',
        '....KKKKKKK.....',
        '................',
        '................',
        '................'
    ],
    bush: [
        '................',
        '................',
        '................',
        '.....KKKKK......',
        '...KKdGGGdKK....',
        '..KdGRGGlGRdK...',
        '.KdGGGGRGGGGdK..',
        '.KGRGlGGGGRGGK..',
        '.KdGGGGRGlGGdK..',
        '.KdGRGGGGGRGdK..',
        '..KdGGGRGGGdK...',
        '...KKdddddKK....',
        '.....KKKKK......',
        '................',
        '................',
        '................'
    ],
    wild_carrot: [
        '................',
        '................',
        '................',
        '................',
        '.....K..K.......',
        '....KlK.KlK.....',
        '...KlGKKlGK.....',
        '....KGlGlK......',
        '.....KGGK.......',
        '.....KooK.......',
        '.....KoOK.......',
        '......KoK.......',
        '......KK........',
        '................',
        '................',
        '................'
    ],
    pumpkin: [
        '................',
        '................',
        '................',
        '................',
        '.......KK.......',
        '......KgK.......',
        '....KKKgKKK.....',
        '...KoOoKoOoK....',
        '..KoOooKoOooK...',
        '..KooooKooooK...',
        '..KooooKooooK...',
        '...KoooKoooK....',
        '....KKKKKKK.....',
        '................',
        '................',
        '................'
    ],
    mushroom: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '.....KKKKK......',
        '....KRWRRRK.....',
        '...KRRRRWRRK....',
        '...KKKKKKKKK....',
        '......KWK.......',
        '......KWK.......',
        '.....KWWWK......',
        '.....KKKKK......',
        '................',
        '................',
        '................'
    ],

    // ── structures ──
    torch: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '......KKK.......',
        '......KbK.......',
        '......KbK.......',
        '......KBK.......',
        '......KbK.......',
        '......KbK.......',
        '.....KbbbK......',
        '.....KKKKK......',
        '................',
        '................'
    ],
    campfire: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '...KKbnbbnbKK...',
        '..KSKbBbbBbKSK..',
        '.KSSKKKKKKKKSSK.',
        '.KsSSKSSSSKSSsK.',
        '..KKKKKKKKKKKK..',
        '................',
        '................'
    ],
    workbench: [
        '................',
        '................',
        '................',
        '.......KK.......',
        '......KSSK......',
        '..KKKKKKKKKKKK..',
        '.KnnnnnnnnnnnnK.',
        '.KBBBBBBBBBBBBK.',
        '.KbKKKKKKKKKKbK.',
        '.KbK.KBK....KbK.',
        '.KbK.KbK....KbK.',
        '.KbK........KbK.',
        '.KKK........KKK.',
        '................',
        '................',
        '................'
    ],
    furnace: [
        '................',
        '.....KKKKKK.....',
        '....KSSSSSSK....',
        '...KSSwSSSSSK...',
        '..KSSSSSSwSSSK..',
        '..KSKKKKKKKKSK..',
        '..KSKoOoOoOKSK..',
        '..KSKORoORoKSK..',
        '..KSKKKKKKKKSK..',
        '..KsSSSSSSSSsK..',
        '..KssSSSSSSssK..',
        '..KKKKKKKKKKKK..',
        '................',
        '................',
        '................',
        '................'
    ],
    anvil: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '..KKKKKKKKKKK...',
        '.KIIIIIIIIIIiK..',
        '..KKiiiiiiiKK...',
        '.....KiiiK......',
        '.....KiiiK......',
        '....KiiiiiK.....',
        '...KbbbbbbbK....',
        '...KBBBBBBBK....',
        '...KKKKKKKKK....',
        '................',
        '................'
    ],
    pot: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '....KKKKKKKK....',
        '...KiiiiiiiiK...',
        '..KKKKKKKKKKKK..',
        '..KIIIIIIIIIIK..',
        '..KIiiiiiiiiIK..',
        '..KiiiiiiiiiiK..',
        '...KiiiiiiiiK...',
        '...KbKKKKKKbK...',
        '..KKbK....KbKK..',
        '................',
        '................'
    ],
    chest: [
        '................',
        '................',
        '................',
        '................',
        '...KKKKKKKKKK...',
        '..KnBBBBBBBBnK..',
        '..KBnnnnnnnnBK..',
        '..KKKKKOOKKKKK..',
        '..KBBBBOOBBBBK..',
        '..KBbbbbbbbbBK..',
        '..KBbbbbbbbbBK..',
        '..KnBBBBBBBBnK..',
        '..KKKKKKKKKKKK..',
        '................',
        '................',
        '................'
    ],
    bed: [
        '................',
        '..KKKKKKKKKKKK..',
        '..KbWWWWKRRRbK..',
        '..KbWWWWKRRRbK..',
        '..KbKKKKKRRRbK..',
        '..KbRRRRRRRRbK..',
        '..KbRRRRRRRRbK..',
        '..KbRRRRRRRRbK..',
        '..KbrrrrrrrrbK..',
        '..KbbbbbbbbbbK..',
        '..KKKKKKKKKKKK..',
        '..KbK......KbK..',
        '..KKK......KKK..',
        '................',
        '................',
        '................'
    ],
    wall: [
        'KKKKKKKKKKKKKKKK',
        'KnnnnnnKnnnnnnnK',
        'KBBBBBBKBBBBBBBK',
        'KBBBBBBKBBBBBBBK',
        'KKKKKKKKKKKKKKKK',
        'KnnnKnnnnnnKnnnK',
        'KBBBKBBBBBBKBBBK',
        'KBBBKBBBBBBKBBBK',
        'KKKKKKKKKKKKKKKK',
        'KnnnnnnKnnnnnnnK',
        'KBBBBBBKBBBBBBBK',
        'KbbbbbbKbbbbbbbK',
        'KKKKKKKKKKKKKKKK',
        'KbbbbbbbbbbbbbbK',
        'KbbbbbbbbbbbbbbK',
        'KKKKKKKKKKKKKKKK'
    ],
    door: [
        'KKKKKKKKKKKKKKKK',
        'KbKnnnnnnnnnnKbK',
        'KbKBBBBBBBBBBKbK',
        'KbKBKBBBBBBKBKbK',
        'KbKBKBBBBBBKBKbK',
        'KbKBKBBBBBBKBKbK',
        'KbKBBBBBBBOOBKbK',
        'KbKBBBBBBBOOBKbK',
        'KbKBKBBBBBBKBKbK',
        'KbKBKBBBBBBKBKbK',
        'KbKBKBBBBBBKBKbK',
        'KbKBBBBBBBBBBKbK',
        'KbKbbbbbbbbbbKbK',
        'KbKKKKKKKKKKKKbK',
        'KbbbbbbbbbbbbbbK',
        'KKKKKKKKKKKKKKKK'
    ],
    floor: [
        'nBBBBBBbnBBBBBBb',
        'BBBBBBBbBBBBBBBb',
        'BBBBBBBbBBBBBBBb',
        'bbbbbbbbbbbbbbbb',
        'BBBbnBBBBBBbnBBB',
        'BBBbBBBBBBBbBBBB',
        'BBBbBBBBBBBbBBBB',
        'bbbbbbbbbbbbbbbb',
        'nBBBBBBbnBBBBBBb',
        'BBBBBBBbBBBBBBBb',
        'BBBBBBBbBBBBBBBb',
        'bbbbbbbbbbbbbbbb',
        'BBBbnBBBBBBbnBBB',
        'BBBbBBBBBBBbBBBB',
        'BBBbBBBBBBBbBBBB',
        'bbbbbbbbbbbbbbbb'
    ],
    fence: [
        '................',
        '................',
        '................',
        '..KK......KK....',
        '.KnBK....KnBK...',
        'KKKKKKKKKKKKKKKK',
        'KnnnnnnnnnnnnnnK',
        'KKBKKKKKKKKKBKKK',
        '.KBK......KBK...',
        'KKKKKKKKKKKKKKKK',
        'KbbbbbbbbbbbbbbK',
        'KKBKKKKKKKKKBKKK',
        '.KbK......KbK...',
        '.KKK......KKK...',
        '................',
        '................'
    ],
    sprinkler: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '.......KK.......',
        '......KQQK......',
        '.......KK.......',
        '......KqqK......',
        '.....KQqqQK.....',
        '....KqqqqqqK....',
        '....KKKKKKKK....',
        '................',
        '................',
        '................'
    ],
    drill: [
        '.....KKKKKK.....',
        '....KiIIIIiK....',
        '....KiKKKKiK....',
        '....KiKVVKiK....',
        '....KiKKKKiK....',
        '...KKiiiiiiKK...',
        '..KIIIIIIIIIIK..',
        '..KiiiiiiiiiiK..',
        '..KKKKKiiKKKKK..',
        '......KiiK......',
        '......KIiK......',
        '.......KK.......',
        '................',
        '................',
        '................',
        '................'
    ],
    grave: [
        '................',
        '................',
        '................',
        '....KKKKKKK.....',
        '...KMBBBBBMK....',
        '...KBKKOKKBK....',
        '...KBMMMMMBK....',
        '...KBBBBBBBK....',
        '...KKKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................'
    ],

    // ── creatures (facing left) ──
    rabbit: [
        '................',
        '................',
        '................',
        '....KK..........',
        '...KWK..........',
        '...KWKKK........',
        '....KWKWK.......',
        '...KWWWWWKKK....',
        '..KWKWWWWWWWK...',
        '..KRWWWWWWWWWK..',
        '...KWWWWWWWWWK..',
        '....KWWKKKWWK...',
        '....KKK...KKK...',
        '................',
        '................',
        '................'
    ],
    boar: [
        '................',
        '................',
        '................',
        '................',
        '....KK...KK.....',
        '...KbbKKKbbK....',
        '..KbBBbbbBBbKK..',
        '.KbBBBBBBBBBbbK.',
        'KWbKBBBBBBBBBbK.',
        'KPbbBBBBBBBBBbK.',
        '.KKbbBBBBBBBbbK.',
        '..KbbbbbbbbbbK..',
        '..KbK.KbK.KbK...',
        '..KKK.KKK.KKK...',
        '................',
        '................'
    ],
    wolf: [
        '................',
        '................',
        '................',
        '..KK............',
        '.KsK.KK.........',
        '.KsSKsK.........',
        'KSSSSSKKKKKK..K.',
        'KRKSSSSSSSSSKKsK',
        '.KSSSSSSSSSSSsK.',
        '..KSSSSSSSSSSK..',
        '...KSSSSSSSSK...',
        '...KsK.KsKsK....',
        '...KxK.KxKxK....',
        '...KKK.KKKKK....',
        '................',
        '................'
    ],
    slime: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '......KKKK......',
        '....KKlllGKK....',
        '...KlWlGGGGGK...',
        '..KlWWGGGGGGGK..',
        '..KGlGKGGGKGGK..',
        '..KGGGKGGGKGGK..',
        '..KGGGGGGGGGdK..',
        '..KdGGGGGGGddK..',
        '...KKKKKKKKKK...',
        '................',
        '................'
    ],
    skeleton: [
        '.....KKKKK......',
        '....KWWWWWK.....',
        '...KWWWWWWWK....',
        '...KWKKWKKWK....',
        '...KWKRWKRWK....',
        '...KWWWWWWWK....',
        '....KWKWKWK.....',
        '.....KKKKK......',
        '....KKWWWKK.....',
        '...KWKKWKKWK....',
        '...KWKWWWKWK....',
        '...KK.KWK.KK....',
        '.....KWKWK......',
        '.....KW.WK......',
        '.....KK.KK......',
        '................'
    ],
    wraith: [
        '................',
        '.....KKKKK......',
        '....KvvvvvK.....',
        '...KvVVVVVvK....',
        '...KvRVVVRvK....',
        '...KvVVVVVvK....',
        '..KvVVVVVVVvK...',
        '.KvVVvVVVvVVvK..',
        '.KvV.KvVVvK.VvK.',
        '..KvVVVVVVVvK...',
        '...KvVvVvVvK....',
        '...KvK.vK.vK....',
        '....K..K..K.....',
        '................',
        '................',
        '................'
    ],

    // ── player (body rows 0-11, legs appended per frame) ──
    player_down: [
        '.....KKKKKK.....',
        '....KvvvvvvK....',
        '...KvVVVVVVvK...',
        '...KvppppppvK...',
        '...KvpKppKpvK...',
        '...KvppppppvK...',
        '....KvPPPPvK....',
        '...KKvvvvvvKK...',
        '..KpKvVvvVvKpK..',
        '..KpKvvOOvvKpK..',
        '..KKKvvvvvvKKK..',
        '....KbbbbbbK....'
    ],
    player_up: [
        '.....KKKKKK.....',
        '....KvvvvvvK....',
        '...KvVVVVVVvK...',
        '...KvVVVVVVvK...',
        '...KvvVVVVvvK...',
        '...KvvvvvvvvK...',
        '....KvvvvvvK....',
        '...KKvvvvvvKK...',
        '..KpKvVvvVvKpK..',
        '..KpKvvvvvvKpK..',
        '..KKKvvvvvvKKK..',
        '....KbbbbbbK....'
    ],
    player_side: [
        '......KKKKK.....',
        '.....KvvvvvK....',
        '....KvVVVVvvK...',
        '....KvVVppppK...',
        '....KvVVppKpK...',
        '....KvVVppppK...',
        '.....KvvPPPK....',
        '....KKvvvvvK....',
        '....KvVvvKpK....',
        '....KvvOvKpK....',
        '....KKvvvvKK....',
        '.....KbbbbK.....'
    ],
    legs: [
        ['....KbK..KbK....', '....KxK..KxK....', '....KKK..KKK....', '................'],
        ['....KbK..KbK....', '....KxK..KbK....', '....KKK..KxK....', '.........KKK....'],
        ['....KbK..KbK....', '....KbK..KxK....', '....KxK..KKK....', '....KKK.........']
    ],

    // ── item icons ──
    i_hand: [
        '................',
        '................',
        '......K.K.K.....',
        '.....KpKpKpK....',
        '.....KpKpKpKK...',
        '.....KpKpKpKpK..',
        '..KK.KpppppKpK..',
        '..KpKKpppppppK..',
        '...KpKppppppPK..',
        '....KpppppppPK..',
        '....KPpppppPK...',
        '.....KPPPPPK....',
        '......KKKKK.....',
        '................',
        '................',
        '................'
    ],
    i_stick: [
        '................',
        '................',
        '............KK..',
        '...........KnK..',
        '..........KnBK..',
        '.........KnBK...',
        '........KnBK....',
        '.......KnBKK....',
        '......KnBKnK....',
        '.....KnBK.KK....',
        '....KnBK........',
        '...KnBK.........',
        '..KnBK..........',
        '..KBK...........',
        '..KK............',
        '................'
    ],
    i_fiber: [
        '................',
        '................',
        '....K....K......',
        '...KlK..KlK..K..',
        '...KlK..KGK.KlK.',
        '...KGK.KlGK.KGK.',
        '...KGKKKGK.KlK..',
        '....KGlKGKKGK...',
        '....KGKlGGlK....',
        '.....KGGGGK.....',
        '.....KdddGK.....',
        '.....KdGGdK.....',
        '......KKKK......',
        '................',
        '................',
        '................'
    ],
    i_flint: [
        '................',
        '................',
        '................',
        '.......KK.......',
        '......KwSK......',
        '.....KwSSsK.....',
        '.....KSSSsK.....',
        '....KwSSssxK....',
        '....KSSSssxK....',
        '...KSSSsssxxK...',
        '...KSsssxxxxK...',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................'
    ],
    i_ore: [
        '................',
        '................',
        '................',
        '................',
        '.....KKKKK......',
        '....KKw1SSKK....',
        '...KSwSSs1SSK...',
        '...KS1SSSSsSK...',
        '..KSSSs1SS1ssK..',
        '..KsSSSSSssssK..',
        '..Ks1sssss1sxK..',
        '...KKxxxxxxKK...',
        '.....KKKKKK.....',
        '................',
        '................',
        '................'
    ],
    i_log: [
        '................',
        '................',
        '................',
        '................',
        '..KKKKKKKKKK....',
        '.KBBBBBBBBBBKK..',
        '.KnnnnnnnnnnKnK.',
        '.KBBBBBBBBBBKMnK',
        '.KbBBBbBBBBbKnMK',
        '.KbbbbbbbbbbKnnK',
        '..KKKKKKKKKKKKK.',
        '................',
        '................',
        '................',
        '................',
        '................'
    ],
    i_clay: [
        '................',
        '................',
        '................',
        '................',
        '.....KKKKKK.....',
        '...KKMMPPPPKK...',
        '..KMPPPPPPPPMK..',
        '..KPPPMPPPPPMK..',
        '..KMPPPPPPMPMK..',
        '..KMMPPPPPPMMK..',
        '...KKMMMMMMKK...',
        '.....KKKKKK.....',
        '................',
        '................',
        '................',
        '................'
    ],
    i_crystal: [
        '................',
        '................',
        '.......KK.......',
        '......KWVK......',
        '.....KWVVVK.....',
        '.....KVVVVK.....',
        '....KWVVVvVK....',
        '....KVVVVvvK....',
        '....KVVVvvvK....',
        '.....KVVvvK.....',
        '.....KVvvvK.....',
        '......KvvK......',
        '.......KK.......',
        '................',
        '................',
        '................'
    ],
    i_hide: [
        '................',
        '................',
        '................',
        '..KK.......KK...',
        '..KMKKKKKKKMK...',
        '...KMMMMMMMMK...',
        '...KMmMMMmMMK...',
        '..KMMMMMMMMMMK..',
        '..KMMMmMMMmMMK..',
        '...KMMMMMMMMK...',
        '...KMmMMMMmMK...',
        '..KMKKKKKKKKMK..',
        '..KK........KK..',
        '................',
        '................',
        '................'
    ],
    i_bone: [
        '................',
        '................',
        '................',
        '...KK......KK...',
        '..KWWK....KWWK..',
        '..KWWWKKKKWWWK..',
        '...KWWWWWWWWK...',
        '...KWeeeeeeWK...',
        '..KWWWKKKKWWWK..',
        '..KWWK....KWWK..',
        '...KK......KK...',
        '................',
        '................',
        '................',
        '................',
        '................'
    ],
    i_gel: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '......KKKK......',
        '....KKllGGKK....',
        '...KlWlGGGGGK...',
        '...KlWGGGGGGK...',
        '..KGlGGGGGGGGK..',
        '..KGGGGGGGGGdK..',
        '...KddddddddK...',
        '....KKKKKKKK....',
        '................',
        '................',
        '................'
    ],
    i_wheat: [
        '................',
        '.......K........',
        '......KOK.......',
        '.....KOyOK......',
        '......KOK.K.....',
        '.....KOyOKOK....',
        '......KOKOyOK...',
        '.....KOyKKOK....',
        '......KOK.K.....',
        '.......KyK......',
        '.......KyK......',
        '.......KyK......',
        '.......KyK......',
        '........K.......',
        '................',
        '................'
    ],
    i_rope: [
        '................',
        '................',
        '................',
        '.....KKKKK......',
        '...KKyYyYyKK....',
        '..KyKKKKKKKyK...',
        '..KYK.....KYK...',
        '..KyK.....KyK...',
        '..KYKKKKKKKYK...',
        '...KyYyYyYyKK...',
        '....KKKKKKKKyK..',
        '...........KyK..',
        '............K...',
        '................',
        '................',
        '................'
    ],
    i_plank: [
        '................',
        '................',
        '................',
        '................',
        '.KKKKKKKKKKKKKK.',
        '.KnnnnnnnnnnnnK.',
        '.KBBBBBBbBBBBBK.',
        '.KBBbBBBBBBBBBK.',
        '.KbbbbbbbbbbbbK.',
        '.KKKKKKKKKKKKKK.',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................'
    ],
    i_brick: [
        '................',
        '................',
        '................',
        '................',
        '...KKKKKKKKKK...',
        '..KRRRRRRRRRRK..',
        '..KRRrRRRRRrRK..',
        '..KrRRRRrRRRRK..',
        '..KrrrrrrrrrrK..',
        '...KKKKKKKKKK...',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................'
    ],
    i_bar: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '.....KKKKKKKK...',
        '....K33333331K..',
        '...K111111112K..',
        '..K1111111122K..',
        '..K1111111122K..',
        '..K2222222222K..',
        '..KKKKKKKKKKKK..',
        '................',
        '................',
        '................',
        '................'
    ],
    i_leather: [
        '................',
        '................',
        '................',
        '...KKKKKKKKKK...',
        '..K3111111112K..',
        '..K1111111112K..',
        '..K1121111212K..',
        '..K1111111112K..',
        '..K1111211112K..',
        '..K2222222222K..',
        '...KKKKKKKKKK...',
        '................',
        '................',
        '................',
        '................',
        '................'
    ],
    i_bag: [
        '................',
        '................',
        '................',
        '.....KKKKK......',
        '......K1K.......',
        '.....KK1KK......',
        '....K11111K.....',
        '...K1111111K....',
        '...K1112111K....',
        '...K1122211K....',
        '...K1111111K....',
        '....K11111K.....',
        '.....KKKKK......',
        '................',
        '................',
        '................'
    ],
    i_berries: [
        '................',
        '................',
        '.........K......',
        '........KgK.....',
        '.......KgK......',
        '....KKKgKKK.....',
        '...KRWKKRWK.....',
        '...KRRKKRRK.....',
        '..KKKKRWKKK.....',
        '.KRWK.KRRK......',
        '.KRRK..KK.......',
        '..KK............',
        '................',
        '................',
        '................',
        '................'
    ],
    i_carrot: [
        '................',
        '................',
        '..........K.K...',
        '.........KlKlK..',
        '........KGlGK...',
        '.......KoKGK....',
        '......KoOoK.....',
        '.....KoOoK......',
        '....KoOoK.......',
        '...KoOoK........',
        '...KooK.........',
        '..KoK...........',
        '..KK............',
        '................',
        '................',
        '................'
    ],
    i_meat: [
        '................',
        '................',
        '................',
        '.....KKKKK......',
        '...KKRRRRRKK....',
        '..KRRRpRRRRRK...',
        '..KRRRRRRRpRK...',
        '..KRpRRRRRRRK...',
        '..KrRRRRRRRrK...',
        '...KrrRRRrrKKK..',
        '....KKKKKKKWWK..',
        '..........KWWK..',
        '...........KK...',
        '................',
        '................',
        '................'
    ],
    i_skewer: [
        '................',
        '................',
        '............K...',
        '...........KnK..',
        '........KKKnK...',
        '.......KRWRK....',
        '......KRRRKK....',
        '.....KKKKnK.....',
        '....KRWRKK......',
        '...KRRRK........',
        '...KKnKK........',
        '...KnK..........',
        '..KnK...........',
        '..KK............',
        '................',
        '................'
    ],
    i_bread: [
        '................',
        '................',
        '................',
        '................',
        '.....KKKKKK.....',
        '...KKnMnMnnKK...',
        '..KnnMnnMnnMnK..',
        '..KnnnnnnnnnnK..',
        '..KMnnnnnnnnMK..',
        '..KMMMMMMMMMMK..',
        '...KKKKKKKKKK...',
        '................',
        '................',
        '................',
        '................',
        '................'
    ],
    i_bowl: [
        '................',
        '................',
        '................',
        '.....K..K.......',
        '......K..K......',
        '.....K..K.......',
        '..KKKKKKKKKKKK..',
        '..K1213121312K..',
        '..KBnnnnnnnnBK..',
        '...KBnnnnnnBK...',
        '....KBBBBBBK....',
        '.....KKKKKK.....',
        '................',
        '................',
        '................',
        '................'
    ],
    i_pie: [
        '................',
        '................',
        '................',
        '................',
        '....KKKKKKKK....',
        '..KKnMnMnMnMKK..',
        '.KnoooooooooonK.',
        '.KnoOoooOoooonK.',
        '.KMnnnnnnnnnnMK.',
        '..KMMMMMMMMMMK..',
        '...KKKKKKKKKK...',
        '................',
        '................',
        '................',
        '................',
        '................'
    ],
    i_axe: [
        '................',
        '................',
        '.......KKKK.....',
        '......K1112K....',
        '.....K311122K...',
        '.....K11122KK...',
        '......KK2KbK....',
        '........KbK.....',
        '.......KbK......',
        '......KbK.......',
        '.....KbK........',
        '....KbK.........',
        '...KbK..........',
        '...KK...........',
        '................',
        '................'
    ],
    i_pick: [
        '................',
        '................',
        '....KKKKKKK.....',
        '...K3111112K....',
        '..K12KKKKK12K...',
        '..K2K.KbK..K2K..',
        '...K.KbK....K...',
        '.....KbK........',
        '....KbK.........',
        '...KbK..........',
        '..KbK...........',
        '..KK............',
        '................',
        '................',
        '................',
        '................'
    ],
    i_hoe: [
        '................',
        '................',
        '.........KKKK...',
        '........K3112K..',
        '........K1KKK...',
        '.......KbK......',
        '......KbK.......',
        '.....KbK........',
        '....KbK.........',
        '...KbK..........',
        '..KbK...........',
        '..KK............',
        '................',
        '................',
        '................',
        '................'
    ],
    i_can: [
        '................',
        '................',
        '................',
        '.....KKKK.......',
        '....K1KK1K......',
        '...KKKKKKKK..KK.',
        '..K31111112KK1K.',
        '..K111111112K1K.',
        '..K11111111211K.',
        '..K1111111122KK.',
        '..K2111111222K..',
        '...KKKKKKKKKK...',
        '................',
        '................',
        '................',
        '................'
    ],
    i_club: [
        '................',
        '................',
        '..........KKK...',
        '.........KnBBK..',
        '........KnBMBK..',
        '.......KnBBBK...',
        '......KnBBK.....',
        '.....KBBK.......',
        '....KbK.........',
        '...KbK..........',
        '..KbK...........',
        '..KK............',
        '................',
        '................',
        '................',
        '................'
    ],
    i_spear: [
        '................',
        '............KK..',
        '...........K3K..',
        '..........K11K..',
        '.........K12K...',
        '........KyKK....',
        '.......KbK......',
        '......KbK.......',
        '.....KbK........',
        '....KbK.........',
        '...KbK..........',
        '..KbK...........',
        '..KK............',
        '................',
        '................',
        '................'
    ],
    i_sword: [
        '................',
        '.............KK.',
        '............K3K.',
        '...........K31K.',
        '..........K31K..',
        '.........K31K...',
        '........K31K....',
        '...KK..K31K.....',
        '....K2K31K......',
        '.....K22K.......',
        '.....KbK2K......',
        '....KbK.KK......',
        '...KbK..........',
        '..KOK...........',
        '..KK............',
        '................'
    ],
    i_armor: [
        '................',
        '................',
        '...KKK....KKK...',
        '..K112KKKK211K..',
        '..K1111111111K..',
        '..KK13111131KK..',
        '...K12111121K...',
        '...K11111111K...',
        '...K21111112K...',
        '...K11111111K...',
        '...K22222222K...',
        '...KKKKKKKKKK...',
        '................',
        '................',
        '................',
        '................'
    ],
    i_torch: [
        '................',
        '.......K........',
        '......KOK.......',
        '.....KORoK......',
        '.....KOROK......',
        '......KKK.......',
        '......KbK.......',
        '......KbK.......',
        '......KBK.......',
        '......KbK.......',
        '......KbK.......',
        '......KbK.......',
        '......KKK.......',
        '................',
        '................',
        '................'
    ]
};
