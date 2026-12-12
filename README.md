# Who broke the lines at Euro 2024?

An interactive look at line-breaking passes in all 15 Euro 2024 knockout games, measured with the
Pressure Passing Efficiency Index:

    PPEI = P × √((d₂ + 1) / (d₁ + 1))

- **P**: opponents outplayed (outfield players between where the pass starts and where it is received)
- **d₁**: metres from the passer to the nearest opponent when the pass is played
- **d₂**: metres from the receiver to the nearest opponent when the ball arrives

Data: [StatsBomb Open Data](https://github.com/statsbomb/open-data) (event data and 360 freeze frames).

## Run locally

    python3 -m http.server 8000
    # open http://localhost:8000

(Opening `index.html` directly from disk will not load the data files.)

## Publish on GitHub Pages

1. Create a new public repository on GitHub, for example `euro2024-ppei`.
2. Upload everything in this folder (including `data/` and `.nojekyll`) to the repository root.
3. In the repository, go to Settings → Pages, set Source to "Deploy from a branch", choose `main` and `/ (root)`, and save.
4. After a minute the site is live at `https://<your-username>.github.io/euro2024-ppei/`.

## Files

- `index.html`, `styles.css`, `app.js`: the page
- `data/summary.json`: team, game and player aggregates
- `data/passes.json`: every completed pass in the 15 games, with P, d₁, d₂ and PPEI (column format)
- `data/frames/<match_id>.json`: player positions at the pass and at the reception for every line-breaking pass and goal move
