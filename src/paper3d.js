import {
  AmbientLight, BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute,
  Mesh, MeshPhongMaterial, OrthographicCamera, Scene, WebGLRenderer,
  ExtrudeGeometry, Shape, Group,
} from "three";
import { sheets, foldPoint, progress, orbitAt } from "./paperMotion.js";

// Uneven triangulation keeps creases irregular. The centre is pressed flatter
// so the HTML note can sit on the same projected plane as the paper.
function page(sheet, seed) {
  const cols = 24, rows = 16;
  const positions = [], indices = [], flat = [];
  function random() {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    return seed / 4294967296 - 0.5;
  }
  for (let j = 0; j <= rows; j++) {
    for (let k = 0; k <= cols; k++) {
      const u = k / cols, v = j / rows;
      const x = (u - 0.5) * sheet.w, y = (0.5 - v) * sheet.h;
      const edge = Math.max(Math.abs(2 * u - 1), Math.abs(2 * v - 1));
      const curl = Math.max(0, u - v - 0.68) * 3.125;
      const crease = Math.sin(11 * u + 4 * v) * Math.cos(13 * v - 2 * u);
      flat.push(x, y, 0);
      positions.push(
        x + random() * (k && k < cols ? 7 : 4) - 17 * curl ** 2,
        y + random() * (j && j < rows ? 8 : 4) - 13 * curl ** 2,
        random() * (1.4 + 11 * edge ** 3) + crease * 4 + 23 * curl ** 2,
      );
      if (!j || !k) continue;
      const d = j * (cols + 1) + k, c = d - 1, b = d - cols - 1, a = b - 1;
      if (j < rows / 2 ? k + j >= cols : k - j < cols - rows)
        indices.push(a, c, b, b, c, d);
      else indices.push(a, c, d, a, d, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new MeshPhongMaterial({
    color: sheet.color, flatShading: true, shininess: 8, specular: 0x11121e,
    side: DoubleSide,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  let lastPress = 0, lastFold = 0;
  mesh.shape = (press, fold) => {
    if (lastPress === press && lastFold === fold) return;
    lastPress = press;
    lastFold = fold;
    const attr = geometry.attributes.position;
    for (let i = 0; i < positions.length; i += 3) {
      const target = fold && foldPoint(flat[i], flat[i+1], sheet.w, sheet.h, fold);
      for (let k = 0; k < 3; k++) {
        const p = i + k;
        attr.array[p] = positions[p] * (1 - press) + (target ? target[k] : flat[p]) * press;
      }
    }
    attr.needsUpdate = true;
  };
  return mesh;
}

function scoreWheel() {
  const wheel = new Group();
  const slice = new Shape();
  const start = .055, end = Math.PI / 4 - start;
  slice.absarc(0, 0, 72, start, end, false);
  slice.absarc(0, 0, 56, end, start, true);
  slice.closePath();
  const geometry = new ExtrudeGeometry(slice, {
    depth: 6, bevelThickness: 1.25, bevelSize: 1.25, bevelSegments: 3, curveSegments: 18,
  });
  for (let i = 0; i < 8; i++) {
    const segment = new Mesh(geometry, new MeshPhongMaterial({
      shininess: 23, specular: 0x283347,
    }));
    segment.rotation.z = Math.PI / 2 - (i + 1) * Math.PI / 4;
    wheel.add(segment);
  }
  wheel.rotation.x = -.22;
  return wheel;
}

export function createPaper(canvas, context) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new Scene();
  const camera = new OrthographicCamera(-280, 280, 172, -172, 1, 2000);
  camera.position.z = 900;
  const light = new DirectionalLight(0xfff8ed, 2.45);
  light.position.set(-4, 7, 6);
  scene.add(new AmbientLight(0xe9f1ff, 1.82), light);
  const pages = sheets.map((sheet, i) => page(sheet, i + 13));
  const white = new Color(0xe8f3ff);
  const blue = new Color(0x245bff);
  const dialCamera = new OrthographicCamera(-84, 84, 84, -84, 1, 2000);
  dialCamera.position.z = 900;
  let wheel;
  scene.add(...pages);
  return {
    resize(width, dial) {
      const w = Math.min(1120, Math.round(width * (dial ? 2 : Math.min(devicePixelRatio, 1.65))));
      renderer.setSize(w, dial ? w : Math.round(w * 344 / 560), false);
    },
    render(poses, { press = 0, fold = 0, unfold = 0 } = {}) {
      if (wheel) wheel.visible = false;
      pages.forEach((mesh, i) => {
        const p = poses[i];
        mesh.visible = p.scale > .001;
        if (!mesh.visible) return;
        mesh.shape(press, i ? 0 : fold);
        mesh.material.color.setHex(sheets[i].color).lerp(white, unfold);
        mesh.position.set(p.x - 280, 172 - p.y, i === 0 ? 60 : 0);
        mesh.rotation.set(-fold * .68, p.yaw, -p.tilt * Math.PI / 180, "ZXY");
        mesh.scale.setScalar(p.scale);
      });
      renderer.render(scene, camera);
    },
    score(lights, elapsed, loopMs) {
      if (!wheel) {
        wheel = scoreWheel();
        scene.add(wheel);
      }
      wheel.visible = true;
      wheel.children.forEach((segment, i) => {
        const lit = lights[i] ? progress(elapsed - i * 76, 0, 245) : 0;
        segment.material.color.setHex(0xe2ebfa).lerp(blue, lit);
        segment.position.z = lit * 4;
      });
      pages.forEach(p => { p.visible = false; });
      if (loopMs < 910) {
        const plane = pages[0];
        const { angle, scale } = orbitAt(loopMs);
        plane.visible = scale > 0;
        plane.shape(1, 1);
        plane.material.color.setHex(0xffb323);
        plane.position.set(64 * Math.cos(angle), 64 * Math.sin(angle), 65);
        plane.rotation.set(-.36, 0, angle - Math.PI / 2, "ZXY");
        plane.scale.setScalar(.163 * scale);
      }
      renderer.render(scene, dialCamera);
    },
    dispose() {
      if (wheel) {
        wheel.children[0].geometry.dispose();
        wheel.children.forEach(({material}) => material.dispose());
      }
      pages.forEach(({ geometry, material }) => {
        geometry.dispose();
        material.dispose();
      });
      renderer.dispose();
    },
  };
}
