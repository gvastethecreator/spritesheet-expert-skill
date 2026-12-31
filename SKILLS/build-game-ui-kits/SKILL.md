---
name: build-game-ui-kits
license: MIT
description: "Game UI kits: raster UI from imported art, Imagegen, or explicit Grok stills; controls, icons, HUD parts, native alpha or reviewed cutouts, interaction states, density variants, nine-slice assets, provenance, state/stretch proof."
---

# Build Game UI Kits

Create a portable raster family with explicit components, tokens, densities, states and nine-slice geometry. This folder contains the complete raster UI workflow. Animation and cross-family coordination are separate scopes.

## Workflow

1. Define components, intended sizes/densities, required states, stretch regions, color tokens and style fingerprint. Use the state keys supported by [the schema](references/schemas/ui-kit-v1.schema.json). A missing state contract needs a decision; do not silently rename it to a different behavior. Done when the requested controls and state coverage are explicit.
2. For supplied UI states, preserve original files, hashes and provenance on every state/density variant. Preserve even one-pixel state shifts. Check at native size. Require stretch proof only for declared slices.
3. Only for new art, keep the exact request and provider result. `$imagegen` is optional. Grok Imagine requires explicit selection. Paid calls require a reviewed dry run and current consent. Never use paid calls in tests. Code must not draw replacement production UI. Keep valid alpha. If necessary use flat gray, black, or white and a reviewed cutout. Use BiRefNet/BEN2 only within scope. Avoid new green, blue, cyan, or magenta chroma.
4. Write `ui-kit.json` and run the installed skill's CLI from any working directory:

   ```powershell
   python "<skill-root>/scripts/validate_ui_kit.py" --kit "<kit-root>/ui-kit.json" --root "<kit-root>"
   ```

   Use the existing runtime and [requirements](requirements-runtime.txt); installation needs the task's authority. Done when schema, source hashes, states/densities and geometry checks pass or failures are recorded.
5. Inspect state and stretch evidence, plus the source variants at their intended render sizes. The state board proves state/density comparison only at thumbnail scale. Check identity, legibility, alignment, focus cues, alpha edges and required density/state parity. A thumbnail comparison cannot establish one-to-one readability or an interactive control's behavior. Done when each requested visual/state/stretch claim has relevant proof, with gaps kept visible.

## Rules that fail a kit

Plan sizes and states against these before generating; the validator rejects each one.

- `densities` are unique integers 1–4. Every state of every component has exactly one variant per declared density, and each variant is exactly `base_size × density` pixels (base 48×16 at density 3 is 144×48). Make the largest density first and derive smaller ones with a filter that matches the style: nearest-neighbour at integer ratios for pixel art, Lanczos for painted art. Then inspect each one, because derived variants still need real provenance.
- State keys: `default`, `hover`, `pressed`, `disabled`, `selected`, `focused`, `active`. Every `required_states` entry must exist in `states`. Component `type` is `button`, `panel`, `bar`, `icon`, `cursor`, `badge`, `frame` or `toggle`.
- `nine_slice` margins are density-1 pixels, each at least 1, with `left + right < width` and `top + bottom < height`. `content_safe` must sit inside the center cell (`x ≥ left`, `y ≥ top`, `x + width ≤ base width − right`, `y + height ≤ base height − bottom`). Keep every non-stretchable detail (bevels, rivets, corner ornaments) in the corners. Make edges uniform along their stretch axis, because the stretch board scales edge and center cells with nearest-neighbour to 2× base size; it does not tile them.
- Token contrast is the WCAG 2 ratio of `tokens.foreground` against `tokens.background` (`#RRGGBB`). Set `minimum_contrast` to at least 4.5 for body text, or 3 for large text and non-text UI. The check reads only the two tokens, never the rendered art.
- Paths are relative POSIX paths inside the kit root: no `\`, `:`, leading `/`, `..`, trailing dot or space, or Windows reserved names. `grok-imagine-image` variants require `provider_record` (`path`, `sha256`) inside the kit root; `verification_status` is always `verified`.

## Handoff

Use `qa/ui-kit-report.json` and `qa/ui-state-board.png`. The state board proves state/density comparison at thumbnail scale. Inspect native sizes separately. Token contrast cannot establish rendered accessibility. Stretch proof covers density 1 and the first required state. Use `qa/ui-nine-slice.png` only when named in this report. A null `stretch_board` supplies no evidence. Check remaining applicable states and densities.

Require a passing current report. Verify source and proof hashes, rights and provenance. Files update individually. A failed run can leave older previews behind or emit only stdout. The `representative` flag reflects declared inputs. Fixtures never establish production readiness. Report missing evidence and untested runtime behavior.

[validation module](scripts/ui_kit/validation.py) owns the validator/rendering. The bundled MIT [LICENSE](LICENSE) is for the skill code, not a substitute for the source-art rights record.
