import * as THREE from "three";
import {createCraft} from "./craft";
import {STRIKES, strideOf} from "./fighter";
import {createFigures} from "./figures";
import {crowded} from "./blades";
import {createMind} from "./mind";
import {createNemesis} from "./nemesis";
import {forgeSword, SWORDS} from "./weapon";
import {createSound} from "./sound";
import {
  portalFragment,
  glowFragment,
  novaFragment,
  warnFragment,
  beamFragment,
  worldVertex
} from "./shaders";

/* A small action RPG played on the page itself. Positions are page pixels
   with y pointing down; the scene uses the same numbers with y negated. */

const BOLTS = 130;
const ORBS = 40;
const RINGS = 12;
const SPARKS = 420;
const SPIRIT = 34; // what Seven Strikes costs
const IMAGES = 12;
// The combo: [strike, seconds, damage, spirit it gives]
const COMBO = [
  ["right", 0.48, 1.35, 7],
  ["left", 0.44, 1.35, 7],
  ["whirl", 0.6, 2.2, 9],
  ["rise", 0.84, 3.4, 14]
];
const TAU = Math.PI * 2;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

/* Act I is the forge (craft.js), Act II is led by thought (mind.js), and at
   the end of both waits the same monster (nemesis.js). */
// The achievements of every step
const TROPHIES = {hust: 1, agilead: 1, uet: 1, demetio: 1};
// How far down the screen the hero enters, where the title is in the way
const STANDS = {awakening: 0.66, spellbook: 0.74};
export const LIFT = 130;
const COLORS = ["#ff4a3a", "#3fe07a", "#5a8cff", "#c65cff", "#ffbe45"];
// Every gem on the page is a power; its colour decides which
const POWERS = [
  s => (s.might += 0.25),
  s => {
    s.maxLife += 20;
    s.life = s.maxLife;
  },
  s => (s.focus += 0.4),
  s => (s.shadows = Math.min(4, s.shadows + 1)),
  s => (s.haste += 0.15)
];

