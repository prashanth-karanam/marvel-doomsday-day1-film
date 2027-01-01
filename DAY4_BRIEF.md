# Day 4 Build Brief — Sequence 4: "Earth-616: Waiting for Weather" (Scenes 24–30)

Build the grounded, rainless-storm locations for **Sequence 4** of *Avengers: Doomsday* (`scripts/act1/seq04_earth616_weather.md`). **Do NOT touch Day 1 (`day1*.ts`), Day 2 (`day2*.ts`), Day 3 (`day3*.ts`), `hairBuilder.ts`, `lipSync.ts`, `models.ts`, `animator.ts`, `engine.ts`, or `App.tsx`.**

## 5 Self-Contained TypeScript Modules (Three.js `^0.188.0`)
1. **`src/arena/day4Textures.ts`** — export `createDay4Textures(maxAniso)` and `createSeededRng(seed)` (`SRGBColorSpace` for color, `NoColorSpace` for bump/roughness, `anisotropy <= 8`):
   - `wetAsphalt` / `wetAsphaltBump` (dark damp runway tarmac with painted yellow stripe & subtle mirror puddles)
   - `hangarConcrete` / `hangarConcreteBump` (cinderblock & brushed concrete industrial bay walls)
   - `sanctumWalnut` / `sanctumWalnutBump` (warm carved dark walnut paneling & wood floorboards)
   - `weatherMapTex` (crisp pinned paper North Atlantic synoptic map with faint coffee ring & drift marks)
   - `starfieldScreenTex` (dim low-orbit radar/satellite screen showing three shifted starfields)
   - `shieldSteelTex` (brushed vibranium red-silver-blue circular star face with faint rain droplets)

2. **`src/arena/day4Sky.ts`** — export `createDay4SkyDome()`: `{ mesh, update(t, modeBlend), dispose() }` (`BackSide` `ShaderMaterial`, Windows ANGLE-safe `pow(max(x, 1e-4), e)` & `v / max(length(v), 1e-5)`):
   - **`modeBlend = 0` (Avengers Compound Afternoon/Night):** Motionless low bruised **plum-violet storm cloud deck** — atmospheric & brooding, zero purple neon laser fog!
   - **`modeBlend = 1` (Sanctum Gallery Evening):** Soft warm dusk amber city haze beyond tall leaded windows.

3. **`src/arena/day4World.ts`** — export `createDay4World(maxAniso, tex)`: `{ group, anchors, lights, update(t, dt, state), dispose() }`:
   - Toggleable via `state.location` (`'compound' | 'sanctum'`):
     - **A. `compoundGroup` (Avengers Compound Hangar + Wet Tarmac + Briefing Alcove):** Wide dark wet asphalt runway (`tarmacSpot`) with faint yellow striping and flat reflective puddles mirroring violet clouds; open steel hangar bay framing parked tow-cart silhouette & equipment crate (`shieldCrateSpot`); grounded cinderblock briefing table alcove (`briefingSpot`) with 3 dim monitors (`starfieldScreenTex`) & corkboard map (`weatherMapTex`); quiet locker bench corner (`lockerSpot`); tall rain-streaked corridor glass wall (`corridorSpot`); dim phosphor-green radio comms desk (`commsSpot`).
     - **B. `sanctumGroup` (Greenwich Village Sanctum Gallery):** Warm carved walnut paneled corridor (`sanctumSpot`), tall leaded mullioned windows, heavy bookshelves, warm brass floor lamps, and a subtle hairline floating seam in empty air (`seamSpot`) surrounded by stalled dust motes (`depthWrite: false`).
   - Expose `anchors`: `tarmacSpot`, `shieldCrateSpot`, `briefingSpot`, `lockerSpot`, `corridorSpot`, `commsSpot`, `sanctumSpot`, `seamSpot`.

4. **`src/arena/day4Props.ts`** — export `createDay4Props(maxAniso, tex, anchors)`: `{ group, props, update(t, dt, state), dispose() }`:
   - **Vibranium Shield** (`shieldMesh` leaning cleanly on equipment crate at `shieldCrateSpot` using `shieldSteelTex`)
   - **Paper Maps, Coffee Cups & Analog Shortwave Tape Deck** (briefing table + comms station)
   - **Locker Bench & Two Tin Mugs** (subtle ring vibration driven by `state.mugTremor`)
   - **Hairline Air Seam & Dust Motes** (`seamLine` shimmering gently via `state.seamReveal` at `seamSpot`)

5. **`src/arena/day4.test.ts`** — `node:test` unit tests verifying deterministic RNG, GLSL safety guards in `day4Sky.ts`, zero arena combat elements / blinding fog, and pure math helpers.

Zero TypeScript errors, zero unused imports, all existing files untouched.
