# Hainan Middle School Campus Atlas · Fucheng

[中文](README.md) · **English**

Explore the senior and junior divisions of the Fucheng campus in an interactive Three.js atlas.

[Open the atlas](https://leonardo-f.github.io/hainan-middle-school-atlas/) · [Download the standalone HTML](https://raw.githubusercontent.com/Leonardo-F/hainan-middle-school-atlas/main/hainan-middle-school.html)

![Fucheng campus overview](assets/preview/refactor/fucheng-overview.jpg)

- **Explore the campus.** Switch between senior, junior and combined views. Open the map, landmark notes and reference photographs.
- **See campus life.** Change the weather and time, start a guided tour, visit interiors or meet Haibai. Student views and the campus film use the senior division.
- **Play the Fucheng Photo Album.** Follow map clues, compose three photos in the 3D scene and download your album. The panel docks beside the scene while the atlas stays in view. [Game guide](game/README.md)
- **Contribute a correction.** Preview building changes and spatial conflicts, then export a JSON patch for review. The editor shares the atlas grade switch, index and camera, and restores the previous state on exit. [Editor guide](docs/editor.md)

Open `hainan-middle-school.html` directly to explore offline. Deep links include `?part=junior&spot=junior-teaching`, `?part=both`, `?game=1` and `?editor=1`.

Run `npm ci` and `npm run serve` for development. Run `npm test`, `npm run test:browser` and `npm run check:build` to verify a change.

This independent cultural project uses approximate models. Consult the school for current access and surveyed dimensions. The dashed line traces a relationship shown in an older exam diagram.

[Evidence](docs/accuracy.md) · [Architecture](docs/architecture.md) · [Contributing](docs/contributing.md) · [Visual regression](docs/visual-regression.md) · [Credits and licensing](docs/credits.md)
