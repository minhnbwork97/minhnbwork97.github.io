# minhnb.com

The portfolio of Minh Nguyen Binh, told as a dungeon in two acts. Scroll to read it, or press **Begin the journey** to play it.

**[minhnb.com](https://minhnb.com)**

[![The opening screen of minhnb.com](https://minhnb.com/preview.jpg)](https://minhnb.com)

## The story

| Act | Gate | What happens |
| --- | --- | --- |
| **I. B.C. (Before Claude)** | 1. HaNoi University of Science and Technology | Gather the ore |
| | 2. Agilead Global | Forge the sword |
| | 3. VNU University of Engineering and Technology | Sharpen and test it |
| | 4. Demetio | Collect the souls that give it power |
| | 5. The Endless Battle | Face Software Engineering, and fall |
| **II. A.D. (AI Dawn)** | 6. The Awakening | The sword wakes with a mind of its own |
| | 7. Taking Command | One sword becomes a squad of agents |
| | 8. The Battle Continues | The same boss, with mightier weapons |

## Controls

| | Mouse and keyboard | Touch |
| --- | --- | --- |
| Move and attack | Click or hold, `WASD` or arrow keys to walk | Tap or hold |
| Seven strikes | `Space` or the blue globe | The blue globe |
| Dash | Right click or `Shift` | Quick swipe |
| Leave the game | `Esc` or **Quit** | **Quit** |

**Skip** finishes a gate, and **Next gate** moves on.

## Run it

Needs [Node.js](https://nodejs.org) 18 or later.

```bash
git clone -b redesign-ui https://github.com/minhnbwork97/minhnbwork97.github.io.git
cd minhnbwork97.github.io
npm install
npm start
```

| Command | What it does |
| --- | --- |
| `npm start` | Local server at `localhost:3000` |
| `npm test` | Tests |
| `npm run build` | Production build in `build/` |
| `npm run format` | Format the code with Prettier |
| `npm run deploy` | Build, then publish to minhnb.com |

## Where things are

| Path | What it holds |
| --- | --- |
| `src/portfolio.js` | All the content: story, schools, jobs, skills, links |
| `src/site.scss` | Layout and style, one screen per section |
| `src/containers/flow/Flow.js` | The page itself |
| `src/containers/flow/dungeon.js` | The 3D scene, built around the page's own boxes |
| `src/containers/flow/game.js` | The game |
| `src/containers/flow/fighter.js`, `beast.js`, `imp.js` | The hero, the boss and the small monsters |
| `src/containers/flow/works.js`, `weapon.js`, `blades.js` | The smithy, the sword and the agents |
| `public/index.html`, `public/preview.jpg` | Page details and the picture shown when the link is shared |

Models, textures and sounds are all made in code with [Three.js](https://threejs.org) and the Web Audio API, on top of [React](https://react.dev).

## Deployment

The source is on `redesign-ui`. `master` holds only the built site that GitHub Pages serves, so pushing source does not change the live page. `npm run deploy` does.

## Credits

Started from [developerFolio](https://github.com/saadpasta/developerFolio) by Saad Pasta and its contributors. Licensed under [GPL-3.0](LICENSE).
