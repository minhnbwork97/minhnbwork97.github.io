import * as THREE from "three";
import {flameFragment, glowFragment, worldVertex} from "./shaders";
import {forgeSword, TIP} from "./weapon";

/* The sword of Act II: it has a mind of its own and goes where its owner
   looks. Later there are four of them. Positions are page pixels (y down), z
   towards the reader.
     blade.quarry  what it goes for: {x, y, z}, or null
     blade.home    where it hovers: {x, y, z, turn}
   Every pass through its quarry calls onHit(blade, quarry). */

const TAU = Math.PI * 2;
const MARKS = 26; // points of the light behind a blade
const LASTS = 0.3;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const smooth = n => n * n * (3 - 2 * n);
// The shortest way from one angle to another
const turn = (from, to, k) =>
  from + (((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI) * k;

// Would a name written at `p` run into the name of a sword?
export const crowded = (p, tags) =>
  tags.some(q => Math.abs(p.x - q.x) < 92 && Math.abs(p.y - q.y) < 22);

export function createBlades({parent, onHit = () => {}}) {
  const owned = [];
  const own = o => {
    owned.push(o);
    return o;
  };
  const parts = forgeSword(own).awake;
  const plane = own(new THREE.PlaneGeometry(1, 1));
  const blades = [];
  const glow = color => {
    const material = own(
      new THREE.ShaderMaterial({
        vertexShader: worldVertex,
        fragmentShader: glowFragment,
        uniforms: {
          uColor: {value: color.clone().multiplyScalar(1.6)},
          uPower: {value: 0}
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor
      })
    );
    const mesh = new THREE.Mesh(plane, material);
    mesh.layers.enable(1);
    mesh.renderOrder = 7;
    return mesh;
  };
  // The spirit in the steel burns like cold fire
  const spirit = (tint, seed) => {
    const material = own(
      new THREE.ShaderMaterial({
        vertexShader: worldVertex,
        fragmentShader: flameFragment,
        uniforms: {
          uTime: {value: 0},
          uSeed: {value: seed},
          uHot: {value: new THREE.Color()},
          uCool: {value: new THREE.Color()}
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor
      })
    );
    const mesh = new THREE.Mesh(plane, material);
    mesh.layers.enable(1);
    mesh.renderOrder = 7;
    mesh.scale.set(62, 172, 1);
    mesh.position.set(0, 22, -3);
    return mesh;
  };
  const wake = color => {
    const geometry = own(new THREE.PlaneGeometry(1, 1, 1, MARKS - 1));
    const material = own(
      new THREE.ShaderMaterial({
        uniforms: {uColor: {value: color}},
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec2 vUv;
          uniform vec3 uColor;
          void main() {
            float side = 1.0 - abs(vUv.x * 2.0 - 1.0);
            float fresh = clamp(vUv.y, 0.0, 1.0);
            vec3 c = uColor * side * fresh * fresh * 1.5
              + vec3(1.2) * smoothstep(0.55, 1.0, side) * fresh * fresh * fresh;
            gl_FragColor = vec4(c, 0.0);
          }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor
      })
    );
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.layers.enable(1);
    mesh.renderOrder = 6;
    parent.add(mesh);
    return {
      mesh,
      marks: [],
      spots: geometry.getAttribute("position"),
      uv: geometry.getAttribute("uv")
    };
  };

  const add = (name, color, at) => {
    const tint = new THREE.Color(color);
    // The runes are paler than the fire around them
    const ember = tint.clone().lerp(new THREE.Color("#ffe6c0"), 0.22);
    const group = new THREE.Group();
    const roll = new THREE.Group();
    group.add(roll);
    const looks = new Map();
    const runes = [];
    const metals = [];
    parts.forEach(([geometry, look]) => {
      if (!looks.has(look)) {
        const mine = own(look.clone());
        looks.set(look, mine);
        if (look.isMeshBasicMaterial) runes.push(mine);
        else {
          mine.emissive.copy(tint);
          mine.emissiveMap = null;
          metals.push(mine);
        }
      }
      const mesh = new THREE.Mesh(geometry, looks.get(look));
      // It turns around its middle, not around the hand
      mesh.position.y = -TIP * 0.42;
      mesh.castShadow = true;
      mesh.layers.enable(1);
      roll.add(mesh);
    });
    const aura = glow(tint);
    const ghost = glow(tint); // a larger blade of light around the steel
    const fire = spirit(tint, blades.length * 1.7 + 0.4);
    group.add(aura, ghost, fire);
    parent.add(group);
    const blade = {
      name,
      tint,
      color,
      group,
      fire,
      ...at,
      way: 0, // where the point shows: 0 up, clockwise
      spin: 0,
      power: 0,
      size: 1,
      flight: null,
      quarry: null,
      home: null,
      amount: 1,
      wake: wake(tint.clone().multiplyScalar(1.7)),
      side: 1
    };
    blade.paint = () => {
      const p = blade.power;
      runes.forEach(m => m.color.copy(ember).multiplyScalar(0.25 + p * 2.6));
      metals.forEach(m => (m.emissiveIntensity = 0.03 + p * 0.12));
      aura.material.uniforms.uPower.value = 0.06 + p * 0.2;
      aura.scale.set(64 + p * 34, 150 + p * 40, 1);
      ghost.material.uniforms.uPower.value = p * p * 0.35;
      fire.visible = p > 0.12;
      const {uHot, uCool} = fire.material.uniforms;
      uHot.value.copy(tint).multiplyScalar(p * 0.9);
      uCool.value.copy(tint).multiplyScalar(p * 0.62);
      ghost.scale.set(20 + p * 8, 128 + p * 26, 1);
    };
    blade.paint();
    blades.push(blade);
    return blade;
  };

  /* A pass: out of whatever way it was going, in a curve, straight through
     the quarry and out on the other side. */
  const start = b => {
    const q = b.quarry;
    const dx = q.x - b.x;
    const dy = q.y - b.y;
    const far = Math.hypot(dx, dy);
    b.side = -b.side;
    const way =
      Math.atan2(dx, -dy) +
      (far < 150 * b.size
        ? b.side * 1.4
        : b.side * (0.25 + 0.4 * Math.random()));
    b.flight = {
      q,
      age: 0,
      from: [b.x, b.y, b.z],
      out: b.way,
      way,
      pull: far * 0.45 + 90 * b.size,
      into: clamp(0.13 + far / 2600, 0.17, 0.34),
      past: 0.13,
      landed: false
    };
  };
  const curve = (f, b, t) => {
    // Cubic: leaves along `out`, arrives along `way`
    const u = 1 - t;
    const c1 = [
      f.from[0] + Math.sin(f.out) * f.pull,
      f.from[1] - Math.cos(f.out) * f.pull
    ];
    const c2 = [
      f.q.x - Math.sin(f.way) * f.pull,
      f.q.y + Math.cos(f.way) * f.pull
    ];
    const at = (a, p, q, d) =>
      a * u * u * u + 3 * p * u * u * t + 3 * q * u * t * t + d * t * t * t;
    return [
      at(f.from[0], c1[0], c2[0], f.q.x),
      at(f.from[1], c1[1], c2[1], f.q.y),
      f.from[2] + (f.q.z - f.from[2]) * smooth(t)
    ];
  };

  const mark = (b, dt) => {
    const {marks, spots, uv, mesh} = b.wake;
    marks.forEach(m => (m.age += dt));
    while (marks.length && marks[marks.length - 1].age > LASTS) marks.pop();
    if (b.flight) {
      // The strip starts at the hilt, so that the steel itself stays clear
      marks.unshift({x: b.x, y: b.y, z: b.z, way: b.way, age: 0});
      marks.length = Math.min(marks.length, MARKS);
    }
    mesh.visible = marks.length > 2;
    if (!mesh.visible) return;
    const wide = (6 + 7 * b.power) * b.size;
    for (let i = 0; i < MARKS; i++) {
      const m = marks[Math.min(i, marks.length - 1)];
      const fresh = Math.max(0, 1 - m.age / LASTS);
      const w = wide * (0.25 + 0.75 * fresh);
      const cx = Math.cos(m.way) * w;
      const cy = Math.sin(m.way) * w;
      spots.setXYZ(i * 2, m.x - cx, -(m.y - cy), m.z - 2);
      spots.setXYZ(i * 2 + 1, m.x + cx, -(m.y + cy), m.z - 2);
      uv.setXY(i * 2, 0, fresh);
      uv.setXY(i * 2 + 1, 1, fresh);
    }
    spots.needsUpdate = uv.needsUpdate = true;
  };

  const step = (b, dt, clock) => {
    const before = [b.x, b.y];
    if (b.pose) {
      // Held by a scene: {x, y, z, way, spin}
      const k = b.pose.now ? 1 : 1 - Math.exp(-dt * (b.pose.speed || 6));
      b.x += (b.pose.x - b.x) * k;
      b.y += (b.pose.y - b.y) * k;
      b.z += (b.pose.z - b.z) * k;
      b.way = turn(b.way, b.pose.way || 0, k);
      b.spin += (b.pose.spin || 0) * dt;
      b.flight = null;
    } else {
      if (!b.flight && b.quarry) start(b);
      const f = b.flight;
      if (f) {
        f.age += dt;
        if (f.age < f.into) {
          [b.x, b.y, b.z] = curve(f, b, f.age / f.into);
          const mx = b.x - before[0];
          const my = b.y - before[1];
          if (Math.hypot(mx, my) > 0.5) b.way = Math.atan2(mx, -my);
        } else {
          if (!f.landed) {
            f.landed = true;
            [b.x, b.y, b.z] = [f.q.x, f.q.y, f.q.z];
            b.way = f.way;
            onHit(b, f.q);
          }
          const speed =
            1500 * b.size * (1 - 0.55 * ((f.age - f.into) / f.past));
          b.x += Math.sin(f.way) * speed * dt;
          b.y -= Math.cos(f.way) * speed * dt;
          if (f.age > f.into + f.past) b.flight = null;
        }
        b.spin += dt * 16;
      } else if (b.home) {
        const k = 1 - Math.exp(-dt * 6);
        const bob = Math.sin(clock * 2.2 + b.home.turn * 3) * 5 * b.size;
        b.x += (b.home.x - b.x) * k;
        b.y += (b.home.y + bob - b.y) * k;
        b.z += (b.home.z - b.z) * k;
        b.way = turn(b.way, b.home.turn, k);
        b.spin = turn(b.spin, Math.sin(clock * 0.9 + b.home.turn) * 0.7, k);
      }
    }
    b.group.position.set(b.x, -b.y, b.z);
    b.group.rotation.z = -b.way;
    b.group.children[0].rotation.y = b.spin;
    b.group.scale.setScalar(b.size * (1 + b.power * 0.18));
    b.fire.material.uniforms.uTime.value = clock;
    mark(b, dt);
  };

  /* Where the name of each is written: over the point at rest, close to the
     blade in flight, and never two in one place. */
  const tag = dt => {
    const goals = blades.map(b => {
      const rests = b.home && !b.flight && !b.pose;
      return {
        x: b.x + (rests ? b.home.turn * 150 * b.size : 0),
        y: b.y - (rests ? 74 * b.size : 30)
      };
    });
    goals.forEach((a, i) => {
      for (const b of goals.slice(i + 1)) {
        const gap = 24 - Math.abs(a.y - b.y);
        if (gap <= 0 || Math.abs(a.x - b.x) > 96) continue;
        const up = a.y <= b.y ? 1 : -1;
        a.y -= (up * gap) / 2;
        b.y += (up * gap) / 2;
      }
    });
    const k = 1 - Math.exp(-dt * 14);
    blades.forEach((b, i) => {
      const {x, y} = goals[i];
      if (!b.tag) b.tag = {x, y};
      b.tag.x += (x - b.tag.x) * k;
      b.tag.y += (y - b.tag.y) * k;
      b.tag.z = b.z;
    });
  };

  return {
    list: blades,
    add,
    remove(b) {
      parent.remove(b.group, b.wake.mesh);
      blades.splice(blades.indexOf(b), 1);
    },
    /* A fan behind the shoulders of whoever leads them */
    gather(x, y, size, lift = 0) {
      const all = blades.length;
      blades.forEach((b, i) => {
        const n = i - (all - 1) / 2;
        b.size = size;
        b.home =
          all === 1
            ? {x: x + 46 * size, y: y - 84 * size, z: 60 + lift, turn: 0.18}
            : {
                x: x + n * 38 * size,
                y: y - (118 - Math.abs(n) * 15) * size,
                z: 26 + lift,
                turn: n * 0.3
              };
      });
    },
    update(dt, clock) {
      blades.forEach(b => step(b, dt, clock));
      tag(dt);
    },
    show(on) {
      blades.forEach(b => {
        b.group.visible = on;
        if (!on) b.wake.mesh.visible = false;
      });
    },
    dispose() {
      blades.forEach(b => parent.remove(b.group, b.wake.mesh));
      owned.forEach(o => o.dispose());
    }
  };
}
