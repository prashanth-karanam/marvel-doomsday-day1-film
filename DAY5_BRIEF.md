# Day 5 Build Brief — Sequence 5: "Earth-10005: Three Billion Quiet Minds" (Scenes 31–38)

Build the warm autumn-amber X-Mansion locations closing Act I of *Avengers: Doomsday* (`scripts/act1/seq05_earth10005_minds.md`). **Do NOT touch Day 1 (`day1*.ts`), Day 2 (`day2*.ts`), Day 3 (`day3*.ts`), Day 4 (`day4*.ts`), `hairBuilder.ts`, `lipSync.ts`, `models.ts`, `animator.ts`, `engine.ts`, or `App.tsx`.**

## 5 Self-Contained TypeScript Modules (Three.js `^0.188.0`)
1. **`src/arena/day5Textures.ts`** — export `createDay5Textures(maxAniso)` and `createSeededRng(seed)` (`SRGBColorSpace` for color, `NoColorSpace` for bump/roughness, `anisotropy <= 8`):
   - `mansionBrick` / `mansionBrickBump` (warm aged red-brick ivy wall masonry)
   - `slateRoof` / `slateRoofBump` (classic Westchester dark slate shingles)
   - `studyWalnut` / `studyWalnutBump` (deep varnished walnut wainscoting)
   - `subConcrete` / `subConcreteBump` (cool bunker basement concrete & slats)
   - `autumnLeafTex` (crisp amber-crimson maple leaf alpha texture)
   - `chessBoardTex` (fine inlaid glass-and-walnut chessboard)

2. **`src/arena/day5Sky.ts`** — export `createDay5SkyDome()`: `{ mesh, update(t, modeBlend), dispose() }` (`BackSide` `ShaderMaterial`, Windows ANGLE-safe `pow(max(x, 1e-4), e)` & `v / max(length(v), 1e-5)`):
   - **`modeBlend = 0` (Xavier's Courtyard Dusk):** Motionless golden-to-**blood-amber dusk sky** (rich painterly warmth, zero orange blinding fog!).
   - **`modeBlend = 1` (Closing Cracked Root Echo):** Deep dark indigo void faintly pulsed by amber canopy haze.

3. **`src/arena/day5World.ts`** — export `createDay5World(maxAniso, tex)`: `{ group, anchors, lights, update(t, dt, state), dispose() }`:
   - Toggleable via `state.location` (`'courtyard' | 'study' | 'basement'`):
     - **A. `courtyardGroup`:** Grand red-brick facade with slate gable roofs, warm porch lamps, curved gravel drive (`courtyardSpot`), wide stone landing & marble pillars (`stepsSpot`), wrought-iron entrance gate (`gateSpot`), tall autumn maples with **mid-air frozen maple leaves** (`state.freezeAmt`, `depthWrite: false`).
     - **B. `studyGroup`:** Tall mullioned bay window facing amber trees, walnut wainscoting, hearth fireplace (`hearthSpot`), low glass chessboard table (`chessSpot`), Charles's seating mark (`charlesSpot`).
     - **C. `basementGroup`:** Cool concrete sub-level hallway (`basementSpot`), steel shelving, generator crate (`crateSpot`), caged amber ceiling bulb, wall vent drifting quiet **amber dust** downward (`depthWrite: false`).
   - Expose `anchors`: `courtyardSpot`, `stepsSpot`, `gateSpot`, `chessSpot`, `hearthSpot`, `charlesSpot`, `basementSpot`, `crateSpot`.

4. **`src/arena/day5Props.ts`** — export `createDay5Props(maxAniso, tex, anchors)`: `{ group, props, update(t, dt, state), dispose() }`:
   - **Chessboard & Carved Pieces + Teacup/Saucer** (trembles slightly via `state.telepathicHit`)
   - **Brass Fireplace Poker in Stand** (vibrates subtly via `state.pokerHum`)
   - **Iron Gate Cross-Bar** (`gateBar` slides shut across the hinges via `state.gateClose`)
   - **Wooden Supply Crate & Ruby Amber Dust Particles**

5. **`src/arena/day5.test.ts`** — `node:test` unit tests verifying deterministic RNG, GLSL safety guards in `day5Sky.ts`, zero arena combat elements / blinding fog, and pure math helpers.

Zero TypeScript errors, zero unused imports, all existing files untouched.
