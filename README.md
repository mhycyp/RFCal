# RFCal

RFCal is a local project workspace.

## Structure

- `src/` - source files and project code
- `docs/` - notes, design docs, and references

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

In this Codex workspace, a local Node.js runtime is available under `.tools/node/`, so the same commands can be run as:

```bash
.tools/node/bin/npm run typecheck
.tools/node/bin/npm test
```

## Getting Started

Add project files under `src/` and keep planning or reference material under `docs/`.
