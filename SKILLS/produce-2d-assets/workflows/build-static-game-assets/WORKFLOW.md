---
name: build-static-game-assets
license: MIT
description: "Static game assets: non-animated raster from imported art, Imagegen, or explicit Grok stills; props, pickups, decals, item icons, native alpha or reviewed cutouts, pivots, sizing, provenance, hashes, contact-sheet proof."
---

# Build Static Game Assets

Create a portable non-animated raster pack with explicit roles, sizes, pivots, crop policy, source rights, provenance and proof. This folder contains the complete static-asset workflow. Animation, backgrounds and raster controls are separate scopes.

## Workflow

1. Define the inventory and intended use. Record each id, role, target size, pivot, transparency/crop policy, scale class, license reference and shared style fingerprint. Done when the required assets and their contracts are explicit.
2. For supplied static assets, preserve original files, hashes and `source.provenance`. Preserve margins and pivots. For supplied art that already matches its target, hash and ship the original bytes.
3. Only for new art, keep the exact request and provider result. `$imagegen` is optional. Grok Imagine requires explicit selection. Paid calls require a reviewed dry run and current consent. Never use paid calls in tests. Code must not draw replacement production art. Keep valid alpha. If necessary use flat gray, black, or white and a reviewed cutout. Use BiRefNet/BEN2 only within scope. Avoid new green, blue, cyan, or magenta chroma.
4. Write `static-pack.json` against [the schema](references/schemas/static-asset-pack-v1.schema.json), then run the installed CLI from any working directory:

   ```powershell
   python "<skill-root>/scripts/validate_static_pack.py" --pack "<pack-root>/static-pack.json" --root "<pack-root>"
   ```

   Use the existing Python runtime and [requirements](requirements-runtime.txt). Installing missing packages needs the task's authority. Done when current schema, paths, hashes, declared license references, dimensions, lineage and transparency checks pass or the actual failure is recorded.
5. Inspect the contact sheet and assets at intended render size. Check silhouette, relative scale, alpha edges, crop, palette/style and readability. Inspect pivot behavior in its actual coordinate/engine context when that claim is required; the contact sheet does not draw or exercise every pivot. Done when requested visual/use claims have appropriate proof and remaining gaps are explicit.

## Rules that fail a pack

Plan sizes and margins against these before generating; the validator rejects each one.

- Each source is exactly `target.width` × `target.height`. Resize or pad to the target before hashing. A generator's default square output rarely matches.
- `transparency: required` needs at least one pixel with alpha below 255. `opaque` forbids any alpha below 255. `either` checks neither.
- Isolated roles (`prop`, `item`, `pickup`, `icon`, `cursor`, `badge`) fail when visible pixels touch any image edge. Keep a transparent margin of at least 1 px; 2–4 px leaves room for outlines and filtering. `portrait` and `key-art` may bleed.
- Occupancy is the share of pixels with alpha above 0. Every asset needs at least 1%, and isolated roles may not exceed 95%.
- License status must match provenance: `imagegen` and `grok-imagine-image` need `generated`, `fixture` needs `fixture`, and `imported` needs `user-owned` or `licensed`.
- A variant's `parent_sha256` must equal its parent's current source hash. Regenerating a parent makes every child stale. Cycles fail.
- `pivot` is normalized (`x`, `y` in 0–1). Use bottom-center (0.5, 1.0) for grounded props and center (0.5, 0.5) for icons and pickups, unless the engine says otherwise. The contact sheet does not draw pivots.
- Paths are relative POSIX paths inside the pack root, and `grok-imagine-image` sources need a `provider_record` inside it.

## Handoff

Open `qa/static-pack-contact.png` from `qa/static-pack-report.json`. The resized checker/black/gray/white comparison helps find halos. Also inspect actual dimensions, intended pivot and silhouette at native size.

Require a passing current report. Verify source and proof hashes, rights and provenance. Files update individually. A failed run can leave older previews behind or emit only stdout. The `representative` flag reflects declared inputs. Fixtures never establish production readiness. Report missing evidence and untested runtime behavior.

[validation module](scripts/static_assets/validation.py) owns validation and contact rendering. The bundled MIT [LICENSE](LICENSE) covers the skill code separately from pack artwork.
