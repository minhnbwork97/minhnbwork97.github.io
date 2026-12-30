import {createBlades, crowded} from "./blades";
import {LIFT} from "./game";
import {MINDS, STEEL} from "./mind";

/* What a reader sees of the story while nobody plays, outside the forge:
     lair    the monster of both acts with the hero in front of it
     shrine  the hero, and the sword that has woken up
     names   one sword over the name of each agent
   They work like the steps of the forge, see works.js. `beast()` is the one
   monster of the page, or null while it has not been made yet. `seen` tells
   where on the page a point in front of the wall is seen. */

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const CHAIN = [
  ["right", 0, 0.52],
  ["left", 0.52, 0.48],
  ["whirl", 1, 0.64],
  ["rise", 1.64, 0.95]
];

export function createScenes({root, own, unit, beast, seen}) {
  const swords = names => {
    const blades = createBlades({
      parent: root,
      onHit: (b, q) => {
        b.quarry = null;
        if (q.hit) q.hit();
      }
    });
    own({dispose: () => blades.dispose()});
    names.forEach(([name, color], i) => {
      const b = blades.add(name, color, {x: 0, y: 0, z: 40});
      b.power = 0.8;
      b.wait = i * 0.35;
      b.paint();
    });
    return blades;
  };
  const four = MINDS.map(color => ["", color]);

  const lair = (kind, at, el) => {
    const first = kind === "engineering";
    const spot = {x: at.x, y: at.y + 112 * at.size, face: Math.PI - 0.35};
    const bar = el.querySelector("[data-life]");
    const names = [...el.querySelectorAll("b")];
    const agents = [...el.querySelectorAll("em")];
    let life = 1;
    let began = null;
    let turn = -1;
    let hits = 0;
    let regrow = [];
    const blades = first ? null : swords(four);
    // The hero fights now from the left, now from the right
    const sideOf = n => (n % 2 ? 1 : -1);
    const place = t => {
      const n = Math.floor(t / 5);
      const k = t % 5;
      const over = clamp((k - 3.45) / 0.3, 0, 1);
      const side = sideOf(n) * (1 - 2 * over * over * (3 - 2 * over));
      return {n, k, side, x: at.x + side * 52 * at.size};
    };
    const cut = (b, i, push, t, wait) => {
      b.cut(i, push);
      const back = [i];
      if (first) back.push(b.heads.findIndex(h => h.never));
      regrow.push(...back.filter(n => n >= 0).map(n => [n, t + wait]));
    };
    // Its names, and what is left of it
    const label = b => {
      bar.style.transform = `scaleX(${life.toFixed(3)})`;
      const {left, top} = el.getBoundingClientRect();
      const put = (name, x, y) => {
        const px = (x - left - window.scrollX).toFixed(1);
        const py = (y - top - window.scrollY).toFixed(1);
        name.style.transform = `translate(${px}px, ${py}px) translate(-50%, -100%)`;
      };
      // Never over the bar
      const edge = top + window.scrollY + bar.parentNode.offsetHeight + 32;
      const tags = agents.map((_, i) => {
        const p = seen(blades.list[i].tag);
        p.x = clamp(p.x, 56, window.innerWidth - 56);
        p.y = Math.max(p.y, edge);
        return p;
      });
      // Those that wait under the bar form a line
      [...tags]
        .sort((p, q) => p.y - q.y)
        .forEach((p, i, all) =>
          all.slice(0, i).forEach(q => {
            if (Math.abs(p.x - q.x) < 88 && p.y - q.y < 17) p.y = q.y + 17;
          })
        );
      agents.forEach((name, i) => {
        name.style.opacity = 1;
        put(name, tags[i].x, tags[i].y);
      });
      names.forEach((name, i) => {
        const h = b.heads[i];
        const p = seen(b.faceOf(i));
        p.y = Math.max(p.y - 40 * at.size, edge);
        // The name of a head makes way for the name of a sword
        const shown = h.on && h.grown > 0.8 && !crowded(p, tags);
        name.style.opacity = shown ? 1 : 0;
        if (h.on) put(name, p.x, p.y);
      });
    };
    return {
      kind,
      lair: true,
      y: -at.y + 100,
      spot,
      show(t, dt, playing) {
        const b = beast();
        if (blades) blades.show(!playing);
        if (playing || !b) return;
        if (b.at !== at) {
          b.at = at;
          b.place(at.x, at.y, at.size);
          b.reset(first ? 3 : 7);
          b.root.visible = true;
          began = t;
          turn = -1;
          hits = 0;
          regrow = [];
        }
        const now = t - began;
        const {n, k, side, x} = place(now);
        b.look.copy(b.toBody(x, spot.y - 50, 60));
        if (first) {
          // Cut one off, get two: the whole first fight in a few seconds
          b.heads[0].low = 1;
          b.rage = k > 4.2 ? 1 : 0;
          if (n !== turn && k > 2.35) {
            turn = n;
            cut(b, 0, side * -90, t, 0.9);
            life = 0.62;
          }
          // And then it strikes where the hero has just been
          b.heads.forEach(h => (h.bite = 0));
          if (k > 2.9 && k < 4.3) {
            const h = b.heads[sideOf(n) < 0 ? 1 : 2];
            if (k < 3.5) h.bite = -clamp((k - 2.9) / 0.35, 0, 1);
            else {
              h.goal.copy(
                b.toBody(
                  at.x + sideOf(n) * 52 * at.size,
                  spot.y - 40 * at.size,
                  70
                )
              );
              h.bite =
                k < 3.95
                  ? clamp((k - 3.5) / 0.14, 0.01, 1)
                  : clamp(1 - (k - 3.95) / 0.35, 0.01, 1);
            }
          }
        } else {
          b.rage = Math.sin(t * 0.7) > 0.93 ? 1 : 0;
          // Every pass costs it something, until it gathers itself again
          life = Math.max(0.12, 1 - (now % 22) / 21);
          blades.gather(spot.x, spot.y, unit, LIFT);
          blades.list.forEach((s, i) => {
            s.wait -= dt;
            if (s.flight || s.quarry || s.wait > 0) return;
            s.round = (s.round || 0) + 1;
            s.wait = s.round % 4 ? 0.3 : 2.2;
            const n = (i * 2 + s.round) % 7;
            if (!b.heads[n].on || b.heads[n].grown < 0.9) return;
            const hit = () => {
              b.heads[n].hurt = 1;
              if (++hits % 4 || !b.heads[n].on) return;
              cut(b, n, i % 2 ? 90 : -90, t, 3.2);
            };
            s.quarry = {...b.faceOf(n), hit};
          });
          blades.update(dt, t);
        }
        regrow = regrow.filter(([i, when]) => {
          if (t < when) return true;
          b.grow(i);
          if (first) life = 1;
          return false;
        });
        b.update(dt, t);
        label(b);
      },
      act(t) {
        if (!first) return {...spot, hold: "will", act: ["will", 1]};
        const {k, side, x} = place(began === null ? 0 : t - began);
        const blow = CHAIN.find(
          ([, from, long]) => k >= from && k < from + long
        );
        return {
          x,
          y: spot.y,
          face: Math.PI + side * 0.5,
          hold: "awake",
          act: blow
            ? [blow[0], (k - blow[1]) / blow[2]]
            : k > 3.45 && k < 3.8
            ? "dash"
            : null
        };
      }
    };
  };

  const shrine = r => {
    const spot = {x: r.cx, y: r.y + r.h - 10, face: 0};
    const blades = swords([["", STEEL]]);
    const [b] = blades.list;
    b.size = unit * 1.15;
    return {
      kind: "awakening",
      y: -r.cy,
      spot,
      show(t, dt, playing) {
        blades.show(!playing);
        if (playing) return;
        // Slow circles around its owner, nobody holds it
        const a = t * 0.8;
        b.pose = {
          x: spot.x + Math.sin(a) * 104 * unit,
          y: spot.y - (112 + Math.sin(t * 1.6) * 7) * unit,
          z: 50 + Math.cos(a) * 46,
          way: Math.sin(a) * 0.32,
          now: b.age === undefined
        };
        b.age = 1;
        b.spin = Math.sin(t * 1.1) * 0.8;
        blades.update(dt, t);
      },
      act: () => ({...spot, hold: "will", act: ["calm", 0]})
    };
  };

  const names = list => {
    const blades = swords(four);
    const y = list[0].y;
    return {
      kind: "spellbook",
      y: -y,
      // Nobody stands here
      spot: {x: 0, y: -1e6, face: 0},
      show(t, dt, playing) {
        blades.show(!playing);
        if (playing) return;
        blades.list.forEach((b, i) => {
          const r = list[i];
          const long = clamp(r.h * 0.0084, 0.5, 1.6);
          b.size = long;
          b.pose = {
            x: r.cx,
            y: r.y + r.h - 46 * long + Math.sin(t * 1.5 + i * 1.3) * 6,
            z: 40,
            way: Math.sin(t * 0.8 + i) * 0.05,
            now: true
          };
          b.spin = Math.sin(t * 0.9 + i * 1.1) * 0.75;
        });
        blades.update(dt, t);
      }
    };
  };
  return {lair, shrine, names};
}
