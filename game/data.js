// ============================================================
// KAELITH RUUN — GAME DATA
// Every item, resource node, recipe, structure, crop, creature
// and objective in the game. Systems read from here; nothing is
// hard-coded elsewhere.
// ============================================================
'use strict';

const TILE = 16;          // world units per tile
const WORLD_W = 192;      // tiles
const WORLD_H = 192;
const DAY_LENGTH = 420;   // real seconds per in-game day
const HOUR = DAY_LENGTH / 24;

// ── Ground tiles ─────────────────────────────────────────────
const T = {
    DEEP: 0, WATER: 1, SAND: 2, GRASS: 3, FOREST: 4, MUD: 5,
    STONE: 6, ASH: 7, SOIL: 8
};
const TILE_INFO = [
    { name: 'Deep Water', walk: false },
    { name: 'Water',      walk: false, water: true },
    { name: 'Sand',       walk: true },
    { name: 'Meadow',     walk: true },
    { name: 'Forest',     walk: true },
    { name: 'Swamp',      walk: true, slow: 0.8 },
    { name: 'Highlands',  walk: true },
    { name: 'Ashlands',   walk: true },
    { name: 'Tilled Soil', walk: true }
];
// deep water counts as water for refilling cans
TILE_INFO[T.DEEP].water = true;

