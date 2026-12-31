# Day 2 Build Brief — "Earth-828: The House That Already Won" (Scenes 9–16)

This repo uses a two-station workflow: **Google AI Studio** builds the world, sky, procedural textures, and hero props; **Antigravity** integrates the cast rigs (`day2Rigs.ts`), articulated lip-sync (`lipSync.ts`), Rajamouli-grammar camera direction (`scripts/RAJAMOULI_GRAMMAR.md`), and visual QA.

## Ownership Split (Do NOT overwrite Day 1 or Arena files)
- **Leave untouched:** `src/arena/day1*.ts`, `src/arena/models.ts`, `src/arena/animator.ts`, `src/arena/engine.ts`, `src/arena/lipSync.ts`, `src/arena/day2Rigs.ts`.
- **AI Studio owns (4 self-contained Three.js `^0.188.0` TypeScript modules):**
  1. `src/arena/day2Textures.ts` — deterministic seeded procedural `CanvasTexture` PBR maps (`SRGBColorSpace` for color, `NoColorSpace` for bump/roughness, `anisotropy <= 8`):
     - `walnutWood` / `walnutBump` (mid-century sleek grain)
     - `terrazzoFloor` / `terrazzoBump` (warm sunlit cream stone fleck)
     - `plasterCream` / `plasterCreamBump` (clean mid-century wall paint)
     - `rugWeave` (warm muted sage/ochre geometric woven carpet)
     - `collegePhoto` (faded sepia-toned snapshot of two young men beside a brass ring prototype)
     - `crayonDrawing` (child's charming crayon drawing of **two houses hanging roof-to-roof in blue clouds**!)
     - `radioDial828` (exact retro twin of Day 1's copper shortwave scale)
     - `chalkboard828` (clean neat math + one faint crossed-out column `ALTERNATE MARGINS`)
     - `baxterGlass` (frosted subtle edge tint)
     - `cityFacade` (retro-futurist pale limestone + teal-glass windows for distant Earth-828 skyline)
  2. `src/arena/day2Sky.ts` — `createDay2SkyDome(): { mesh, update(t, seamReveal), dispose() }` (`BackSide` `ShaderMaterial`, Windows ANGLE-safe `pow(max(x, 1e-4), e)` & `v / max(length(v), 1e-5)`):
     - Crisp optimistic **retro-blue midday sky** (`#4f8ec9` zenith → `#c8e2f6` horizon) with soft sunlit cirrus wisps.
     - As `seamReveal` ramps (`0 → 1`), a **razor-thin, barely noticeable hairline black tear** quietly cuts across the bright pale clouds — **no neon green, no storm drama yet** — contrasting chillingly against cheerful daylight!
  3. `src/arena/day2World.ts` — `createDay2World(maxAniso, tex)` returning `{ group, anchors, lights, update(t, dt, state), dispose() }`:
     - Mid-century **Baxter Building residence floor** (`y = 0`):
       - **Living Room** (`x ∈ [-5.5, 1.5], z ∈ [-4.5, 3.5]`): tall floor-to-ceiling sunlit windows facing north (`z = -4.5`), cream plaster walls, terrazzo floor, warm woven rug, low walnut sofa & credenza, open doorway leading toward kitchen/garage.
       - **Reed's Upstairs/Side Study** (`x ∈ [1.8, 6.2], z ∈ [-4.5, 0.8]`): glass-and-walnut partition, sleek desk, chalkboard wall, unlocked drawer corner, warm practical desk lamp.
       - **Franklin's Bedroom Nook** (`x ∈ [-5.5, -1.5], z ∈ [0.8, 4.5]`): warm bedside lamp, wooden bed edge, sheer curtains.
       - **Exterior Retro-Blue City Skyline** (`z < -16`): clean pale limestone mid-century towers, slender elevated monorail track with a smoothly gliding retro-blue monorail car!
     - **Signature Rajamouli Dramatic-Irony Hook:** Expose `windowShadowPivot` (or floor shadow plane driven by `state.shadowAnomaly` `0..1`) so the tall north window's sunlit shadow bar **quietly bends 2–4 inches backward across the hardwood/terrazzo floor** right while Ben and Franklin laugh — before snapping straight!
     - Expose `anchors`: `reedDeskSpot`, `twinRadioSpot`, `drawerSpot`, `rugBlocksSpot`, `sueWindowSpot`, `franklinBedSpot`, `kitchenDoorSpot`, `shadowPlane`.
     - **Lighting:** Warm sunlit retro-blue daylight key (`#fff0d4`, `DirectionalLight` with soft shadows) + cool sky fill (`HemisphereLight` `#a6cef5` / `#7d6a54`), **shifting gently cooler and paler as `seamReveal` increases**.
  4. `src/arena/day2Props.ts` — `createDay2Props(maxAniso, tex, anchors)` returning `{ group, props, update(t, dt, state), dispose() }`:
     - **Twin Shortwave Radio** (exact mid-century match to Day 1's walnut/copper receiver, faint carrier flicker when `state.radioActive > 0`).
     - **Wooden Block Tower** (7–9 tactile painted wood blocks resting on `rugBlocksSpot`; expose `collapseAmt` `0..1` so Franklin can joyfully knock the tower down!).
     - **Locked Walnut Drawer + Faded College Photo** (`drawerPivot` slides open revealing `collegePhoto` framed snapshot!).
     - **Franklin's Crayon Drawing** (`crayonDrawing` sheet resting on bedside/study table).
     - **Folded Quilt Blanket**, **Two Cold Coffee Mugs**, **Chalkboard Easel** (`chalkboard828`).
     - **Optional minimal preview `App.tsx`** ONLY if needed for standalone AI Studio preview (keep Day 1 untouched — better to export cleanly from the 4 `day2*.ts` modules plus `day2.test.ts`).

## Directing / Aesthetic Guardrails
- Obey `scripts/RAJAMOULI_GRAMMAR.md`: rich foreground/midground/background depth, tactile believable materials, crisp daylight contrast (this world feels *safe, warm, and earned* so Doom's arrival later breaks the audience's heart).
- **Zero combat VFX, zero neon green, zero futuristic hologram slop.**
- All GLSL shaders must guard `pow(max(x, 1e-4), e)` and `v / max(length(v), 1e-5)`.
- Every module must expose `update(...)` and `dispose()`.
