import * as THREE from "three";
import {UnrealBloomPass} from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {OutputPass} from "three/examples/jsm/postprocessing/OutputPass.js";

export const STAMP = 6; // a layer for one thing at a time

/* The scene with a glow around all that is brighter than white. The same as
   an EffectComposer with a bloom pass, but the smoothed picture is touched
   once: the glow is added while the colours are made ready for the screen,
   not painted into all the samples of every pixel first. */
class Glow extends UnrealBloomPass {
  render(renderer, picture) {
    const quad = this._fsQuad;
    const draw = (material, input, from, target) => {
      input.value = from.texture;
      quad.material = material;
      renderer.setRenderTarget(target);
      quad.render(renderer);
      return target;
    };
    const {tDiffuse, luminosityThreshold} = this.highPassUniforms;
    luminosityThreshold.value = this.threshold;
    let last = this.renderTargetBright;
    draw(this.materialHighPassFilter, tDiffuse, picture, last);
    for (let i = 0; i < this.nMips; i++) {
      const blur = this.separableBlurMaterials[i];
      const {colorTexture, direction} = blur.uniforms;
      direction.value = UnrealBloomPass.BlurDirectionX;
      last = draw(blur, colorTexture, last, this.renderTargetsHorizontal[i]);
      direction.value = UnrealBloomPass.BlurDirectionY;
      last = draw(blur, colorTexture, last, this.renderTargetsVertical[i]);
    }
    const {bloomStrength, bloomRadius} = this.compositeMaterial.uniforms;
    bloomStrength.value = this.strength;
    bloomRadius.value = this.radius;
    quad.material = this.compositeMaterial;
    renderer.setRenderTarget(this.renderTargetsHorizontal[0]);
    quad.render(renderer);
    return this.renderTargetsHorizontal[0].texture;
  }
}

export function createPicture(renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4
  });
  const glow = new Glow(new THREE.Vector2(1, 1), 0.38, 0.5, 1);
  const output = new OutputPass();
  output.renderToScreen = true;
  output.uniforms.tGlow = {value: null};
  const plain = "gl_FragColor = texture2D( tDiffuse, vUv );";
  const {material} = output;
  if (!material.fragmentShader.includes(plain))
    throw new Error("OutputPass has changed");
  material.fragmentShader = material.fragmentShader
    .replace(
      "uniform sampler2D tDiffuse;",
      "uniform sampler2D tDiffuse;\nuniform sampler2D tGlow;"
    )
    .replace(plain, `${plain}\ngl_FragColor += texture2D(tGlow, vUv);`);
  // Graphics cards finish a program when it is first drawn with. That is done
  // ahead of time on a stamp-sized picture, one thing after the other.
  const stamp = new THREE.WebGLRenderTarget(8, 8, {
    type: THREE.HalfFloatType,
    samples: 4
  });
  const eye = camera.clone();
  eye.layers.set(STAMP);
  const tried = new Set();
  let waiting = [];
  const tryOut = object => {
    const {material, castShadow, receiveShadow} = object;
    const {currentProgram: program} = renderer.properties.get(material);
    const key = [
      program ? program.id : material.uuid,
      object.type,
      Boolean(object.isInstancedMesh),
      material.side,
      material.blending,
      material.transparent,
      castShadow,
      receiveShadow
    ].join();
    if (tried.has(key)) return false;
    tried.add(key);
    const hidden = [];
    for (let o = object; o; o = o.parent) {
      if (!o.visible) hidden.push(o);
      o.visible = true;
    }
    const culled = object.frustumCulled;
    object.frustumCulled = false;
    object.layers.enable(STAMP);
    renderer.setRenderTarget(stamp);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    object.layers.disable(STAMP);
    object.frustumCulled = culled;
    hidden.forEach(o => {
      o.visible = false;
    });
    return true;
  };
  // Asks for programs without waiting for them. Returns how many are new.
  const ask = object => {
    const {programs} = renderer.info;
    const before = programs.length;
    renderer.setRenderTarget(target);
    renderer.compile(object, camera, scene);
    renderer.setRenderTarget(null);
    return programs.length - before;
  };
  // Resolves when the programs of all these are there, or after 4 seconds
  const finish = async objects => {
    const made = [];
    objects.forEach(o => {
      renderer.setRenderTarget(target);
      made.push(renderer.compileAsync(o, camera, scene));
      renderer.setRenderTarget(null);
    });
    let timer = 0;
    const late = new Promise(done => {
      timer = setTimeout(done, 4000);
    });
    await Promise.race([Promise.all(made), late]);
    clearTimeout(timer);
  };
  const asked = new Set();
  let busy = false;
  const later = async object => {
    busy = true;
    await finish([object]);
    busy = false;
  };
  const drawn = o => o.isMesh || o.isPoints;
  return {
    /* Call now and then while nothing else is going on: gets one more thing
       ready that is not in sight yet */
    tryNext() {
      while (waiting.length && !busy) {
        const object = waiting[0];
        if (!asked.has(object.material)) {
          asked.add(object.material);
          if (ask(object)) {
            later(object);
            return;
          }
        }
        waiting.shift();
        if (tryOut(object)) return;
      }
    },
    /* Has the programs made for what is in sight now; the rest is put in line
       for tryNext, the nearest first */
    async begin() {
      const frustum = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse
        )
      );
      const seen = [];
      scene.traverseVisible(o => {
        if (drawn(o) && (!o.frustumCulled || frustum.intersectsObject(o)))
          seen.push(o);
      });
      const at = new THREE.Vector3();
      const far = new Map();
      scene.traverse(o => {
        if (!drawn(o)) return;
        waiting.push(o);
        far.set(o, Math.abs(o.getWorldPosition(at).y - camera.position.y));
      });
      waiting.sort((a, b) => far.get(a) - far.get(b));
      await finish(seen);
    },
    /* The same for one figure, for the picture and, if it is also drawn on
       its own, for the screen. One program after the other: a pile of
       them would keep the graphics card from drawing the page. */
    async prepare(object, alone) {
      const parts = new Map();
      object.traverse(o => drawn(o) && parts.set(o.material, o));
      for (const [material, o] of parts) {
        asked.add(material);
        if (ask(o)) await finish([o]);
        if (alone) await renderer.compileAsync(o, camera, scene);
      }
      object.traverse(o => drawn(o) && waiting.unshift(o));
    },
    setSize(width, height) {
      target.setSize(width, height);
      glow.setSize(width, height);
    },
    render() {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      output.uniforms.tGlow.value = glow.render(renderer, target);
      output.render(renderer, null, target);
    },
    dispose() {
      waiting = [];
      [target, stamp, glow, output].forEach(o => o.dispose());
    }
  };
}