// ── Items ────────────────────────────────────────────────────
// type: res | food | tool | weapon | armor | place | seed | special
const ITEMS = {
    // raw resources
    stick:       { name: 'Stick', icon: 'stick', type: 'res', desc: 'A dry branch. Useful for nearly everything early on.' },
    fiber:       { name: 'Plant Fiber', icon: 'fiber', type: 'res', desc: 'Tough grass fibers. Twist them into rope.' },
    flint:       { name: 'Flint', icon: 'flint', type: 'res', desc: 'Sharp stone that holds an edge. Found among pebbles.' },
    stone:       { name: 'Stone', icon: 'stone', type: 'res', desc: 'Solid building stone.' },
    wood:        { name: 'Wood', icon: 'log', type: 'res', desc: 'Logs from felled trees.' },
    clay:        { name: 'Clay', icon: 'clay', type: 'res', desc: 'Wet swamp clay. Fire it into bricks.' },
    coal:        { name: 'Coal', icon: 'coal', type: 'res', desc: 'Fuel for the furnace.' },
    copper_ore:  { name: 'Copper Ore', icon: 'ore_copper', type: 'res', desc: 'Smelt with coal into copper bars.' },
    iron_ore:    { name: 'Iron Ore', icon: 'ore_iron', type: 'res', desc: 'Smelt with coal into iron bars. Needs a copper pickaxe.' },
    crystal:     { name: 'Void Crystal', icon: 'crystal', type: 'res', desc: 'Humming crystal from the Ashlands. Needs an iron pickaxe.' },
    hide:        { name: 'Hide', icon: 'hide', type: 'res', desc: 'Animal hide. Tan it into leather at a workbench.' },
    bone:        { name: 'Bone', icon: 'bone', type: 'res', desc: 'Grind it into bonemeal.' },
    gel:         { name: 'Slime Gel', icon: 'gel', type: 'res', desc: 'Burns bright. Makes better torches.' },
    wheat:       { name: 'Wheat', icon: 'wheat', type: 'res', desc: 'Bake three into bread.' },

    // refined
    rope:        { name: 'Rope', icon: 'rope', type: 'res', desc: 'Binds tools together.' },
    plank:       { name: 'Plank', icon: 'plank', type: 'res', desc: 'Sawn timber for building.' },
    brick:       { name: 'Brick', icon: 'brick', type: 'res', desc: 'Fired clay. Sturdy.' },
    copper_bar:  { name: 'Copper Bar', icon: 'bar_copper', type: 'res', desc: 'Worked at the anvil.' },
    iron_bar:    { name: 'Iron Bar', icon: 'bar_iron', type: 'res', desc: 'Worked at the anvil.' },
    leather:     { name: 'Leather', icon: 'leather', type: 'res', desc: 'Tanned hide.' },
    bonemeal:    { name: 'Bonemeal', icon: 'bonemeal', type: 'special', desc: 'Select it and use on a crop to grow it a stage instantly.' },

    // food (hunger, hp)
    berries:     { name: 'Berries', icon: 'berries', type: 'food', food: { hunger: 8, hp: 2 }, desc: 'A sour handful.' },
    mushroom:    { name: 'Mushroom', icon: 'mushroom', type: 'food', food: { hunger: 6, hp: 0 }, desc: 'Better cooked.' },
    carrot:      { name: 'Carrot', icon: 'carrot', type: 'food', food: { hunger: 10, hp: 2 }, desc: 'Crunchy.' },
    pumpkin:     { name: 'Pumpkin', icon: 'pumpkin', type: 'food', food: { hunger: 18, hp: 4 }, desc: 'Heavy and sweet.' },
    meat:        { name: 'Raw Meat', icon: 'meat', type: 'food', food: { hunger: 8, hp: -4 }, desc: 'Cook it first. Really.' },
    cooked_meat: { name: 'Cooked Meat', icon: 'cooked_meat', type: 'food', food: { hunger: 30, hp: 12 }, desc: 'Hot, filling, restorative.' },
    roast_carrot:{ name: 'Roast Carrot', icon: 'roast_carrot', type: 'food', food: { hunger: 18, hp: 6 }, desc: 'Sweet and soft.' },
    skewer:      { name: 'Mushroom Skewer', icon: 'skewer', type: 'food', food: { hunger: 18, hp: 5 }, desc: 'Smoky.' },
    bread:       { name: 'Bread', icon: 'bread', type: 'food', food: { hunger: 40, hp: 6 }, desc: 'The taste of a settled life.' },
    baked_pumpkin:{ name: 'Baked Pumpkin', icon: 'baked_pumpkin', type: 'food', food: { hunger: 40, hp: 12 }, desc: 'Warm all the way down.' },
    stew:        { name: 'Hearty Stew', icon: 'stew', type: 'food', food: { hunger: 65, hp: 35 }, desc: 'A full meal. Restores a lot.' },
    pumpkin_pie: { name: 'Pumpkin Pie', icon: 'pie', type: 'food', food: { hunger: 80, hp: 25 }, desc: 'A feast for one.' },

    // seeds
    wheat_seeds: { name: 'Wheat Seeds', icon: 'seeds_wheat', type: 'seed', crop: 'wheat', desc: 'Plant on tilled soil.' },
    carrot_seeds:{ name: 'Carrot Seeds', icon: 'seeds_carrot', type: 'seed', crop: 'carrot', desc: 'Plant on tilled soil.' },
    pumpkin_seeds:{ name: 'Pumpkin Seeds', icon: 'seeds_pumpkin', type: 'seed', crop: 'pumpkin', desc: 'Plant on tilled soil.' },

    // tools — used automatically on the right target
    flint_axe:   { name: 'Flint Axe', icon: 'axe_flint', type: 'tool', tool: { kind: 'axe', tier: 1, power: 3 }, dmg: 4, desc: 'Fells trees.' },
    flint_pick:  { name: 'Flint Pickaxe', icon: 'pick_flint', type: 'tool', tool: { kind: 'pick', tier: 1, power: 3 }, dmg: 4, desc: 'Breaks stone, copper and coal.' },
    copper_axe:  { name: 'Copper Axe', icon: 'axe_copper', type: 'tool', tool: { kind: 'axe', tier: 2, power: 5 }, dmg: 7, desc: 'Fells trees much faster.' },
    copper_pick: { name: 'Copper Pickaxe', icon: 'pick_copper', type: 'tool', tool: { kind: 'pick', tier: 2, power: 5 }, dmg: 7, desc: 'Strong enough for iron.' },
    iron_axe:    { name: 'Iron Axe', icon: 'axe_iron', type: 'tool', tool: { kind: 'axe', tier: 3, power: 8 }, dmg: 10, desc: 'Trees fall in two blows.' },
    iron_pick:   { name: 'Iron Pickaxe', icon: 'pick_iron', type: 'tool', tool: { kind: 'pick', tier: 3, power: 8 }, dmg: 10, desc: 'Cracks void crystal.' },
    wood_hoe:    { name: 'Wooden Hoe', icon: 'hoe', type: 'tool', tool: { kind: 'hoe', tier: 1, power: 1 }, mode: 'till', desc: 'Select it, then use on grass to till farmland.' },
    watering_can:{ name: 'Watering Can', icon: 'can', type: 'tool', tool: { kind: 'can', tier: 1, power: 1 }, mode: 'water', desc: 'Select it and use on crops. Refill at water.' },

    // weapons
    club:        { name: 'Wooden Club', icon: 'club', type: 'weapon', dmg: 6, desc: 'Better than fists.' },
    flint_spear: { name: 'Flint Spear', icon: 'spear', type: 'weapon', dmg: 10, reach: 6, desc: 'Keeps wolves at a distance.' },
    copper_sword:{ name: 'Copper Sword', icon: 'sword_copper', type: 'weapon', dmg: 16, desc: 'A real blade.' },
    iron_sword:  { name: 'Iron Sword', icon: 'sword_iron', type: 'weapon', dmg: 26, desc: 'Cuts through the night.' },
    crystal_blade:{ name: 'Crystal Blade', icon: 'sword_crystal', type: 'weapon', dmg: 40, desc: 'It sings when it strikes.' },

    // armor (worn from the inventory automatically — best piece counts)
    leather_armor:{ name: 'Leather Armor', icon: 'armor_leather', type: 'armor', def: 2, desc: 'Reduces damage by 2.' },
    copper_armor:{ name: 'Copper Armor', icon: 'armor_copper', type: 'armor', def: 5, desc: 'Reduces damage by 5.' },
    iron_armor:  { name: 'Iron Armor', icon: 'armor_iron', type: 'armor', def: 9, desc: 'Reduces damage by 9.' },

    // placeables (select in hotbar → use to place)
    torch:       { name: 'Torch', icon: 'torch', type: 'place', place: 'torch', desc: 'Lights your way while selected. Use it to plant it in the ground.' },
    campfire:    { name: 'Campfire', icon: 's_campfire', type: 'place', place: 'campfire', desc: 'Light, warmth, and cooking. Feed it wood.' },
    workbench:   { name: 'Workbench', icon: 's_workbench', type: 'place', place: 'workbench', desc: 'Unlocks planks, building and better tools.' },
    chest:       { name: 'Chest', icon: 's_chest', type: 'place', place: 'chest', desc: 'Stores 18 stacks.' },
    bed:         { name: 'Bed', icon: 's_bed', type: 'place', place: 'bed', desc: 'Sleep through the night. You respawn here.' },
    furnace:     { name: 'Furnace', icon: 's_furnace', type: 'place', place: 'furnace', desc: 'Smelts ore and fires bricks.' },
    anvil:       { name: 'Anvil', icon: 's_anvil', type: 'place', place: 'anvil', desc: 'Forges metal tools, weapons and machines.' },
    cooking_pot: { name: 'Cooking Pot', icon: 's_cooking_pot', type: 'place', place: 'cooking_pot', desc: 'Cooks hearty meals.' },
    wood_wall:   { name: 'Wood Wall', icon: 's_wood_wall', type: 'place', place: 'wood_wall', desc: 'Keeps the night out.' },
    stone_wall:  { name: 'Stone Wall', icon: 's_stone_wall', type: 'place', place: 'stone_wall', desc: 'Keeps the night out, permanently.' },
    wood_door:   { name: 'Door', icon: 's_wood_door', type: 'place', place: 'wood_door', desc: 'You pass. Monsters do not.' },
    wood_floor:  { name: 'Wood Floor', icon: 's_wood_floor', type: 'place', place: 'wood_floor', desc: 'Decorative flooring. Walk faster on it.' },
    fence:       { name: 'Fence', icon: 's_fence', type: 'place', place: 'fence', desc: 'A cheap barrier.' },
    sprinkler:   { name: 'Sprinkler', icon: 's_sprinkler', type: 'place', place: 'sprinkler', desc: 'Waters every crop around it at dawn. Automation!' },
    auto_drill:  { name: 'Auto-Drill', icon: 's_auto_drill', type: 'place', place: 'auto_drill', desc: 'Place next to an ore vein. It mines on its own.' }
};

