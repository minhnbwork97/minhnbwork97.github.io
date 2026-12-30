import * as THREE from "three";
import {createOre, VEINS} from "./weapon";
import {glowFragment} from "./shaders";

/* The four steps of the forge as the player goes through them. The stations
   stand in the scene (works.js); here is what the hero does there. Whoever
   touches nothing for a moment sees the hero carry on alone.
   While a step is under way:
     goal   where the hero wants to go: [x, y]
     pin    where the hero is held: {x, y, face}
     task   what the hero is doing: [pose, progress], see fighter.js */

const smooth = n => n * n * (3 - 2 * n);
const FIRE = [3.4, 1.6, 0.4];
const SOUL = [0.6, 1.8, 3.4];
const GREAT = [3, 1.6, 0.4];

export function createCraft(kit) {
  const {hero, world, stage, effect, sound} = kit;
  const {burst, ring, light, say, learn, trophy, scatter} = kit;
  const owned = [];
  const own = o => {
    owned.push(o);
    return o;
  };
  let lumps = null;
  let step = null;
  let work = null;
  let spot = null;
  let skills = []; // [number, gem] of the room
  let things = [];
  let clock = 0;
  let since = 0; // seconds in this phase
  let pulled = 0; // when the last soul was drawn in
  let phase = "";
  let count = 0;
  let idle = 0;
  let eager = false; // a click asks for the next blow at once
  const craft = {
    goal: null,
    pin: null,
    task: null,
    active: false,
    alone: false
  };

  const size = () => hero.group.scale.x;
  const next = name => {
    phase = name;
    since = 0;
    count = 0;
    eager = false;
    craft.task = craft.pin = craft.goal = null;
  };
  const near = (x, y, reach) =>
    Math.hypot(hero.x - x, hero.y - y) < reach * size();
  const win = ([i, gem], x, y, big = 38) => {
    say(x, y, gem.name, "#ffd98a", big, 1.5);
    gem.el.parentElement.classList.add("won");
    learn(i);
    gem.kick = 1.6;
  };
  const wisp = (color, wide) => {
    const mesh = effect(glowFragment, {
      uColor: {value: new THREE.Color(...color)},
      uPower: {value: 1.3}
    });
    mesh.scale.set(wide, wide, 1);
    mesh.visible = true;
    return mesh;
  };
  const drop = thing => {
    thing.gone = true;
    [thing.mesh, thing.glow].forEach(m => m && stage.remove(m));
  };

  let waiting = []; // skills whose thieves are still to come
  const summon = () => {
    const {cx, top, h} = kit.arena();
    const wide = Math.min(world.width * 0.34, 430);
    const late = waiting.length < skills.length;
    // The certificate comes last and alone, and it is worth a fight
    waiting.splice(0, 4).forEach((skill, slot, wave) => {
      const great = skill[1].el.dataset.elite;
      const side = wave.length < 2 ? 0 : slot % 2 ? 1 : -1;
      const x = cx + side * wide * (slot < 2 ? 1 : 0.72);
      const y = top + h * (great ? 0.66 : slot < 2 ? 0.52 : 0.8);
      const color = great ? GREAT : slot % 2 ? SOUL : [0.9, 1.6, 3.2];
      const fall = e =>
        things.push({
          skill,
          great,
          age: 0,
          x: e.x,
          y: e.y,
          glow: wisp(color, (great ? 92 : 58) * size())
        });
      const thief = kit.imp(x, y, slot, fall, great);
      if (!late) return;
      thief.awake = true;
      ring(x, y, great ? 420 : 220);
      burst(x, y, great ? 50 : 26, [2.4, 0.7, 0.3], great ? 380 : 260);
    });
  };

  const STEPS = {
    /* Pick up the ore, carry all of it to the furnace, throw it in */
    hust: {
      start() {
        if (!lumps) lumps = createOre(own);
        const {cx, top, h} = kit.arena();
        const wide = Math.min(world.width, 1200);
        const places = [
          [-0.36, 0.5],
          [0.3, 0.42],
          [-0.16, 0.36],
          [0.37, 0.62]
        ];
        things = skills.map((skill, i) => {
          const mesh = new THREE.Group();
          lumps[i % 4].forEach(([geometry, look]) => {
            const part = new THREE.Mesh(geometry, look);
            part.castShadow = true;
            part.layers.enable(1);
            mesh.add(part);
          });
          const x = cx + places[i % 4][0] * wide;
          const y = top + places[i % 4][1] * h;
          mesh.position.set(x, -y, 14 * size());
          mesh.scale.setScalar(size() * 1.25);
          stage.add(mesh);
          const c = new THREE.Color(VEINS[i % 4]);
          const glow = wisp([c.r * 2, c.g * 2, c.b * 2], 130 * size());
          glow.position.set(x, -y, 30);
          return {skill, x, y, mesh, glow};
        });
        next("gather");
      },
      run(dt) {
        things.forEach((o, i) => {
          if (o.gone || !o.mesh) return;
          o.mesh.rotation.set(0.35, clock * 0.6 + i * 2, 0);
          o.glow.material.uniforms.uPower.value =
            0.35 + 0.12 * Math.sin(clock * 3 + i);
        });
        if (phase === "gather") {
          if (craft.task) {
            // Bending down for one
            const o = craft.pin.thing;
            craft.task[1] = Math.min(1, craft.task[1] + dt / 0.62);
            if (craft.task[1] > 0.5 && !o.gone) {
              drop(o);
              count++;
              hero.me.hold(`ore${count}`);
              say(o.x, o.y - 70, o.skill[1].name, "#ffd98a", 38, 1.5);
              burst(o.x, o.y, 16, FIRE, 190);
              scatter(o.x, o.y, 3);
              sound.play("hit");
            }
            if (craft.task[1] >= 1) craft.task = craft.pin = null;
            return;
          }
          const left = things
            .filter(o => !o.gone)
            .sort(
              (a, b) =>
                Math.hypot(a.x - hero.x, a.y - hero.y) -
                Math.hypot(b.x - hero.x, b.y - hero.y)
            );
          if (!left.length) {
            spot.heat = 1;
            sound.play("fire");
            next("carry");
            return;
          }
          const [o] = left;
          craft.goal = [o.x, o.y - 6];
          if (near(o.x, o.y, 40)) {
            const face = Math.atan2(o.x - hero.x, o.y - hero.y + 1);
            craft.pin = {x: hero.x, y: hero.y, face, thing: o};
            craft.task = ["pick", 0];
          }
        } else if (phase === "carry") {
          spot.heat = Math.max(spot.heat, 0.5 + 0.2 * Math.sin(clock * 5));
          craft.goal = [spot.x, spot.y];
          if (near(spot.x, spot.y, 46)) {
            next("feed");
            craft.pin = spot;
            craft.task = ["toss", 0];
          }
        } else if (phase === "feed") {
          const all = skills.length;
          craft.pin = spot;
          const before = craft.task[1];
          const p = before + dt / 0.72;
          craft.task[1] = Math.min(1, p);
          if (before < 0.55 && p >= 0.55) {
            const rest = all - count - 1;
            hero.me.hold(rest ? `ore${rest}` : "none");
            const flying = wisp([2.6, 1.3, 0.4], 60 * size());
            things.push({
              skill: skills[count],
              glow: flying,
              from: [
                hero.x + Math.sin(hero.face) * 30 * size(),
                hero.y - 74 * size()
              ],
              fly: 0
            });
            sound.play("swing");
          }
          if (p >= 1) {
            count++;
            if (count < all) craft.task = ["toss", 0];
            else if (things.every(o => o.gone)) next("melt");
            else {
              count = all - 1;
              craft.task[1] = 1;
            }
          }
        } else if (since > 1.3) {
          hero.me.hold("mac");
          trophy();
          finish();
        }
        things.forEach(o => {
          if (o.gone || o.fly === undefined) return;
          o.fly = Math.min(1, o.fly + dt / 0.3);
          const [mx, my] = spot.mouth;
          o.glow.position.set(
            o.from[0] + (mx - o.from[0]) * o.fly,
            -(o.from[1] + (my - o.from[1]) * o.fly) +
              Math.sin(o.fly * Math.PI) * 26,
            90
          );
          if (o.fly < 1) return;
          drop(o);
          spot.heat = 1.4;
          win(o.skill, mx, my - 90 * size(), 34);
          burst(mx, my, 34, FIRE, 300);
          light(mx, my, 60000, "#ff8a3a");
          sound.play("fire");
        });
      }
    },

    /* One blow of the hammer for every skill */
    agilead: {
      start() {
        spot.piece = true;
        next("walk");
      },
      run(dt) {
        if (phase === "walk") {
          craft.goal = [spot.x, spot.y];
          if (!near(spot.x, spot.y, 48)) return;
          hero.me.hold("hammer");
          next("strike");
          craft.pin = spot;
          craft.task = ["hammer", 0.9];
        } else if (phase === "strike") {
          craft.pin = spot;
          const before = craft.task[1];
          let p = before;
          if (before < 1) p = Math.min(1, before + dt / 0.7);
          else if (eager || since > 0.32) {
            if (count >= skills.length) {
              spot.piece = false;
              hero.me.hold("raw");
              next("look");
              craft.pin = {...spot, face: 0.35};
              craft.task = ["examine", 0];
              sound.play("level");
              return;
            }
            p = 0;
            eager = false;
          }
          if (before < 1 && p === 1) since = 0;
          craft.task[1] = p;
          if (before < 0.55 && p >= 0.55) {
            const skill = skills[count];
            const [x, y] = spot.top;
            win(skill, x, y - 84 * size());
            skill[1].kick = 1.8;
            skill[1].age = 0.2;
            count++;
            spot.heat = 1.6;
            burst(x, y, 40, FIRE, 460);
            light(x, y, 32000, "#ff9a4a");
            sound.play("clang");
          }
        } else {
          craft.task[1] = Math.min(1, since / 2.8);
          if (since > 1 && !count) {
            count = 1;
            trophy();
          }
          if (since > 3) finish();
        }
      }
    },

    /* Grind the edge, then try it on whatever stands around */
    uet: {
      start() {
        next("walk");
      },
      run(dt) {
        if (phase === "walk") {
          craft.goal = [spot.x, spot.y];
          if (!near(spot.x, spot.y, 48)) return;
          next("grind");
          craft.pin = spot;
          craft.task = ["grind", 0];
        } else if (phase === "grind") {
          craft.pin = spot;
          craft.task = ["grind", (since / 1.7) % 1, spot.crank];
          spot.speed = 1;
          spot.spray();
          sound.play("grind");
          if (since < 3.8) return;
          hero.me.hold("sharp");
          ring(...spot.edge, 420);
          light(...spot.edge, 90000, "#dbe9ff");
          sound.play("level");
          next("cut");
          skills.forEach(([i, gem]) => kit.dummy(i, gem));
        } else if (!kit.standing()) {
          count += dt;
          if (count < 1.4) return;
          trophy();
          finish();
        } else craft.goal = kit.standing();
      }
    },

    /* Small thieves carry the souls; what they lose wakes the sword */
    demetio: {
      start() {
        waiting = [...skills];
        summon();
        next("hunt");
      },
      run(dt) {
        if (phase === "hunt") {
          const foe = kit.standing();
          things.forEach(o => {
            if (o.gone) return;
            // It leaves the body, hovers, and goes into the blade in its turn
            o.age += dt;
            const from = [o.x, o.y - 60 * size() * smooth(Math.min(1, o.age))];
            if (o.pull === undefined) {
              if (o.age > 0.6 && clock > pulled + 0.75) {
                pulled = clock; // one at a time, so every name can be read
                o.pull = 0;
              }
            } else o.pull = Math.min(1, o.pull + dt / 0.45);
            const k = smooth(o.pull || 0);
            const chest = hero.y - 56 * size();
            o.glow.position.set(
              from[0] + (hero.x - from[0]) * k + Math.sin(o.age * 4) * 5,
              -(from[1] + (chest - from[1]) * k),
              90
            );
            o.glow.material.uniforms.uPower.value =
              0.9 + 0.2 * Math.sin(clock * 9 + o.x);
            if (k < 1) return;
            drop(o);
            win(o.skill, hero.x, hero.y - 130 * size());
            burst(
              hero.x,
              chest,
              o.great ? 46 : 22,
              o.great ? GREAT : SOUL,
              260
            );
            ring(hero.x, hero.y - 30, o.great ? 460 : 240);
            if (o.great) trophy(o.great);
            hero.cast = 1;
            sound.play("orb");
          });
          craft.goal = foe;
          if (foe) return;
          if (waiting.length) {
            count += dt;
            if (count < 0.7) return;
            count = 0;
            summon();
            sound.play("boss");
          } else if (things.every(o => o.gone)) next("gate");
        } else if (phase === "gate") {
          craft.goal = [spot.x, spot.y];
          if (since < 0.7 || !near(spot.x, spot.y, 40)) return;
          next("raise");
          craft.pin = spot;
          craft.task = ["raise", 0];
          sound.play("fuse");
        } else {
          craft.pin = spot;
          craft.task[1] = Math.min(1, since / 3.8);
          const tip = [spot.x, spot.y - 150 * size()];
          if (since > 1.6 && !count) {
            count = 1;
            hero.me.hold("awake");
            ring(...tip, 1000);
            ring(hero.x, hero.y, 620);
            burst(...tip, 70, SOUL, 480);
            light(...tip, 200000, "#9fd0ff");
            sound.play("nova");
          }
          if (since > 4) finish();
        }
      }
    }
  };
  const finish = () => {
    next("");
    step = null;
    craft.active = false;
    things = [];
    kit.done();
  };
  // What the hero carries when a room is entered
  const HOLDS = {uet: "raw", demetio: "sharp"};
  // And when it is done
  const TAKES = {hust: "mac", agilead: "raw", uet: "sharp", demetio: "awake"};

  return Object.assign(craft, {
    knows: kind => Boolean(STEPS[kind]),
    prepare(kind, own_, isDone) {
      things.forEach(o => o.gone || drop(o));
      things = [];
      step = null;
      next("");
      craft.active = false;
      hero.me.hold((isDone ? TAKES : HOLDS)[kind] || kit.holds());
      if (!STEPS[kind]) return;
      if (isDone) {
        if (own_.work.spot.piece) own_.work.spot.piece = false;
        return;
      }
      work = own_.work;
      ({spot} = work);
      skills = world.gems
        .map((g, i) => [i, g])
        .filter(([, g]) => work.list.some(o => o.el === g.el));
      step = STEPS[kind];
      craft.active = true;
      step.start();
    },
    tap() {
      eager = true;
    },
    update(dt, busy) {
      clock += dt;
      idle = busy ? 0 : idle + dt;
      craft.alone = idle > 1.1;
      if (!step) return;
      since += dt;
      step.run(dt);
    },
    dispose: () => owned.forEach(o => o.dispose())
  });
}