export function createGame({scene, front, world, view, hooks, touch}) {
  const figures = createFigures();
  const sound = createSound();
  const draw = front.getContext("2d");
  const stage = new THREE.Group();
  scene.add(stage);
  const owned = [];
  const plane = new THREE.PlaneGeometry(1, 1);
  owned.push(plane);
  const effect = (fragmentShader, uniforms) => {
    const material = new THREE.ShaderMaterial({
      vertexShader: worldVertex,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor
    });
    owned.push(material);
    const mesh = new THREE.Mesh(plane, material);
    mesh.layers.enable(1);
    mesh.renderOrder = 8;
    mesh.visible = false;
    stage.add(mesh);
    return mesh;
  };
  const pool = (size, make) => Array.from({length: size}, make);
  const bolts = pool(BOLTS, () => ({
    live: false,
    mesh: effect(glowFragment, {
      uColor: {value: new THREE.Color()},
      uPower: {value: 1}
    })
  }));
  const orbs = pool(ORBS, () => ({
    live: false,
    mesh: effect(glowFragment, {
      uColor: {value: new THREE.Color()},
      uPower: {value: 1.4}
    })
  }));
  const rings = pool(RINGS, () => ({
    age: 1,
    mesh: effect(novaFragment, {uAge: {value: 1}, uCold: {value: 0}})
  }));
  const images = pool(IMAGES, () => {
    const image = figures.double("#5fa8ff", 1);
    image.group.visible = false;
    image.group.children[0].visible = false; // no shadow on the ground
    stage.add(image.group);
    return {...image, life: 0};
  });
  // Charges won by finishing a combo circle the hero
  const charges = pool(3, i => {
    const mesh = effect(glowFragment, {
      uColor: {value: new THREE.Color(2.8, 1.5, 0.4)},
      uPower: {value: 1.5}
    });
    mesh.scale.set(46, 46, 1);
    return mesh;
  });
  // Skills in flight: from their socket to the hero
  const motes = world.gems.map((g, i) => {
    const mesh = effect(glowFragment, {
      uColor: {
        value: new THREE.Color(COLORS[i % 5]).multiplyScalar(2.4)
      },
      uPower: {value: 1.6}
    });
    mesh.scale.set(80, 80, 1);
    return {mesh, age: 1, x: 0, y: 0};
  });
  // The way to the next gate, on the ground behind the text
  const portal = effect(portalFragment, {
    uTime: {value: 0},
    uPower: {value: 0},
    uCold: {value: 0}
  });
  portal.layers.disable(1);

  // Once upon a time code was written on paper: it flies off in that room
  const sheets = figures.paper(24).map(mesh => {
    mesh.visible = false;
    stage.add(mesh);
    return {mesh, life: 0};
  });
  const scatter = (x, y, count) => {
    for (const p of sheets) {
      if (!count) return;
      if (p.life > 0) continue;
      const a = Math.random() * TAU;
      const v = 90 + Math.random() * 190;
      Object.assign(p, {
        life: 1.5,
        x,
        y: y - 20,
        z: 70,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vz: 130 + Math.random() * 150,
        turn: [Math.random() * 6, Math.random() * 6, Math.random() * 5]
      });
      count--;
    }
  };
  const movePaper = dt =>
    sheets.forEach(p => {
      if (p.life <= 0) return;
      p.life -= dt;
      p.mesh.visible = p.life > 0;
      p.vz -= 260 * dt;
      p.z = Math.max(8, p.z + p.vz * dt);
      const drag = p.z > 8 ? 1 - 1.4 * dt : 1 - 9 * dt;
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.mesh.position.set(p.x, -p.y, p.z);
      if (p.z > 8) p.mesh.rotation.set(...p.turn.map(t => t * p.life));
      else {
        p.mesh.rotation.x *= drag;
        p.mesh.rotation.y *= drag;
      }
      p.mesh.scale.setScalar(clamp(p.life * 3, 0.01, 1));
    });

  // Sparks share one points object
  const sparkPosition = new Float32Array(SPARKS * 3).fill(-9999);
  const sparkColor = new Float32Array(SPARKS * 3);
  const sparks = pool(SPARKS, () => ({life: 0}));
  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(sparkPosition, 3)
  );
  sparkGeometry.setAttribute("color", new THREE.BufferAttribute(sparkColor, 3));
  const sparkMaterial = new THREE.PointsMaterial({
    size: 5,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending
  });
  owned.push(sparkGeometry, sparkMaterial);
  const sparkPoints = new THREE.Points(sparkGeometry, sparkMaterial);
  sparkPoints.frustumCulled = false;
  sparkPoints.layers.enable(1);
  sparkPoints.renderOrder = 9;
  stage.add(sparkPoints);
  const flash = new THREE.PointLight("#ff8a3a", 0, 0, 2);
  flash.layers.enable(1);
  stage.add(flash);
  // A light that goes along with the hero
  const lamp = new THREE.PointLight("#7db4ff", 0, 0, 2);
  lamp.layers.enable(1);
  stage.add(lamp);

  const stats = {
    life: 100,
    maxLife: 100,
    mana: 100,
    level: 1,
    xp: 0,
    might: 1,
    focus: 1,
    haste: 1,
    shadows: 0,
    kills: 0,
    time: 0
  };
  const need = () => Math.round(55 * Math.pow(1.32, stats.level - 1));
  const collected = new Set();
  const texts = [];
  const enemies = [];
  let clock = 0;
  let over = false;

  // The room being read is where the game starts; those above count as done
  let rooms = world.rooms;
  const done = new Set();
  const last = rooms.length - 1;
  const line = window.scrollY + view.height * 0.5;
  let room = rooms.findIndex(r => line < r.y + r.h);
  if (room < 0) room = last;
  // Every room is a gate of its own: one still picture, as high as the screen
  let lowered = 0;
  const arena = () => {
    const r = rooms[room];
    const extra = r.h - view.height;
    let top = r.y + extra / 2;
    if (extra > 0) {
      // Too high for the screen: from the title, and later on to the end
      const start = r.title
        ? clamp(r.title - view.height * 0.24, r.y, r.y + extra)
        : r.y;
      // On a narrow screen the gate needs some room below the text
      const end = r.y + extra + (world.width > 900 ? 0 : 70);
      top = start + (end - start) * lowered;
      // The forge itself has to be in the picture
      if (r.focus)
        top = Math.max(top, Math.min(end, r.focus - view.height * 0.88));
    }
    // The monster stands under the title, and the hero below the monster
    const lair = world.lairs[r.kind];
    if (lair) top = r.y;
    return {
      top,
      cx: world.width / 2,
      cy: top + view.height * 0.56,
      foe: top + view.height * 0.72,
      hero: lair
        ? Math.min(lair.y + 116 * lair.size, top + view.height - 50)
        : top + view.height * (STANDS[r.kind] || 0.41),
      // Nobody walks into the monster
      least: lair ? lair.y + 84 * lair.size : top + view.height * 0.2,
      // Beside the text, or below it on a narrow screen
      gate: world.wide
        ? [world.width * 0.84, top + view.height * 0.62]
        : [world.width / 2, top + view.height * 0.9]
    };
  };
  rooms.slice(0, room).forEach(r => done.add(r.kind));
  let trophies = rooms
    .slice(0, room)
    .reduce((sum, r) => sum + (TROPHIES[r.kind] || 0), 0);
  let act = rooms[room].y > world.breakY ? 2 : 1;
  let entered = false;
  let waited = 0; // seconds since the room was entered
  let open = act === 2;
  let moment = null; // a moment in which the hero does not listen: gate, fall
  let quiet = 0;
  let zoom = null; // {x, y, k, near}: a closer look at a point of the page

  const hero = {
    ...figures.hero(),
    x: world.width / 2,
    y: arena().hero,
    scene: null, // a pose that a scene asks for: [name, progress]
    vx: 0,
    vy: 0,
    face: 0,
    cast: 0,
    act: null, // the strike under way
    combo: 0,
    rest: 0, // seconds since the last strike
    dash: 0,
    dashWait: 0,
    flurry: null, // Seven Strikes under way
    charges: 0,
    step: 0,
    safe: 0,
    hurt: 0
  };
  hero.group.scale.setScalar(world.unit);
  stage.add(hero.group);
  const alive = () => enemies.filter(e => e.life > 0).length;
  const status = () => {
    hooks.status({
      act,
      gate: room + 1,
      gates: rooms.length,
      level: stats.level,
      gems: collected.size,
      allGems: world.gems.length,
      cleared: done.has(rooms[room].kind),
      last: room === last
    });
  };
  const say = (x, y, text, color, size = 22, lasts = 0.9) => {
    const entry = {x, y, text, color, size, lasts, age: 0};
    // The first of the list is drawn on top: that is for the names of skills
    if (lasts > 1) texts.unshift(entry);
    else texts.push(entry);
    if (texts.length > 40)
      texts.splice(
        texts.findIndex(t => t.lasts <= 1),
        1
      );
  };
  const burst = (x, y, count, color, speed = 240) => {
    for (const s of sparks) {
      if (!count) break;
      if (s.life > 0) continue;
      const a = Math.random() * TAU;
      const v = speed * (0.25 + Math.random());
      Object.assign(s, {
        x,
        y,
        z: 30,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vz: Math.random() * 200,
        life: 0.35 + Math.random() * 0.5,
        color
      });
      count--;
    }
  };
  const ring = (x, y, size) => {
    const r = rings.find(o => o.age >= 1);
    if (!r) return;
    r.age = 0;
    r.mesh.position.set(x, -y, 40);
    r.mesh.scale.set(size, size, 1);
    r.mesh.material.uniforms.uCold.value = act === 2 ? 1 : 0;
  };
  const light = (x, y, power, color) => {
    flash.position.set(x, -y, 80 + hero.group.position.z);
    flash.color.set(color);
    flash.intensity = power;
  };

  // `bare`: it stands in the scene already, here is only its life
  const spawn = (x, y, extra) => {
    const enemy = {
      ...(extra.bare
        ? {group: new THREE.Group()}
        : figures.imp(Boolean(extra.elite))),
      damage: 14,
      x,
      y,
      vx: 0,
      vy: 0,
      face: 0,
      step: Math.random() * TAU,
      wait: 1.2,
      hurt: 0,
      awake: false,
      ...extra
    };
    // Where a flying sword goes through it: page pixels, z to the reader
    enemy.aim = {x, y: y - 26 * enemy.size, z: 50, e: enemy};
    enemy.maxLife = enemy.life;
    enemy.radius = 25 * enemy.size;
    enemy.group.visible = false;
    enemy.group.scale.setScalar(enemy.size);
    stage.add(enemy.group);
    enemies.push(enemy);
    return enemy;
  };
  const force = () => (13 + stats.level * 3) * stats.might;
  const perSecond = () =>
    force() * 3.4 * (1 + stats.shadows * 0.4) * stats.haste;
  // What the skill gem number i does
  const learn = i => {
    collected.add(i);
    POWERS[i % POWERS.length](stats);
  };
  world.gems.forEach((g, i) => {
    if (g.y < rooms[room].y) learn(i);
  });
  stats.level += Math.round(room * 1.2);
  stats.maxLife += room * 12;
  stats.life = stats.maxLife;

  // A cleared room pays out one thing at a time, so that it can be read
  const payout = [];
  let nextPay = 0;
  const clearRoom = () => {
    const r = rooms[room];
    done.add(r.kind);
    entered = false;
    quiet = 0;
    hooks.clear([...done]);
    const within = o => o.cy > r.y && o.cy < r.y + r.h;
    world.gems.forEach((g, i) => {
      const waiting = payout.some(p => p.gem === g);
      if (!collected.has(i) && !waiting && within({cy: g.y}))
        payout.push({gem: g, i, x: hero.x, y: hero.y});
    });
    nextPay = 0.9;
    enemies.length = 0;
    status();
  };
  const pay = dt => {
    nextPay -= dt;
    if (!payout.length || nextPay > 0) return;
    const {gem, i, x, y} = payout.shift();
    nextPay = 0.6; // or the names cover each other
    say(x, y - 60, gem.name, "#ffd98a", 38, 1.7);
    learn(i);
    gem.el.parentElement.classList.add("won");
    Object.assign(motes[i], {age: 0, x, y: y - 40, gem});
    stats.mana = 100;
    sound.play("gem");
    status();
  };
  const enterRoom = () => {
    entered = true;
    quiet = 0;
    waited = 0;
    nemesis.enter();
    mind.enter();
    status();
  };
  // The forge
  const trophy = () => {
    trophies++;
    gainXp(75);
    sound.play("level");
  };
  const craft = createCraft({
    hero,
    world,
    stage,
    effect,
    sound,
    burst,
    ring,
    light,
    say,
    scatter,
    trophy,
    arena: () => ({...arena(), h: view.height}),
    learn: i => {
      learn(i);
      stats.mana = 100;
      sound.play("gem");
      status();
    },
    // Something to cut: it stands in the scene (works.js), this is its life
    dummy: (i, gem) => {
      const e = spawn(gem.x, gem.y + gem.h / 2, {
        bare: true,
        name: gem.name,
        still: gem,
        size: 1,
        life: perSecond() * 1.15,
        xp: 8,
        awake: true,
        loot: [{i, at: 0.02}]
      });
      e.radius = gem.h * 0.2;
    },
    // A small thief; `fall` is called where it dies
    imp: (x, y, slot, fall, elite) => {
      const e = spawn(x, y, {
        name: "",
        small: true,
        slot,
        fall,
        elite,
        size: hero.group.scale.x * (elite ? 1.5 : 0.98),
        speed: elite ? 96 : 128 + slot * 9,
        damage: elite ? 9 : 5,
        life: perSecond() * (elite ? 2.6 : 0.95),
        xp: elite ? 30 : 9
      });
      e.wait = 1 + slot * 0.3;
      return e;
    },
    standing: () => {
      const e = nearest(hero.x, hero.y, 1e6);
      return e && [e.x, e.y];
    },
    // What the hands hold after the forge
    holds: () =>
      act === 2
        ? "will"
        : room > rooms.findIndex(r => r.kind === "demetio")
        ? "awake"
        : "mac",
    done: () => clearRoom()
  });
  // The page as it looks from the camera: what is higher seems further out
  const flat = ({x, y, z}) => {
    const k = view.eye() / (view.eye() - z);
    const middle = window.scrollY + view.height / 2;
    return {
      x: world.width / 2 + (x - world.width / 2) * k,
      y: middle + (y - middle) * k
    };
  };
  const nemesis = createNemesis({
    hero,
    stats,
    world,
    hooks,
    sound,
    spawn,
    shoot: (...at) => shoot(...at),
    warn: (...at) => warn(...at),
    wound: amount => wound(amount),
    ring,
    burst,
    light,
    drop: (x, y) => drop(x, y),
    flat,
    perSecond,
    clearAir: () => clearAir(),
    swords: () => mind.swords.length,
    lose: () => lose(),
    win: () => win()
  });
  const mind = createMind({
    hero,
    stage,
    world,
    hooks,
    sound,
    ring,
    burst,
    light,
    spawn,
    arena: () => ({...arena(), h: view.height}),
    imp: (x, y, slot, name) => {
      const e = spawn(x, y, {
        name,
        small: true,
        named: true,
        slot,
        size: hero.group.scale.x * 1.1,
        speed: 84,
        damage: 4,
        life: perSecond() * 0.36,
        xp: 12,
        awake: true
      });
      e.wait = 1.6;
      return e;
    },
    hit: (e, amount) => {
      strike(e, perSecond() * 0.13 * amount, amount > 1 ? 160 : 90);
      stats.mana = Math.min(100, stats.mana + 1);
    },
    foes: () => enemies.filter(e => e.life > 0),
    boss: () => Boolean(nemesis.name),
    exposed: () => nemesis.exposed,
    pierce: () => nemesis.pierce(),
    owes: () => payout.length > 0,
    done: () => clearRoom()
  });
  const prepare = () => {
    const r = rooms[room];
    craft.prepare(r.kind, r, done.has(r.kind));
    nemesis.prepare(r.kind, done.has(r.kind));
    mind.prepare(r.kind, done.has(r.kind));
  };
  const runRoom = dt => {
    const r = rooms[room];
    if (done.has(r.kind)) {
      // When everything has been paid out, the way to the next gate opens
      if (room === last || payout.length || moment) return;
      quiet += dt;
      lowered += (1 - lowered) * (1 - Math.exp(-dt * 1.6));
      const {gate} = arena();
      if (quiet > 2 && Math.hypot(hero.x - gate[0], hero.y - gate[1]) < 62)
        go(room + 1);
      return;
    }
    if (!entered) return;
    waited += dt;
    if (craft.active) {
      craft.update(dt, mouse.down || keys.size > 0);
      return;
    }
    if (waited > 0.8) enemies.forEach(e => (e.awake = true));
  };
  // From gate to gate the picture closes around the hero and opens elsewhere
  const CLOSE = 0.5;
  const DARK = 1.8; // how long the hero lies there between the acts
  const OPEN = 0.6;
  const go = to => {
    moment = {name: "gate", age: 0, to, hold: 1.1};
    sound.play("dash");
  };
  const clearAir = () =>
    [bolts, orbs].forEach(list =>
      list.forEach(o => {
        o.live = false;
        o.mesh.visible = false;
      })
    );
  const arrive = () => {
    room = moment.to;
    moment.there = true;
    zoom = null;
    entered = false;
    quiet = lowered = 0;
    enemies.forEach(e => stage.remove(e.group));
    enemies.length = 0;
    fallen.splice(0).forEach(o => stage.remove(o.group));
    clearAir();
    act = rooms[room].y > world.breakY ? 2 : 1;
    open = act === 2;
    if (moment.dawn) stats.life = stats.maxLife;
    hero.x = arena().cx;
    hero.y = arena().hero;
    hero.face = 0;
    hero.vx = hero.vy = 0;
    mouse.down = false;
    mouse.target = null;
    prepare();
    status();
  };
  // How far the picture is open, 0 to 1
  const iris = () => {
    if (!moment || moment.name !== "gate") return 1;
    const {age, hold} = moment;
    if (age < CLOSE) return Math.pow(1 - age / CLOSE, 2);
    return Math.pow(clamp((age - CLOSE - hold) / OPEN, 0, 1), 2);
  };
  const nameOf = r => r.el.querySelector("h2").textContent.trim();

  /* Beaten: down on one knee, held up by the sword for a breath, and then to
     the ground. The sword stays where it was planted. */
  const COLLAPSE = 2.7;
  const HIT = 1.6; // when the last blow of Act I lands
  const BEAM_END = 2.35;
  const FACING = -2.3; // towards the monster
  const ease = n => n * n * (3 - 2 * n);
  const core = effect(glowFragment, {
    uColor: {value: new THREE.Color(3, 1.3, 0.35)},
    uPower: {value: 0}
  });
  const beam = effect(beamFragment, {
    uTime: {value: 0},
    uAge: {value: 0},
    uPower: {value: 0}
  });
  const collapse = (seconds, face = 0.45) => {
    const k = clamp(seconds / COLLAPSE, 0, 1);
    const armed = SWORDS.includes(hero.me.held);
    if (!hero.scene) hero.scene = [armed ? "fall" : "drop", 0];
    hero.scene = [hero.scene[0], k];
    // Half towards the reader, so that the body can be made out
    hero.face = turn(hero.face, face, 0.12);
    hero.turning.rotation.y = hero.face;
    if (!armed || k < STRIKES.fall.loose) return;
    const {mac} = hero.me;
    mac.updateWorldMatrix(true, false);
    mac.matrixWorld.decompose(
      lost.group.position,
      lost.group.quaternion,
      lost.group.scale
    );
    lost.list.forEach(({name, mesh}) => (mesh.visible = name === hero.me.held));
    lost.held = hero.me.held;
    lost.group.visible = true;
    hero.me.hold("will");
    sound.play("clang");
  };
  let dead = null; // seconds since the hero has died, or null

  const playScene = dt => {
    if (!moment) return;
    moment.age += dt;
    const t = moment.age;
    if (moment.name === "gate") {
      if (t >= CLOSE && !moment.there) arrive();
      if (moment.dawn && t > CLOSE + 0.5 && !moment.told) {
        moment.told = true;
        hooks.act(2);
      }
      if (t >= CLOSE + moment.hold + OPEN) {
        moment = null;
        lost.group.visible = false;
        enterRoom();
      }
    } else {
      /* The picture moves in on the two; the monster gathers all its fire and
         sends it through the hero, who goes to the ground. Then it is dark
         for a while. */
      const from = nemesis.strikeDown(t, HIT, BEAM_END);
      const size = hero.group.scale.x;
      const chest = hero.y - 42 * size;
      const far = Math.hypot(from.x - hero.x, from.y - chest);
      const near = ease(clamp(t / 1.1, 0, 1));
      const after = ease(clamp((t - BEAM_END) / 1.2, 0, 1));
      const share = 0.3 + 0.55 * after;
      const close = clamp((view.height * 0.42) / far, 1.2, 1.8);
      zoom = {
        k: 1 + (close - 1) * near,
        x: from.x + (hero.x - from.x) * share,
        y: from.y + (chest - from.y) * share,
        near
      };
      if (t < HIT) {
        hero.face = turn(hero.face, FACING, 0.1);
        hero.turning.rotation.y = hero.face;
      }
      // It gathers
      const charge = clamp((t - 0.35) / (HIT - 0.35), 0, 1);
      const fade = 1 - clamp((t - BEAM_END) / 0.3, 0, 1);
      core.visible = charge > 0 && fade > 0;
      core.position.set(from.x, -from.y, 0);
      core.scale.setScalar((90 + 240 * charge * charge) * size);
      core.material.uniforms.uPower.value =
        (0.3 + charge * 1.2 + 0.15 * Math.sin(t * 40)) * fade;
      if (!moment.charged && t > 0.35) {
        moment.charged = true;
        sound.play("fuse");
      }
      // And lets go
      beam.visible = t > HIT && fade > 0;
      beam.position.set((from.x + hero.x) / 2, -(from.y + chest) / 2, 0);
      beam.scale.set(far, 78 * size, 1);
      beam.rotation.z = Math.atan2(-(chest - from.y), hero.x - from.x);
      beam.material.uniforms.uTime.value = t;
      beam.material.uniforms.uAge.value = clamp((t - HIT) / 0.09, 0, 1);
      beam.material.uniforms.uPower.value = fade;
      if (t < HIT + 0.09) return;
      if (!moment.down) {
        moment.down = true;
        hero.charges = 0;
        ring(hero.x, chest, 420 * size);
        sound.play("nova");
        sound.play("impact");
        sound.play("death");
        stats.life = Math.max(1, stats.maxLife * 0.03);
      }
      if (t < BEAM_END) {
        burst(hero.x, chest, 3, [3, 1.1, 0.3], 420);
        light(hero.x, chest, 130000 * size, "#ff7a2a");
      }
      collapse(t - HIT - 0.09, FACING);
      // It drives the hero back
      const push = 1 - Math.pow(1 - clamp((t - HIT) / 0.6, 0, 1), 2);
      hero.y = Math.min(
        moment.y + 38 * size * push,
        Math.max(moment.y, arena().top + view.height - 34)
      );
      if (t > HIT + COLLAPSE + 0.6) {
        done.add(rooms[room].kind);
        hooks.clear([...done]);
        moment = {
          name: "gate",
          age: 0,
          to: room + 1,
          hold: DARK,
          dawn: true // Act II names itself
        };
      }
    }
  };

  // The sword when it has been knocked out of the hand
  const lost = {group: new THREE.Group(), list: [], held: ""};
  const steel = forgeSword(o => {
    owned.push(o);
    return o;
  });
  SWORDS.forEach(name =>
    steel[name].forEach(([geometry, look]) => {
      const mesh = new THREE.Mesh(geometry, look);
      mesh.castShadow = true;
      mesh.layers.enable(1);
      lost.group.add(mesh);
      lost.list.push({name, mesh});
    })
  );
  lost.group.visible = false;
  stage.add(lost.group);

  const gainXp = amount => {
    stats.xp += amount;
    while (stats.xp >= need()) {
      stats.xp -= need();
      stats.level++;
      stats.maxLife += 10;
      stats.life = stats.maxLife;
      stats.mana = 100;
      status();
      sound.play("level");
      ring(hero.x, hero.y, 420);
      light(hero.x, hero.y, 260000, "#ffd27a");
    }
  };
  const drop = (x, y) => {
    const o = orbs.find(b => !b.live);
    if (!o) return;
    const red = stats.life / stats.maxLife < 0.6 ? 0.8 : 0.4;
    o.live = true;
    o.age = 0;
    o.x = x;
    o.y = y;
    o.life = Math.random() < red;
    o.mesh.material.uniforms.uColor.value.setRGB(
      ...(o.life ? [2.6, 0.15, 0.1] : [0.15, 0.5, 2.8])
    );
    o.mesh.visible = true;
    o.mesh.scale.set(52, 52, 1);
  };
  const strike = (enemy, amount, push = 0, fromX = hero.x, fromY = hero.y) => {
    if (enemy.life <= 0 || enemy.heart) return;
    let damage =
      amount * (0.85 + Math.random() * 0.3) * (Math.random() < 0.12 ? 2 : 1);
    damage = Math.max(1, Math.round(damage));
    enemy.life -= damage;
    enemy.hurt = 1;
    enemy.awake = true;
    while (
      enemy.loot &&
      enemy.loot.length &&
      enemy.life / enemy.maxLife <= enemy.loot[0].at
    ) {
      const {i} = enemy.loot.shift();
      payout.push({gem: world.gems[i], i, x: enemy.x, y: enemy.y});
    }
    if (enemy.still) enemy.still.kick = 1.2;
    const d = Math.hypot(enemy.x - fromX, enemy.y - fromY) || 1;
    const weight = enemy.elite ? 0.8 : 1.5;
    if (enemy.small) {
      enemy.vx += ((enemy.x - fromX) / d) * push * weight;
      enemy.vy += ((enemy.y - fromY) / d) * push * weight;
    }
    if (enemy.life > 0) return;
    stats.kills++;
    if (enemy.head !== undefined) {
      stage.remove(enemy.group);
      gainXp(enemy.xp);
      nemesis.cut(enemy);
      return;
    }
    sound.play("squash");
    const ichor = act === 2 ? [0.4, 1.3, 2.8] : [2.8, 1.5, 0.35];
    burst(
      enemy.x,
      enemy.y,
      Math.round(32 * enemy.size),
      ichor,
      200 + 90 * enemy.size
    );
    ring(enemy.x, enemy.y, 130 * enemy.size);
    if (enemy.still)
      burst(
        enemy.x,
        enemy.y - (act === 2 ? 0 : 50),
        40,
        act === 2 ? [0.8, 1.8, 3.2] : [1.5, 1.05, 0.4],
        330
      );
    if (enemy.small) fallen.push({...enemy, age: 0});
    else stage.remove(enemy.group);
    if (enemy.mark) enemy.mark.visible = false;
    gainXp(enemy.xp);
    if (enemy.fall) enemy.fall(enemy);
    status();
  };
  const win = () => {
    over = true;
    mind.rest();
    done.add(rooms[room].kind);
    hooks.clear([...done]);
    setTimeout(
      () =>
        hooks.end({
          won: true,
          ...stats,
          trophies,
          gems: collected.size,
          allGems: world.gems.length
        }),
      4600
    );
  };
  // Act I cannot be won
  const lose = () => {
    clearAir();
    moment = {name: "fall", age: 0, x: hero.x, y: hero.y};
  };
  // Small ones are thrown back by the blow that ends them
  const fallen = [];
  const moveFallen = dt => {
    for (let i = fallen.length - 1; i >= 0; i--) {
      const o = fallen[i];
      o.age += dt / 0.42;
      if (o.age >= 1) {
        stage.remove(o.group);
        fallen.splice(i, 1);
        continue;
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.move({clock, step: 0, pace: 0, hurt: 1});
      o.body.rotation.x = -1.5 * o.age;
      o.group.position.set(o.x, -o.y, Math.sin(o.age * Math.PI) * 34);
      o.group.scale.setScalar(o.size * (1 - Math.pow(o.age, 4)));
    }
  };
  const wound = amount => {
    if (hero.safe > 0 || over || moment) return;
    stats.life -= amount;
    // Act I ends with a scene of its own, not with "You have died"
    if (nemesis.name && act === 1)
      stats.life = Math.max(stats.life, stats.maxLife * 0.2);
    hero.hurt = 1;
    hero.safe = 0.28;
    sound.play("hurt");
    if (stats.life <= 0) {
      stats.life = 0;
      over = true;
      sound.play("death");
      burst(hero.x, hero.y, 60, [0.3, 1, 2.8], 320);
      hero.group.visible = true;
      hero.act = hero.flurry = hero.scene = null;
      hero.dash = 0;
      dead = 0;
      setTimeout(
        () =>
          hooks.end({
            won: false,
            ...stats,
            trophies,
            gems: collected.size,
            allGems: world.gems.length
          }),
        COLLAPSE * 1000 + 400
      );
    }
  };

  // Only enemies throw things; the hero comes to them
  const shoot = (x, y, angle, speed, damage) => {
    const b = bolts.find(o => !o.live);
    if (!b) return;
    Object.assign(b, {
      live: true,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      age: 0
    });
    const u = b.mesh.material.uniforms;
    if (act === 2) u.uColor.value.setRGB(3.2, 0.4, 1.5);
    else u.uColor.value.setRGB(1.1, 3, 0.35);
    u.uPower.value = 1.8;
    b.mesh.scale.set(72, 72, 1);
    b.mesh.visible = true;
  };
  // Blows also knock bolts out of the air
  const deflect = (x, y, reach) =>
    bolts.forEach(b => {
      if (!b.live || Math.hypot(b.x - x, b.y - y + 22) > reach) return;
      b.live = false;
      b.mesh.visible = false;
      burst(b.x, b.y, 6, [1.6, 1.6, 0.8], 220);
    });

  const trail = () => (act === 2 ? [0.4, 1.5, 3.2] : [2.6, 1.5, 0.45]);
  const leaveImage = (life = 0.3) => {
    const image = images.find(o => o.life <= 0);
    if (!image) return;
    image.life = image.whole = life;
    image.group.position.set(hero.x, -hero.y, 0);
    image.group.scale.copy(hero.group.scale);
    image.turning.rotation.copy(hero.turning.rotation);
    image.me.copy(hero.me);
    image.me.material.uniforms.uColor.value.setRGB(
      ...(act === 2 ? [0.3, 0.9, 2] : [1.6, 0.75, 0.25])
    );
    image.group.visible = true;
  };
  const keepIn = () => {
    const edge = Math.min(70, world.width * 0.07);
    hero.x = clamp(hero.x, edge, world.width - edge);
    const {top, least} = arena();
    hero.y = clamp(hero.y, least, top + view.height - 60);
  };
  const impact = (e, heavy) => {
    const x = e.x + (hero.x - e.x) * 0.35;
    const y = e.y - 24 + (hero.y - e.y) * 0.35;
    burst(
      x,
      y,
      heavy ? 26 : 10,
      act === 2 ? [0.6, 1.8, 3.4] : [3.2, 1.9, 0.6],
      heavy ? 460 : 320
    );
    if (heavy) {
      ring(x, y, 330);
      light(x, y, 40000, act === 2 ? "#7db4ff" : "#ffb35a");
    }
    sound.play(heavy ? "impact" : "hit");
  };

  const startStrike = (aim, target) => {
    if (hero.rest > 0.9) hero.combo = 0;
    const [name, seconds, power, spirit] = COMBO[hero.combo];
    hero.combo = (hero.combo + 1) % COMBO.length;
    hero.face = aim;
    hero.act = {
      name,
      age: 0,
      seconds: seconds / stats.haste,
      power,
      spirit,
      target,
      landed: false
    };
    if (
      target &&
      Math.hypot(target.x - hero.x, target.y - hero.y) > target.radius + 150
    )
      sound.play("dash");
  };
  const land = strikeNow => {
    const size = hero.group.scale.x;
    const {name, power, spirit} = strikeNow;
    const heavy = name === "rise";
    const wide = name === "whirl" || heavy;
    sound.play("swing");
    deflect(hero.x, hero.y, 95 * size);
    let touched = false;
    enemies.forEach(e => {
      if (e.life <= 0) return;
      const dx = e.x - hero.x;
      const dy = e.y - hero.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > e.radius + 92 * size) return;
      const ahead = (dx * Math.sin(hero.face) + dy * Math.cos(hero.face)) / d;
      if (!wide && ahead < 0.1) return;
      touched = true;
      strike(e, force() * power, heavy ? 520 : wide ? 260 : 180);
      // Shadows repeat the blow a moment later
      for (let i = 0; i < stats.shadows; i++)
        echoes.push({e, wait: 0.07 * (i + 1), amount: force() * power * 0.4});
      impact(e, heavy);
    });
    if (heavy) {
      // The point goes into the ground
      const x = hero.x + Math.sin(hero.face) * 84 * size;
      const y = hero.y + Math.cos(hero.face) * 84 * size * 0.85;
      ring(x, y, 300 * size);
      scatter(x, y, 4);
    }
    if (!touched) return;
    // Steel meets something: for a blink the blade does not get through
    strikeNow.stop = heavy ? 0.085 : 0.045;
    hero.cast = 1;
    stats.mana = Math.min(100, stats.mana + spirit);
    if (heavy && hero.charges < 3) {
      hero.charges++;
      sound.play("orb");
    }
  };
  const echoes = [];
  const runEchoes = dt => {
    for (let i = echoes.length - 1; i >= 0; i--) {
      const o = echoes[i];
      o.wait -= dt;
      if (o.wait > 0) continue;
      echoes.splice(i, 1);
      strike(o.e, o.amount, 0);
    }
  };

  const dash = (dx, dy) => {
    if (over || moment || craft.pin || hero.flurry || hero.scene) return;
    if (hero.dashWait > 0) return;
    const d = Math.hypot(dx, dy);
    const way = d
      ? [dx / d, dy / d]
      : [Math.sin(hero.face), Math.cos(hero.face)];
    hero.act = null;
    hero.dash = 0.2;
    hero.dashWait = 0.65;
    hero.way = way;
    hero.face = Math.atan2(...way);
    hero.safe = Math.max(hero.safe, 0.3);
    sound.play("dash");
  };
  /* Seven Strikes: the hero is everywhere around one enemy at once, and the
     air is clear. In Act II the swords do that: all of them, everywhere. */
  const sevenStrikes = () => {
    if (over || moment || craft.pin || hero.flurry || hero.scene) return;
    if (stats.mana < SPIRIT) return;
    if (act === 2 && !mind.all()) return;
    stats.mana -= SPIRIT;
    hero.cast = 1;
    ring(hero.x, hero.y, 640);
    light(hero.x, hero.y, 420000, act === 2 ? "#7db4ff" : "#ff8a3a");
    sound.play("nova");
    deflect(hero.x, hero.y, 290);
    hero.dash = 0;
    if (act === 2) return;
    const target = nearest(hero.x, hero.y, 460);
    hero.act = null;
    if (target)
      hero.flurry = {
        left: 7,
        wait: 0,
        target,
        way: Math.atan2(hero.y - target.y, hero.x - target.x),
        amount: force() * (0.8 + 0.4 * hero.charges)
      };
    else hero.act = {name: "whirl", age: 0, seconds: 0.6, landed: true};
    hero.charges = 0;
  };
  const runFlurry = dt => {
    const f = hero.flurry;
    hero.safe = Math.max(hero.safe, 0.2);
    hero.vx = hero.vy = 0;
    f.wait -= dt;
    if (f.wait > 0) return;
    const e = f.target;
    if (!f.left || e.life <= 0) {
      hero.flurry = null;
      hero.act = null;
      hero.combo = 0;
      return;
    }
    leaveImage(0.42);
    f.left--;
    f.wait = f.left ? 0.095 : 0.3;
    f.way += 2.5;
    const size = hero.group.scale.x;
    const far = e.radius + 46 * size;
    hero.x = e.x + Math.cos(f.way) * far;
    hero.y = e.y + Math.sin(f.way) * far * 0.85;
    keepIn();
    hero.face = Math.atan2(e.x - hero.x, e.y - hero.y);
    const [name] = f.left ? COMBO[f.left % 3] : COMBO[COMBO.length - 1];
    hero.act = {
      name,
      age: STRIKES[name].hit * 0.3,
      seconds: f.left ? 0.3 : 0.6,
      landed: true
    };
    strike(e, f.amount * (f.left ? 1 : 2.5), f.left ? 0 : 620);
    impact(e, !f.left);
    if (!f.left) {
      ring(e.x, e.y, 620);
    }
  };

  // Input
  const layer = hooks.layer;
  const keys = new Set();
  const mouse = {
    x: view.width() / 2,
    y: view.height / 2,
    down: false,
    target: null
  };
  const WALK = {
    KeyW: [0, -1],
    ArrowUp: [0, -1],
    KeyS: [0, 1],
    ArrowDown: [0, 1],
    KeyA: [-1, 0],
    ArrowLeft: [-1, 0],
    KeyD: [1, 0],
    ArrowRight: [1, 0]
  };
  const walking = () => {
    const way = [0, 0];
    keys.forEach(k => {
      way[0] += WALK[k][0];
      way[1] += WALK[k][1];
    });
    return way;
  };
  const onDown = e => {
    e.preventDefault();
    if (!e.isPrimary) return;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (e.button === 2)
      dash(e.clientX - hero.x, e.clientY + window.scrollY - hero.y);
    else {
      mouse.down = true;
      craft.tap();
      mouse.from = {x: e.clientX, y: e.clientY, at: performance.now()};
      mouse.target = null;
      if (layer.setPointerCapture) layer.setPointerCapture(e.pointerId);
    }
  };
  const onMove = e => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  };
  const onUp = e => {
    // A quick swipe is a dash
    if (touch && mouse.down && e && e.type === "pointerup") {
      const dx = e.clientX - mouse.from.x;
      const dy = e.clientY - mouse.from.y;
      if (performance.now() - mouse.from.at < 260 && Math.hypot(dx, dy) > 40)
        dash(dx, dy);
    }
    mouse.down = false;
    mouse.target = null;
  };
  const stop = e => e.preventDefault();
  const onKey = e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (WALK[e.code]) {
      keys.add(e.code);
      e.preventDefault();
    } else if (e.code === "Space" && !e.target.closest("button,a")) {
      e.preventDefault();
      if (!e.repeat) sevenStrikes();
    } else if (e.key === "Shift") {
      if (!e.repeat) dash(...walking());
    } else if (e.code === "Escape") hooks.quit();
  };
  const onKeyUp = e => keys.delete(e.code);
  const onBlur = () => {
    keys.clear();
    onUp();
  };
  layer.addEventListener("pointerdown", onDown);
  layer.addEventListener("pointermove", onMove);
  layer.addEventListener("pointerup", onUp);
  layer.addEventListener("pointercancel", onUp);
  layer.addEventListener("contextmenu", stop);
  layer.addEventListener("wheel", stop, {passive: false});
  layer.addEventListener("touchmove", stop, {passive: false});
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  // Heads are high up: the pointer finds them there, the hero below them
  const nearest = (x, y, reach, pointer = false) => {
    let best = null;
    let near = reach;
    enemies.forEach(e => {
      if (e.life <= 0 || !e.group.visible) return;
      const at = pointer && e.seen ? e.seen : {x: e.x, y: e.y - 14 * e.size};
      const d = Math.hypot(at.x - x, at.y - y) - e.radius;
      if (d < near) {
        near = d;
        best = e;
      }
    });
    return best;
  };
  const turn = (from, to, k) => {
    const d = ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    return from + d * k;
  };

  const moveHero = dt => {
    let [dx, dy] = walking();
    const px = mouse.x;
    const py = mouse.y + window.scrollY;
    const size = hero.group.scale.x;
    const before = {x: hero.x, y: hero.y};
    let aim = null; // which way to strike
    let target = null;
    if (mouse.target && mouse.target.life <= 0) mouse.target = null;
    if (mouse.down) {
      if (!mouse.target) mouse.target = nearest(px, py, touch ? 40 : 26, true);
      if (mouse.target) target = mouse.target;
      else if (keys.size) aim = Math.atan2(px - hero.x, py - hero.y);
      else if (Math.hypot(px - hero.x, py - hero.y) > 12) {
        dx = px - hero.x;
        dy = py - hero.y;
      }
    }
    // At the forge the hero carries on alone when nobody leads
    if (craft.active && entered && craft.alone && craft.goal && !target) {
      if (alive()) target = nearest(hero.x, hero.y, 1e6);
      else {
        dx = craft.goal[0] - hero.x;
        dy = craft.goal[1] - hero.y;
        if (Math.hypot(dx, dy) < 8) dx = dy = 0;
      }
    }
    // On a touch screen the thumb is busy walking, so fists pick targets
    if (touch && act === 1 && !target) target = nearest(hero.x, hero.y, 175);
    if (act === 2) {
      // Thoughts are enough: the hero stays, the swords go
      mind.order(moment || hero.scene ? null : target);
      if (target) aim = Math.atan2(target.x - hero.x, target.y - hero.y);
    } else if (target) {
      const away = Math.hypot(target.x - hero.x, target.y - hero.y);
      if (away < target.radius + 250)
        aim = Math.atan2(target.x - hero.x, target.y - hero.y);
      else if (!dx && !dy) {
        dx = target.x - hero.x;
        dy = target.y - hero.y;
      }
    }
    if (hero.scene || over) {
      dx = dy = 0;
      aim = null;
    }
    hero.rest += dt;
    hero.dashWait -= dt;
    if (moment) {
      dx = dy = 0;
      aim = null;
      hero.act = hero.flurry = null;
      hero.dash = 0;
    }
    if (craft.pin && !moment) {
      // Held in place while the hands are busy
      const k = 1 - Math.exp(-dt * 12);
      hero.x += (craft.pin.x - hero.x) * k;
      hero.y += (craft.pin.y - hero.y) * k;
      hero.face = turn(hero.face, craft.pin.face, k);
      hero.vx = hero.vy = 0;
      hero.act = null;
      hero.dash = 0;
    } else if (hero.flurry) runFlurry(dt);
    else if (hero.dash > 0) {
      hero.dash -= dt;
      hero.vx = hero.way[0] * 1250;
      hero.vy = hero.way[1] * 1250;
      hero.x += hero.vx * dt;
      hero.y += hero.vy * dt;
      if (hero.dash <= 0) {
        hero.vx *= 0.25;
        hero.vy *= 0.25;
      }
    } else {
      if (aim !== null && act === 2)
        hero.face = turn(hero.face, aim, 1 - Math.exp(-dt * 12));
      else if (aim !== null && !hero.act) startStrike(aim, target);
      const length = Math.hypot(dx, dy);
      const speed = hero.act ? 70 : 300;
      const k = 1 - Math.exp(-dt * 14);
      hero.vx += ((length ? (dx / length) * speed : 0) - hero.vx) * k;
      hero.vy += ((length ? (dy / length) * speed : 0) - hero.vy) * k;
      hero.x += hero.vx * dt;
      hero.y += hero.vy * dt;
    }
    if (hero.act) {
      const a = hero.act;
      const {hit} = STRIKES[a.name];
      const left = (hit - a.age / a.seconds) * a.seconds;
      if (!a.landed && a.target && a.target.life > 0 && left > 0) {
        // Leap, so that the blow arrives together with the fist
        const e = a.target;
        const ex = e.x - hero.x;
        const ey = e.y - hero.y;
        const d = Math.hypot(ex, ey) || 1;
        const gap = d - (e.radius + 58 * size);
        if (gap > 0) {
          const go = Math.min(gap, (gap / Math.max(left, dt)) * dt);
          hero.x += (ex / d) * go;
          hero.y += (ey / d) * go;
        }
        hero.face = turn(hero.face, Math.atan2(ex, ey), 1 - Math.exp(-dt * 24));
      }
      if (a.stop > 0) a.stop -= dt;
      else a.age += dt;
      if (!a.landed && a.age >= a.seconds * hit) {
        a.landed = true;
        land(a);
      }
      if (a.age >= a.seconds && !hero.flurry) {
        hero.act = null;
        hero.rest = 0;
      }
    }
    if (!hero.scene) keepIn();
    const mx = hero.x - before.x;
    const my = hero.y - before.y;
    const covered = Math.hypot(mx, my);
    if (
      !craft.pin &&
      !hero.act &&
      !hero.flurry &&
      hero.dash <= 0 &&
      covered > dt * 30
    )
      hero.face = turn(hero.face, Math.atan2(mx, my), 1 - Math.exp(-dt * 14));
    // Anything faster than running leaves after-images
    hero.blur = (hero.blur || 0) + covered;
    if (covered > dt * 520 && !hero.flurry) {
      if (hero.blur > 42) {
        hero.blur = 0;
        leaveImage();
      }
    }
    hero.safe -= dt;
    hero.cast *= Math.exp(-dt * 7);
    hero.hurt *= Math.exp(-dt * 8);
    const pace = clamp(Math.hypot(hero.vx, hero.vy) / 300, 0, 1);
    hero.step += covered / (strideOf(pace) * size);
    // In front of the monster, whose arms reach far out of the wall
    const lift = world.lairs[rooms[room].kind] ? LIFT : 0;
    hero.group.position.set(hero.x, -hero.y, lift);
    hero.turning.rotation.y = hero.face;
    hero.glint.setRGB(...trail());
    hero.move({
      clock,
      dt,
      pace: hero.act ? 0 : pace,
      step: hero.step,
      act:
        moment && moment.name === "fall"
          ? hero.scene
          : hero.dash > 0
          ? "dash"
          : craft.task && !moment
          ? craft.task
          : (hero.act && [hero.act.name, hero.act.age / hero.act.seconds]) ||
            mind.pose(),
      calm: !enemies.some(e => e.life > 0),
      dx: hero.flurry ? 0 : mx / size,
      dz: hero.flurry ? 0 : my / size
    });
    lamp.position.set(
      hero.x + Math.sin(hero.face) * 40 * size,
      -hero.y + 60 * size - Math.cos(hero.face) * 20 * size,
      120 * size + lift
    );
    lamp.intensity = 30000 * (1 + hero.cast) + Math.sin(clock * 9) * 1500;
    hero.group.visible = !(
      !over &&
      hero.safe > 0.31 &&
      Math.sin(clock * 30) > 0.4
    );
    charges.forEach((mesh, i) => {
      mesh.visible = i < hero.charges && !over;
      const a = clock * 3.4 + (i / 3) * TAU;
      mesh.position.set(
        hero.x + Math.cos(a) * 52 * size,
        -hero.y + (46 + Math.sin(a) * 20) * size,
        90
      );
    });
  };

  const warn = (e, age, size, way) => {
    if (!e.mark) {
      e.mark = effect(warnFragment, {uAge: {value: 0}, uLane: {value: 0}});
      e.mark.layers.disable(1); // it lies on the ground, below the figures
    }
    const lane = way !== undefined;
    e.mark.visible = true;
    e.mark.material.uniforms.uAge.value = clamp(age, 0, 1);
    e.mark.material.uniforms.uLane.value = lane ? 1 : 0;
    e.mark.rotation.z = lane ? -way : 0;
    e.mark.scale.set(size, lane ? e.radius * 2.4 : size, 1);
    e.mark.position.set(
      e.x + (lane ? (Math.cos(way) * size) / 2 : 0),
      -e.y - (lane ? (Math.sin(way) * size) / 2 : 0),
      36
    );
  };
  // It runs up and snaps, unless it has just been hit
  const fight = (e, d, dt) => {
    const reach = e.radius + 24;
    if (e.hurt > 0.3) {
      e.wait = Math.max(e.wait, 0.4);
      e.vx *= Math.exp(-dt * 7);
      e.vy *= Math.exp(-dt * 7);
      return null;
    }
    if (d < reach + 16 && e.wait <= 0) {
      e.wait = 1.3 + Math.random() * 0.8;
      e.lunge = e.bite = 1;
      wound(e.damage);
    }
    return d > reach ? 1 : 0;
  };

  const moveEnemies = dt => {
    const seen = view.height * 0.85;
    const active = enemies.filter(e => {
      const near = e.life > 0 && Math.abs(e.y - hero.y) < seen * 1.2;
      e.group.visible = near;
      return near && !e.bare;
    });
    if (moment) return;
    active.forEach(e => {
      const dx = hero.x - e.x;
      const dy = hero.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.wait -= dt;
      e.hurt *= Math.exp(-dt * 9);
      let want = 0;
      if (e.awake && !over) want = fight(e, d, dt);
      // Keep the pack from standing in one spot
      let sx = 0;
      let sy = 0;
      active.forEach(o => {
        if (o === e) return;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const gap = e.radius + o.radius + 6;
        const od = Math.hypot(ox, oy) || 1;
        if (od < gap) {
          sx += (ox / od) * (gap - od);
          sy += (oy / od) * (gap - od);
        }
      });
      const k = 1 - Math.exp(-dt * 6);
      if (want !== null) {
        e.vx += ((dx / d) * e.speed * want + sx * 5 - e.vx) * k;
        e.vy += ((dy / d) * e.speed * want + sy * 5 - e.vy) * k;
      }
      e.x = clamp(e.x + e.vx * dt, 40, world.width - 40);
      e.y = clamp(
        e.y + e.vy * dt,
        arena().top + view.height * 0.28,
        arena().top + view.height - 70
      );
      const pace = Math.hypot(e.vx, e.vy);
      if (e.awake)
        e.face = turn(e.face, Math.atan2(dx, dy), 1 - Math.exp(-dt * 7));
      e.step += (pace * dt) / (7 * e.size);
      e.lunge = (e.lunge || 0) * Math.exp(-dt * 9);
      e.group.position.set(
        e.x + (dx / d) * e.lunge * 16,
        -(e.y + (dy / d) * e.lunge * 16),
        0
      );
      e.group.scale.setScalar(e.size * (1 + e.hurt * 0.05));
      e.body.rotation.y = e.face;
      e.body.position.y = Math.sin(clock * 3 + e.step) * 1.5;
      e.bite = (e.bite || 0) * Math.exp(-dt * 6);
      e.move({
        clock: clock + e.maxLife + e.slot,
        step: e.step * 0.5,
        pace: pace / (e.speed * 0.8),
        bite: e.bite,
        hurt: e.hurt
      });
      Object.assign(e.aim, {x: e.x, y: e.y - 26 * e.size});
    });
  };

  const moveBolts = dt => {
    bolts.forEach(b => {
      if (!b.live) return;
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      let hit = b.age > 3.2;
      if (!over && Math.hypot(hero.x - b.x, hero.y - 22 - b.y) < 25) {
        hit = true;
        wound(b.damage);
        burst(b.x, b.y, 8, [0.6, 2, 0.2], 150);
      }
      if (hit) {
        b.live = false;
        b.mesh.visible = false;
        return;
      }
      b.mesh.position.set(b.x, -b.y, 46);
    });
  };

  const collect = dt => {
    orbs.forEach(o => {
      if (!o.live) return;
      o.age += dt;
      const dx = hero.x - o.x;
      const dy = hero.y - 20 - o.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 130) {
        const pull = (520 * dt * (1 - d / 170)) / d;
        o.x += dx * pull;
        o.y += dy * pull;
      }
      if (d < 26) {
        o.live = false;
        o.mesh.visible = false;
        if (o.life)
          stats.life = Math.min(
            stats.maxLife,
            stats.life + stats.maxLife * 0.22
          );
        else stats.mana = Math.min(100, stats.mana + 35);
        sound.play("orb");
        return;
      }
      o.mesh.position.set(o.x, -o.y + Math.sin(clock * 4 + o.x) * 4, 34);
    });
  };

  const animate = dt => {
    motes.forEach(m => {
      if (m.age >= 1) {
        m.mesh.visible = false;
        return;
      }
      // Out of what held it and into its socket on the wall
      m.age = Math.min(1, m.age + dt / 0.6);
      m.mesh.visible = true;
      const e = m.age * m.age;
      // In Act II the sword drinks it: from the socket to the steel
      const [sword] = act === 2 ? mind.swords : [];
      if (sword) {
        m.mesh.position.set(
          m.gem.x + (sword.x - m.gem.x) * e,
          -(m.gem.y + (sword.y - m.gem.y) * e),
          70
        );
        if (m.age === 1) ring(sword.x, sword.y, 170);
        return;
      }
      m.mesh.position.set(
        m.x + (m.gem.x - m.x) * e,
        -(m.y + (m.gem.y - m.y) * e) + Math.sin(m.age * Math.PI) * 90,
        60
      );
      if (m.age === 1) {
        m.gem.kick = 2.2;
        ring(m.gem.x, m.gem.y, 200);
      }
    });
    const u = portal.material.uniforms;
    const ready = done.has(rooms[room].kind) && quiet > 1.2 && room < last;
    u.uTime.value = clock;
    u.uPower.value += ((ready ? 1 : 0) - u.uPower.value) * dt * 4;
    u.uCold.value = act === 2 ? 1 : 0;
    portal.visible = u.uPower.value > 0.02;
    portal.scale.setScalar((world.width > 900 ? 210 : 140) * u.uPower.value);
    const {gate} = arena();
    portal.position.set(gate[0], -gate[1], 38);
    rings.forEach(r => {
      if (r.age >= 1) return;
      r.age = Math.min(1, r.age + dt / 0.6);
      r.mesh.visible = r.age < 1;
      r.mesh.material.uniforms.uAge.value = r.age;
    });
    images.forEach(o => {
      if (o.life <= 0) return;
      o.life -= dt;
      o.power.value = Math.max(0, o.life / o.whole) * 0.4;
      o.group.visible = o.life > 0;
    });
    movePaper(dt);
    moveFallen(dt);
    flash.intensity *= Math.exp(-dt * 7);
    sparks.forEach((s, i) => {
      if (s.life <= 0) {
        sparkPosition[i * 3 + 2] = -9999;
        return;
      }
      s.life -= dt;
      s.vz -= 520 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z = Math.max(4, s.z + s.vz * dt);
      s.vx *= 1 - 2.2 * dt;
      s.vy *= 1 - 2.2 * dt;
      const f = clamp(s.life * 3, 0, 1);
      sparkPosition.set([s.x, -s.y, s.z], i * 3);
      sparkColor.set(
        s.color.map(c => c * f),
        i * 3
      );
    });
    sparkGeometry.attributes.position.needsUpdate = true;
    sparkGeometry.attributes.color.needsUpdate = true;
  };

  moment = {name: "gate", age: CLOSE, to: room, hold: 2.6, silent: true};
  arrive();
  hooks.clear([...done]);
  hooks.act(act);

  return {
    hero,
    collected,
    open: () => open,
    zoom: () => zoom,
    // Moves everything one frame and scrolls the page along with the hero
    update(dt) {
      rooms = world.rooms; // measured again when the window changes
      clock += dt;
      if (!over) {
        stats.time += dt;
        stats.mana = Math.min(
          100,
          stats.mana + dt * (act === 2 ? 5 : 3) * stats.focus
        );
        moveHero(dt);
        runRoom(dt);
        pay(dt);
      } else if (dead !== null) {
        dead += dt;
        collapse(dead);
        hero.move({
          clock,
          dt,
          pace: 0,
          step: hero.step,
          act: hero.scene,
          calm: false,
          dx: 0,
          dz: 0
        });
      }
      playScene(dt);
      moveEnemies(dt);
      nemesis.update(dt, clock, entered && !moment && !over);
      mind.update(dt, clock, entered && !moment && !over);
      moveBolts(dt);
      runEchoes(dt);
      if (!over) collect(dt);
      animate(dt);
      // The picture stands still while a gate is played
      const {top} = arena();
      if (Math.abs(top - window.scrollY) > 0.5)
        window.scrollTo({top, behavior: "instant"});
      hooks.meters(
        stats.life / stats.maxLife,
        stats.mana / 100,
        stats.xp / need()
      );
    },
    // Numbers, names and life bars, drawn over the page text
    drawLabels(ratio, top, dt) {
      draw.setTransform(ratio, 0, 0, ratio, 0, -top * ratio);
      draw.textAlign = "center";
      draw.lineJoin = "round";
      const write = (text, x, y, size, color) => {
        draw.font = `600 ${size}px Grenze, serif`;
        draw.strokeStyle = "rgba(0,0,0,.85)";
        draw.lineWidth = 4;
        draw.strokeText(text, x, y);
        draw.fillStyle = color;
        draw.fillText(text, x, y);
      };
      // The swords say who they are
      const tags = [];
      mind.swords.forEach(b => {
        if (b.asleep && !moment) {
          // Side by side on a narrow screen: one word below the other
          const lines = world.width > 900 ? [b.name] : b.name.split(" ");
          lines.forEach((line, n) =>
            write(line, b.x, b.y + 88 * b.size + n * 18, 19, b.color)
          );
        }
        if (!b.tag || !b.name || !b.home || b.pose || b.asleep || moment)
          return;
        draw.globalAlpha = clamp((b.age - 0.6) * 2, 0, 1);
        const size = world.width < 760 ? 15 : 18;
        draw.font = `600 ${size}px Grenze, serif`;
        const half = draw.measureText(b.name).width / 2;
        const {x, y} = flat(b.tag);
        const at = {x: clamp(x, half + 8, world.width - half - 8), y};
        tags.push(at);
        write(b.name, at.x, at.y, size, b.color);
        draw.globalAlpha = 1;
      });
      const bar = (x, y, w, share) => {
        draw.fillStyle = "rgba(0,0,0,.8)";
        draw.fillRect(x - w / 2 - 2, y - 2, w + 4, 9);
        draw.fillStyle = "#b3170f";
        draw.fillRect(x - w / 2, y, w * clamp(share, 0, 1), 5);
      };
      // The life of the monster is on the page, under the title
      let edge = -Infinity;
      const plate = rooms[room].el.querySelector(".plate");
      if (plate) {
        const {left} = nemesis;
        const shown = nemesis.name && entered && !over && !moment;
        plate.style.visibility = shown ? "visible" : "";
        plate.firstChild.style.transform = `scaleX(${
          left === null ? 1 : left
        })`;
        if (shown)
          edge = plate.getBoundingClientRect().bottom + window.scrollY + 26;
      }
      const small = world.width < 760;
      const lines = []; // where the names of the heads are
      enemies.forEach(e => {
        if (!e.group.visible || e.life <= 0 || e.still || moment || !entered)
          return;
        const {x, y} = e.seen || e;
        if (e.heart) return write(e.name, x, y - 60, 26, "#ffcf8a");
        const life = high =>
          e.life < e.maxLife &&
          bar(x, high, e.elite ? 104 : 58, e.life / e.maxLife);
        if (e.head === undefined) {
          life(y - 82 * e.size);
          if (e.named) write(e.name, x, y - 82 * e.size - 9, 22, "#e8c08a");
          return;
        }
        // Below the life of the whole monster, and one name under the other
        const own = y - 34 * e.size - 9;
        let goal = Math.max(own, edge);
        lines.forEach(q => {
          if (
            Math.abs(q.x - x) < (small ? 78 : 92) &&
            Math.abs(q.y - goal) < 25
          )
            goal = q.y + 25;
        });
        lines.push({x, y: goal});
        const soft = 1 - Math.exp(-dt * 10);
        e.shift = (e.shift || 0) + (goal - own - (e.shift || 0)) * soft;
        const at = {x, y: own + e.shift};
        // The name of a head makes way for the name of a sword
        const from = e.clear === undefined ? 1 : e.clear;
        e.clear = from + ((crowded(at, tags) ? 0 : 1) - from) * soft;
        draw.globalAlpha = e.clear;
        life(at.y + 9);
        write(e.name, x, at.y, small ? 15 : 18, "#e8c08a");
        draw.globalAlpha = 1;
      });
      if (portal.visible && quiet > 1.2) {
        const [x, y] = arena().gate;
        draw.globalAlpha = clamp(quiet - 1.2, 0, 1);
        write(`Gate ${room + 2}`, x, y + 8, 24, "#ffe2a0");
        draw.globalAlpha = 1;
      }
      for (let i = texts.length - 1; i >= 0; i--) {
        const t = texts[i];
        t.age += dt;
        if (t.age > t.lasts) {
          texts.splice(i, 1);
          continue;
        }
        draw.globalAlpha = clamp((t.lasts - t.age) * 3, 0, 1);
        // Keep it on the page: about 0.23em for each half letter
        const half = Math.min(t.text.length * t.size * 0.23, world.width / 2);
        const x = clamp(t.x, half, world.width - half);
        write(
          t.text,
          x,
          t.y - (t.lasts > 1 ? 105 : 46) * Math.sqrt(t.age),
          t.size,
          t.color
        );
        draw.globalAlpha = 1;
      }
      const wide = iris();
      if (wide < 1) {
        const y = window.scrollY - 50;
        const h = view.height + 100;
        const focus = zoom && zoom.at;
        draw.fillStyle = "#050304";
        draw.beginPath();
        draw.rect(0, y, world.width, h);
        if (wide > 0)
          draw.arc(
            zoom ? world.width / 2 + (hero.x - focus.x) * zoom.k : hero.x,
            zoom ? y + h / 2 + (hero.y - 50 - focus.y) * zoom.k : hero.y - 50,
            wide * Math.hypot(world.width, h),
            0,
            TAU,
            true
          );
        draw.fill("evenodd");
        // The name of the gate, while everything else is dark
        if (moment.there && !moment.silent && !moment.dawn) {
          const {age, hold} = moment;
          const middle = window.scrollY + view.height / 2;
          const name = nameOf(rooms[room]);
          draw.globalAlpha =
            clamp((age - CLOSE) * 5, 0, 1) *
            clamp((CLOSE + hold + 0.15 - age) * 5, 0, 1);
          draw.font = "600 100px Grenze, serif";
          const size = Math.min(
            58,
            ((world.width - 48) / draw.measureText(name).width) * 100
          );
          write(
            `Gate ${room + 1} of ${rooms.length}`,
            world.width / 2,
            middle - size,
            24,
            "#e0b05c"
          );
          write(name, world.width / 2, middle + size * 0.2, size, "#f4e3b8");
          draw.globalAlpha = 1;
        }
      }
      draw.setTransform(1, 0, 0, 1, 0, 0);
    },
    nova: sevenStrikes,
    /* Past this gate: everything it holds is there to read at once, and the
       next call goes on to the next gate. */
    skip() {
      if (over || moment || !(entered || done.has(rooms[room].kind))) return;
      const {kind} = rooms[room];
      mouse.down = false;
      mouse.target = null;
      if (done.has(kind)) {
        if (room < last) go(room + 1);
        return;
      }
      if (kind === "engineering") return lose();
      if (room === last) return nemesis.fall();
      done.add(kind);
      entered = false;
      enemies.forEach(e => stage.remove(e.group));
      enemies.length = 0;
      payout.length = 0;
      clearAir();
      hero.act = hero.flurry = null;
      prepare();
      const r = rooms[room];
      world.gems.forEach((gem, i) => {
        if (gem.y < r.y || gem.y > r.y + r.h || collected.has(i)) return;
        learn(i);
        gem.el.parentElement.classList.add("won");
        gem.kick = 1.6;
      });
      trophies = rooms
        .slice(0, room + 1)
        .reduce((sum, o) => sum + (TROPHIES[o.kind] || 0), 0);
      gainXp(60);
      quiet = 1.2;
      hooks.clear([...done]);
      sound.play("gem");
      status();
    },
    mute: on => sound.mute(on),
    revive() {
      stats.life = stats.maxLife;
      stats.mana = 100;
      hero.safe = 3;
      hero.vx = hero.vy = 0;
      hero.act = hero.flurry = null;
      hero.dash = 0;
      dead = hero.scene = null;
      if (lost.group.visible) hero.me.hold(lost.held);
      lost.group.visible = false;
      over = false;
      mouse.down = false;
      keys.clear();
      bolts.forEach(b => {
        b.live = false;
        b.mesh.visible = false;
      });
      // Whatever stood on the body takes a step back
      enemies.forEach(e => {
        const d = Math.hypot(e.x - hero.x, e.y - hero.y) || 1;
        if (d < 320 && !e.bare) {
          e.x += ((e.x - hero.x) / d) * (320 - d);
          e.y += ((e.y - hero.y) / d) * (320 - d);
        }
      });
      ring(hero.x, hero.y, 520);
    },
    dispose() {
      rooms.forEach(({el}) => {
        const plate = el.querySelector(".plate");
        if (plate) plate.style.visibility = "";
      });
      world.gems.forEach(g => g.el.parentElement.classList.remove("won"));
      layer.removeEventListener("pointerdown", onDown);
      layer.removeEventListener("pointermove", onMove);
      layer.removeEventListener("pointerup", onUp);
      layer.removeEventListener("pointercancel", onUp);
      layer.removeEventListener("contextmenu", stop);
      layer.removeEventListener("wheel", stop);
      layer.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      scene.remove(stage);
      mind.dispose();
      figures.dispose();
      craft.dispose();
      owned.forEach(o => o.dispose());
      sound.dispose();
      over = true;
    }
  };
}
