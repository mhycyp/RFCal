# RFCal Project State

Last updated: 2026-05-10

## Repository

- GitHub: https://github.com/mhycyp/RFCal
- Stable branch: `main`
- Active development branch: `codex/rfcal-v0.2`
- v0.1 merge commit on `main`: `9c52b0e Merge RFCal v0.1 prototype`

## Product Goal

RFCal is a desktop-oriented RF link calculation tool intended to replace the core SysCal4 workflow with a modern visual workspace.

The main workflow is to build a serial RF chain, edit each component's typical RF properties, and immediately see link-level and per-stage results.

## v0.1 Prototype Status

v0.1 has been merged to `main` and should be treated as the current stable baseline.

Implemented:

- Serial RF link workspace
- Inline stage editing for `Gain`, `NF`, `OP1dB`, and calculated `Po`
- RF symbols for common component types
- Drag-to-reorder stages
- Start/End markers for partial cascade calculation
- Full-link and window summary results
- `.rfcal` JSON save/open in the browser prototype
- Electron Windows x64 portable packaging script
- v0.1 docs and calculation/UX specs

## Calculation Model

The calculation engine lives in `src/engine/` and is UI-independent.

Current calculations:

- Stage power propagation
- Total gain
- Cascaded NF using Friis formula
- Link input/output P1dB estimation
- Compression margin and limiting stage
- Thermal/input noise helper functions

Important behavior:

- `Gain` is small-signal gain.
- Passive loss is represented as negative gain.
- If passive NF is omitted, NF can be inferred from insertion loss.
- `OP1dB` is interpreted as output P1dB.
- If ideal stage output exceeds `OP1dB`, displayed/propagated `Po` is clipped to `OP1dB`.
- The engine also preserves small-signal/ideal output values for margin calculation.

Key test case:

- Input `-8 dBm`, amplifier gain `20 dB`, amplifier `OP1dB = 10 dBm`
- Ideal output is `12 dBm`
- Actual propagated output is clipped to `10 dBm`

## Technical Stack

- React + TypeScript
- Vite pinned to `4.5.3`
- Electron for desktop packaging
- Node built-in `node:test` for unit tests
- TypeScript strict mode

Why Vite 4:

- Newer Vite/Rolldown native packages hit macOS/Codex runtime signature restrictions in this environment.
- Vite 4.5.3 builds successfully here.
- `npm audit` reports moderate dev-server dependency issues for this older Vite version; this is accepted for the prototype and should be revisited before wider distribution.

## Local Environment Notes

The Codex workspace has a local Node runtime under:

```text
.tools/node/
```

`.tools/` is ignored by Git.

Useful commands:

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
npm run package:win
```

In the Codex workspace, use:

```bash
.tools/node/bin/npm run typecheck
.tools/node/bin/npm test
.tools/node/bin/npm run build
.tools/node/bin/npm run package:win
```

## Packaging

Windows portable package command:

```bash
npm run package:win
```

Output:

```text
release/RFCal-win32-x64/RFCal.exe
release/RFCal-win32-x64.zip
```

Notes:

- `release/` is ignored by Git.
- The portable Windows build should be shared as the whole folder or zip, not just the standalone `.exe`.
- The current macOS environment can package the Windows folder but cannot run the generated `.exe` for validation.

## Known Limitations

- Single-path serial chains only
- No CSV/SVG/PDF export yet
- No native desktop file dialogs yet
- Browser-style save/open is used inside the prototype
- Compression is a simple OP1dB clamp, not a full nonlinear AM-AM curve
- No IP3, spur, harmonic, phase noise, frequency planning, or tolerance analysis yet
- Component library is not persistent yet

## v0.2 Direction

The active v0.2 branch is `codex/rfcal-v0.2`.

Recommended next tasks:

1. CSV result export
2. SVG link diagram export
3. Persistent component library
4. Native desktop save/open dialogs in Electron
5. Better project metadata and versioning
6. Optional display toggle for small-signal vs compressed power
7. More polished RF symbols and Visio-like diagram output

## Collaboration Notes

- Preserve `main` as the stable v0.1 baseline.
- Do new work on `codex/rfcal-v0.2`.
- Do not commit `release/`, `dist/`, `node_modules/`, or `.tools/`.
- Before pushing, run typecheck, tests, and build.