// ── Resource nodes ───────────────────────────────────────────
// need: hand | axe | pick. after: what it becomes (null = gone).
const NODES = {
    tree:        { name: 'Oak',            sprite: 'tree',    solid: true,  need: 'axe',  tier: 1, hp: 12, drops: [['wood', 3, 5], ['stick', 1, 2, 0.5]], after: 'stump', respawn: 3, xp: 3 },
    pine:        { name: 'Pine',           sprite: 'pine',    solid: true,  need: 'axe',  tier: 1, hp: 14, drops: [['wood', 4, 6]], after: 'stump', respawn: 3, xp: 3 },
    dead_tree:   { name: 'Dead Tree',      sprite: 'dead_tree', solid: true, need: 'axe', tier: 1, hp: 8, drops: [['wood', 2, 3], ['stick', 1, 3]], after: null, respawn: 4, xp: 2 },
    stump:       { name: 'Stump',          sprite: 'stump',   solid: false, decor: true },
    boulder:     { name: 'Boulder',        sprite: 'boulder', solid: true,  need: 'pick', tier: 1, hp: 14, drops: [['stone', 3, 5], ['flint', 1, 1, 0.4]], after: null, respawn: 5, xp: 3 },
    coal_seam:   { name: 'Coal Seam',      sprite: 'coal_seam', solid: true, need: 'pick', tier: 1, hp: 14, drops: [['coal', 2, 4], ['stone', 1, 1, 0.5]], after: null, respawn: 5, xp: 4 },
    copper_vein: { name: 'Copper Vein',    sprite: 'copper_vein', solid: true, need: 'pick', tier: 1, hp: 18, drops: [['copper_ore', 2, 3], ['stone', 1, 1, 0.5]], after: null, respawn: 5, xp: 5, ore: 'copper_ore' },
    iron_vein:   { name: 'Iron Vein',      sprite: 'iron_vein', solid: true, need: 'pick', tier: 2, hp: 24, drops: [['iron_ore', 2, 3], ['stone', 1, 1, 0.5]], after: null, respawn: 6, xp: 8, ore: 'iron_ore' },
    crystal_node:{ name: 'Void Crystal',   sprite: 'crystal_node', solid: true, need: 'pick', tier: 3, hp: 30, drops: [['crystal', 1, 2]], after: null, respawn: 7, xp: 14, ore: 'crystal' },
    clay_pit:    { name: 'Clay Pit',       sprite: 'clay_pit', solid: false, need: 'hand', drops: [['clay', 2, 3]], after: null, respawn: 3, xp: 1 },
    pebbles:     { name: 'Pebbles',        sprite: 'pebbles', solid: false, need: 'hand', drops: [['stone', 1, 2], ['flint', 1, 1, 0.45]], after: null, respawn: 2, xp: 1 },
    twigs:       { name: 'Twigs',          sprite: 'twigs',   solid: false, need: 'hand', drops: [['stick', 2, 3]], after: null, respawn: 2, xp: 1 },
    grass_tuft:  { name: 'Tall Grass',     sprite: 'grass_tuft', solid: false, need: 'hand', drops: [['fiber', 1, 3], ['wheat_seeds', 1, 1, 0.15]], after: null, respawn: 2, xp: 1 },
    reeds:       { name: 'Reeds',          sprite: 'reeds',   solid: false, need: 'hand', drops: [['fiber', 2, 3]], after: null, respawn: 2, xp: 1 },
    berry_bush:  { name: 'Berry Bush',     sprite: 'berry_bush', solid: true, need: 'hand', drops: [['berries', 2, 4]], after: 'bush_bare', respawn: 2, xp: 1 },
    bush_bare:   { name: 'Bush',           sprite: 'bush_bare', solid: true, decor: true },
    wild_carrot: { name: 'Wild Carrot',    sprite: 'wild_carrot', solid: false, need: 'hand', drops: [['carrot', 1, 2], ['carrot_seeds', 1, 2]], after: null, respawn: 4, xp: 2 },
    wild_pumpkin:{ name: 'Wild Pumpkin',   sprite: 'wild_pumpkin', solid: false, need: 'hand', drops: [['pumpkin', 1, 1], ['pumpkin_seeds', 1, 2]], after: null, respawn: 5, xp: 2 },
    mushroom:    { name: 'Mushroom',       sprite: 'mushroom_node', solid: false, need: 'hand', drops: [['mushroom', 1, 2]], after: null, respawn: 3, xp: 1 }
};
// stable numeric ids for the node grid
const NODE_IDS = Object.keys(NODES);
NODE_IDS.forEach((k, i) => { NODES[k].id = i + 1; NODES[k].key = k; });
const NODE_BY_ID = [null].concat(NODE_IDS.map(k => NODES[k]));

