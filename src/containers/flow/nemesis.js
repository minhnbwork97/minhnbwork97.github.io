/* The two fights with the same monster (its shape is in beast.js). In Act I
   every head that falls makes room for two, so nobody can win with one sword.
   In Act II several swords cut all heads at once; then the heart lies open,
   and the player can send them all through it. */

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const BLOOD = [2.6, 0.5, 0.12];
const FIRST = 3; // heads at the beginning of Act I
const PATIENCE = 26; // seconds until it has seen enough
const REGROW = 6.5;
const OPEN = 8; // seconds for which the heart can be reached

export function createNemesis(kit) {
  const {hero, stats, world, hooks, sound} = kit;
  const {spawn, shoot, warn, wound, ring, burst, light, drop} = kit;
  let beast = null;
  let lair = null;
  let first = true;
  let list = []; // one enemy for every living head
  let heart = null;
  let growing = []; // {head, wait}
  let attacks = [];
  let rest = 0;
  let met = 0;
  let full = 0; // seconds since every head has been there
  let wounds = 0;
  let exposed = 0;
  let pierced = 0;
  let dying = 0;
  const marks = [{}, {}, {}]; // warnings on the ground, used again and again

  const life = () => kit.perSecond() * (first ? 1.25 : 1.05);
  const addHead = i => {
    const e = spawn(0, 0, {
      bare: true,
      head: i,
      name: hooks.nemesis.heads[i],
      size: lair.size,
      life: life(),
      xp: 14,
      awake: true
    });
    e.radius = 24 * lair.size;
    list.push(e);
    locate(e);
    return e;
  };
  const locate = e => {
    const p = e.heart ? beast.heartAt() : beast.faceOf(e.head);
    Object.assign(e.aim, p);
    e.seen = kit.flat(p);
    // A sword in the hand reaches it from the ground in front
    e.x = e.seen.x;
    e.y = Math.max(e.seen.y + 34, lair.y + 100 * lair.size);
  };
  const grow = i => {
    beast.grow(i);
    addHead(i);
    sound.play("hurt");
  };
  const roar = (seconds = 0.9) => {
    beast.rage = 1;
    calm = seconds;
    sound.play("boss");
  };
  let calm = 0;

  const begin = (kind, awake) => {
    const free = attacks.length < (first ? 1 : 2);
    const able = list.filter(
      e =>
        e.life > 0 &&
        beast.heads[e.head].grown > 0.9 &&
        !attacks.some(a => a.e === e)
    );
    if (!free || !able.length || !awake) return;
    // Whoever is closest bites, the others spit
    able.sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x));
    const mark = marks.find(m => !attacks.some(a => a.mark === m));
    const e = kind === "bite" ? able[Math.min(1, able.length - 1)] : able.pop();
    Object.assign(mark, {
      x: hero.x,
      y: hero.y,
      radius: 30
    });
    attacks.push({e, kind, mark, age: 0, done: false});
  };
  const attack = (a, dt) => {
    const h = beast.heads[a.e.head];
    a.age += dt;
    const over = () => {
      h.bite = 0;
      if (a.mark.mark) a.mark.mark.visible = false;
      return false;
    };
    if (a.e.life <= 0 || !h.on || exposed > 0) return over();
    if (a.kind === "spit") {
      h.bite = -Math.min(1, a.age / 0.3) * 0.6;
      if (a.age > 0.55 && !a.done) {
        a.done = true;
        const {x, y} = a.e.seen;
        const way = Math.atan2(hero.y - 20 - y, hero.x - x);
        (first ? [-0.2, 0.2] : [-0.28, 0, 0.28]).forEach(o =>
          shoot(x, y, way + o, 250, 11)
        );
        sound.play("bolt");
      }
      return a.age < 0.8 || over();
    }
    const wide = 74 * hero.group.scale.x;
    if (a.age < 0.7) {
      h.bite = -Math.min(1, a.age / 0.35);
      warn(a.mark, a.age / 0.7, wide * 2);
      return true;
    }
    h.goal.copy(beast.toBody(a.mark.x, a.mark.y - 58 * lair.size, 46));
    if (!a.done && a.age > 0.82) {
      a.done = true;
      a.mark.mark.visible = false;
      ring(a.mark.x, a.mark.y, wide * 2.4);
      burst(a.mark.x, a.mark.y, 16, [2.2, 0.9, 0.35], 300);
      sound.play("impact");
      if (Math.hypot(hero.x - a.mark.x, hero.y - a.mark.y) < wide) wound(17);
    }
    if (a.age < 1.1) h.bite = clamp((a.age - 0.7) / 0.12, 0.01, 1);
    else h.bite = clamp(1 - (a.age - 1.1) / 0.3, 0.01, 1);
    return a.age < 1.38 || over();
  };

  const open = () => {
    exposed = OPEN;
    growing = [];
    beast.slump = beast.ribs = 1;
    heart = spawn(0, 0, {
      bare: true,
      heart: true,
      name: hooks.nemesis.heart,
      size: lair.size,
      life: 100,
      xp: 0,
      awake: true
    });
    heart.radius = 30 * lair.size;
    locate(heart);
    kit.clearAir();
    const p = heart.seen;
    ring(p.x, p.y, 420);
    light(p.x, p.y, 300000, "#ff6a2a");
    sound.play("nova");
  };
  const close = () => {
    exposed = 0;
    heart.life = 0;
    heart = null;
    beast.slump = beast.ribs = 0;
    for (let i = 0; i < beast.heads.length; i++)
      growing.push({head: i, wait: 0.7 + i * 0.16});
    rest = 1.6;
    roar();
  };

  return {
    // What stands between the player and the text
    get name() {
      return beast ? hooks.nemesis.name : "";
    },
    get left() {
      return first || !beast ? null : 1 - pierced / 2;
    },
    get exposed() {
      return exposed; // seconds left
    },
    heads: () => list.filter(e => e.life > 0),
    prepare(kind, isDone) {
      if (beast) beast.root.visible = false;
      beast = null;
      list = [];
      heart = null;
      growing = [];
      attacks = [];
      lair = world.lairs[kind];
      if (!lair) return;
      first = kind === "engineering";
      beast = hooks.beast();
      beast.root.visible = true;
      beast.place(lair.x, lair.y, lair.size);
      beast.reset(first ? FIRST : beast.heads.length);
      exposed = pierced = dying = full = wounds = met = calm = 0;
      rest = 1.8;
      beast.update(0.016, 0);
      if (isDone) {
        // Beaten already: nothing is left of it
        beast.root.visible = false;
        beast = null;
        return;
      }
      beast.heads.forEach((h, i) => h.on && addHead(i));
    },
    enter() {
      if (!beast) return;
      roar();
    },
    // A head has lost its last bit of life
    cut(e) {
      const {x, y} = e.seen;
      beast.cut(e.head, (x - hero.x) * 0.6);
      list = list.filter(o => o !== e);
      burst(x, y, 44, BLOOD, 380);
      ring(x, y, 260);
      sound.play("squash");
      if (first) {
        // Two for one
        growing.push({head: e.head, wait: 0.9});
        const spare = beast.heads.findIndex(
          (h, i) => h.never && !growing.some(g => g.head === i)
        );
        if (spare >= 0) growing.push({head: spare, wait: 1.15});
      } else {
        drop(e.x, e.y);
        if (list.length) growing.push({head: e.head, wait: REGROW});
        else open();
      }
    },
    // The player does not want to wait for the end of it
    fall() {
      if (!beast || dying) return;
      list = [];
      growing = [];
      attacks = [];
      heart = null;
      exposed = 0;
      dying = 0.001;
      beast.rage = 1;
      sound.play("rift");
      kit.win();
    },
    // Every sword goes through the heart; the last one counts
    pierce() {
      if (!exposed) return;
      wounds++;
      const p = heart.seen;
      burst(p.x, p.y, 26, BLOOD, 420);
      sound.play("hit");
      if (wounds < kit.swords()) return;
      wounds = 0;
      pierced++;
      ring(p.x, p.y, 900);
      light(p.x, p.y, 700000, "#ffb070");
      burst(p.x, p.y, 90, [3, 1.4, 0.5], 620);
      sound.play("nova");
      if (pierced < 2) {
        close();
        return;
      }
      heart.life = 0;
      heart = null;
      exposed = 0;
      dying = 0.001;
      beast.rage = 1;
      beast.slump = 0;
      sound.play("rift");
      kit.win();
    },
    /* Act I ends here: it rises, comes down, and that is that. t counts the
       seconds of the scene. */
    strikeDown(t, hit, end) {
      // The ribs open, the heart burns, and everything goes into one beam
      beast.rage = t < end ? 1 : 0;
      beast.ribs = t > 0.35 && t < end + 0.5 ? 1 : 0;
      attacks.forEach(a => {
        beast.heads[a.e.head].bite = 0;
        if (a.mark.mark) a.mark.mark.visible = false;
      });
      attacks = [];
      beast.heads.forEach(h => (h.low = 0));
      return kit.flat(beast.heartAt());
    },
    update(dt, clock, busy) {
      if (!beast) return;
      if (dying > 0) {
        // It burns out from the inside and sinks into the floor
        dying += dt;
        if (dying > 1.1) {
          beast.rage = 0;
          beast.slump = 1;
        }
        if (dying < 3 && Math.random() < dt * 26) {
          const a = Math.random() * 6.3;
          burst(
            lair.x + Math.cos(a) * 90 * lair.size,
            lair.y - 60 * lair.size + Math.sin(a) * 60 * lair.size,
            14,
            [3, 1.2, 0.3],
            380
          );
        }
        const k = clamp((dying - 1.3) / 1.7, 0, 1);
        beast.root.position.z = -k * k * 260 * lair.size;
        beast.root.scale.setScalar(lair.size * (1 - k * k * 0.5));
        beast.root.visible = k < 1;
        beast.update(dt, clock);
        return;
      }
      beast.look.copy(beast.toBody(hero.x, hero.y - 60, 60));
      if (calm > 0 && (calm -= dt) <= 0) beast.rage = 0;
      const target = hero.act && hero.act.target;
      const near = [...list]
        .sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x))
        .slice(0, 2);
      list.forEach(e => {
        const h = beast.heads[e.head];
        // In Act I they come down to be fought
        if (busy) h.low = first && (e === target || near.includes(e)) ? 1 : 0;
        if (e.hurt > 0.9) h.hurt = 1;
        e.hurt = 0;
      });
      beast.update(dt, clock);
      list.forEach(locate);
      if (heart) locate(heart);
      if (!busy) return;
      met += dt;
      if (list.length === beast.heads.length || full) full += dt;
      growing = growing.filter(g => {
        g.wait -= dt;
        if (g.wait > 0) return true;
        grow(g.head);
        return false;
      });
      if (exposed > 0) {
        exposed -= dt;
        if (exposed <= 0) close();
      } else if ((rest -= dt) <= 0) {
        rest = first ? 1.25 : 1.05;
        begin(Math.random() < 0.58 ? "bite" : "spit", met > 1);
      }
      attacks = attacks.filter(a => attack(a, dt));
      if (
        first &&
        (full > 3 || met > PATIENCE || stats.life < stats.maxLife * 0.34)
      )
        kit.lose();
    }
  };
}
