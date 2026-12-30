import {createBlades} from "./blades";

/* Act II: the sword thinks for itself, the hero only wants. Where the player
   points the swords go; left alone they find something to do. This is also
   what happens in the rooms without the monster:
     awakening  the hero comes to, and so does the sword
     spellbook  the sword wakes four others, one for every agent */

const smooth = n => n * n * (3 - 2 * n);
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
// Blood, old gold, spirits and shadow: the light of a blade, and its name
export const MINDS = ["#8a1f22", "#4f8a1c", "#23807a", "#5f3390"];
const INKS = ["#d2746a", "#a5d355", "#83c2b4", "#b18fd0"];
export const STEEL = "#b2bac8"; // moonlight, before it has a name

export function createMind(kit) {
  const {hero, stage, world, hooks, sound} = kit;
  const {ring, burst, light, spawn} = kit;
  let blades = null;
  let scene = null; // what is going on in the room
  let since = 0;
  let step = 0;
  let idle = 0; // seconds since the player last gave an order
  let will = null; // the enemy the player points at
  let told = 0; // seconds since that order
  let burstAge = 9; // since "all at once"
  let chores = [];

  const size = () => hero.group.scale.x;
  const hit = (b, q) => {
    const e = q.e;
    if (!e || e.life <= 0) return;
    if (e.heart) {
      b.quarry = null;
      b.spent = true;
      kit.pierce();
      return;
    }
    kit.hit(e, b.amount);
    if (e.wakes && e.life <= 0) e.wakes();
    const {x, y} = e.seen || e.aim;
    burst(x, y, 9, [b.tint.r * 3, b.tint.g * 3, b.tint.b * 3], 340);
    sound.play("hit");
    b.wait = b.amount > 1 ? 0 : 0.1 + Math.random() * 0.12;
    b.amount = 1;
    b.quarry = null;
  };
  const make = (name, mind, at, power) => {
    if (!blades) blades = createBlades({parent: stage, onHit: hit});
    const b = blades.add(name, MINDS[mind] || STEEL, at);
    b.color = INKS[mind] || STEEL;
    Object.assign(b, {
      power,
      strength: power,
      size: size(),
      wait: 0,
      queue: [],
      age: 0
    });
    return b;
  };
  const drop = () => {
    if (blades) blades.dispose();
    blades = null;
  };
  const SCENES = {
    awakening(dt) {
      const b = blades.list[0];
      const s = size();
      const lies = {x: hero.x + 118 * s, y: hero.y - 34 * s};
      const up = clamp((since - 3.4) / 1.5, 0, 1);
      hero.scene =
        step > 0 || since > 3.3
          ? null
          : ["wake", clamp((since - 1.6) / 1.7, 0, 1)];
      if (step === 0) {
        // It stands in the ground where it fell; then the runes catch fire
        b.power = clamp((since - 2.4) / 1.4, 0, 1) * 0.35;
        const e = smooth(up);
        b.pose = {
          x: lies.x - 70 * s * e,
          y: lies.y - 128 * s * e,
          z: 40 + 40 * e,
          way: Math.PI + 0.24 - (Math.PI + 0.24) * e,
          spin: since > 3.4 ? 13 * (1 - e) : 0,
          speed: 14
        };
        if (since > 3.4 && !b.rose) {
          b.rose = true;
          ring(lies.x, lies.y, 320);
          burst(lies.x, lies.y, 40, [2.2, 2.1, 1.9], 320);
          light(lies.x, lies.y - 60, 260000, "#f1ead8");
          sound.play("fuse");
        }
        if (since > 5.3) {
          step = 1;
          b.pose = null;
          b.strength = 0.1;
          sound.play("level");
          ring(hero.x, hero.y, 420);
        }
      } else if (step === 1 && since > 6.4) {
        step = 2;
        const {cx, top, h} = kit.arena();
        const wide = Math.min(world.width * 0.33, 400);
        chores = hooks.chores.map((name, i) => {
          const x = cx + (i - 1) * wide;
          const y = top + h * (i === 1 ? 0.86 : 0.7);
          ring(x, y, 220);
          return kit.imp(x, y, i, name);
        });
      } else if (step === 2 && chores.every(e => e.life <= 0)) {
        step = 3;
        since = 0;
      } else if (step === 3 && since > 0.8) kit.done();
      return dt;
    },
    spellbook() {
      const b = blades.list[0];
      const s = size();
      if (step === 0) {
        if (chores.every(e => e.life <= 0)) {
          step = 1;
          since = 0;
        }
      } else if (step === 1) {
        // Its work is done: the last of its light goes to the four
        const k = clamp(since / 1.5, 0, 1);
        b.pose = {
          x: hero.x,
          y: hero.y - (120 + 40 * k) * s,
          z: 90,
          way: 0,
          spin: 4 + k * k * 34,
          speed: 5
        };
        hero.scene = ["all", Math.min(0.4, since)];
        b.power = 1 + k * 0.6;
        if (since > 1.6) {
          step = 2;
          since = 0;
          ring(b.x, b.y, 700);
          ring(b.x, b.y, 380);
          burst(b.x, b.y, 80, [0.9, 1.4, 2.6], 560);
          light(b.x, b.y, 300000, "#7f9cff");
          sound.play("nova");
          blades.remove(b);
        }
      } else if (step === 2) {
        hero.scene = since < 0.5 ? ["all", 0.5 + since * 0.6] : null;
        if (since > 3.4) kit.done();
      }
    }
  };
  // A sword that sleeps in its place until the first one touches it
  const sleeper = (name, i) => {
    const {x, y} = world.blades[i];
    const b = make(name, i, {x, y, z: 40}, 0.04);
    b.pose = {x, y, z: 40, way: Math.PI, now: true};
    b.asleep = true;
    const e = spawn(x, y, {
      bare: true,
      still: {},
      name,
      size: 1,
      life: 1,
      xp: 12,
      awake: true
    });
    e.radius = 46;
    Object.assign(e.aim, {x, y, z: 50});
    e.seen = {x, y};
    e.wakes = () => {
      b.pose = null;
      b.asleep = false;
      b.age = 0;
      b.wait = 1;
      b.strength = 1;
      const {r, g, b: blue} = b.tint;
      ring(x, y, 300);
      burst(x, y, 44, [r * 4, g * 4, blue * 4], 420);
      light(x, y, 160000, b.color);
      sound.play("fuse");
    };
    return e;
  };

  // Which enemy an idle sword picks up by itself
  const choose = (b, i, list) => {
    if (kit.boss()) return list[(i * 2 + b.round) % list.length];
    // Practice: wait for the player first
    if (scene === SCENES.spellbook) {
      if (idle < 6) return null;
      idle = 4.5;
      return list[0];
    }
    return idle > 1.5 && since > 1 ? list[0] : null;
  };

  return {
    get swords() {
      return blades ? blades.list : [];
    },
    prepare(kind, isDone) {
      drop();
      scene = null;
      chores = [];
      since = step = 0;
      idle = 0;
      will = null;
      hero.scene = null;
      if (kind === "awakening") {
        make("", null, {x: hero.x, y: hero.y, z: 40}, isDone ? 0.1 : 0);
        if (!isDone) {
          scene = SCENES[kind];
          hero.scene = ["wake", 0];
          hero.face = 0.45;
        }
      } else if (kind === "spellbook" && !isDone) {
        make("", null, {x: hero.x, y: hero.y - 80, z: 60}, 0.5);
        scene = SCENES[kind];
        chores = hooks.agents.map(sleeper);
      } else if (kind === "spellbook" || kind === "rematch")
        hooks.agents.forEach((name, i) =>
          make(name, i, {x: hero.x, y: hero.y - 90, z: 40}, 1)
        );
    },
    enter() {
      since = 0;
    },
    // The player looks at an enemy, or at nothing (null)
    order(e) {
      if (e) idle = 0;
      if (e !== will) told = 0;
      will = e;
    },
    /* Everything at once: every sword goes through every enemy */
    all() {
      const targets = kit.foes();
      if (!blades || !targets.length) return false;
      burstAge = 0;
      blades.list.forEach((b, i) => {
        b.queue = targets.map((_, n) => targets[(n + i * 2) % targets.length]);
        b.wait = 0.28;
      });
      return true;
    },
    // [pose, progress] of the hero
    pose() {
      if (hero.scene) return hero.scene;
      if (burstAge < 0.9) return ["all", 0.3 + (burstAge / 0.9) * 0.7];
      return will ? ["will", Math.min(1, told * 1.6)] : null;
    },
    update(dt, clock, entered) {
      if (!blades) return;
      if (entered) since += dt;
      idle += dt;
      told += dt;
      burstAge += dt;
      if (scene && entered) scene(dt);
      if (!blades) return;
      blades.gather(hero.x, hero.y, size(), hero.group.position.z);
      const targets = entered ? kit.foes() : [];
      if (will && will.life <= 0) will = null;
      blades.list.forEach((b, i) => {
        b.age += dt;
        b.power += (b.strength - b.power) * (1 - Math.exp(-dt * 3));
        b.paint();
        b.wait -= dt;
        if (b.pose || b.flight) return;
        const q = b.quarry;
        if (q && (!q.e || q.e.life <= 0)) b.quarry = null;
        if (b.quarry || b.wait > 0 || !targets.length) return;
        while (b.queue.length && b.queue[0].life <= 0) b.queue.shift();
        b.round = (b.round || 0) + 1;
        let e;
        if (b.queue.length) {
          e = b.queue.shift();
          b.amount = 1.5;
        } else if (kit.exposed()) {
          // Each of them once: on command, or after a while on their own
          e = will && will.heart ? will : targets.find(o => o.heart);
          if (!e || b.spent || (!will && kit.exposed() > 5)) return;
        } else {
          b.spent = false;
          e = will || choose(b, i, targets);
          if (e && !will && kit.boss()) b.wait = 0.25;
        }
        if (e && !(e.heart && b.spent)) b.quarry = e.aim;
      });
      blades.update(dt, clock);
    },
    rest() {
      if (blades)
        blades.list.forEach(b => {
          b.quarry = null;
          b.queue = [];
        });
      will = null;
    },
    dispose: drop
  };
}
