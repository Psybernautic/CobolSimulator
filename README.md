# COBOL Currency Core

Premium Next.js + Three.js mainframe simulator for learning COBOL through global currency operations.

## Stack
- Next.js 15 + React 19 + TypeScript
- Tailwind + shadcn primitives + lucide-react
- Three.js via @react-three/fiber + drei
- Monaco Editor (integration scaffolded)
- Express + Socket.io + MongoDB/Mongoose (server scaffolded)
- GnuCOBOL WebAssembly folder scaffolded under `wasm/gnucobol`

## Run
```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Current Delivery
- Full folder/file structure scaffolded for frontend, backend, wasm, content, and reusable components.
- Step 1 implemented:
  - Landing page with animated 3D global currency globe
  - Retro terminal onboarding CTA with typing animation
  - Dashboard layout shell with sidebar, visualization center, and COBOL output panel

## Next Steps
- Wire Monaco COBOL editor and runtime execution harness.
- Integrate Socket.io real-time transaction synchronization.
- Implement lesson engines and persisted progress.
