---
name: build-game-backgrounds
license: MIT
description: "Game backgrounds: layered raster packs from imported art, Imagegen, or explicit Grok stills; full-bleed parallax, scrolling panoramas, environment layers, horizon-safe composition, provenance, manifests, visual proof."
---

# Build Game Backgrounds

Create a portable layered pack whose sources, declared camera contract and proof agree. Full-bleed scene layers belong here; animated sprites, atlases and isolated prop production are separate scopes. This folder contains the complete background workflow.

## Workflow

1. Define the requested scene before generating art. Record canvas/aspect, horizon, focal safe zone, layer order/depth, parallax, repeat behavior and style fingerprint. Keep the pack's supported schema roles rather than inventing aliases. Done when the requested view and layer responsibilities are explicit.
2. For supplied background layers, preserve original files, hashes and provenance for every layer. Full-bleed scene layers retain their authored pixels. Check subjects at the left edge, midpoint and right edge of a complete wrap. Flag split landmarks even when the seam metric passes.
3. Only for new art, keep the exact request and provider result. `$imagegen` is optional. Grok Imagine requires explicit selection. Paid calls require a reviewed dry run and current consent. Never use paid calls in tests. Code must not paint replacement production scenery. Keep valid alpha. If necessary use flat gray, black, or white and a reviewed cutout. Use BiRefNet/BEN2 only within scope. Avoid new green, blue, cyan, or magenta chroma.
4. Write `background-pack.json` against [the schema](references/schemas/background-pack-v1.schema.json). Validate through this skill's CLI from any working directory, resolving the installed skill root:

   ```powershell
   python "<skill-root>/scripts/validate_background_pack.py" --pack "<pack-root>/background-pack.json" --root "<pack-root>"
   ```

   Use the existing Python runtime and [requirements](requirements-runtime.txt). Install missing requirements only within the task's authority. Do not change the project toolchain to run a proof. Done when validation passes for the current bytes or the actual failure is retained.
5. Inspect the composite and scroll sample. The composite proves layer order and blend placement for that rendered view. Judge continuity, readability behind gameplay, depth and framing. The GIF samples horizontal offsets; it does not prove vertical parallax, every camera crop, horizon behavior or a game's runtime integration. Add the actual requested view/interaction proof when needed. Done when all applicable visual claims are observed and missing proof stays explicit.

## Rules that fail a pack

Plan the art against these before generating; the validator rejects each one.

- Every layer is exactly `canvas.width` × `canvas.height`. A repeating panorama is one canvas-wide tile, not a wider strip.
- `order` is 0, 1, 2… with no gaps, back to front. `depth`, `parallax_x` and `parallax_y` (each 0–1) never decrease as `order` rises. Typical starting factors: sky 0–0.1, far 0.2–0.4, mid 0.5–0.7, near and foreground up to 1.0. A foreground faster than the camera (factor above 1) is not representable in v1.
- A `repeat_x: true` layer fails when the mean absolute RGBA difference between its first and last pixel columns exceeds 0.03 (about 8 of 255 per channel). Ask for a horizontally tileable image and check the wrap before writing hashes. There is no vertical repeat check.
- Enums: `role` is `sky`, `far`, `mid`, `near`, `foreground`, `fog` or `lighting`; `blend_mode` is `normal`, `screen`, `multiply` or `add`. `canvas.color_space` is `srgb`; `style_fingerprint` is `sha256:` plus 64 hex characters.
- Paths are relative POSIX paths inside the pack root: no `\`, `:`, leading `/`, `..`, trailing dot or space, or Windows reserved names (`CON`, `NUL`, `COM1`…).
- `grok-imagine-image` layers require `provider_record` (`path`, `sha256`) inside the pack root. `verification_status` is always `verified`; `fixture` is true only with `source_type: fixture`.
- `camera.focal_safe_zone` is a normalized rect that must fit inside 0–1; `horizon_y` is 0–1.
- The scroll GIF moves each layer `8 × parallax_x` pixels per frame at 160 ms. It never shows `parallax_y`.

## Handoff

Open `qa/background-composite.png` and play `qa/background-scroll.gif` from `qa/background-pack-report.json`. The composite proves layer order for one view. Inspect a complete wrap in the target camera before claiming seamless motion. Report untested camera ranges.

Require a passing current report. Verify source and proof hashes, rights and provenance. Files update individually. A failed run can leave older previews behind or emit only stdout. The `representative` flag reflects declared inputs. Fixtures never establish production readiness. Report missing evidence and untested runtime behavior.

[validation module](scripts/background_pack/validation.py) owns validation and proof rendering. The bundled MIT [LICENSE](LICENSE) covers this skill's code; source-art rights and provider records remain a separate responsibility.
