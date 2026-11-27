# GlimmerFall Idle (`idle.glimmerfall.online`)

Flagship mobile-first standalone web idle RPG uniting the canonical **GlimmerFall Universe**:
- **GlimmerFall TCG (`glimmerfalltcg.com`)** — Complete 322-card *The Awakening* (`AWK_001`..`AWK_322`) Vault, Entities, Relics, Rites, Flashes, 30-HP+ Nexus Monoliths, and pulsing cyan-gold **Glimmer**.
- **GlimmerFall Online (`glimmerfall.online`)** — *Sanctuary Haven* (Herald Lyra & Commander Valerius), all 24 World Atlas Zones, 4 Scaling Mythic Keystone Crypts, 3v3 Outpost Sieges, and all 7 canonical 1–99 Skills + Lv. 99 Mastery Skillcapes + Moon Owl XP Familiar.
- **GlimmerFall Manga (`manga.glimmerfall.com`)** — Season 1's 10-Chapter Story Campaign (*Rift Over the Fractured Nexus* through *Astral Convergence*), Boss Cinematics, Lore Codex, and Official Extended OST Jukebox.

## Local Development & Verification

```bash
npm install
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm test            # Vitest deterministic engine, math & migration suite
npm run build       # Production Vite bundle -> dist/
npm run dev         # Local dev server
```

## Vercel Deployment (`idle.glimmerfall.online`)

1. Import repository into Vercel (`Framework Preset: Vite`, configured automatically via `vercel.json`).
2. Add custom domain `idle.glimmerfall.online`.
3. *(Optional)* Set `BLOB_READ_WRITE_TOKEN` in Vercel Environment Variables to enable `@vercel/blob` write/list operations on `/api/blob/assets`; when omitted, all 322 card portraits, framed cards, faction emblems, OST tracks, and cinematics stream directly from the public GlimmerFall Vercel Blob CDN.