// ── Biomes: what grows where (chance per tile) ───────────────
const BIOME_NODES = {
    [T.SAND]:   [['pebbles', 0.012], ['twigs', 0.006]],
    [T.GRASS]:  [['grass_tuft', 0.06], ['tree', 0.028], ['twigs', 0.014], ['pebbles', 0.012], ['berry_bush', 0.012], ['wild_carrot', 0.006], ['boulder', 0.006], ['mushroom', 0.002]],
    [T.FOREST]: [['tree', 0.09], ['pine', 0.075], ['twigs', 0.02], ['mushroom', 0.012], ['berry_bush', 0.01], ['grass_tuft', 0.02], ['boulder', 0.008], ['pebbles', 0.008]],
    [T.MUD]:    [['reeds', 0.06], ['clay_pit', 0.022], ['mushroom', 0.015], ['dead_tree', 0.02], ['wild_pumpkin', 0.009], ['grass_tuft', 0.02]],
    [T.STONE]:  [['boulder', 0.06], ['copper_vein', 0.022], ['coal_seam', 0.02], ['iron_vein', 0.009], ['pebbles', 0.02], ['pine', 0.012]],
    [T.ASH]:    [['dead_tree', 0.03], ['crystal_node', 0.016], ['iron_vein', 0.016], ['coal_seam', 0.02], ['boulder', 0.03]]
};

