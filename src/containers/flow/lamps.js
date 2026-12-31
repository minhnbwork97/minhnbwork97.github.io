import * as THREE from "three";
import {STAMP} from "./picture";

/* Every light in the scene costs time in every pixel, even when it is out or
   far away. So the lamps of the scene only say where they are, what colour
   and how strong; the few that matter most on the screen get a real light.
   The number of real lights never changes, or all materials would have to be
   made again. */
const REAL = 5;
const LAMPS = 5; // a layer that no camera looks at

export function createLamps(scene) {
  const lights = Array.from({length: REAL}, () => {
    const light = new THREE.PointLight("#ffffff", 0, 0, 2);
    light.userData.real = true;
    light.layers.enable(1); // where the figures are drawn on their own
    light.layers.enable(STAMP);
    scene.add(light);
    return light;
  });
  const spot = new THREE.Vector3();
  let found = [];
  const look = o => {
    if (!o.visible) return;
    if (o.isPointLight && !o.userData.real) {
      o.layers.set(LAMPS);
      if (o.intensity > 0) found.push({lamp: o, worth: 0});
    }
    o.children.forEach(look);
  };
  return {
    update(middle, height) {
      found = [];
      look(scene);
      found.forEach(f => {
        spot.setFromMatrixPosition(f.lamp.matrixWorld);
        if (f.lamp.parent === scene) spot.copy(f.lamp.position);
        const off = Math.max(0, Math.abs(spot.y - middle) - height / 2);
        const near = Math.max(40, spot.z);
        f.worth = f.lamp.intensity / (near * near + off * off);
      });
      found.sort((a, b) => b.worth - a.worth);
      // The last ones fade as they lose their place, so nothing jumps
      const rest = found[REAL] ? found[REAL].worth : 0;
      lights.forEach((light, i) => {
        const f = found[i];
        light.intensity = 0;
        if (!f) return;
        const {lamp, worth} = f;
        light.position.setFromMatrixPosition(lamp.matrixWorld);
        if (lamp.parent === scene) light.position.copy(lamp.position);
        light.color.copy(lamp.color);
        light.intensity =
          lamp.intensity * Math.min(1, (worth - rest) / (worth * 0.3));
      });
    },
    dispose() {
      lights.forEach(light => light.dispose());
    }
  };
}
