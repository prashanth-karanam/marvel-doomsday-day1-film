# Day 3 Build Brief — Sequence 3: "The End of Time & The Quiet Porch" (Scenes 17–23)

Build the two iconic locations for **Sequence 3** of *Avengers: Doomsday* (`scripts/act1/seq03_yggdrasil_and_porch.md`). **Do NOT touch Day 1 (`day1*.ts`), Day 2 (`day2*.ts`), `hairBuilder.ts`, `lipSync.ts`, `models.ts`, `animator.ts`, `engine.ts`, or `App.tsx`.**

## 5 Self-Contained TypeScript Modules (Three.js `^0.188.0`)
1. **`src/arena/day3Textures.ts`** — export `createDay3Textures(maxAniso)` and `createSeededRng(seed)` (`SRGBColorSpace` for color, `NoColorSpace` for bump/roughness, `anisotropy <= 8`):
   - `barkAncient` / `barkAncientBump` (gnarled dark cathedral-oak Yggdrasil root grain)
   - `porchWood` / `porchWoodBump` (warm weathered cedar planks)
   - `cabinLog` / `cabinLogBump` (dark pine horizontal timber walls)
   - `snowNormal` (soft clean winter snowpack)
   - `tvaKeycardTex` (crisp brushed brass & dark enamel TVA keycard stamped cleanly with a delicate golden **Yggdrasil tree/root emblem**!)
   - `windowWarm` (soft glowing mullioned cabin window with drawn curtains & warm amber tungsten light)
   - `rootThread` (subtle golden-amber braided filament alpha texture — NOT blinding neon green!)

2. **`src/arena/day3Sky.ts`** — export `createDay3SkyDome()`: `{ mesh, update(t, modeBlend), dispose() }` (`BackSide` `ShaderMaterial`, Windows ANGLE-safe `pow(max(x, 1e-4), e)` & `v / max(length(v), 1e-5)`):
   - **`modeBlend = 0` (Yggdrasil):** Deep ancient indigo-slate mist & warm cathedral lantern haze pulsing subtly around towering distant root silhouettes — restrained mythic gold/emerald tint, **zero blinding neon green fog!**
   - **`modeBlend = 1` (Steve's Rural Porch — Dusk):** Crisp peaceful twilight blue-amber sky fading gently to warm winter horizon stars.

3. **`src/arena/day3World.ts`** — export `createDay3World(maxAniso, tex)`: `{ group, anchors, lights, update(t, dt, state), dispose() }`:
   - **Two separate world groups** toggled cleanly by `state.location` (`'yggdrasil' | 'porch'`) so neither bleeds into the other:
     - **A. `yggdrasilGroup` (Root-Throne Cathedral):** Massive arching ancient roots rising overhead like gothic ribs, carved dark obsidian/stone circular throne seat (`throneSpot`), weathered root balcony rim (`yggBalconySpot`), **woven glowing golden-amber timeline strands** curving gently overhead and converging into Loki's hands (one pale retro-blue Earth-828 thread + one cold steel-iron thread!). Subtle floating dust motes (`depthWrite: false`).
     - **B. `porchGroup` (Steve & Peggy's Warm Winter Cabin):** Authentic cozy timber log cabin with pitched snow-draped gable roof, brick chimney with gentle curling smoke, **wide cedar front porch** (`porchSpot`), **glowing warm tungsten mullioned window** (`windowSpot` showing soft warm interior chair/lamp silhouette!), front screen door, wooden steps leading down to a **snowy yard surrounded by multi-tier snow-dusted pines** (`pineEdgeSpot`), **ordinary downward-falling snow** (`depthWrite: false` — contrast to Day 1's upward snow!).
   - Expose `anchors`: `throneSpot`, `yggBalconySpot`, `porchSpot`, `porchStepsSpot`, `windowSpot`, `pineEdgeSpot`, `doorwaySpot`, `portalSpot`.
   - **Lighting:** Dedicated Yggdrasil cathedral mood (`#d9a95b` warm amber key + `#27473f` deep subtle emerald bounce) vs Porch dusk mood (`#ffb45e` warm practical porch bulb casting gold across cedar + `#7096cc` cool twilight winter fill).

4. **`src/arena/day3Props.ts`** — export `createDay3Props(maxAniso, tex, anchors)`: `{ group, props, update(t, dt, state), dispose() }`:
   - **Root-Throne Seat** (sculpted stone/twisted oak chair at `throneSpot`)
   - **Braided Timeline Strands** (`earth828Strand` + `doomIronStrand` visibly nudging closer via `state.strandDrift` `0..1`!)
   - **Brass TVA Keycard** (`keycardMesh` using `tvaKeycardTex`, attachable/standalone)
   - **Quiet Cabin Porch Dressing:** stacked split firewood rack, wooden rocking chair, draped knitted scarf, cast-iron mailbox, hanging warm porch bulb lantern, **subtle golden-amber TVA Time Door frame** (`portalDoor` scaling cleanly `0..1` via `state.portalOpen` at `portalSpot` — ordinary tall glowing amber doorway, zero noisy vortex!).

5. **`src/arena/day3.test.ts`** — `node:test` unit tests verifying deterministic RNG, GLSL safety guards in `day3Sky.ts`, zero arena combat elements / blinding neon fog, and pure math helpers.

Zero TypeScript errors, zero unused imports, all existing files untouched.