// ── Structures ───────────────────────────────────────────────
const STRUCTURES = {
    torch:       { name: 'Torch', sprite: 'torch', solid: false, light: 4.5 },
    campfire:    { name: 'Campfire', sprite: 'campfire', solid: true, light: 6, station: 'campfire', use: 'fire', fuelMax: DAY_LENGTH * 1.25 },
    workbench:   { name: 'Workbench', sprite: 'workbench', solid: true, station: 'workbench', use: 'craft' },
    furnace:     { name: 'Furnace', sprite: 'furnace', solid: true, station: 'furnace', light: 2.5, use: 'craft' },
    anvil:       { name: 'Anvil', sprite: 'anvil', solid: true, station: 'anvil', use: 'craft' },
    cooking_pot: { name: 'Cooking Pot', sprite: 'cooking_pot', solid: true, station: 'cooking_pot', use: 'craft' },
    chest:       { name: 'Chest', sprite: 'chest', solid: true, use: 'chest', slots: 18 },
    bed:         { name: 'Bed', sprite: 'bed', solid: true, use: 'bed' },
    wood_wall:   { name: 'Wood Wall', sprite: 'wood_wall', solid: true, wall: true },
    stone_wall:  { name: 'Stone Wall', sprite: 'stone_wall', solid: true, wall: true },
    wood_door:   { name: 'Door', sprite: 'wood_door', solid: false, door: true },
    wood_floor:  { name: 'Wood Floor', sprite: 'wood_floor', solid: false, floor: true },
    fence:       { name: 'Fence', sprite: 'fence', solid: true },
    sprinkler:   { name: 'Sprinkler', sprite: 'sprinkler', solid: false },
    auto_drill:  { name: 'Auto-Drill', sprite: 'auto_drill', solid: true, use: 'drill', light: 1.5 },
    grave:       { name: 'Your Belongings', sprite: 'grave', solid: false, use: 'grave' }
};

