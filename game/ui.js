// ============================================================
// KAELITH RUUN — INTERFACE
// HUD, touch & keyboard input, hotbar, inventory, crafting,
// chests, structure menus, toasts, minimap, title screen.
// ============================================================
'use strict';

const $ = (id) => document.getElementById(id);

const UI = {
    dirty: true,
    panel: null,          // 'inv' | 'craft' | 'chest' | 'struct' | null
    panelStruct: -1,      // structure idx for chest/struct panels
    invSel: -1,           // selected slot in the inventory panel
    craftFilter: 'near',
    _hud: {},
    _miniT: 0,
    _infoKey: '',

    init() {
        this.bindInput();
        this.buildHotbar();
        $('btn-bag').onclick = () => this.open('inv');
        $('btn-craft').onclick = () => this.open('craft');
        $('panel-close').onclick = () => this.close();
        $('panel-backdrop').onclick = () => this.close();
    },

    // ════════════════════════════════════════
    // INPUT
    // ════════════════════════════════════════
    bindInput() {
        // keyboard
        window.addEventListener('keydown', (e) => {
            const k = e.key.toLowerCase();
            if (Game.running && !this.panel) {
                Game.keys[k] = true;
                if (k === ' ' && !e.repeat) Game._actionFresh = true;
                if (k >= '1' && k <= '6') this.selectSlot(parseInt(k, 10) - 1);
                if (k === 'q') { Game.player.sel = -1; this.dirty = true; }
            }
            if (k === 'e' || k === 'i' || k === 'tab') { e.preventDefault(); this.panel === 'inv' ? this.close() : this.open('inv'); }
            if (k === 'c') { this.panel === 'craft' ? this.close() : this.open('craft'); }
            if (k === 'escape') this.close();
            if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
        });
        window.addEventListener('keyup', (e) => { Game.keys[e.key.toLowerCase()] = false; });
        window.addEventListener('blur', () => { Game.keys = {}; Game.actionHeld = false; });

        // virtual joystick — anywhere on the left part of the screen
        const zone = $('joy-zone'), base = $('joy-base'), knob = $('joy-knob');
        let id = null, sx = 0, sy = 0;
        const R = 46;
        const start = (e) => {
            if (id !== null) return;
            const t = e.changedTouches ? e.changedTouches[0] : e;
            id = e.changedTouches ? t.identifier : 'mouse';
            sx = t.clientX; sy = t.clientY;
            base.style.left = sx + 'px'; base.style.top = sy + 'px';
            knob.style.left = sx + 'px'; knob.style.top = sy + 'px';
            base.classList.add('on'); knob.classList.add('on');
            Sfx.ensure();
            e.preventDefault();
        };
        const move = (e) => {
            if (id === null) return;
            let t = null;
            if (e.changedTouches) { for (const c of e.changedTouches) if (c.identifier === id) t = c; }
            else if (id === 'mouse') t = e;
            if (!t) return;
            let dx = t.clientX - sx, dy = t.clientY - sy;
            const d = Math.hypot(dx, dy);
            if (d > R) { dx = dx / d * R; dy = dy / d * R; }
            knob.style.left = (sx + dx) + 'px'; knob.style.top = (sy + dy) + 'px';
            const m = Math.min(1, d / R);
            Game.joy.x = d > 6 ? (dx / Math.max(1, Math.hypot(dx, dy))) * m : 0;
            Game.joy.y = d > 6 ? (dy / Math.max(1, Math.hypot(dx, dy))) * m : 0;
            e.preventDefault();
        };
        const end = (e) => {
            if (id === null) return;
            if (e.changedTouches) {
                let mine = false;
                for (const c of e.changedTouches) if (c.identifier === id) mine = true;
                if (!mine) return;
            }
            id = null;
            Game.joy.x = 0; Game.joy.y = 0;
            base.classList.remove('on'); knob.classList.remove('on');
        };
        zone.addEventListener('touchstart', start, { passive: false });
        zone.addEventListener('touchmove', move, { passive: false });
        zone.addEventListener('touchend', end);
        zone.addEventListener('touchcancel', end);
        zone.addEventListener('mousedown', start);
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', end);

        // action button (hold to repeat)
        const act = $('btn-action');
        const press = (e) => { e.preventDefault(); Sfx.ensure(); Game.pressAction(); act.classList.add('down'); };
        const release = () => { Game.releaseAction(); act.classList.remove('down'); };
        act.addEventListener('touchstart', press, { passive: false });
        act.addEventListener('touchend', release);
        act.addEventListener('touchcancel', release);
        act.addEventListener('mousedown', press);
        act.addEventListener('mouseup', release);
        act.addEventListener('mouseleave', release);

        document.addEventListener('visibilitychange', () => { if (document.hidden && Game.player) Game.save(); });
    },

    // ════════════════════════════════════════
    // HOTBAR
    // ════════════════════════════════════════
    buildHotbar() {
        const hb = $('hotbar');
        hb.innerHTML = '';
        for (let i = 0; i < HOTBAR; i++) {
            const b = document.createElement('button');
            b.className = 'slot';
            b.dataset.i = i;
            b.innerHTML = '<img alt=""><span class="n"></span><span class="k">' + (i + 1) + '</span>';
            b.addEventListener('click', () => this.selectSlot(i));
            hb.appendChild(b);
        }
    },

    selectSlot(i) {
        const p = Game.player;
        if (!p) return;
        p.sel = (p.sel === i || !p.inv[i]) ? -1 : i;
        this.dirty = true;
    },

    renderSlot(el, s, selected) {
        const img = el.querySelector('img');
        const n = el.querySelector('.n');
        if (s) {
            const url = Art.iconURL(s.id);
            if (img.dataset.id !== s.id) { img.src = url; img.dataset.id = s.id; }
            img.style.visibility = 'visible';
            let label = s.n > 1 ? String(s.n) : '';
            if (s.id === 'watering_can') label = String(s.water || 0) + '💧';
            n.textContent = label;
            el.title = ITEMS[s.id].name;
        } else {
            img.style.visibility = 'hidden';
            img.dataset.id = '';
            n.textContent = '';
            el.title = '';
        }
        el.classList.toggle('sel', !!selected);
    },

    // ════════════════════════════════════════
    // PER-FRAME HUD
    // ════════════════════════════════════════
    update(dt) {
        const p = Game.player;
        if (!p) return;
        const h = this._hud;
        const set = (key, val, fn) => { if (h[key] !== val) { h[key] = val; fn(val); } };

        set('hp', Math.ceil(p.hp) + '/' + p.maxHp, (v) => {
            $('hp-fill').style.width = Math.max(0, p.hp / p.maxHp * 100) + '%';
            $('hp-text').textContent = v;
        });
        set('hunger', Math.ceil(p.hunger), (v) => {
            $('food-fill').style.width = v + '%';
            $('food-text').textContent = v;
            $('food-bar').classList.toggle('warn', v < 25);
        });
        const need = 20 + p.level * 15;
        set('xp', p.level + ':' + Math.floor(p.xp), () => {
            $('xp-fill').style.width = (p.xp / need * 100) + '%';
            $('lvl').textContent = 'Lv ' + p.level;
        });

        const hr = Game.hour();
        const hh = Math.floor(hr), mm = Math.floor((hr - hh) * 6) * 10;
        const icon = Game.rain.on ? '🌧' : Game.isNight() ? '🌙' : (hr < 7 || hr >= 18 ? '🌅' : '☀');
        set('clock', `${Game.day}|${hh}|${mm}|${icon}`, () => {
            $('clock').textContent = `Day ${Game.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${icon}`;
            $('clock').classList.toggle('night', Game.isNight());
        });

        // objective tracker
        const o = OBJECTIVES[Game.objective];
        const prog = o ? Math.min(o.n, Game.objProgress(o)) : 0;
        set('obj', Game.objective + ':' + prog, () => {
            if (!o) {
                $('quest-title').textContent = 'The wilds are yours';
                $('quest-prog').textContent = '';
                $('quest-hint').textContent = 'Explore, build, and survive. Every night is darker in the Ashlands.';
            } else {
                $('quest-title').textContent = o.text;
                $('quest-prog').textContent = o.n > 1 ? `${prog}/${o.n}` : '';
                $('quest-hint').textContent = o.hint;
            }
        });

        // action button
        const info = Game.actionInfo();
        const key = (info.icon || 'hand') + '|' + info.label + '|' + !!info.bad;
        if (key !== this._infoKey) {
            this._infoKey = key;
            const img = $('act-icon');
            img.src = info.icon ? Art.iconURL(info.icon) : Art.iconKeyURL('hand');
            $('act-label').textContent = info.label;
            $('act-label').classList.toggle('show', !!info.label);
            $('btn-action').classList.toggle('bad', !!info.bad);
        }

        if (this.dirty) {
            this.dirty = false;
            const slots = $('hotbar').children;
            for (let i = 0; i < HOTBAR; i++) this.renderSlot(slots[i], p.inv[i], p.sel === i);
            if (this.panel === 'inv') this.renderInventory();
            else if (this.panel === 'craft') this.renderCraft();
            else if (this.panel === 'chest') this.renderChest();
        }

        this._miniT -= dt;
        if (this._miniT <= 0) { this._miniT = 0.4; this.drawMinimap(); }
    },

    drawMinimap() {
        const cv = $('minimap');
        if (!cv) return;
        const ctx = cv.getContext('2d');
        const S = 56; // tiles shown
        if (cv.width !== S * 2) { cv.width = S * 2; cv.height = S * 2; }
        const p = Game.player;
        const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
        const img = ctx.createImageData(S * 2, S * 2);
        const COL = {
            [T.DEEP]: [28, 65, 120], [T.WATER]: [47, 104, 176], [T.SAND]: [220, 196, 140],
            [T.GRASS]: [61, 138, 68], [T.FOREST]: [36, 90, 48], [T.MUD]: [79, 82, 54],
            [T.STONE]: [108, 114, 128], [T.ASH]: [63, 58, 61], [T.SOIL]: [106, 69, 40]
        };
        for (let y = 0; y < S; y++) {
            for (let x = 0; x < S; x++) {
                const wx = ptx - S / 2 + x, wy = pty - S / 2 + y;
                let c = [12, 10, 18];
                if (World.inBounds(wx, wy)) {
                    const i = World.idx(wx, wy);
                    if (World.explored[i]) {
                        c = COL[World.tiles[i]] || c;
                        const n = World.nodes[i];
                        if (n) {
                            const nd = NODE_BY_ID[n];
                            if (nd.ore) c = nd.key === 'crystal_node' ? [155, 111, 240] : nd.key === 'iron_vein' ? [208, 160, 136] : [232, 147, 90];
                            else if (nd.need === 'axe') c = [c[0] * 0.6, c[1] * 0.7, c[2] * 0.6];
                        }
                        if (World.structures.has(i)) c = [245, 196, 67];
                    }
                }
                for (let k = 0; k < 4; k++) {
                    const px = x * 2 + (k & 1), py = y * 2 + (k >> 1);
                    const o = (py * S * 2 + px) * 4;
                    img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
                }
            }
        }
        ctx.putImageData(img, 0, 0);
        ctx.fillStyle = '#fff';
        ctx.fillRect(S - 2, S - 2, 4, 4);
        ctx.fillStyle = '#d9473a';
        ctx.fillRect(S - 1, S - 1, 2, 2);
    },

    // ════════════════════════════════════════
    // FEEDBACK
    // ════════════════════════════════════════
    toast(msg, kind) {
        const box = $('toasts');
        const el = document.createElement('div');
        el.className = 'toast ' + (kind || '');
        el.textContent = msg;
        box.appendChild(el);
        while (box.children.length > 3) box.removeChild(box.firstChild);
        setTimeout(() => el.classList.add('out'), 2600);
        setTimeout(() => el.remove(), 3100);
    },

    buzz() {
        const b = $('btn-action');
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
    },

    hurtFlash() {
        const v = $('hurt');
        v.classList.remove('on'); void v.offsetWidth; v.classList.add('on');
        if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
    },

    fade(msg) {
        const f = $('fade');
        $('fade-text').textContent = msg || '';
        f.classList.add('on');
        Game.paused = true;
        setTimeout(() => { f.classList.remove('on'); if (!this.panel) Game.paused = false; }, 1800);
    },

    // ════════════════════════════════════════
    // PANELS
    // ════════════════════════════════════════
    open(kind, structIdx) {
        if (!Game.player || !Game.running) return;
        this.panel = kind;
        this.panelStruct = structIdx === undefined ? -1 : structIdx;
        this.invSel = -1;
        Game.paused = true;
        Game.actionHeld = false; Game.keys = {}; Game.joy.x = 0; Game.joy.y = 0;
        $('panel').classList.remove('hidden');
        $('panel-backdrop').classList.remove('hidden');
        this.dirty = false;
        if (kind === 'inv') this.renderInventory();
        else if (kind === 'craft') this.renderCraft();
        else if (kind === 'chest') this.renderChest();
        else if (kind === 'struct') this.renderStruct();
    },

    close() {
        if (!this.panel) return;
        this.panel = null;
        $('panel').classList.add('hidden');
        $('panel-backdrop').classList.add('hidden');
        Game.paused = false;
        Game._lastTs = performance.now();
        this.dirty = true;
        Game.save();
    },

    setPanel(title, html, sub) {
        $('panel-title').textContent = title;
        $('panel-sub').textContent = sub || '';
        $('panel-body').innerHTML = html;
    },

    slotHTML(s, i, extraClass) {
        if (!s) return `<button class="slot ${extraClass || ''}" data-i="${i}"><span class="n"></span></button>`;
        let n = s.n > 1 ? s.n : '';
        if (s.id === 'watering_can') n = (s.water || 0) + '💧';
        return `<button class="slot ${extraClass || ''}" data-i="${i}" title="${ITEMS[s.id].name}"><img src="${Art.iconURL(s.id)}" alt=""><span class="n">${n}</span></button>`;
    },

    // ── inventory ──
    renderInventory() {
        const p = Game.player;
        const w = Game.bestWeapon(), def = Game.armor();
        let html = `<div class="stats-row">
            <span>❤ ${Math.ceil(p.hp)}/${p.maxHp}</span>
            <span>⚔ ${Math.round(w.dmg * (1 + (p.level - 1) * 0.04))}</span>
            <span>🛡 ${def}</span>
            <span>⭐ Lv ${p.level}</span>
        </div>`;
        html += `<div class="inv-label">Hotbar</div><div class="grid">`;
        for (let i = 0; i < HOTBAR; i++) html += this.slotHTML(p.inv[i], i, (this.invSel === i ? 'picked' : '') + ' hot');
        html += `</div><div class="inv-label">Backpack</div><div class="grid">`;
        for (let i = HOTBAR; i < INV_SIZE; i++) html += this.slotHTML(p.inv[i], i, this.invSel === i ? 'picked' : '');
        html += `</div>`;

        const s = this.invSel >= 0 ? p.inv[this.invSel] : null;
        if (s) {
            const it = ITEMS[s.id];
            html += `<div class="detail"><img src="${Art.iconURL(s.id)}" alt=""><div>
                <div class="d-name">${it.name}${s.n > 1 ? ' ×' + s.n : ''}</div>
                <div class="d-desc">${it.desc || ''}${this.itemStatLine(it)}</div>
                <div class="d-actions">
                    ${it.type === 'food' ? '<button class="btn primary" data-act="eat">Eat</button>' : ''}
                    ${(it.type === 'place' || it.type === 'seed' || it.mode || s.id === 'bonemeal') ? '<button class="btn primary" data-act="hold">' + (it.type === 'place' ? 'Place' : 'Use') + '</button>' : ''}
                    ${this.invSel >= HOTBAR ? '<button class="btn" data-act="hotbar">To hotbar</button>' : ''}
                    <button class="btn" data-act="drop">Drop</button>
                </div>
            </div></div>`;
        } else {
            html += `<div class="hint-line">Tap an item, then tap another slot to move it. Tools, weapons and armor work automatically while carried.</div>`;
        }
        this.setPanel('Inventory', html, '');

        $('panel-body').querySelectorAll('.slot').forEach(el => {
            el.onclick = () => this.invTap(parseInt(el.dataset.i, 10));
        });
        $('panel-body').querySelectorAll('[data-act]').forEach(el => {
            el.onclick = () => this.invAction(el.dataset.act);
        });
    },

    itemStatLine(it) {
        const bits = [];
        if (it.food) bits.push(`+${it.food.hunger} food` + (it.food.hp ? `, ${it.food.hp > 0 ? '+' : ''}${it.food.hp} HP` : ''));
        if (it.dmg) bits.push(`${it.dmg} damage`);
        if (it.def) bits.push(`${it.def} armor`);
        if (it.tool && it.tool.kind !== 'hoe' && it.tool.kind !== 'can') bits.push(`tier ${it.tool.tier} ${it.tool.kind}`);
        return bits.length ? `<span class="d-stat">${bits.join(' · ')}</span>` : '';
    },

    invTap(i) {
        const p = Game.player;
        if (this.invSel < 0) {
            if (p.inv[i]) this.invSel = i;
        } else if (this.invSel === i) {
            this.invSel = -1;
        } else {
            const a = p.inv[this.invSel], b = p.inv[i];
            if (a && b && a.id === b.id && Game.stackSize(a.id) > 1) {
                const room = Game.stackSize(a.id) - b.n;
                const mv = Math.min(room, a.n);
                b.n += mv; a.n -= mv;
                if (a.n <= 0) p.inv[this.invSel] = null;
            } else {
                p.inv[this.invSel] = b; p.inv[i] = a;
            }
            if (p.sel === this.invSel || p.sel === i) p.sel = -1;
            this.invSel = -1;
        }
        this.renderInventory();
        this.dirty = true;
    },

    invAction(act) {
        const p = Game.player;
        const s = p.inv[this.invSel];
        if (!s) return;
        if (act === 'eat') Game.eat(s.id);
        else if (act === 'drop') {
            p.inv[this.invSel] = null;
            const d = { id: s.id, n: s.n, x: p.x + p.facing.x * 14, y: p.y + p.facing.y * 14, z: 0, vx: 0, vy: 0, vz: 30, t: -1.5 };
            Game.drops.push(d);
            if (p.sel === this.invSel) p.sel = -1;
            this.invSel = -1;
        } else if (act === 'hotbar' || act === 'hold') {
            let target = this.invSel;
            if (target >= HOTBAR) {
                let free = -1;
                for (let k = 0; k < HOTBAR; k++) if (!p.inv[k]) { free = k; break; }
                target = free >= 0 ? free : (p.sel >= 0 ? p.sel : 0);
                const tmp = p.inv[target];
                p.inv[target] = s; p.inv[this.invSel] = tmp;
            }
            this.invSel = -1;
            if (act === 'hold') {
                p.sel = target;
                this.close();
                this.toast(ITEMS[s.id].type === 'place' ? 'Face an open spot and press action to place.' : 'Face a spot and press action.', 'info');
                return;
            }
        }
        if (this.invSel >= 0 && !p.inv[this.invSel]) this.invSel = -1;
        this.renderInventory();
        this.dirty = true;
    },

    // ── crafting ──
    renderCraft() {
        const near = Game.stationsNear();
        const disc = Game.stats.discovered;
        const seenOut = new Set();
        const visible = RECIPES.filter(r => {
            const known = Object.keys(r.in).some(id => disc[id]) || disc[r.out];
            if (!known) return false;
            if (this.craftFilter === 'near' && !near.has(r.at)) return false;
            if (this.craftFilter === 'can' && !(near.has(r.at) && Game.canCraft(r))) return false;
            return true;
        });

        const tabs = [['near', 'Here'], ['can', 'Can make'], ['all', 'All known']];
        let html = `<div class="tabs">${tabs.map(([k, l]) => `<button class="tab ${this.craftFilter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>`;
        const stationsList = Array.from(near).filter(s => s !== 'hand').map(s => STATION_NAMES[s]);
        html += `<div class="hint-line">${stationsList.length ? 'Near: ' + stationsList.join(', ') : 'Stand near a workbench, campfire, furnace or anvil to unlock more.'}</div>`;

        if (!visible.length) {
            html += `<div class="empty">${this.craftFilter === 'can' ? 'Nothing you can make right now — gather more.' : 'No recipes here yet. Gather materials to discover recipes.'}</div>`;
        }

        // group by station
        const groups = {};
        visible.forEach((r) => { (groups[r.at] = groups[r.at] || []).push(r); });
        for (const at of Object.keys(STATION_NAMES)) {
            if (!groups[at]) continue;
            html += `<div class="inv-label">${STATION_NAMES[at]}${near.has(at) ? '' : ' <span class="far">— not nearby</span>'}</div>`;
            const sorted = groups[at].slice().sort((a, b) =>
                (near.has(b.at) && Game.canCraft(b) ? 1 : 0) - (near.has(a.at) && Game.canCraft(a) ? 1 : 0));
            for (const r of sorted) {
                const it = ITEMS[r.out];
                const ri = RECIPES.indexOf(r);
                const can = near.has(r.at) && Game.canCraft(r);
                const times = can ? Math.min(...Object.entries(r.in).map(([id, q]) => Math.floor(Game.count(id) / q))) : 0;
                const ings = Object.entries(r.in).map(([id, q]) => {
                    const have = Game.count(id);
                    return `<span class="ing ${have >= q ? 'ok' : 'no'}"><img src="${Art.iconURL(id)}" alt="">${have}/${q}</span>`;
                }).join('');
                html += `<div class="recipe ${can ? '' : 'dim'}">
                    <img class="r-icon" src="${Art.iconURL(r.out)}" alt="">
                    <div class="r-body">
                        <div class="r-name">${it.name}${r.n > 1 ? ' ×' + r.n : ''}</div>
                        <div class="r-ings">${ings}</div>
                    </div>
                    <div class="r-btns">
                        <button class="btn ${can ? 'primary' : ''}" data-r="${ri}" ${can ? '' : 'disabled'}>Craft</button>
                        ${times >= 2 && Game.stackSize(r.out) > 1 ? `<button class="btn small" data-r="${ri}" data-x="${Math.min(5, times)}">×${Math.min(5, times)}</button>` : ''}
                    </div>
                </div>`;
            }
        }
        const title = 'Crafting';
        this.setPanel(title, html, '');
        $('panel-body').querySelectorAll('[data-f]').forEach(el => {
            el.onclick = () => { this.craftFilter = el.dataset.f; this.renderCraft(); };
        });
        $('panel-body').querySelectorAll('[data-r]').forEach(el => {
            el.onclick = () => {
                const r = RECIPES[parseInt(el.dataset.r, 10)];
                const reps = parseInt(el.dataset.x || '1', 10);
                let made = 0;
                for (let k = 0; k < reps; k++) if (Game.craft(r)) made++;
                if (made) {
                    const it = ITEMS[r.out];
                    const total = made * r.n;
                    this.toast(`Crafted ${it.name}${total > 1 ? ' ×' + total : ''}` + (it.type === 'place' ? ' — select it in your hotbar to place' : ''), 'good');
                    // keep the scroll position while re-rendering
                    const body = $('panel-body'), sc = body.scrollTop;
                    this.renderCraft();
                    body.scrollTop = sc;
                    this.dirty = true;
                }
            };
        });
    },

    // ── chest ──
    renderChest() {
        const st = World.structures.get(this.panelStruct);
        if (!st) { this.close(); return; }
        const isGrave = st.type === 'grave';
        const p = Game.player;
        let html = `<div class="inv-label">${isGrave ? 'Recovered belongings' : 'Chest'} — tap to take</div><div class="grid">`;
        const cont = st.inv;
        for (let i = 0; i < cont.length; i++) html += this.slotHTML(cont[i], 'c' + i);
        html += `</div>`;
        if (isGrave) {
            html += `<button class="btn primary wide" data-act="takeall">Take everything</button>`;
        } else {
            html += `<div class="inv-label">Your items — tap to store</div><div class="grid">`;
            for (let i = 0; i < INV_SIZE; i++) html += this.slotHTML(p.inv[i], 'p' + i, i < HOTBAR ? 'hot' : '');
            html += `</div>`;
            html += `<div class="row-btns"><button class="btn" data-act="takeall">Take all</button><button class="btn" data-act="storeall">Store all materials</button><button class="btn danger" data-act="pickup">Pick up chest</button></div>`;
        }
        this.setPanel(isGrave ? 'Your Belongings' : 'Chest', html);

        $('panel-body').querySelectorAll('.slot').forEach(el => {
            el.onclick = () => {
                const key = el.dataset.i;
                const idx = parseInt(key.slice(1), 10);
                if (key[0] === 'c') {
                    const s = cont[idx];
                    if (!s) return;
                    const left = Game.addItem(s.id, s.n);
                    if (left) s.n = left; else cont[idx] = null;
                } else {
                    const s = p.inv[idx];
                    if (!s) return;
                    const left = this.putInto(cont, s);
                    if (left) s.n = left; else { p.inv[idx] = null; if (p.sel === idx) p.sel = -1; }
                }
                this.afterChest(st);
            };
        });
        $('panel-body').querySelectorAll('[data-act]').forEach(el => {
            el.onclick = () => {
                const a = el.dataset.act;
                if (a === 'takeall') {
                    for (let i = 0; i < cont.length; i++) {
                        const s = cont[i];
                        if (!s) continue;
                        const left = Game.addItem(s.id, s.n);
                        if (left) s.n = left; else cont[i] = null;
                    }
                } else if (a === 'storeall') {
                    for (let i = HOTBAR; i < INV_SIZE; i++) {
                        const s = p.inv[i];
                        if (!s || ['tool', 'weapon', 'armor'].includes(ITEMS[s.id].type)) continue;
                        const left = this.putInto(cont, s);
                        if (left) s.n = left; else p.inv[i] = null;
                    }
                } else if (a === 'pickup') {
                    Game.pickUpStructure(this.panelStruct);
                    this.close();
                    return;
                }
                this.afterChest(st);
            };
        });
    },

    putInto(cont, s) {
        let n = s.n;
        const max = Game.stackSize(s.id);
        for (const c of cont) {
            if (n <= 0) break;
            if (c && c.id === s.id && c.n < max) { const t = Math.min(n, max - c.n); c.n += t; n -= t; }
        }
        for (let i = 0; i < cont.length && n > 0; i++) {
            if (!cont[i]) {
                const t = Math.min(n, max);
                cont[i] = { id: s.id, n: t };
                if (s.water !== undefined) cont[i].water = s.water;
                n -= t;
            }
        }
        return n;
    },

    afterChest(st) {
        if (st.type === 'grave' && !st.inv.some(Boolean)) {
            World.structures.delete(this.panelStruct);
            this.toast('You recovered everything.', 'good');
            this.close();
            return;
        }
        this.renderChest();
        this.dirty = true;
    },

    // ── generic structure sheet ──
    openStructure(i) {
        const st = World.structures.get(i);
        if (st && (st.type === 'chest' || st.type === 'grave')) {
            if (!st.inv) st.inv = [];
            this.open('chest', i);
            return;
        }
        this.open('struct', i);
    },

    renderStruct() {
        const i = this.panelStruct;
        const st = World.structures.get(i);
        const isFloor = !st && World.floors.has(i);
        if (!st && !isFloor) { this.close(); return; }
        const type = st ? st.type : 'wood_floor';
        const def = STRUCTURES[type];
        let html = `<div class="struct-head"><img src="${Art.iconURL(type)}" alt=""><div class="d-desc">${ITEMS[type] ? ITEMS[type].desc : ''}</div></div>`;
        const acts = [];
        if (type === 'campfire') {
            const pct = Math.round((st.fuel || 0) / def.fuelMax * 100);
            html += `<div class="meter"><div class="meter-fill fire" style="width:${pct}%"></div><span>Fuel ${pct}%</span></div>`;
            acts.push(['fuel', 'Add fuel', 'primary']);
            if (st.fuel > 0) acts.push(['craft', 'Cook', '']);
        } else if (type === 'bed') {
            const h = Game.hour();
            acts.push(['sleep', h >= 19 || h < 5 ? 'Sleep until morning' : 'Set respawn here', 'primary']);
        } else if (def.station) {
            acts.push(['craft', 'Craft here', 'primary']);
        } else if (type === 'auto_drill') {
            html += `<div class="meter"><div class="meter-fill" style="width:${Math.min(100, (st.store || 0) / 40 * 100)}%"></div><span>${st.store || 0}/40 ${ITEMS[st.ore] ? ITEMS[st.ore].name : ''}</span></div>`;
            acts.push(['collect', 'Collect', 'primary']);
        }
        acts.push(['pickup', 'Pick up', 'danger']);
        html += `<div class="row-btns">${acts.map(([k, l, c]) => `<button class="btn ${c}" data-act="${k}">${l}</button>`).join('')}</div>`;
        this.setPanel(def.name, html);
        $('panel-body').querySelectorAll('[data-act]').forEach(el => {
            el.onclick = () => {
                const a = el.dataset.act;
                if (a === 'fuel') { Game.refuel(i); this.renderStruct(); }
                else if (a === 'craft') { this.craftFilter = 'near'; this.open('craft'); }
                else if (a === 'sleep') { this.close(); Game.sleep(i); }
                else if (a === 'collect') {
                    if (st.store > 0) {
                        const left = Game.addItem(st.ore, st.store);
                        this.toast(`Collected ${st.store - left} ${ITEMS[st.ore].name}`, 'good');
                        st.store = left;
                    }
                    this.renderStruct();
                } else if (a === 'pickup') {
                    Game.pickUpStructure(i);
                    this.close();
                }
                this.dirty = true;
            };
        });
    }
};

