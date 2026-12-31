---
name: spritesheet-expert
description: "Build and review spritesheets: irregular item segmentation, rectangular atlases, exact grids, animation rows, video frames, tilesets and textures. Includes portable Studio workspaces, optional local models, provenance and lane-specific QA."
---

# Spritesheet Expert

## Split a known grid

For supplied icons in equal cells, use only this file. From the skill directory, replace `2x2` with columns x rows. Use a fresh output directory.

```sh
python scripts/unpack_atlas_run.py --atlas loot.png --grid 2x2 --split-only --out-dir split
```

Deliver the frame PNGs and `map.json`. Rectangles are [x, y, width, height] in row order. Reassemble by pasting at x,y without an alpha mask. The command verifies every saved RGBA cell including transparent padding and empty slots. Stop here for extraction alone.

## Production or review

For a release request, open the source and segmentation overlay alongside `qa/run-validation-report.json`. Compare the cells with the requested inventory. Report every `blockers` entry, operational errors and any missing `qa/preview-workbench/index.html`. A successful split grants no production approval.

## Choose One Workflow

Use the source and requested result to choose a lane, not the file extension.
[workflow-lanes.json](references/workflow-lanes.json) is the shared CLI/Studio registry.

| Lane | Use for | Read | Final gate |
| --- | --- | --- | --- |
| `static-items` | Irregular items, characters with accessories, buildings with smoke | [Local item workflow](references/local-model-item-workflow.md) | `validate_item_delivery.py` |
| `true-grid` | Exact slots or a non-temporal variant set | [Row workflows](references/workflows.md) | `validate_run.py --stage pre-package` |
| `animation` | Temporal rows or selected video frames | [Animation workflows](references/pixel-animation-workflows.md); [video guide](references/video-animation-workflow.md) for video sources | `validate_run.py --stage pre-package` |
| `tileset` | Adjacent tiles or repeat textures | [Atlas reference](references/atlas-reference.md); [isometric guide](references/isometric-tilesets.md) for isometric assets | `validate_run.py --stage pre-package` |

Run `scripts/check_workflow.py --run-dir <run> --describe` to inspect the resolved
lane and exact final command. Without `--describe`, it executes that command.
Declare `frame_semantics` in the request; `--lane` checks that selection, never overrides it. Do not create a
`sprite-request.json` merely to satisfy the wrong validator for an item atlas.

Only for an end-to-end production batch, read [production-workflow.md](references/production-workflow.md).
Freeze accepted source hashes, style, camera, apparent scale and output contract.
Project quotas belong to the accepted project profile, never to every workflow.

## Optional Explicit Pixel-Art Conversion

Only for explicit [pixel conversion](references/pixel-art-conversion.md), run `scripts/convert_pixel_art.py`. Keep layout, partial alpha and a shared palette. Review the new imported revision independently.

## Static Items And Portable Workspaces

For irregular groups, use [deterministic segmentation](references/deterministic-item-atlas.md). Preserve each pixel exactly once or record its explicit rejection. Inspect fragments, halos, grouping and placement. Keep original RGBA, orientation and scale.

Use `scripts/run_item_atlas_workflow.py` or `scripts/serve_item_studio.py`. For Studio automation, read [the operator guide](references/agent-first-studio.md). Deliver `qa/item-playground/index.html`. Apply exported decisions through `apply_item_review.py`. Preserve relative paths when moving workspaces with `manage_studio_workspace.py`. Load [runtime setup](model-runtime/README.md) only for model installation.

## Mandatory Imagegen Rule And Grok Exception

Use Imagegen for new stills unless another supported provider is explicitly selected. Preserve prompts, provider output and selected bytes. Local drawings are diagnostics, never representative production art. For existing assets preserve imported provenance. Use `scripts/check_generation_provenance.py` on component rows. Reserve `--allow-imported-source` for known imports and `--allow-fixture` for tests.

Keep valid native alpha. For isolation failures use gray, black, or white and reviewed model-backed removal. Use green, blue, cyan, or magenta chroma only for legacy imports. Regenerate failed art with authorization. Preserve full-bleed textures.

## Optional Grok Imagine Provider

Only for an explicit selection, consult [provider intake](references/grok-video-animation.md). Verified calls require the prepared invocation record. Paid calls require a preview and current-task consent. Never invoke paid inference from tests. Imported video keeps its provenance.

## Row, Animation And Tile Work

Prepare the explicit request with `preset_to_request.py` and `prepare_sprite_run.py`.
For a non-temporal character set, set `"frame_semantics": "variants"` in the request
passed to `prepare_sprite_run.py`. When importing an atlas, use
`unpack_atlas_run.py --frame-semantics variants`. Do not inherit the sprite animation default.
Follow the selected lane's guide for intake, extraction, curation, registration,
composition and QA. Fixed cells require a true grid. Otherwise inspect adaptive
source boxes; valid native alpha does not need rematting.

For pixel art, read [pixel-art-direction.md](references/pixel-art-direction.md).
For animated characters, read [professional-sprite-animation.md](references/professional-sprite-animation.md).
For non-human/anatomy-driven motion, also read [creature-animation.md](references/creature-animation.md).
For neutral matte removal, read [lucida-adaptive-workflow.md](references/lucida-adaptive-workflow.md).

- Declare identity anchor, camera, anatomy, motion driver, semantic phases and timing before animation generation.
- Use approved, hash-matching motion references. Pending templates block that template route; generate real provider references or supply an approved one.
- Existing videos go through `ingest_video_animation.py`. Review the full timeline and selector, then re-ingest exact chronological indices without new inference.
- Registration needs the explicit runtime cell and pivot. It may remove extraction jitter, not hide real motion, change anatomy, or recover clipped source pixels.
- A contact sheet proves inventory and order. Animation additionally needs playback, contact/onion and identity proof; tiles need repeat/adjacency, projection, pivot and map proof.
- Use [qa-and-outputs.md](references/qa-and-outputs.md) for component-row packaging. It is not the static-item final gate.
- Leave a self-contained review workbench at `qa/preview-workbench/index.html` (`scripts/build_preview_workbench.py`) with every finished row, animation, or tileset run.

## Failure Prevention Contract

Preserve originals. Rebuild evidence after any changed input or choice. Check ownership, clipping and stray pixels. Run the selected gate on disk. Distinguish completed extraction, reviewed art and actual engine loading. A draft relaxes review only.