// ── Recipes ──────────────────────────────────────────────────
// at: hand | workbench | campfire | furnace | anvil | cooking_pot
const RECIPES = [
    // hand
    { out: 'rope', n: 1, in: { fiber: 3 }, at: 'hand' },
    { out: 'flint_axe', n: 1, in: { stick: 3, flint: 2, rope: 1 }, at: 'hand' },
    { out: 'flint_pick', n: 1, in: { stick: 3, flint: 3, rope: 1 }, at: 'hand' },
    { out: 'club', n: 1, in: { stick: 6, fiber: 2 }, at: 'hand' },
    { out: 'torch', n: 1, in: { stick: 2, fiber: 2 }, at: 'hand' },
    { out: 'torch', n: 3, in: { stick: 2, gel: 1 }, at: 'hand' },
    { out: 'campfire', n: 1, in: { stick: 6, stone: 4 }, at: 'hand' },
    { out: 'workbench', n: 1, in: { wood: 10, stone: 4 }, at: 'hand' },
    { out: 'bonemeal', n: 2, in: { bone: 1 }, at: 'hand' },

    // workbench
    { out: 'plank', n: 2, in: { wood: 1 }, at: 'workbench' },
    { out: 'chest', n: 1, in: { plank: 8 }, at: 'workbench' },
    { out: 'bed', n: 1, in: { plank: 8, fiber: 10 }, at: 'workbench' },
    { out: 'wood_wall', n: 1, in: { plank: 2 }, at: 'workbench' },
    { out: 'wood_door', n: 1, in: { plank: 4 }, at: 'workbench' },
    { out: 'wood_floor', n: 2, in: { plank: 1 }, at: 'workbench' },
    { out: 'fence', n: 2, in: { stick: 4 }, at: 'workbench' },
    { out: 'wood_hoe', n: 1, in: { plank: 3, stick: 2, rope: 1 }, at: 'workbench' },
    { out: 'flint_spear', n: 1, in: { stick: 4, flint: 3, rope: 2 }, at: 'workbench' },
    { out: 'leather', n: 1, in: { hide: 2 }, at: 'workbench' },
    { out: 'leather_armor', n: 1, in: { leather: 6, rope: 2 }, at: 'workbench' },
    { out: 'furnace', n: 1, in: { stone: 15, clay: 6 }, at: 'workbench' },
    { out: 'anvil', n: 1, in: { copper_bar: 6, stone: 8 }, at: 'workbench' },
    { out: 'stone_wall', n: 1, in: { brick: 2, stone: 1 }, at: 'workbench' },

    // campfire
    { out: 'cooked_meat', n: 1, in: { meat: 1 }, at: 'campfire' },
    { out: 'roast_carrot', n: 1, in: { carrot: 1 }, at: 'campfire' },
    { out: 'skewer', n: 1, in: { mushroom: 2, stick: 1 }, at: 'campfire' },
    { out: 'bread', n: 1, in: { wheat: 3 }, at: 'campfire' },
    { out: 'baked_pumpkin', n: 1, in: { pumpkin: 1 }, at: 'campfire' },

    // furnace
    { out: 'copper_bar', n: 1, in: { copper_ore: 2, coal: 1 }, at: 'furnace' },
    { out: 'iron_bar', n: 1, in: { iron_ore: 2, coal: 2 }, at: 'furnace' },
    { out: 'brick', n: 2, in: { clay: 2 }, at: 'furnace' },

    // anvil
    { out: 'copper_axe', n: 1, in: { copper_bar: 4, plank: 2 }, at: 'anvil' },
    { out: 'copper_pick', n: 1, in: { copper_bar: 5, plank: 2 }, at: 'anvil' },
    { out: 'copper_sword', n: 1, in: { copper_bar: 6, leather: 1 }, at: 'anvil' },
    { out: 'copper_armor', n: 1, in: { copper_bar: 10, leather: 2 }, at: 'anvil' },
    { out: 'watering_can', n: 1, in: { copper_bar: 4 }, at: 'anvil' },
    { out: 'cooking_pot', n: 1, in: { copper_bar: 6 }, at: 'anvil' },
    { out: 'sprinkler', n: 1, in: { copper_bar: 4, brick: 2 }, at: 'anvil' },
    { out: 'iron_axe', n: 1, in: { iron_bar: 4, plank: 2 }, at: 'anvil' },
    { out: 'iron_pick', n: 1, in: { iron_bar: 5, plank: 2 }, at: 'anvil' },
    { out: 'iron_sword', n: 1, in: { iron_bar: 7, leather: 2 }, at: 'anvil' },
    { out: 'iron_armor', n: 1, in: { iron_bar: 12, leather: 3 }, at: 'anvil' },
    { out: 'crystal_blade', n: 1, in: { iron_bar: 6, crystal: 6 }, at: 'anvil' },
    { out: 'auto_drill', n: 1, in: { iron_bar: 10, copper_bar: 6, crystal: 4 }, at: 'anvil' },

    // cooking pot
    { out: 'stew', n: 1, in: { meat: 1, carrot: 1, mushroom: 1 }, at: 'cooking_pot' },
    { out: 'pumpkin_pie', n: 1, in: { pumpkin: 1, wheat: 2, berries: 3 }, at: 'cooking_pot' }
];

