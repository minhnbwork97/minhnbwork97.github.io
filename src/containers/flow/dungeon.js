import * as THREE from "three";
import {createBeast} from "./beast";
import {createGame, LIFT} from "./game";
import {createLamps} from "./lamps";
import {forge} from "./metalText";
import {createFigures} from "./figures";
import {createPicture, STAMP} from "./picture";
import {strideOf} from "./fighter";
import {createScenes} from "./scenes";
import {shapeOf} from "./sculptor";
import {createWorks} from "./works";
import {
  emberFragment,
  emberVertex,
  flameFragment,
  fogFragment,
  fogVertex,
  globeFragment,
  glowFragment,
  novaFragment,
  quadVertex,
  stoneFragment,
  voidFragment,
  voidVertex,
  veinFragment,
  worldVertex
} from "./shaders";

const TAU = Math.PI * 2;
const TILE = 1150; // page pixels covered by one tile of stone
const VEIN = 120;
const OVERSCAN = 0.12; // extra canvas above and below the screen, hides scroll lag
const GEMS = ["#e0261b", "#1fae4b", "#2a63ff", "#a42be0", "#f0a21c"];
const LINKS = 20; // of chain, in one piece
const TORCHES = 4; // lights in use at once; they move to the nearest torches
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

/* Reads the page and returns the path of the soulfire in page pixels.
   data-under       run along the bottom of a heading (="left": from the left)
   data-gem         pass through a gem socket
   data-via="left"  run down that side of a text ("right" too)
   data-start, data-end */
function route(root, width) {
  const origin = root.getBoundingClientRect();
  const rectOf = el => {
    const r = el.getBoundingClientRect();
    const x = r.left - origin.left;
    const y = r.top - origin.top;
    return {
      el,
      x,
      y,
      w: r.width,
      h: r.height,
      cx: x + r.width / 2,
      cy: y + r.height / 2
    };
  };
  const points = [];
  const gems = [];
  const lastX = () =>
    points.length ? points[points.length - 1][0] : width / 2;
  const nearRight = (l, r) => Math.abs(lastX() - r) < Math.abs(lastX() - l);
  const stops = [
    ...root.querySelectorAll(
      "[data-start],[data-under],[data-gem],[data-via],[data-end]"
    )
  ].map(rectOf);
  for (let i = 0; i < stops.length; i++) {
    const r = stops[i];
    const data = r.el.dataset;
    if (data.start !== undefined || data.end !== undefined) {
      if (data.end !== undefined) points.push([r.cx, r.y - 90]);
      points.push([r.cx, r.cy]);
    } else if (data.under !== undefined) {
      // Between the title and the text, and down beside the text
      const who = r.el.parentElement.querySelector(".who");
      const y = Math.min(r.y + r.h + 8, who ? rectOf(who).y - 16 : 1e9);
      const facts = r.el.parentElement.querySelector(".facts");
      const text = facts ? rectOf(facts) : r;
      const left = clamp(Math.min(r.x, text.x - 34), 13, r.cx);
      const xs = [left, r.cx, 2 * r.cx - left];
      if (data.under !== "left" && nearRight(r.x, r.x + r.w)) xs.reverse();
      xs.forEach(x => points.push([x, y]));
    } else if (data.via) {
      const side = data.via === "left" ? r.x - 44 : r.x + r.w + 44;
      const x = clamp(side, 13, width - 13);
      const until = r.el.querySelector("[data-gem]") ? 0.45 : 0.9;
      points.push([x, r.y + r.h * 0.1], [x, r.y + r.h * until]);
    } else {
      // Sockets side by side are one linked row, entered from the nearer end
      const row = [r];
      while (
        stops[i + 1] &&
        stops[i + 1].el.dataset.gem !== undefined &&
        stops[i + 1].el.closest(".at") === r.el.closest(".at") &&
        Math.abs(stops[i + 1].cy - r.cy) < r.h / 2
      ) {
        row.push(stops[++i]);
      }
      if (nearRight(r.cx, row[row.length - 1].cx)) row.reverse();
      row.forEach(g => {
        points.push([g.cx, g.cy]);
        gems.push(g);
      });
    }
  }
  return {points, gems, origin, rectOf};
}

const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor
};

function bakeStone(renderer) {
  const camera = new THREE.Camera();
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    vertexShader: quadVertex,
    fragmentShader: stoneFragment,
    uniforms: {mode: {value: 0}}
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(quad);
  const targets = [0, 1].map(mode => {
    const target = new THREE.WebGLRenderTarget(2048, 2048, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
      depthBuffer: false
    });
    material.uniforms.mode.value = mode;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    return target;
  });
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  material.dispose();
  return targets;
}

