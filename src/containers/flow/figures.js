import * as THREE from "three";
import {createFighters} from "./fighter";
import {createImps} from "./imp";

/* Low-poly figures, y up, facing +z, about one unit = one page pixel */

export function createFigures() {
  let forgeImp = null;
  const fighters = createFighters();
  const owned = [];
  const own = o => {
    owned.push(o);
    return o;
  };
  // Soft contact shadow
  const spot = document.createElement("canvas");
  spot.width = spot.height = 64;
  const ctx = spot.getContext("2d");
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(0,0,0,.85)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = own(
    new THREE.MeshBasicMaterial({
      map: own(new THREE.CanvasTexture(spot)),
      transparent: true,
      depthWrite: false
    })
  );
  const square = own(new THREE.PlaneGeometry(1, 1));

  // The page is seen from above, so figures lean back to show their front
  const stand = (lean, shadowSize) => {
    const group = new THREE.Group();
    const tilt = new THREE.Group();
    const body = new THREE.Group();
    tilt.rotation.x = lean;
    tilt.position.z = 14;
    tilt.add(body);
    const blob = new THREE.Mesh(square, shadow);
    blob.scale.set(shadowSize, shadowSize * 0.7, 1);
    blob.position.set(6, -4, 4);
    blob.renderOrder = 4;
    group.add(blob, tilt);
    return {group, body, tilt};
  };
  return {
    hero() {
      const {group, tilt} = stand(0.5, 92);
      return {group, ...fighters.hero(tilt)};
    },
    // Sheets of handwritten code
    paper(count) {
      const canvas = document.createElement("canvas");
      canvas.width = 96;
      canvas.height = 128;
      const c = canvas.getContext("2d");
      c.fillStyle = "#f3ead2";
      c.fillRect(0, 0, 96, 128);
      c.strokeStyle = "#27366b";
      c.lineWidth = 2.4;
      [0, 1, 2, 2, 1, 2, 1, 0].forEach((indent, row) => {
        const from = 10 + indent * 9;
        const to = from + 26 + ((row * 17) % 30);
        c.beginPath();
        for (let x = from; x < to; x++)
          c.lineTo(x, 16 + row * 13 + Math.sin(x * 1.1 + row) * 2.6);
        c.stroke();
      });
      const map = own(new THREE.CanvasTexture(canvas));
      map.colorSpace = THREE.SRGBColorSpace;
      const look = own(
        new THREE.MeshStandardMaterial({
          map,
          side: THREE.DoubleSide,
          roughness: 0.9,
          emissive: "#ffffff",
          emissiveMap: map,
          emissiveIntensity: 0.25
        })
      );
      const sheet = own(new THREE.PlaneGeometry(27, 36));
      return Array.from({length: count}, () => {
        const mesh = new THREE.Mesh(sheet, look);
        mesh.layers.enable(1);
        return mesh;
      });
    },
    // A double made of light: an after-image, or an agent in its colour
    double(color, power) {
      const {group, tilt} = stand(0.5, 60);
      return {group, ...fighters.double(tilt, color, power)};
    },
    // Sculpted when the first one is needed
    imp(elite) {
      if (!forgeImp) forgeImp = createImps(own);
      const {group, tilt} = stand(0.5, 58);
      const imp = forgeImp(elite);
      tilt.add(imp.body);
      return {group, ...imp};
    },
    dispose() {
      owned.forEach(o => o.dispose());
      fighters.owned.forEach(o => o.dispose());
    }
  };
}
