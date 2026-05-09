# RFCal

RFCal is a desktop-oriented RF link calculation prototype designed to replace the core SysCal4 workflow with a modern, visual workspace.

Current milestone: [v0.1 prototype](docs/v0.1_prototype.md).

## Structure

- `src/` - source files and project code
- `docs/` - notes, design docs, and references

## v0.1 Prototype

- Build a serial RF link with common component types.
- Edit Gain, NF, OP1dB, and observe Po directly on each stage.
- Drag stages to reorder the link.
- Mark Start/End stages to calculate a partial cascade window.
- View full-link and window summaries.
- Save and open `.rfcal` project files.

## Development

Install dependencies:

```bash
npm install
```

Run checks:

```bash
npm run typecheck
npm test
```

Run the local prototype:

```bash
npm run dev
```

In this Codex workspace, a local Node.js runtime is available under `.tools/node/`, so the same commands can be run as:

```bash
.tools/node/bin/npm run typecheck
.tools/node/bin/npm test
```

## Getting Started

Add project files under `src/` and keep planning or reference material under `docs/`.
