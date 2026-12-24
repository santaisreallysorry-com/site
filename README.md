# Wrapping Rush

A holiday wrapping game for the family.

```
npm install
npm run dev        # http://localhost:5173/2026/
npm test
npm run build      # output in dist/2026
npm run sim        # headless balance bot
npm run sim:full   # plays the whole game in a browser and records a video
```

The site is published from the `gh-pages` branch: `CNAME`, a root redirect, last year's site in `2025/` and this game's build in `2026/`.
Pushing to `main` runs `.github/workflows/publish.yml`, which tests, builds and replaces `2026/` and the root redirect on `gh-pages`.
