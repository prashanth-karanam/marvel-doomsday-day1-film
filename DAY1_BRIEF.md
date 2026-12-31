# Day 1 Build Brief — "Latveria: The Morning Before"

This repo is the clean base for **Day 1** of our 3-hour *Avengers: Doomsday* fan film (`Three.js ^0.188.0`, React 19, Vite 8, TypeScript 7).

## Ownership Split (Do NOT break the existing 14-hero arena)
- **Leave untouched:** `src/arena/models.ts`, `src/arena/animator.ts`, `src/arena/engine.ts`, `src/arena/roster.ts`, `src/arena/vfx.ts`, `src/components/ArenaHud.tsx`.
- **AI Studio owns (World, Props, Textures & Sky):**
  1. `src/arena/day1Textures.ts` — procedural `CanvasTexture` generators (albedo, bump, roughness) reusing `THREE.SRGBColorSpace` for color, `THREE.NoColorSpace` for data/bump, deterministic seeded RNG, max anisotropy capped at `8`.
  2. `src/arena/day1Sky.ts` — extended pre-dawn sky-dome `ShaderMaterial` with hairline black sky seam & faint inverted monochrome city silhouette hanging above the seam.
  3. `src/arena/day1World.ts` — curving snow-covered cobblestone village street, 3–4 modular gabled European houses, church bell tower + lathed bronze bell, chimney smoke, Castle Doom basalt ridge + arched stone balcony, enclosed warm amber workshop interior, and dual `THREE.Points` systems (upward-drifting snow + interior golden dust motes).
  4. `src/arena/day1Props.ts` — arched frosted window with chalk equations, cooling forge + unlit grate (faint dull-red ember flecks only), unpolished raw-iron mask on rack (reusing `geo.doomMask`), brass astrolabe, porcelain/enamel tea mug (detachable anchor compatible), brass pocket watch (hinged lid), kindling bundle (detachable anchor compatible), shortwave radio with humming copper dial, folded star-charts.
- **Antigravity owns (Characters & Acting):**
  - `src/arena/day1Rigs.ts` — Victor (pre-mask, dark wool overcoat + articulated skirt flaps, exposed face, multi-strip white linen half-face bandage, non-emissive recessed eyes/lids, articulated hand/fingers, wrist-parented 3–4-segment white bridal silk ribbon chain) + Boris (`NpcRig`, heavier stooped smith, sheepskin/wool greatcoat, graying beard, detachable `mugHand` and `bundleAnchor` sockets).
  - `src/arena/day1Animator.ts` — grounded micro-acting pose/face timeline (damped eye saccades leading head by `0.12–0.22s`, head leading shoulders `0.18–0.30s`, blink/squint, linen-coupled brow tension, asymmetric breathing, wind-driven silk sway, full Day 1 beats for Victor and Boris).

## Existing Exports You Can Reuse Directly
- From `src/arena/geometries.ts`: `createSharedGeometries(): SharedGeometries` (includes `doomMask`, `rockChunk`, `clasp`, `disc`, `ring`, `pillar`, `beamCyl`, `coneBolt`, `quad`, `sphere`), `makeBeveledBox(w, h, d, radius?, bevel?)`.
- From `src/arena/textures.ts`: `createTextureBundle(maxAniso): TextureBundle` (`doomSteel`, `steelBump`, `arenaFloor`, `arenaFloorBump`, `thingRock`, `thingRockBump`, `doomCloth`, `contactShadow`).
- From `src/arena/shaders.ts`: `VFX_VERTEX_SHADER`, `VFX_FRAGMENT_SHADER`, `createSkyDomeMaterial()`.

## Visual & Technical Guardrails (MANDATORY)
1. **No combat arena elements:** Do NOT include the circular dais, glowing floor rings, basalt monolith ring, beacon octahedra, or green energy VFX.
2. **Color-temperature contrast:**
   - **Exterior (5600K cold blue pre-dawn):** `HemisphereLight` sky `#8fb6e8` / ground `#1a222c`, directional key `#cfe2ff`, `THREE.FogExp2('#0e1726', 0.016)`.
   - **Interior (2900K warm amber workshop):** local practical `PointLight`/`SpotLight` `#ffb35c` (`decay: 2`), faint `#7a220e` forge residual glow, tiny `#ff8338` shortwave radio dial glow.
   - **Tone mapping:** `THREE.ACESFilmicToneMapping`, exposure `~0.98–1.05`.
3. **Material realism:**
   - Damp cobblestones roughness `0.35–0.50` vs matte snow `0.88–0.95`.
   - Unpolished iron mask on rack: `#6a7078`, `metalness: 0.72`, `roughness: 0.52`, **zero eye glow**.
   - Cooling forge: no roaring flames — only faint dull-red ember flecks (`#3b0d06` → `#9a2408`).
4. **GLSL / WebGL safety (Windows ANGLE):**
   - Never call `pow(x, e)` on potentially `0` or negative values — wrap with `pow(max(x, 1e-4), e)`.
   - Never call `normalize(v)` on a zero-length vector — guard with `v / max(length(v), 1e-5)`.
   - Keep `depthWrite: false` on snow/smoke/dust/light shafts.
   - Every module must expose a clean `update(t: number, dt: number, state?: Day1WorldState)` and `dispose()` method.
5. **World coordinates & handoff contract:**
   - Keep workshop floor at `y = 0`, workshop room interior centered around `x ∈ [-6, 6], z ∈ [-5, 5]`.
   - Arched frosted chalk-equation window along `z = -5` (facing north out over the ridge/village).
   - Balcony doors at `x = 0, z = -5` opening onto stone balcony (`z ∈ [-9, -5]`) overlooking the curving village street (`z < -18`, dropped down to `y ≈ -14`), church bell tower, and distant Castle Doom ridge (`z < -45`).
   - Expose prop anchor `THREE.Object3D` positions (workbench top, mug spot, hearth kindling spot, mask rack spot, radio spot, door hinge pivot) from `buildDay1World` / `buildDay1Props` so `day1Rigs.ts` and `day1Animator.ts` snap characters cleanly with zero clipping.
   - Export `createDay1World(maxAniso, geo, baseTex)` and `createDay1Props(maxAniso, geo, baseTex, day1Tex)` with TypeScript types exported clearly at the top of each file.
   - When returning files, keep edits confined to the four `day1*.ts` files (plus an optional `Day1Preview.tsx` sandbox if desired for previewing in AI Studio without breaking `App.tsx`).

## Key Mood Note (Prestige Cinema, Zero Slop)
Cold, quiet pre-dawn European winter. Restrained, eerie, grounded. The hairline black sky seam is *not* glowing neon — just pitch black parting pale clouds, with a barely visible inverted slate-blue city ghost hanging inside. Snow falls *upward* gently. Interior amber feels like the only warm room left in the world.
