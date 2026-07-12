# AliveNPCs EC Pack Creator (Web)

A client-side web app for building **no-DLL** AliveNPCs Experimental Content packs for Stardew Valley, then downloading them as a ready-to-install `.zip`.

Hosted on GitHub Pages — no server, no backend, no tracking. All file generation and ZIP packaging happens entirely in the browser.

## Features

- Friendly GUI with input fields, dropdowns, and toggles — no raw JSON editing
- Bilingual interface: English and Brazilian Portuguese (pt-BR) — switch via the selector in the header. Choice persists via `localStorage`; auto-detects from `navigator.language` on first visit.
- Generates the full EC pack structure:
  - `manifest.json`
  - `alive-npcs-ec.json`
  - `prompts/<slug>.txt` (dialogue, gossip, optional arc detection, actions)
  - `i18n/default.json` plus optional locales (pt-BR, de, es, fr, it, ja, ko, zh, ru, tr, hu)
  - Optional `scenes/<slug>/intro.json`
- Validation of required fields, snake_case slugs, UniqueID uniqueness hints, and child safety defaults
- Live preview of every generated file before download
- One-click ZIP download with correct folder naming (`[EC] AliveNpcs - <ModeName>`)
- Built-in interface for custom Dialogue Actions with availability gating (NPC names, min hearts, time-of-day)
- Story Arc Detection prompt support (AliveNpcs 1.4.0+)
- Fixed guidance about enumeration values, maxChars conventions, and engine behavior per the skill's reference docs

## Tests

61 automated checks cover the EC schema output and the i18n engine:

```bash
npm test
```

Makes use of the `app.js` internals via a Node DOM shim — no browser required. Schema tests verify the generated `manifest.json`, `alive-npcs-ec.json`, scene files, and all four `promptBlocks` targets against the AliveNpcs 1.4.0 spec. i18n tests verify English fallback, pt-BR translations, and language switching.

## What this tool does NOT do

This creator targets **no-DLL** packs only. It does not generate `[Bridge]` SMAPI mod folders, C# projects, `gossip_models.json` for bridges, or anything requiring `AliveNpcs.dll` as a compile-time dependency. If your mode needs runtime logic (timed events, cross-mod events, dynamic prompts, `ProposeStoryArc`, personality contributions), use the full EC creator skill which walks you through the DLL pattern.

## Run locally

It's a static site. Open `index.html` directly in a browser, or serve with any static server:

```bash
python -m http.server 8080
# visit http://localhost:8080
```

No build step. No dependencies. JSZip loads via CDN.

## Deploy to GitHub Pages

1. Push to `main` (or `master`).
2. The included workflow at `.github/workflows/deploy.yml` builds and publishes automatically.
3. In your repo settings → Pages → Source, pick **GitHub Actions**. The workflow handles the rest.
4. Your app will be live at `https://<your-username>.github.io/<repo-name>/`.

## Compatibility

Generated packs target **AliveNpcs 1.4.0+** (`aliveNpcsMinVersion: "1.4.0"` in `alive-npcs-ec.json`, `MinimumVersion: "1.4.0"` in `manifest.json`).

## File layout of this project

```
index.html   - form UI, 7 tabs (Basics, Prompts, Actions, Scene, Safety, Languages, Export)
style.css    - dark theme styling
app.js       - all generation, validation, ZIP packaging logic
.github/workflows/deploy.yml - GitHub Pages auto-deploy
```

## Acknowledgements

Built following the AliveNPCs EC creator skill documentation. The schema, field semantics, and safety guidance all come from the skill's reference files (`scene-schema.md`, `context-scopes.md`, `engine-behavior.md`, `dll-api.md`, `advanced-ec-routes.md`).
