# Kaelith Ruun

An **open-world survival crafting RPG** in hand-made pixel art, built mobile-first as an installable web app. Wake by the shore of a shattered island with nothing. Gather, craft, build, farm, mine and fight your way from flint tools to void-crystal automation. No frameworks, no dependencies.

## Play

- **Phone**: open the site and *Add to Home Screen*. Drag on the left half of the screen to move; the big button does whatever makes sense for what you're facing.
- **Desktop**: WASD / arrows to move, **Space** to act (hold to keep chopping), **1–6** hotbar, **Q** put away, **E** inventory, **C** crafting.
- Works offline once loaded. Progress autosaves.

## How it plays

- **One smart action button.** Face a tree and it chops, a boulder and it mines, a wolf and it attacks, a bush and it gathers. Your best tool is picked automatically, and the button shows exactly what it will do ("Chop Oak", "Need a stronger pickaxe").
- **Hotbar modes.** Select a hoe to till, seeds to plant, a watering can to water, food to eat, or any structure to place it, with a live ghost preview.
- **A guided path.** The quest tracker walks you through 25 steps from sticks to automation, and a compass arrow points at the next thing you need.

## Systems

| | |
|---|---|
| **Harvesting** | 17 harvestable resource types across 6 biomes. Trees leave stumps and regrow; rocks and bushes respawn over days. Hand → flint → copper → iron tool tiers gate what you can break. |
| **Crafting** | 46 recipes across 6 stations (hand, workbench, campfire, furnace, anvil, cooking pot). Stations work when you stand near them. Recipes appear as you discover their ingredients. |
| **Building** | Walls, doors that monsters can't pass, floors, fences, chests, beds, stations and torches. Pick anything back up. |
| **Farming** | Till soil, plant wheat, carrots and pumpkins. Crops only grow while watered; rain waters everything, and soil dries each dawn. |
| **Survival** | Health and hunger. Raw meat hurts, cooked food heals. Nights bring skeletons that avoid firelight. Campfires burn fuel. Die and your belongings wait where you fell. |
| **Combat** | Real-time. Enemies telegraph attacks with a red ring, so step away or strike first. Rabbits flee, boars fight back, wolves hunt, slimes swarm the swamp, wraiths guard the Ashlands. |
| **Automation** | Sprinklers water crops every dawn. Auto-drills placed against an ore vein mine on their own. |
| **World** | A 192×192 seeded island: meadows, forests, swamps, rocky highlands and the eastern Ashlands, with a minimap that fills in as you explore. |

## Code

All game code lives in `game/`:

- `data.js`: every item, node, recipe, structure, crop, creature and objective
- `art.js`: hand-authored ASCII pixel sprites and procedural terrain
- `world.js`: island generation, chunk-cached rendering, save deltas
- `game.js`: simulation, combat, farming, building, lighting, rendering, saving
- `ui.js`: HUD, touch/keyboard input, panels, title screen

The previous version of the game is preserved in `legacy/`.