// ============================================================
// BOOT
// ============================================================
const Boot = {
    init() {
        Art.init();
        UI.init();
        const cont = $('btn-continue');
        cont.disabled = !Game.hasSave();
        if (Game.hasSave()) {
            try {
                const d = JSON.parse(localStorage.getItem(SAVE_KEY));
                $('save-line').textContent = `Day ${d.day} · Level ${d.player.level}`;
            } catch (e) { /* ignore */ }
        }
        $('btn-new').onclick = () => {
            if (Game.hasSave() && !confirm('Start a new world? Your current world will be lost.')) return;
            Sfx.ensure();
            Game.newGame();
            this.enter(true);
        };
        cont.onclick = () => {
            Sfx.ensure();
            if (Game.load()) this.enter(false);
            else { alert('Could not load your save.'); }
        };
        this.drawTitleArt();
    },

    enter(fresh) {
        $('title').classList.add('hidden');
        $('hud').classList.remove('hidden');
        Game.start();
        UI.dirty = true;
        if (fresh) {
            setTimeout(() => UI.toast('You wake by the shore of a shattered world.', 'info'), 400);
            setTimeout(() => UI.toast('Move with the left side of the screen. Act with the big button.', 'info'), 3200);
        } else {
            UI.toast(`Welcome back — Day ${Game.day}`, 'info');
        }
    },

    drawTitleArt() {
        const cv = $('title-art');
        if (!cv) return;
        const ctx = cv.getContext('2d');
        cv.width = 96; cv.height = 40;
        ctx.imageSmoothingEnabled = false;
        const put = (k, x, y) => { const s = Art.get(k); if (s) ctx.drawImage(s, x, y); };
        put('pine', 2, 22 - 17 + 6);
        put('tree', 16, 6);
        put('campfire', 40, 24);
        put('player_side_0', 54, 24);
        put('tree', 70, 8);
        put('pine', 82, 11);
    }
};

window.addEventListener('DOMContentLoaded', () => Boot.init());