const STATION_NAMES = {
    hand: 'By Hand', workbench: 'Workbench', campfire: 'Campfire',
    furnace: 'Furnace', anvil: 'Anvil', cooking_pot: 'Cooking Pot'
};

// ── Crops ────────────────────────────────────────────────────
// Each stage needs `hours` of growth while the soil is WATERED.
const CROPS = {
    wheat:   { name: 'Wheat', hours: 7, stages: 4, yield: [['wheat', 2, 3], ['wheat_seeds', 1, 2]], color: '#e6c35a' },
    carrot:  { name: 'Carrot', hours: 8, stages: 4, yield: [['carrot', 2, 3], ['carrot_seeds', 1, 1, 0.6]], color: '#e88a36' },
    pumpkin: { name: 'Pumpkin', hours: 11, stages: 4, yield: [['pumpkin', 1, 2], ['pumpkin_seeds', 1, 2, 0.7]], color: '#e07a2a' }
};

// ── Creatures ────────────────────────────────────────────────
// mood: passive (flees) | neutral (fights back) | hostile
const CREATURES = {
    rabbit:   { name: 'Rabbit', sprite: 'rabbit', hp: 6, speed: 62, mood: 'passive', dmg: 0, r: 5, drops: [['meat', 1, 1]], xp: 2 },
    boar:     { name: 'Boar', sprite: 'boar', hp: 26, speed: 52, mood: 'neutral', dmg: 9, r: 7, drops: [['meat', 2, 3], ['hide', 1, 2]], xp: 6 },
    wolf:     { name: 'Wolf', sprite: 'wolf', hp: 32, speed: 74, mood: 'hostile', aggro: 96, dmg: 10, r: 7, drops: [['hide', 1, 2], ['meat', 1, 1]], xp: 9 },
    slime:    { name: 'Slime', sprite: 'slime', hp: 18, speed: 38, mood: 'hostile', aggro: 64, dmg: 6, r: 6, drops: [['gel', 1, 2]], xp: 4 },
    skeleton: { name: 'Skeleton', sprite: 'skeleton', hp: 34, speed: 48, mood: 'hostile', aggro: 150, dmg: 12, r: 6, drops: [['bone', 1, 3]], xp: 10, night: true },
    wraith:   { name: 'Ash Wraith', sprite: 'wraith', hp: 70, speed: 66, mood: 'hostile', aggro: 150, dmg: 18, r: 7, drops: [['crystal', 1, 1, 0.45], ['bone', 1, 2]], xp: 22 }
};
// biome → [creature, weight]
const SPAWN_TABLE = {
    [T.GRASS]:  [['rabbit', 6], ['boar', 3]],
    [T.FOREST]: [['rabbit', 3], ['boar', 3], ['wolf', 3]],
    [T.MUD]:    [['slime', 6], ['boar', 1]],
    [T.STONE]:  [['wolf', 3], ['boar', 1]],
    [T.ASH]:    [['wraith', 5], ['slime', 1]],
    [T.SAND]:   [['rabbit', 2]]
};