/* A dark room with one warm and one cold opening, for reflections in metal */
function bakeRoom(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color("#050404");
  const panel = (color, power, position, size) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(power),
        side: THREE.DoubleSide
      })
    );
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel("#ffb469", 9, [-4, 5, 4], [5, 2.5]);
  panel("#ff8a3c", 4, [6, 1, 3], [1.5, 5]);
  panel("#5b7fae", 2.2, [2, -6, 4], [7, 2]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.02);
  pmrem.dispose();
  room.traverse(o => {
    if (o.geometry) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  return target;
}

export function createDungeon({root, canvas, still, onLit}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true, // the game also draws its figures alone, over the text
    powerPreference: "high-performance"
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // Asking for errors makes the page wait for the graphics card
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  // On a phone the lantern stands still and its shadows are hardly seen
  renderer.shadowMap.enabled = window.innerWidth >= 760;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const darkness = new THREE.Color("#040303");
  scene.background = darkness;
  const room = bakeRoom(renderer);
  scene.environment = room.texture;
  scene.environmentIntensity = 0.55;
  const [relief, paint] = bakeStone(renderer);
  const camera = new THREE.PerspectiveCamera(32, 1, 10, 6000);
  const picture = createPicture(renderer, scene, camera);

  const time = {value: 0};
  const stone = new THREE.MeshStandardMaterial({
    map: paint.texture,
    normalMap: relief.texture,
    normalScale: new THREE.Vector2(1.5, 1.5),
    envMapIntensity: 0.03
  });
  // The wall ends at uBreak in blocks; uRadius is how far the hole has spread
  const wound = {
    uBreak: {value: 1e6},
    uCentre: {value: new THREE.Vector2()},
    uRadius: {value: 0}
  };
  // Roughness sits in the colour's alpha; large stains break up the tiling
  stone.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, wound);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPage;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPage = (modelMatrix * vec4(position, 1.0)).xy;"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec2 vPage;
         uniform float uBreak, uRadius;
         uniform vec2 uCentre;
         float chip(vec2 p) {
           return fract(sin(dot(floor(p), vec2(41.7, 289.3))) * 43758.5453) - 0.5;
         }`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         float seam = 1.0 - smoothstep(0.12, 0.42, texture2D(normalMap, vMapUv).a);
         float opened = step(1.0, uRadius);
         totalEmissiveRadiance += vec3(0.12, 0.5, 1.7) * opened *
           (seam * exp(hole / 170.0) * 2.4 + exp(hole / 7.0) * 2.0);`
      )
      .replace(
        "#include <map_fragment>",
        `float jag = chip(vec2(vPage.x / 92.0, 1.0)) * 190.0 +
           chip(vec2(vPage.x / 37.0, 4.0)) * 60.0;
         float ragged = chip(vPage / 74.0) * 130.0 + chip(vPage / 23.0) * 34.0;
         float hole = min(-vPage.y - uBreak + jag,
           uRadius - length(vPage - uCentre) + ragged);
         if (hole > 0.0) discard;
         vec4 stoneTexel = texture2D(map, vMapUv);
         float stain = texture2D(map, vMapUv * 0.137 + 0.31).a;
         float stain2 = texture2D(map, vMapUv.yx * 0.071 + 0.7).a;
         diffuseColor.rgb *= stoneTexel.rgb * smoothstep(0.55, 0.95, stain * 0.55 + stain2 * 0.55) * 1.7;`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = clamp(stoneTexel.a, 0.3, 1.0);"
      );
  };
  // Pieces of the wall that keep floating, and the crystals of the second act
  const rubble = new THREE.MeshStandardMaterial({
    map: paint.texture,
    normalMap: relief.texture,
    color: new THREE.Color(2.6, 2.4, 2.2),
    roughness: 0.9,
    envMapIntensity: 0.25
  });
  // Freshly cut, for what is built in front of the old wall
  const cut = new THREE.MeshStandardMaterial({
    map: paint.texture,
    color: new THREE.Color(2.5, 2.2, 1.85),
    normalMap: relief.texture,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.85,
    envMapIntensity: 0.15
  });
  const crystal = new THREE.MeshPhysicalMaterial({
    color: "#5f86c8",
    emissive: "#1c62ff",
    emissiveIntensity: 0.07,
    roughness: 0.08,
    clearcoat: 1,
    flatShading: true,
    envMapIntensity: 2.2
  });
  const iron = new THREE.MeshStandardMaterial({
    color: "#5a5048",
    metalness: 0.95,
    roughness: 0.46,
    normalMap: relief.texture,
    normalScale: new THREE.Vector2(0.35, 0.35)
  });
  const brass = new THREE.MeshStandardMaterial({
    color: "#a77a3c",
    metalness: 1,
    roughness: 0.34
  });

  // Lights
  scene.add(new THREE.HemisphereLight("#46546c", "#0c0805", 0.3));
  const moon = new THREE.DirectionalLight("#7f9cc9", 0.34);
  moon.position.set(-0.7, 1, 0.55);
  scene.add(moon);
  const lantern = new THREE.SpotLight("#ffb068", 0, 0, 0.85, 1, 2);
  lantern.castShadow = true;
  lantern.shadow.mapSize.set(1024, 1024);
  lantern.shadow.camera.near = 40;
  lantern.shadow.camera.far = 1200;
  lantern.shadow.normalBias = 1.5;
  scene.add(lantern, lantern.target);
  const soul = new THREE.PointLight("#4aa8ff", 0, 0, 2);
  const burst = new THREE.PointLight("#ff7a2a", 0, 0, 2);
  scene.add(soul, burst);
  const ember = new THREE.PointLight("#ff5a24", 0, 0, 2);
  scene.add(ember);
  const torchLights = Array.from({length: TORCHES}, () => {
    const light = new THREE.PointLight("#ff8b3a", 0, 0, 2);
    scene.add(light);
    return light;
  });

  // All the lamps above, and those that others hang up, share a few real lights
  const lamps = createLamps(scene);

  // Things that follow the screen
  const plane = new THREE.PlaneGeometry(1, 1);
  const shaderMesh = (fragmentShader, uniforms) =>
    new THREE.Mesh(
      plane,
      new THREE.ShaderMaterial({
        vertexShader: worldVertex,
        fragmentShader,
        uniforms: {uTime: time, ...uniforms},
        ...additive
      })
    );
  const mist = new THREE.PlaneGeometry(1, 1, 96, 64);
  const fog = shaderMesh(fogFragment, {});
  fog.geometry = mist;
  fog.material.vertexShader = fogVertex;
  fog.position.z = 55;
  fog.renderOrder = 5;
  const glow = shaderMesh(glowFragment, {
    uColor: {value: new THREE.Color(0.25, 0.75, 1.8)},
    uPower: {value: 0.55}
  });
  glow.scale.set(190, 190, 1);
  const wisp = shaderMesh(flameFragment, {
    uSeed: {value: 3},
    uHot: {value: new THREE.Color(0.7, 1.4, 2.2)},
    uCool: {value: new THREE.Color(0.04, 0.3, 1.2)}
  });
  wisp.scale.set(64, 104, 1);
  const nova = shaderMesh(novaFragment, {
    uAge: {value: 1},
    uCold: {value: 0}
  });
  nova.scale.set(760, 760, 1);
  nova.visible = false;
  [glow, wisp, nova].forEach(m => {
    m.renderOrder = 6;
  });
  const emberCount = window.innerWidth < 760 ? 70 : 190;
  const emberGeometry = new THREE.BufferGeometry();
  emberGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(emberCount * 3), 3)
  );
  emberGeometry.setAttribute(
    "seed",
    new THREE.BufferAttribute(
      Float32Array.from({length: emberCount * 4}, Math.random),
      4
    )
  );
  const embers = new THREE.Points(
    emberGeometry,
    new THREE.ShaderMaterial({
      vertexShader: emberVertex,
      fragmentShader: emberFragment,
      uniforms: {
        uTime: time,
        uTop: {value: 0},
        uHeight: {value: 1},
        uWidth: {value: 1},
        uScale: {value: 1},
        uCold: {value: 0}
      },
      ...additive
    })
  );
  embers.frustumCulled = false;
  embers.renderOrder = 7;
  scene.add(fog, glow, wisp, nova, embers);
  const sky = new THREE.PlaneGeometry(1, 1, 90, 220);
  const deep = new THREE.Mesh(
    sky,
    new THREE.ShaderMaterial({
      vertexShader: voidVertex,
      fragmentShader: voidFragment,
      uniforms: {
        uTime: time,
        uView: {value: 0},
        uLight: {value: new THREE.Vector2()}
      }
    })
  );
  deep.renderOrder = -1;
  scene.add(deep);

  // Things built from the page
  let built = new THREE.Group();
  scene.add(built);
  let owned = []; // geometries, materials and textures of the current build
  const own = thing => {
    owned.push(thing);
    return thing;
  };
  let width = 1;
  let height = 1;
  let tall = 1;
  let quality = 1;
  let curve = null;
  let pathLength = 1;
  let depthAt = [];
  let gems = [];
  let works = []; // see works.js
  let torches = [];
  let chains = [];
  let letters = []; // titles that are not metal yet
  let game = null;
  let overlay = null;
  // What the game needs to know about the page, in page pixels
  const world = {
    width: 1,
    height: 1,
    gems: [],
    rooms: [],
    lairs: {}, // where the monster stands: {x, y, size} of a room
    breakY: 1e6
  };
  const view = {
    width: () => width,
    height: 1,
    eye: () => camera.position.z
  };
  let head = still ? 1 : 0;
  let vein = null;
  let open = still ? 1 : 0; // how far the wall has come down
  let shards = null;
  let spires = null;

  const add = (geometry, material, x, y, z, parent = built) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  // Stone boxes take their texture from their place on the page
  const masonry = (x, y, z, w, h, d, look = stone) => {
    const geometry = own(new THREE.BoxGeometry(w, h, d));
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      const px = x + position.getX(i);
      const py = y + position.getY(i);
      const pz = position.getZ(i);
      if (Math.abs(normal.getX(i)) > 0.5) uv.setXY(i, pz / TILE, py / TILE);
      else if (Math.abs(normal.getY(i)) > 0.5)
        uv.setXY(i, px / TILE, pz / TILE);
      else uv.setXY(i, px / TILE + 0.43, py / TILE + 0.21);
    }
    return add(geometry, look, x, y, z);
  };

  const buildArchitecture = (pageHeight, headings) => {
    const wall = add(
      own(new THREE.PlaneGeometry(width * 1.3, pageHeight + 1600)),
      stone,
      width / 2,
      -pageHeight / 2,
      0
    );
    const uv = wall.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(
        i,
        (uv.getX(i) * width * 1.3) / TILE,
        (uv.getY(i) * (pageHeight + 1600)) / TILE
      );
    }
    if (width < 900) return;
    const side = width * 0.028;
    [side * 0.2, width - side * 0.2].forEach(x => {
      masonry(x, -pageHeight / 2, 34, side * 1.7, pageHeight + 1200, 68);
      headings
        .filter(r => r.y < world.breakY)
        .forEach(r => {
          masonry(x, -(r.y + r.h + 60), 46, side * 2.5, 34, 108);
          masonry(x, -(r.y + r.h + 92), 42, side * 2.1, 26, 92);
        });
    });
    // A chain hangs beside each pillar, in lengths that are drawn when near
    const link = own(new THREE.TorusGeometry(11, 3.1, 7, 14));
    link.scale(0.72, 1.25, 1);
    const count = Math.floor((world.breakY - 60) / 23);
    const o = new THREE.Object3D();
    [side * 1.5, width - side * 1.5].forEach(x => {
      for (let from = 0; from < count; from += LINKS) {
        const some = Math.min(LINKS, count - from);
        const chain = own(new THREE.InstancedMesh(link, iron, some));
        for (let n = 0; n < some; n++) {
          const i = from + n;
          o.position.set(x + Math.sin(i * 0.05) * 2, 120 - i * 23, 24);
          o.rotation.set(0, (i % 2 ? 1.45 : 0.1) + Math.sin(i) * 0.12, 0);
          o.updateMatrix();
          chain.setMatrixAt(n, o.matrix);
        }
        chain.castShadow = true;
        chain.frustumCulled = false;
        chain.userData.y = (from + some / 2) * 23 - 120;
        chains.push(chain);
        built.add(chain);
      }
    });
  };

  const buildTorch = ({cx, cy}, i) => {
    const y = -cy;
    if (cy > world.breakY) {
      // Past the wall the light comes from floating crystals
      const shape = own(new THREE.OctahedronGeometry(17));
      shape.scale(1, 2.5, 1);
      const mesh = add(shape, crystal, cx, y + 20, 60);
      mesh.rotation.set(0.2, i, 0.12);
      const halo = shaderMesh(glowFragment, {
        uColor: {value: new THREE.Color(0.2, 0.7, 2.2)},
        uPower: {value: 0.8}
      });
      own(halo.material);
      halo.scale.set(230, 260, 1);
      halo.position.set(cx, y + 20, 80);
      halo.renderOrder = 6;
      built.add(halo);
      torches.push({x: cx, y: y + 20, seed: i * 3.7, cold: true, mesh});
      return;
    }
    const cup = own(
      new THREE.LatheGeometry(
        [
          [4, -34],
          [9, -28],
          [7, -20],
          [19, 2],
          [24, 6],
          [22, 10],
          [15, 6]
        ].map(p => new THREE.Vector2(...p)),
        20
      )
    );
    add(cup, iron, cx, y, 56).rotation.x = 0.28;
    const arm = own(new THREE.CylinderGeometry(4.5, 5.5, 62, 10));
    add(arm, iron, cx, y - 28, 30).rotation.x = 1.15;
    add(
      own(new THREE.CylinderGeometry(17, 20, 9, 6)),
      iron,
      cx,
      y - 40,
      5
    ).rotation.x = Math.PI / 2;
    const flame = shaderMesh(flameFragment, {
      uSeed: {value: i * 0.37 + 0.1},
      uHot: {value: new THREE.Color(2.1, 1.25, 0.45)},
      uCool: {value: new THREE.Color(1.5, 0.3, 0.03)}
    });
    own(flame.material);
    flame.scale.set(92, 150, 1);
    flame.position.set(cx, y + 66, 66);
    flame.renderOrder = 6;
    built.add(flame);
    torches.push({x: cx, y: y + 42, seed: i * 3.7});
  };

  // A gem in a socket, for the skills that have no shape of their own
  const buildSocket = (g, i) => {
    const r = g.w / 2;
    const color = new THREE.Color(GEMS[i % GEMS.length]);
    add(
      own(new THREE.CylinderGeometry(r * 0.95, r * 1.05, 8, 40)),
      iron,
      g.cx,
      -g.cy,
      4
    ).rotation.x = Math.PI / 2;
    add(
      own(new THREE.TorusGeometry(r * 0.86, r * 0.17, 14, 44)),
      brass,
      g.cx,
      -g.cy,
      9
    );
    const claw = own(new THREE.ConeGeometry(r * 0.13, r * 0.52, 5));
    for (let n = 0; n < 4; n++) {
      const a = Math.PI / 4 + (n * Math.PI) / 2;
      add(
        claw,
        brass,
        g.cx + Math.cos(a) * r * 0.72,
        -g.cy + Math.sin(a) * r * 0.72,
        17
      ).rotation.z = a + Math.PI / 2;
    }
    const shape = own(new THREE.IcosahedronGeometry(r * 0.66, i % 2));
    const material = own(
      new THREE.MeshPhysicalMaterial({
        color: color.clone().multiplyScalar(0.6),
        emissive: color,
        emissiveIntensity: 0.05,
        roughness: 0.06,
        clearcoat: 1,
        flatShading: true,
        envMapIntensity: 2.4
      })
    );
    const mesh = add(shape, material, g.cx, -g.cy, 14);
    mesh.scale.z = 0.75;
    const halo = shaderMesh(glowFragment, {
      uColor: {value: color},
      uPower: {value: 0}
    });
    own(halo.material);
    halo.scale.set(r * 6, r * 6, 1);
    halo.position.set(g.cx, -g.cy, 36);
    halo.renderOrder = 6;
    built.add(halo);
    return t => {
      const {light, kick} = gems[i];
      const pulse = 0.85 + 0.15 * Math.sin(t * 2 + i * 1.7);
      material.emissiveIntensity = 0.04 + light * 0.75 * pulse + kick * 1.6;
      halo.material.uniforms.uPower.value = light * 0.38 * pulse + kick * 0.9;
      mesh.rotation.z = t * 0.25 + i;
      mesh.rotation.x = Math.sin(t * 0.6 + i) * 0.3 + kick * 3;
    };
  };

  // The sides of the second act, and what is left of the wall
  const buildBeyond = (pageHeight, title) => {
    const top = world.breakY;
    const depth = pageHeight - top;
    deep.scale.set(width * 1.4, depth + 1500, 1);
    deep.position.set(width / 2, -(top + depth / 2 + 250), -70);
    const o = new THREE.Object3D();
    const narrow = width < 900;
    const spire = own(new THREE.OctahedronGeometry(1));
    const rows = Math.floor(depth / 150);
    spires = own(new THREE.InstancedMesh(spire, crystal, rows * 2));
    for (let i = 0; i < rows * 2; i++) {
      const left = i % 2;
      const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const size = (narrow ? 9 : 20) + r * (narrow ? 10 : 34);
      const inset = r * width * 0.022;
      o.position.set(
        left ? inset : width - inset,
        -(top + 330 + Math.floor(i / 2) * 150 + r * 90),
        r * 40
      );
      o.rotation.set(0.3 * r, r * 6, (left ? -1 : 1) * (0.15 + r * 0.5));
      o.scale.set(size, size * (2.2 + r * 1.6), size);
      o.updateMatrix();
      spires.setMatrixAt(i, o.matrix);
    }
    spires.frustumCulled = false;
    built.add(spires);

    const count = narrow ? 46 : 110;
    // The stones come to rest above the title
    const deepest = Math.min(760, title - top - 70);
    const block = own(new THREE.BoxGeometry(1, 0.72, 0.5));
    // A stone shows a small piece of the wall texture
    const cut = block.getAttribute("uv");
    for (let i = 0; i < cut.count; i++)
      cut.setXY(i, 0.31 + cut.getX(i) * 0.09, 0.05 + cut.getY(i) * 0.08);
    shards = own(new THREE.InstancedMesh(block, rubble, count));
    shards.frustumCulled = false;
    shards.castShadow = true;
    shards.userData.parts = Array.from({length: count}, () => {
      const fall = Math.pow(Math.random(), 1.7);
      const side = Math.random() < 0.5 ? -1 : 1;
      return {
        from: [
          width / 2 + (Math.random() - 0.5) * width * 0.8,
          -(top + (Math.random() - 0.5) * 420)
        ],
        to: [
          width / 2 +
            side *
              width *
              (0.13 + 0.38 * Math.sqrt(Math.random())) *
              (0.75 + fall * 0.35),
          -(top + 20 + fall * deepest)
        ],
        z: -46 + Math.random() * 40,
        size:
          (narrow ? 13 : 20) + Math.pow(Math.random(), 3) * (narrow ? 40 : 95),
        turn: [Math.random() * 6, Math.random() * 6, Math.random() * 6],
        lag: Math.random() * 0.35,
        jump: 120 + Math.random() * 380
      };
    });
    built.add(shards);
  };
  const moveShards = t => {
    const o = new THREE.Object3D();
    shards.visible = open > 0;
    shards.userData.parts.forEach((s, i) => {
      const p = clamp((open - s.lag) / (1 - s.lag), 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      o.position.set(
        s.from[0] + (s.to[0] - s.from[0]) * e,
        s.from[1] + (s.to[1] - s.from[1]) * e + Math.sin(t * 0.5 + i) * 7 * p,
        s.z + Math.sin(Math.PI * e) * s.jump
      );
      o.rotation.set(
        s.turn[0] + t * 0.09 + (1 - e) * 7,
        s.turn[1] + t * 0.07 + (1 - e) * 5,
        s.turn[2]
      );
      o.scale.setScalar(s.size * Math.min(1, p * 8));
      o.updateMatrix();
      shards.setMatrixAt(i, o.matrix);
    });
    shards.instanceMatrix.needsUpdate = true;
  };

  const buildSkills = path => {
    gems = path.gems.map((r, i) => ({
      el: r.el,
      show: r.el.dataset.gem ? null : buildSocket(r, i),
      box: path.rectOf(r.el.parentElement),
      x: r.cx,
      y: r.cy,
      w: r.w,
      h: r.h,
      on: false,
      light: 0,
      grow: 0,
      speed: 0,
      kick: 0,
      age: 1e6,
      at: 0,
      near: Infinity
    }));
    const builders = createWorks({
      own,
      add,
      shaderMesh,
      iron,
      brass,
      cut,
      unit: world.unit
    });
    works = [...new Set(gems.map(g => g.el.closest("ul")))]
      .filter(ul => ul.dataset.work)
      .map(ul => {
        const list = [...ul.querySelectorAll("[data-gem]")].map(el =>
          gems.find(g => g.el === el)
        );
        const all = path.rectOf(ul);
        return {
          y: -all.cy,
          kind: ul.closest("[data-room]").dataset.room,
          list,
          ...builders[ul.dataset.work](list, {
            root: built,
            all,
            wide: world.wide,
            stand: path.rectOf(ul.querySelector("[data-stand]"))
          })
        };
      });
  };

  // The story outside the forge, see scenes.js
  const buildScenes = path => {
    const scenes = createScenes({
      seen: ({x, y, z}) => {
        const k = view.eye() / (view.eye() - z);
        const middle = window.scrollY + height / 2;
        return {
          x: width / 2 + (x - width / 2) * k,
          y: middle + (y - middle) * k
        };
      },
      root: built,
      own,
      unit: world.unit,
      beast: () => (beastReady ? beast : null)
    });
    const all = selector =>
      [...root.querySelectorAll(selector)].map(path.rectOf);
    const roomOf = r => r.el.closest("[data-room]").dataset.room;
    world.lairs = {};
    all("[data-lair]").forEach(r => {
      const at = {
        x: r.cx,
        y: r.y + r.h * 0.64,
        size: Math.min(r.w / 270, (r.h * 0.64) / 245)
      };
      world.lairs[roomOf(r)] = at;
      works.push(scenes.lair(roomOf(r), at, r.el));
    });
    all("[data-shrine]").forEach(r => works.push(scenes.shrine(r)));
    const names = all("[data-sword]");
    world.blades = names.map(r => ({x: r.cx, y: r.y + r.h * 0.5}));
    if (names.length) works.push(scenes.names(names));
  };

  const buildVein = points => {
    curve = new THREE.CatmullRomCurve3(
      points.map(([x, y]) => new THREE.Vector3(x, -y, 0)),
      false,
      "centripetal"
    );
    curve.arcLengthDivisions = points.length * 40;
    pathLength = curve.getLength();
    const steps = Math.ceil(pathLength / 14);
    const position = [];
    const uv = [];
    const index = [];
    for (let i = 0; i <= steps; i++) {
      const p = curve.getPointAt(i / steps);
      const t = curve.getTangentAt(i / steps);
      const along = (i / steps) * pathLength;
      [-0.5, 0.5].forEach(s => {
        position.push(p.x - t.y * VEIN * s, p.y + t.x * VEIN * s, 0);
        uv.push(along, s + 0.5);
      });
      if (i < steps) {
        const a = i * 2;
        index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geometry = own(new THREE.BufferGeometry());
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(position, 3)
    );
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    vein = new THREE.Mesh(
      geometry,
      own(
        new THREE.ShaderMaterial({
          vertexShader: worldVertex,
          fragmentShader: veinFragment,
          uniforms: {
            uTime: time,
            uHead: {value: 0},
            uWidth: {value: VEIN},
            uBreak: wound.uBreak
          },
          side: THREE.DoubleSide,
          ...additive
        })
      )
    );
    vein.position.z = 1.5;
    vein.renderOrder = 1;
    vein.frustumCulled = false;
    built.add(vein);
  };

  const setSize = () => {
    // A phone has few pixels to draw, but the letters need all of them
    const [most, least] = width < 760 ? [2, 1] : [1.5, 0.5];
    const ratio = Math.max(
      least,
      Math.min(window.devicePixelRatio, most) * quality
    );
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, tall, false);
    picture.setSize(canvas.width, canvas.height);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${tall}px`;
    embers.material.uniforms.uScale.value = ratio;
  };

  const clear = () => {
    scene.remove(built);
    owned.forEach(o => o.dispose());
    owned = [];
    built = new THREE.Group();
    scene.add(built);
    torches = [];
    chains = [];
  };

  /* Turns the nearest title that is still plain into metal, if it is not
     further away than `reach` */
  const forgeNext = reach => {
    const middle = window.scrollY + height / 2;
    const [next] = letters.sort(
      (a, b) => Math.abs(a.y - middle) - Math.abs(b.y - middle)
    );
    if (!next || Math.abs(next.y - middle) > reach) return false;
    letters.shift();
    const cold = next.y > world.breakY;
    const text = forge(
      next.el,
      root.getBoundingClientRect(),
      Math.min(1.5, window.devicePixelRatio),
      cold ? [226, 240, 255] : [255, 214, 128]
    );
    const material = own(
      new THREE.MeshStandardMaterial({
        map: own(text.map),
        emissive: "#ffffff",
        emissiveMap: text.map,
        emissiveIntensity: cold ? 0.62 : 0.36,
        normalMap: own(text.normalMap),
        metalness: 0.72,
        roughness: 0.33,
        transparent: true,
        envMapIntensity: 2.1
      })
    );
    const mesh = add(
      plane,
      material,
      text.left + text.width / 2,
      -(text.top + text.height / 2),
      5
    );
    mesh.scale.set(text.width, text.height, 1);
    mesh.castShadow = false;
    mesh.renderOrder = 3;
    // Darkness underneath, a little lower: the shadow on the stone
    const shade = add(
      plane,
      own(
        new THREE.MeshBasicMaterial({
          map: own(text.shade),
          color: "#000",
          transparent: true,
          opacity: cold ? 0.7 : 0.9
        })
      ),
      mesh.position.x + text.fontSize * 0.03,
      mesh.position.y - text.fontSize * 0.055,
      3
    );
    shade.scale.copy(mesh.scale);
    shade.castShadow = false;
    shade.receiveShadow = false;
    shade.renderOrder = 2;
    return true;
  };

  const build = () => {
    clear();
    width = root.clientWidth;
    height = window.innerHeight;
    // The figures are drawn on the same sheet as the text, see site.scss
    world.wide = window.matchMedia("(min-aspect-ratio: 1/1)").matches;
    const sheet = parseFloat(
      window.getComputedStyle(root.querySelector(".grid")).fontSize
    );
    world.unit = world.wide ? (sheet / 21) * 1.25 : (sheet / 18) * 1.05;
    tall = Math.round(height * (1 + OVERSCAN * 2));
    setSize();
    // One unit is one CSS pixel at the depth of the wall
    camera.aspect = width / tall;
    camera.position.set(
      width / 2,
      0,
      tall / 2 / Math.tan((camera.fov * Math.PI) / 360)
    );
    camera.updateProjectionMatrix();
    fog.scale.set(width * 1.2, tall * 1.2, 1);
    embers.material.uniforms.uHeight.value = tall;
    embers.material.uniforms.uWidth.value = width;

    const path = route(root, width);
    const all = selector =>
      [...root.querySelectorAll(selector)].map(path.rectOf);
    const [rift] = all("[data-break]");
    world.breakY = rift.cy;
    wound.uBreak.value = rift.cy;
    wound.uCentre.value.set(width / 2, -rift.cy);
    buildArchitecture(root.offsetHeight, all("h2[data-forge]"));
    buildBeyond(
      root.offsetHeight,
      path.rectOf(rift.el.parentElement.querySelector(".number")).y
    );
    buildVein(path.points);
    buildSkills(path);
    buildScenes(path);
    all("[data-torch]")
      .filter(r => r.w > 0)
      .forEach(buildTorch);
    gems.forEach(g => {
      g.name = g.el.parentElement.textContent;
    });
    view.height = height;
    Object.assign(world, {
      width,
      height: root.offsetHeight,
      gems,
      rooms: all("[data-room]").map(r => {
        const title = r.el.querySelector("h2");
        const work = works.find(w => w.list && w.kind === r.el.dataset.room);
        return {
          ...r,
          kind: r.el.dataset.room,
          title: title && path.rectOf(title).cy,
          work,
          // The lowest thing that is needed while the smith works
          focus:
            work &&
            work.list &&
            (work.kind === "uet"
              ? Math.max(...work.list.map(g => g.y + g.h / 2)) + 30
              : work.spot.y + 20)
        };
      })
    });
    letters = all("[data-forge]").map(r => ({el: r.el, y: r.cy}));
    // Those in sight at once, the others one by one
    while (forgeNext(height));

    depthAt = [];
    let low = 0;
    for (let i = 0; i <= 3000; i++) {
      const p = curve.getPointAt(i / 3000);
      low = Math.max(low, -p.y);
      depthAt.push(low);
      gems.forEach(g => {
        const d = Math.hypot(p.x - g.x, p.y + g.y);
        if (d < g.near) {
          g.near = d;
          g.at = i / 3000;
        }
      });
    }
  };

  const goalFor = scroll => {
    if (still || scroll + height > root.offsetHeight - 40) return 1;
    // A part of the page is one screen: all of its skills are reached
    const goal = scroll + height * 0.94;
    let lo = 0;
    let hi = depthAt.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (depthAt[mid] <= goal) lo = mid;
      else hi = mid - 1;
    }
    return lo / (depthAt.length - 1);
  };

  const pointer = {x: 0, y: 0, tx: 0, ty: 0, seen: false};
  const onMove = e => {
    if (e.pointerType === "touch") return;
    pointer.tx = e.clientX;
    pointer.ty = e.clientY;
    if (!pointer.seen) {
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
      pointer.seen = true;
    }
  };
  let novaAge = 1;
  const onClick = e => {
    if (still || game || e.target.closest("a,button")) return;
    novaAge = 0;
    nova.position.set(e.clientX, -(e.clientY + window.scrollY), 45);
    burst.position.set(e.clientX, -(e.clientY + window.scrollY), 90);
  };
  const onOver = e => {
    const el = e.target.closest && e.target.closest("[data-skill]");
    const gem = el && gems.find(g => el.contains(g.el));
    if (gem) gem.kick = 1;
  };

  /* While nobody plays, a smith works in whatever step is in sight */
  let smith = null;
  let figures = null;
  let beast = null; // the monster of both acts
  const wake = () => {
    if (!beast) {
      beast = createBeast();
      beast.root.visible = false;
      scene.add(beast.root);
    }
    return beast;
  };
  const wakeSmith = () => {
    figures = createFigures();
    smith = {...figures.hero(), x: 0, y: 0, face: 0, step: 0};
    smith.group.visible = false;
    scene.add(smith.group);
  };
  /* Both are ready before anyone gets to them: their shapes come from the
     worker, their programs from the graphics card */
  let smithReady = false;
  let beastReady = false;
  let gone = false;
  const invite = async () => {
    await shapeOf("hero");
    if (gone) return;
    if (!smith) wakeSmith();
    await picture.prepare(smith.group, true);
    smithReady = true;
    await shapeOf("beast");
    if (gone) return;
    await picture.prepare(wake().root, true);
    beastReady = true;
  };
  const moveSmith = (t, dt, middle) => {
    const work = works.reduce(
      (best, w) =>
        Math.abs(-w.spot.y - middle) <
        (best ? Math.abs(-best.spot.y - middle) : height * 0.75)
          ? w
          : best,
      null
    );
    if (smith) smith.group.visible = Boolean(work && !game && smithReady);
    if (!work || game || !smithReady) return;
    const {unit} = world;
    const now = work.act(still ? 1.2 : t, dt);
    const fresh = smith.work !== work;
    smith.work = work;
    const dx = fresh ? 0 : now.x - smith.x;
    const dy = fresh ? 0 : now.y - smith.y;
    const far = Math.hypot(dx, dy);
    smith.x = now.x;
    smith.y = now.y;
    const d =
      ((((now.face - smith.face + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    smith.face += fresh ? d : d * (1 - Math.exp(-dt * 10));
    const pace = now.act
      ? 0
      : clamp(far / Math.max(dt, 0.001) / (190 * unit), 0, 1);
    smith.step += far / (strideOf(pace) * unit);
    if (smith.me.held !== now.hold) smith.me.hold(now.hold);
    smith.group.scale.setScalar(unit);
    smith.group.position.set(smith.x, -smith.y, work.lair ? LIFT : 0);
    smith.turning.rotation.y = smith.face;
    smith.move({
      clock: t,
      dt: Math.max(dt, 0.001),
      pace,
      step: smith.step,
      act: now.act,
      calm: true,
      dx: dx / unit,
      dz: dy / unit
    });
  };

  let litBefore = -1;
  let cold = 0; // 0 in the dungeon, 1 beyond it
  const warmth = new THREE.Color("#ff7a2a");
  const chill = new THREE.Color("#8fc0ff");
  const update = dt => {
    const t = time.value;
    if (game) game.update(dt);
    const scroll = window.scrollY;
    const top = scroll - height * OVERSCAN;
    canvas.style.transform = `translate3d(0, ${top}px, 0)`;
    const middle = -(scroll + height / 2);
    camera.position.y = middle;
    const zoom = game && game.zoom();
    if (zoom) {
      // Only a part of the picture, as large as the whole
      const [w, h] = [width / zoom.k, tall / zoom.k];
      const mid = scroll + height / 2;
      const x = clamp(
        width / 2 + (zoom.x - width / 2) * zoom.near,
        w / 2,
        width - w / 2
      );
      const y = mid + (zoom.y - mid) * zoom.near;
      const down = clamp(y - top - h / 2, 0, tall - h);
      camera.setViewOffset(width, tall, x - w / 2, down, w, h);
      zoom.at = {x, y: top + down + h / 2};
    } else if (camera.view && camera.view.enabled) camera.clearViewOffset();
    fog.position.set(width / 2, middle, 55);
    embers.material.uniforms.uTop.value = -top;

    // The wall comes down once: between the acts, or when a reader gets there
    const breaking = game
      ? game.open()
      : open > 0 || scroll + height * 0.62 > world.breakY;
    if (breaking && !still) {
      if (open === 0) {
        novaAge = 0;
        nova.position.set(width / 2, -world.breakY, 45);
        burst.position.set(width / 2, -world.breakY, 160);
      }
      open = Math.min(1, open + dt / 2.6);
    }
    wound.uRadius.value =
      open > 0 ? 2 + Math.pow(open, 1.6) * (world.height + width) * 0.5 : 0;
    if (Math.abs(middle + world.breakY) < tall * 1.6) moveShards(t);
    const past = clamp((-middle - world.breakY) / (height * 0.5) + 0.5, 0, 1);
    cold += ((open > 0 ? past : 0) - cold) * (1 - Math.exp(-dt * 5));
    embers.material.uniforms.uCold.value = cold;
    nova.material.uniforms.uCold.value = open > 0 && open < 1 ? 1 : cold;
    burst.color.copy(warmth).lerp(chill, cold);
    lantern.color.set("#ffb068").lerp(chill, cold * 0.8);
    deep.material.uniforms.uView.value = middle;
    head += (goalFor(scroll) - head) * (1 - Math.exp(-dt * 4));
    vein.material.uniforms.uHead.value = head * pathLength;
    const tip = curve.getPointAt(clamp(head, 0, 1));
    const landed = clamp((head - 0.99) / 0.01, 0, 1);
    glow.position.set(tip.x, tip.y, 40);
    wisp.position.set(tip.x, tip.y + 30 - landed * 8, 42);
    soul.position.set(tip.x, tip.y, 75);
    soul.intensity =
      20000 * (0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3));

    let lit = 0;
    gems.forEach((g, i) => {
      const on = game ? game.collected.has(i) : g.at <= head + 0.0005;
      if (on) lit++;
      if (on !== g.on) {
        g.on = on;
        g.age = on ? 0 : 1e6;
        if (on) g.kick = Math.max(g.kick, 1);
      }
      g.age += dt;
      g.light += ((on ? 1 : 0) - g.light) * (1 - Math.exp(-dt * 5));
      // A spring: what is won arrives with a little bounce
      const step = Math.min(dt, 0.03);
      g.speed += (((on ? 1 : 0) - g.grow) * 70 - g.speed * 10) * step;
      g.grow += g.speed * step;
      g.kick *= Math.exp(-dt * 2.2);
      if (g.show) g.show(t);
    });
    works.forEach(w => {
      if (Math.abs(w.y - middle) < tall) w.show(t, dt, Boolean(game));
    });
    moveSmith(t, dt, middle);
    // Fire in its chest
    ember.intensity = 0;
    if (beast && beast.root.visible) {
      const {x, y} = beast.root.position;
      const size = beast.root.scale.x;
      ember.position.set(x, y + 75 * size, 90 * size);
      ember.intensity = 17000 * size * size * (0.85 + 0.15 * Math.sin(t * 5));
    }
    if (lit !== litBefore) {
      litBefore = lit;
      onLit(lit, gems.length);
    }

    // The nearest torches get the real lights
    const near = [...torches]
      .sort((a, b) => Math.abs(a.y - middle) - Math.abs(b.y - middle))
      .slice(0, TORCHES);
    torchLights.forEach((light, i) => {
      const torch = near[i];
      if (!torch) {
        light.intensity = 0;
        return;
      }
      const fade = clamp(1.6 - Math.abs(torch.y - middle) / tall, 0, 1);
      const s = t + torch.seed;
      const flicker =
        0.82 +
        0.1 * Math.sin(s * 11) * Math.sin(s * 7.3) +
        0.08 * Math.sin(s * 23.7);
      light.position.set(
        torch.x + Math.sin(s * 9) * 3,
        torch.y + 24 + Math.sin(s * 13) * 3,
        105
      );
      light.color.set(torch.cold ? "#5aa2ff" : "#ff8b3a");
      light.intensity = 52000 * (torch.cold ? 0.9 : flicker) * fade;
      if (torch.mesh) torch.mesh.rotation.y = t * 0.5 + torch.seed;
    });

    // In the game the hero carries the lantern
    if (game) {
      pointer.tx = game.hero.x;
      pointer.ty = game.hero.y - scroll;
      pointer.seen = true;
    }
    // The visitor carries a lantern; without a mouse it stays mid-screen
    if (!pointer.seen) {
      pointer.tx = width / 2;
      pointer.ty = height * 0.42;
    }
    pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 7));
    pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 7));
    const ly = -(pointer.y + scroll);
    lantern.position.set(pointer.x - 40, ly + 120, 330);
    lantern.target.position.set(pointer.x + 10, ly, 0);
    deep.material.uniforms.uLight.value.set(pointer.x, ly);
    lantern.intensity =
      (pointer.seen ? 125000 : 80000) * (0.96 + 0.04 * Math.sin(t * 12));

    if (novaAge < 1) novaAge = Math.min(1, novaAge + dt / 0.95);
    nova.visible = novaAge < 1;
    nova.material.uniforms.uAge.value = novaAge;
    burst.intensity = 330000 * Math.pow(1 - novaAge, 2);

    // What cannot be seen is not drawn: the sky behind a whole wall, and the
    // wall where nothing is left of it
    const {breakY} = world;
    deep.visible = top + tall > breakY - 400;
    spires.visible = top + tall > breakY;
    stone.visible = open < 1 || top < breakY + 400;
    chains.forEach(c => {
      c.visible = c.userData.y > top - 500 && c.userData.y < top + tall + 500;
    });
    lamps.update(middle, height);
  };

  let frame = 0;
  let last = 0;
  let turn = 0;
  let calm = 0; // seconds since the page last moved
  let where = 0;
  let count = 0;
  let sum = 0;
  let before = 0; // time per picture when the quality was last lowered
  let settled = false;
  const watch = gap => {
    count++;
    sum += gap;
    if (count < 45) return;
    const mean = sum / count;
    count = sum = 0;
    if (settled) return;
    if (before && mean > before * 0.92) {
      // Fewer pixels were no help: the browser itself is slow, or saves power
      settled = true;
      quality = Math.min(1, quality + 0.2);
      setSize();
      return;
    }
    before = 0;
    if (mean > 20 && quality > 0.45) {
      before = mean;
      quality -= 0.2;
      setSize();
    }
  };
  const tick = now => {
    frame = requestAnimationFrame(tick);
    const gap = now - last;
    const dt = Math.min(gap / 1000, 0.05);
    last = now;
    if (!still) time.value += dt;
    // Weak graphics cards get fewer pixels instead of a stutter
    if (gap < 200) watch(gap);
    calm = where === window.scrollY ? calm + dt : 0;
    where = window.scrollY;
    // What is further down the page is made ready bit by bit
    if (++turn % 4 === 0) forgeNext(turn > 240 ? Infinity : height * 1.6);
    else if (turn % 4 === 2 && calm > 0.3 && !game) picture.tryNext();
    update(dt);
    if (game) {
      // Figures once more on their own, copied to the canvas above the text
      const ratio = renderer.getPixelRatio();
      if (overlay.width !== canvas.width || overlay.height !== canvas.height) {
        overlay.width = canvas.width;
        overlay.height = canvas.height;
        overlay.style.width = canvas.style.width;
        overlay.style.height = canvas.style.height;
      }
      overlay.style.transform = canvas.style.transform;
      scene.background = null;
      camera.layers.set(1);
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
      renderer.shadowMap.autoUpdate = false;
      renderer.render(scene, camera);
      const context = overlay.getContext("2d");
      context.clearRect(0, 0, overlay.width, overlay.height);
      context.drawImage(canvas, 0, 0);
      game.drawLabels(ratio, window.scrollY - height * OVERSCAN, dt);
      renderer.shadowMap.autoUpdate = true;
      camera.layers.set(0);
      scene.background = darkness;
    }
    picture.render();
  };

  scene.traverse(o => {
    if (o.isLight && !o.isPointLight) {
      o.layers.enable(1);
      o.layers.enable(STAMP);
    }
  });
  build();
  window.addEventListener("pointermove", onMove, {passive: true});
  root.addEventListener("click", onClick);
  root.addEventListener("pointerover", onOver);
  let size = `${root.clientWidth}x${root.offsetHeight}`;
  let waiting = 0;
  const resizer = new ResizeObserver(() => {
    const next = `${root.clientWidth}x${root.offsetHeight}`;
    if (next === size) return;
    size = next;
    clearTimeout(waiting);
    waiting = setTimeout(build, 120);
  });
  resizer.observe(root);
  update(0); // the lamps have to be sorted out before programs are made
  let inviting = 0;
  const ready = picture.begin().then(() => {
    if (gone) return;
    last = performance.now();
    tick(last);
    // Let the page settle before the next programs are made
    inviting = setTimeout(invite, 700);
  });

  const leave = () => {
    if (!game) return;
    game.dispose();
    game = null;
    overlay.getContext("2d").clearRect(0, 0, overlay.width, overlay.height);
    if (beast) beast.at = null;
  };
  return {
    ready,
    play(front, hooks) {
      leave();
      overlay = front;
      if (beast) beast.root.visible = false;
      game = createGame({
        scene,
        front,
        world,
        view,
        hooks: {...hooks, beast: wake},
        touch: window.matchMedia("(pointer: coarse)").matches
      });
      if (!still) open = game.open() ? 1 : 0;
      return game;
    },
    leave,
    dispose() {
      gone = true;
      leave();
      cancelAnimationFrame(frame);
      clearTimeout(waiting);
      clearTimeout(inviting);
      resizer.disconnect();
      window.removeEventListener("pointermove", onMove);
      root.removeEventListener("click", onClick);
      root.removeEventListener("pointerover", onOver);
      if (figures) figures.dispose();
      if (beast) beast.dispose();
      clear();
      [fog, glow, wisp, nova, embers, deep].forEach(m => m.material.dispose());
      [
        plane,
        mist,
        sky,
        emberGeometry,
        stone,
        cut,
        rubble,
        crystal,
        iron,
        brass
      ]
        .concat(relief, paint, room, lantern, lamps, picture)
        .forEach(o => o.dispose());
      renderer.dispose();
    }
  };
}

/* One liquid globe on its own small canvas. Returns a function that sets the
   level (0 to 1), with a dispose method. */
export function createGlobe(canvas, color, still) {
  const renderer = new THREE.WebGLRenderer({canvas, alpha: true});
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  const material = new THREE.ShaderMaterial({
    vertexShader: quadVertex,
    fragmentShader: globeFragment,
    uniforms: {
      uTime: {value: 0},
      uLevel: {value: 0},
      uColor: {value: new THREE.Color(...color)}
    },
    transparent: true,
    premultipliedAlpha: true
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  const scene = new THREE.Scene();
  scene.add(quad);
  const camera = new THREE.Camera();
  let level = 0;
  let frame = 0;
  const tick = now => {
    frame = requestAnimationFrame(tick);
    const u = material.uniforms;
    if (!still) u.uTime.value = now / 1000;
    u.uLevel.value += (level - u.uLevel.value) * 0.08;
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(tick);
  const set = value => {
    level = clamp(value, 0, 1);
  };
  set.dispose = () => {
    cancelAnimationFrame(frame);
    quad.geometry.dispose();
    material.dispose();
    renderer.dispose();
  };
  return set;
}
