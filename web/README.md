# Super Mario Phoenix — Website

A polished, mobile-responsive web showcase + playable mini-demo for **Super Mario Phoenix** — by **sano.senxpai**.

## Highlights

- ⚡ **Zero-error Vercel deploy** (static site, `vercel.json` included)
- 📱 Fully responsive — looks great on mobile, tablet & desktop
- 🎮 Built-in HTML5 mini-runner using the project's actual sprite + audio assets
- 🚀 Asset preloader so everything is ready before you play
- 🎨 Pixel-perfect art, smooth 60 FPS gameplay, fixed-timestep loop (no lag, no hangs)
- ♿ Accessibility: `prefers-reduced-motion`, ARIA labels, keyboard-friendly nav

## Local development

```bash
cd web
npm run dev   # serves on http://localhost:3000
```

Or simply open `index.html` through any static file server.

## Deploy to Vercel

1. Push this repository to GitHub (under `mikey177013`).
2. Go to [vercel.com/new](https://vercel.com/new) → import the repo.
3. **Root Directory**: set to `web`
4. **Framework Preset**: `Other` (static)
5. Click **Deploy** — done. Zero build errors.

The included `vercel.json` handles long-term caching for assets/css/js and adds standard security headers.

## Project structure

```
web/
├── index.html         # Landing page (preloader, hero, features, demo, credits)
├── css/style.css      # Responsive design system
├── js/preloader.js    # Asset preloader
├── js/app.js          # UI behavior (nav, scroll reveal, sounds)
├── js/game.js         # Mini Mario runner (canvas, fixed-step)
├── assets/
│   ├── icon.png
│   ├── sprites/       # Pulled from the Godot project
│   └── audio/         # Coin / Jump / Select / 1up SFX
├── vercel.json
└── package.json
```

## Credits

Author: **sano.senxpai** · GitHub: [mikey177013](https://github.com/mikey177013)

Full credits in `../credits.txt`.