// ── Objectives: the path through the game ────────────────────
// kind: have | craft | place | harvest | kill | till | plant | cook
const OBJECTIVES = [
    { kind: 'have', target: 'stick', n: 6, text: 'Gather sticks', hint: 'Walk up to twig piles and press the action button.', seek: 'twigs' },
    { kind: 'have', target: 'flint', n: 3, text: 'Find flint', hint: 'Pebble piles often hide flint.', seek: 'pebbles' },
    { kind: 'have', target: 'fiber', n: 6, text: 'Pull plant fiber', hint: 'Tall grass gives fiber — and sometimes seeds.', seek: 'grass_tuft' },
    { kind: 'craft', target: 'flint_axe', n: 1, text: 'Craft a Flint Axe', hint: 'Open Crafting (hammer). Make rope first, then the axe.' },
    { kind: 'harvest', target: 'tree', n: 2, text: 'Fell two trees', hint: 'Your best tool is used automatically. Just press action at a tree.', seek: 'tree' },
    { kind: 'place', target: 'campfire', n: 1, text: 'Build a campfire', hint: 'Craft it, select it in your hotbar, then press action to place it. Nights are dangerous.' },
    { kind: 'place', target: 'workbench', n: 1, text: 'Build a workbench', hint: 'Stand near it to unlock planks, building parts and better gear.' },
    { kind: 'craft', target: 'flint_pick', n: 1, text: 'Craft a Flint Pickaxe', hint: 'Pickaxes break boulders and ore.' },
    { kind: 'have', target: 'stone', n: 12, text: 'Mine stone', hint: 'Break boulders with your pickaxe.', seek: 'boulder' },
    { kind: 'have', target: 'meat', n: 2, text: 'Hunt for meat', hint: 'Rabbits run, boars fight back. Your best weapon is used automatically.' },
    { kind: 'craft', target: 'cooked_meat', n: 2, text: 'Cook meat', hint: 'Stand by your campfire and open Crafting. Raw meat hurts you.' },
    { kind: 'place', target: 'bed', n: 1, text: 'Build a bed', hint: 'Sleep through the night and wake here if you fall.' },
    { kind: 'till', target: 'soil', n: 4, text: 'Till farmland', hint: 'Craft a Wooden Hoe, select it, and press action on grass.' },
    { kind: 'plant', target: 'any', n: 4, text: 'Plant seeds', hint: 'Select seeds and press action on tilled soil. Crops only grow while watered — rain counts.' },
    { kind: 'have', target: 'copper_ore', n: 6, text: 'Find copper', hint: 'Copper glints in the grey rocky highlands.', seek: 'copper_vein' },
    { kind: 'have', target: 'clay', n: 6, text: 'Dig clay', hint: 'Clay pits sit in the swamps.', seek: 'clay_pit' },
    { kind: 'place', target: 'furnace', n: 1, text: 'Build a furnace', hint: 'Crafted at the workbench from stone and clay.' },
    { kind: 'craft', target: 'copper_bar', n: 6, text: 'Smelt copper bars', hint: 'Copper ore + coal at the furnace. Coal seams are dark streaked rock.', seek: 'coal_seam' },
    { kind: 'place', target: 'anvil', n: 1, text: 'Build an anvil', hint: 'The anvil forges metal tools.' },
    { kind: 'craft', target: 'copper_pick', n: 1, text: 'Forge a Copper Pickaxe', hint: 'Copper picks can break iron.' },
    { kind: 'have', target: 'iron_ore', n: 6, text: 'Mine iron', hint: 'Iron veins are rusty boulders, deep in the highlands.', seek: 'iron_vein' },
    { kind: 'craft', target: 'iron_pick', n: 1, text: 'Forge an Iron Pickaxe', hint: 'Iron picks crack void crystal.' },
    { kind: 'place', target: 'sprinkler', n: 1, text: 'Automate your farm', hint: 'Sprinklers water every crop around them each dawn.' },
    { kind: 'have', target: 'crystal', n: 4, text: 'Harvest void crystal', hint: 'Crystal grows in the eastern Ashlands. Wraiths guard it.', seek: 'crystal_node' },
    { kind: 'place', target: 'auto_drill', n: 1, text: 'Build an Auto-Drill', hint: 'Place it touching an ore vein — it mines while you sleep.' }
];
