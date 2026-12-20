# Teachersmate prototype

Interactive 3D physics classroom app, prototype for Punjab board FSc Part 1 Physics.

Stack: React + TypeScript + Vite, Three.js via React Three Fiber and drei, Zustand.

## Run

    npm install
    npm run dev      # http://localhost:5173
    npm run build    # static site in dist/

## Structure

- `src/models/*.tsx` – one file per 3D model: the scene component plus its metadata (chapter, parts with info text, sliders, readouts, camera views)
- `src/library.ts` – chapter list and model registry
- `src/Viewer.tsx` – canvas, lights, orbit controls, camera views, pinned notes
- `src/Annotate.tsx` – pen, highlighter, arrow, laser and eraser layer
- `src/App.tsx` – layout, toolbar, library, details panel, keyboard shortcuts
- `src/Radial.tsx` – long-press ring menu of annotation tools with expandable colours
- `src/Settings.tsx`, `src/prefs.ts` – settings dialog and saved preferences (kept in the browser)
- `src/store.ts` – app state

## Adding a model

Copy an existing file in `src/models/`, change its metadata and scene, and add it to `MODELS` in `src/library.ts`.

## Keyboard shortcuts

V rotate · N pin note · P pen · H highlighter · A arrow · L laser · E eraser · Space play/pause · Ctrl+Z undo · Esc back to rotate

## Long-press menu

Hold a finger (or the mouse button) still on the model or board for 1 second to open a ring of annotation tools around it; the centre button expands the colours. Slide onto an item and let go, or let go and tap. Settings (gear icon) controls on/off, hold time, mouse support, size, which tools and colours appear, and whether colours open straight away.
