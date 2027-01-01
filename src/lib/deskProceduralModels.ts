import * as THREE from 'three';
import type { DeskModelKind, DeskSurfacePreset, ObjectFinish } from './deskStudioConfig';
import {
  createBookCoverTexture,
  createBrushedMetalTextures,
  createCanvasWeaveTextures,
  createCeramicGlazeTextures,
  createContactShadowTexture,
  createCorkTexture,
  createFramedPlaceholderTexture,
  createLampPoolTexture,
  createLeatherTexture,
  createLinenTexture,
  createPlasterWallTexture,
  createRibbedKnitTextures,
  createSelectionRingTexture,
  createStoneTextures,
  createWatchFaceTexture,
  createWindowShadowTexture,
  createWoodTextures,
  type ProceduralTextureSet,
} from './deskProceduralTextures';

export interface SharedStudioTextures {
  brushedMetal: ProceduralTextureSet;
  ceramicGlaze: ProceduralTextureSet;
  canvasWeave: ProceduralTextureSet;
  ribbedKnit: ProceduralTextureSet;
  cork: THREE.CanvasTexture;
  leather: THREE.CanvasTexture;
  watchFace: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lampPool: THREE.CanvasTexture;
  selectionRing: THREE.CanvasTexture;
  windowShadow: THREE.CanvasTexture;
  bookCoverTop: THREE.CanvasTexture;
  bookCoverBottom: THREE.CanvasTexture;
  dispose: () => void;
}

export function createSharedStudioTextures(maxAnisotropy: number): SharedStudioTextures {
  const brushedMetal = createBrushedMetalTextures(maxAnisotropy);
  const ceramicGlaze = createCeramicGlazeTextures(maxAnisotropy);
  const canvasWeave = createCanvasWeaveTextures(maxAnisotropy);
  const ribbedKnit = createRibbedKnitTextures('#DDD4C4', '#272624', maxAnisotropy);
  const cork = createCorkTexture(maxAnisotropy);
  const leather = createLeatherTexture('#2B2420', maxAnisotropy);
  const watchFace = createWatchFaceTexture();
  const contactShadow = createContactShadowTexture();
  const lampPool = createLampPoolTexture();
  const selectionRing = createSelectionRingTexture();
  const windowShadow = createWindowShadowTexture();
  const bookCoverBottom = createBookCoverTexture('KOVA', 'STUDIO MONOGRAPH · 04', '#C6BEB0', '#242220');
  const bookCoverTop = createBookCoverTexture('LIGHT', 'OBJECTS IN SPACE', '#2B2B2E', '#E3DDD2');

  return {
    brushedMetal,
    ceramicGlaze,
    canvasWeave,
    ribbedKnit,
    cork,
    leather,
    watchFace,
    contactShadow,
    lampPool,
    selectionRing,
    windowShadow,
    bookCoverTop,
    bookCoverBottom,
    dispose: () => {
      brushedMetal.dispose();
      ceramicGlaze.dispose();
      canvasWeave.dispose();
      ribbedKnit.dispose();
      cork.dispose();
      leather.dispose();
      watchFace.dispose();
      contactShadow.dispose();
      lampPool.dispose();
      selectionRing.dispose();
      windowShadow.dispose();
      bookCoverTop.dispose();
      bookCoverBottom.dispose();
    },
  };
}

export interface ModelHandles {
  group: THREE.Group;
  primaryMaterials: THREE.MeshPhysicalMaterial[];
  accentMaterials: THREE.MeshStandardMaterial[];
  secondaryMaterials: THREE.MeshStandardMaterial[];
  emissiveMaterials: THREE.MeshStandardMaterial[];
  lampLight: THREE.PointLight | null;
  lampPoolMesh: THREE.Mesh | null;
  baseLampIntensity: number;
  baseEmissiveIntensity: number;
  shadowRadiusX: number;
  shadowRadiusZ: number;
  usesKnitTexture: boolean;
  extraDispose: Array<() => void>;
}

export interface DeskEnvironmentHandles {
  root: THREE.Group;
  propsGroup: THREE.Group;
  tabletopMaterial: THREE.MeshStandardMaterial;
  edgeBandMaterial: THREE.MeshStandardMaterial;
  legMaterial: THREE.MeshStandardMaterial;
  deskMatMaterial: THREE.MeshStandardMaterial;
  wallMaterial: THREE.MeshStandardMaterial;
  windowShadowMat: THREE.MeshBasicMaterial;
  currentTextures: ProceduralTextureSet | null;
  currentMatTex: THREE.CanvasTexture | null;
  currentWallTex: THREE.CanvasTexture | null;
  dispose: () => void;
}

function makeRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  const cr = Math.min(r, hw, hd);
  s.moveTo(-hw + cr, -hd);
  s.lineTo(hw - cr, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + cr);
  s.lineTo(hw, hd - cr);
  s.quadraticCurveTo(hw, hd, hw - cr, hd);
  s.lineTo(-hw + cr, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - cr);
  s.lineTo(-hw, -hd + cr);
  s.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
  return s;
}

function makeLeafGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.028);
  shape.bezierCurveTo(0.02, -0.015, 0.024, 0.014, 0, 0.032);
  shape.bezierCurveTo(-0.024, 0.014, -0.02, -0.015, 0, -0.028);
  const geo = new THREE.ShapeGeometry(shape, 10);
  // Gently bend the leaf blade so it catches directional light naturally
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, -(x * x) * 14 + Math.sin(y * 36) * 0.004);
  }
  geo.computeVertexNormals();
  return geo;
}

function setCastReceive(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function createContactShadowMesh(
  radiusX: number,
  radiusZ: number,
  tex: THREE.CanvasTexture,
  y = 0.002,
  opacity = 0.9
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radiusX * 2.4, radiusZ * 2.4), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = 1;
  return mesh;
}

export function buildContactShadow(
  radiusX: number,
  radiusZ: number,
  shadowTex: THREE.CanvasTexture
): THREE.Mesh {
  return createContactShadowMesh(radiusX, radiusZ, shadowTex, 0.002, 0.92);
}

export function buildSelectionRing(
  radius: number,
  ringTex: THREE.CanvasTexture
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: ringTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.55, radius * 2.55), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.004;
  mesh.renderOrder = 2;
  return mesh;
}

export function buildProductModel(
  kind: DeskModelKind,
  isSoftwareGl: boolean,
  shared: SharedStudioTextures,
  options?: {
    imageUrl?: string;
    title?: string;
    onAsyncTextureReady?: () => void;
  }
): ModelHandles {
  const group = new THREE.Group();
  const primaryMaterials: THREE.MeshPhysicalMaterial[] = [];
  const accentMaterials: THREE.MeshStandardMaterial[] = [];
  const secondaryMaterials: THREE.MeshStandardMaterial[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  const extraDispose: Array<() => void> = [];
  let lampLight: THREE.PointLight | null = null;
  let lampPoolMesh: THREE.Mesh | null = null;
  let baseLampIntensity = 0;
  let baseEmissiveIntensity = 0;
  let shadowRadiusX = 0.2;
  let shadowRadiusZ = 0.2;
  let usesKnitTexture = false;

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: 0xddd6c8,
    metalness: 0.06,
    roughness: 0.56,
    clearcoat: 0.06,
    clearcoatRoughness: 0.45,
    bumpMap: shared.ceramicGlaze.bumpMap || null,
    bumpScale: 0.0018,
    roughnessMap: shared.ceramicGlaze.roughnessMap || null,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x282624,
    metalness: 0.65,
    roughness: 0.34,
    bumpMap: shared.brushedMetal.bumpMap || null,
    bumpScale: 0.001,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: 0x3b3835,
    metalness: 0.08,
    roughness: 0.78,
  });

  primaryMaterials.push(primaryMat);
  accentMaterials.push(accentMat);
  secondaryMaterials.push(secondaryMat);

  if (kind === 'arc-lamp') {
    shadowRadiusX = 0.23;
    shadowRadiusZ = 0.23;

    const corkMat = new THREE.MeshStandardMaterial({
      map: shared.cork,
      roughness: 0.92,
      metalness: 0,
    });
    const corkPad = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.12, 0.006, 44), corkMat);
    corkPad.position.y = 0.003;
    group.add(corkPad);

    const baseLower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.119, 0.123, 0.024, 52),
      accentMat
    );
    baseLower.position.y = 0.018;
    group.add(baseLower);

    const baseBevel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.094, 0.119, 0.013, 52),
      accentMat
    );
    baseBevel.position.y = 0.036;
    group.add(baseBevel);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc9a054,
      metalness: 0.9,
      roughness: 0.26,
      bumpMap: shared.brushedMetal.bumpMap || null,
      bumpScale: 0.0012,
      roughnessMap: shared.brushedMetal.roughnessMap || null,
    });

    // Knurled brass rotary dimmer dial + cap ring
    const dimmer = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0155, 0.017, 28), brassMat);
    dimmer.position.set(0.056, 0.045, 0.034);
    group.add(dimmer);
    const dimmerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.003, 24), brassMat);
    dimmerCap.position.set(0.056, 0.054, 0.034);
    group.add(dimmerCap);

    // Tapered stem collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.048, 28), brassMat);
    collar.position.set(-0.04, 0.058, 0);
    group.add(collar);

    // Sweeping arched tubular stem
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.064, 0),
      new THREE.Vector3(-0.04, 0.365, 0),
      new THREE.Vector3(-0.024, 0.515, 0),
      new THREE.Vector3(0.042, 0.575, 0),
      new THREE.Vector3(0.116, 0.538, 0),
      new THREE.Vector3(0.128, 0.465, 0),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 48, 0.0088, 18, false), accentMat);
    group.add(stem);

    // Joint ring near shade crown
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.029, 0.028, 32), brassMat);
    pivot.position.set(0.128, 0.456, 0);
    group.add(pivot);
    const pivotRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.003, 10, 32), brassMat);
    pivotRing.rotation.x = Math.PI / 2;
    pivotRing.position.set(0.128, 0.443, 0);
    group.add(pivotRing);

    // Spun dome shade (outer shell winding outward + rolled lip ring)
    const outerDomeProfile: THREE.Vector2[] = [];
    const steps = 24;
    for (let i = steps; i >= 0; i--) {
      const angle = ((i / steps) * Math.PI) / 2;
      outerDomeProfile.push(
        new THREE.Vector2(Math.max(0.002, Math.sin(angle) * 0.158), Math.cos(angle) * 0.144)
      );
    }
    const dome = new THREE.Mesh(new THREE.LatheGeometry(outerDomeProfile, 60), primaryMat);
    dome.position.set(0.128, 0.312, 0);
    group.add(dome);

    const lipRing = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.0046, 14, 60), primaryMat);
    lipRing.rotation.x = Math.PI / 2;
    lipRing.position.set(0.128, 0.312, 0);
    group.add(lipRing);

    // Inner recessed warm cream reflector + glowing bulb
    const diffuserMat = new THREE.MeshStandardMaterial({
      color: 0xfff3dc,
      emissive: 0xffc978,
      emissiveIntensity: 1.15,
      roughness: 0.45,
      metalness: 0,
      side: THREE.BackSide,
    });
    emissiveMaterials.push(diffuserMat);
    const innerCeiling = new THREE.Mesh(
      new THREE.SphereGeometry(0.146, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.49),
      diffuserMat
    );
    innerCeiling.scale.set(1, 0.9, 1);
    innerCeiling.position.set(0.128, 0.315, 0);
    group.add(innerCeiling);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8ea,
      emissive: 0xffcf82,
      emissiveIntensity: 2.0,
      roughness: 0.25,
      metalness: 0,
    });
    emissiveMaterials.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.044, 24, 16), bulbMat);
    bulb.position.set(0.128, 0.372, 0);
    group.add(bulb);

    // Braided cord with inline brass-capped switch capsule
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.112, 0.011, -0.02),
      new THREE.Vector3(-0.195, 0.005, -0.09),
      new THREE.Vector3(-0.225, 0.005, -0.22),
      new THREE.Vector3(-0.21, 0.005, -0.37),
    ]);
    const cordMat = new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.96 });
    group.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 28, 0.0042, 8, false), cordMat));

    const switchBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0095, 0.026, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e1d1b, roughness: 0.42, metalness: 0.2 })
    );
    switchBody.rotation.z = Math.PI / 2;
    switchBody.rotation.y = 1.2;
    switchBody.position.set(-0.212, 0.009, -0.175);
    group.add(switchBody);

    // Warm tabletop glow pool decal beneath dome
    const poolMat = new THREE.MeshBasicMaterial({
      map: shared.lampPool,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    lampPoolMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), poolMat);
    lampPoolMesh.rotation.x = -Math.PI / 2;
    lampPoolMesh.position.set(0.128, 0.003, 0);
    lampPoolMesh.renderOrder = 1;
    group.add(lampPoolMesh);

    baseLampIntensity = 2.2;
    baseEmissiveIntensity = 1.3;
    lampLight = new THREE.PointLight(0xffcb80, baseLampIntensity * 0.5, 2.2, 2);
    lampLight.position.set(0.128, 0.275, 0);
    lampLight.castShadow = false;
    group.add(lampLight);

    setCastReceive(group);
  } else if (kind === 'orb-lamp') {
    shadowRadiusX = 0.17;
    shadowRadiusZ = 0.17;

    const footPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.092, 0.006, 44),
      new THREE.MeshStandardMaterial({ map: shared.cork, roughness: 0.94 })
    );
    footPad.position.y = 0.003;
    group.add(footPad);

    const plinthProfile = [
      new THREE.Vector2(0.002, 0.006),
      new THREE.Vector2(0.095, 0.006),
      new THREE.Vector2(0.101, 0.018),
      new THREE.Vector2(0.098, 0.106),
      new THREE.Vector2(0.085, 0.124),
      new THREE.Vector2(0.072, 0.119),
      new THREE.Vector2(0.068, 0.102),
    ];
    primaryMat.bumpScale = 0.0045;
    group.add(new THREE.Mesh(new THREE.LatheGeometry(plinthProfile, 52), primaryMat));

    const brassRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.082, 0.0068, 18, 52),
      accentMat
    );
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.12;
    group.add(brassRing);

    const dimmer = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.0135, 0.016, 28), accentMat);
    dimmer.rotation.x = Math.PI / 2;
    dimmer.position.set(0, 0.056, 0.099);
    group.add(dimmer);

    // Warm filament inner core
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffebd0,
      emissive: 0xffc677,
      emissiveIntensity: 2.3,
      roughness: 0.3,
      metalness: 0,
    });
    emissiveMaterials.push(coreMat);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.044, 24, 18), coreMat);
    core.position.y = 0.22;
    group.add(core);

    // Frosted opaline glass globe
    const globeMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4e6ce,
      emissive: 0xffbf6b,
      emissiveIntensity: 0.48,
      roughness: isSoftwareGl ? 0.34 : 0.24,
      metalness: 0,
      transparent: true,
      opacity: isSoftwareGl ? 0.89 : 0.91,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      depthWrite: true,
    });
    emissiveMaterials.push(globeMat);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 52, 40), globeMat);
    globe.position.y = 0.223;
    group.add(globe);

    const poolMat = new THREE.MeshBasicMaterial({
      map: shared.lampPool,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    lampPoolMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), poolMat);
    lampPoolMesh.rotation.x = -Math.PI / 2;
    lampPoolMesh.position.set(0, 0.003, 0);
    lampPoolMesh.renderOrder = 1;
    group.add(lampPoolMesh);

    baseLampIntensity = 2.05;
    baseEmissiveIntensity = 1.15;
    lampLight = new THREE.PointLight(0xffca82, baseLampIntensity * 0.45, 2.5, 2);
    lampLight.position.set(0, 0.24, 0.04);
    lampLight.castShadow = false;
    group.add(lampLight);

    setCastReceive(group);
  } else if (kind === 'carafe') {
    shadowRadiusX = 0.16;
    shadowRadiusZ = 0.15;

    // Cork-lined stoneware coaster
    const coaster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.108, 0.011, 48),
      secondaryMat
    );
    coaster.position.y = 0.0055;
    group.add(coaster);

    const coasterCork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.003, 44),
      new THREE.MeshStandardMaterial({ map: shared.cork, roughness: 0.94 })
    );
    coasterCork.position.y = 0.0115;
    group.add(coasterCork);

    // Fluted stoneware vessel with tactile glaze speckle
    const radialSegs = 96;
    const heightSegs = 36;
    const fluteCount = 24;
    const profilePoints: Array<[number, number]> = [
      [0.068, 0.012],
      [0.075, 0.026],
      [0.089, 0.078],
      [0.092, 0.148],
      [0.085, 0.208],
      [0.064, 0.258],
      [0.049, 0.292],
      [0.047, 0.326],
      [0.056, 0.354],
      [0.054, 0.359],
      [0.043, 0.336],
    ];
    const curve = new THREE.SplineCurve(profilePoints.map(([r, y]) => new THREE.Vector2(r, y)));
    const sampled = curve.getPoints(heightSegs);

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let j = 0; j <= heightSegs; j++) {
      const pt = sampled[j];
      const v = j / heightSegs;
      const fluteMask = Math.sin(Math.min(1, Math.max(0, (v - 0.05) / 0.78)) * Math.PI);
      for (let i = 0; i <= radialSegs; i++) {
        const u = i / radialSegs;
        const theta = u * Math.PI * 2;
        const fluteDepth =
          0.0052 *
          fluteMask *
          Math.pow(Math.max(0, Math.cos(theta * fluteCount) * 0.5 + 0.5), 1.35);
        const r = Math.max(0.01, pt.x - fluteDepth);
        positions.push(Math.cos(theta) * r, pt.y, Math.sin(theta) * r);
        uvs.push(u, v);
      }
    }
    for (let j = 0; j < heightSegs; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = j * (radialSegs + 1) + i;
        const b = a + 1;
        const c = a + (radialSegs + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const bodyGeo = new THREE.BufferGeometry();
    bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    bodyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    bodyGeo.setIndex(indices);
    bodyGeo.computeVertexNormals();
    primaryMat.side = THREE.DoubleSide;
    group.add(new THREE.Mesh(bodyGeo, primaryMat));

    const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.014, 36), primaryMat);
    bottomCap.position.y = 0.018;
    group.add(bottomCap);

    // Sculpted collar band
    const neckBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.056, 0.026, 44, 1, true),
      accentMat
    );
    neckBand.position.y = 0.286;
    group.add(neckBand);

    // Ergonomic handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.048, 0.296, 0),
      new THREE.Vector3(-0.118, 0.29, 0),
      new THREE.Vector3(-0.135, 0.225, 0),
      new THREE.Vector3(-0.116, 0.146, 0),
      new THREE.Vector3(-0.082, 0.125, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 32, 0.0105, 16, false), primaryMat));

    // Inner dark liquid sheen
    const innerLiquid = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 32),
      new THREE.MeshStandardMaterial({ color: 0x38434a, roughness: 0.12, metalness: 0.18 })
    );
    innerLiquid.rotation.x = -Math.PI / 2;
    innerLiquid.position.y = 0.305;
    group.add(innerLiquid);

    // Companion frosted water tumbler with realistic translucent water inside
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xecf3f5,
      roughness: 0.14,
      metalness: 0.0,
      transparent: true,
      opacity: 0.56,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
    });
    const tumblerProfile = [
      new THREE.Vector2(0.002, 0.002),
      new THREE.Vector2(0.036, 0.002),
      new THREE.Vector2(0.041, 0.016),
      new THREE.Vector2(0.044, 0.105),
      new THREE.Vector2(0.041, 0.107),
      new THREE.Vector2(0.036, 0.018),
      new THREE.Vector2(0.002, 0.018),
    ];
    const tumbler = new THREE.Mesh(new THREE.LatheGeometry(tumblerProfile, 40), glassMat);
    tumbler.position.set(0.148, 0, 0.045);
    group.add(tumbler);

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.039, 0.036, 0.058, 32),
      new THREE.MeshPhysicalMaterial({
        color: 0xbad2db,
        roughness: 0.08,
        transparent: true,
        opacity: 0.52,
        clearcoat: 1,
      })
    );
    water.position.set(0.148, 0.046, 0.045);
    group.add(water);

    const tumblerShadow = createContactShadowMesh(0.052, 0.052, shared.contactShadow, 0.002, 0.65);
    tumblerShadow.position.set(0.148, 0.002, 0.045);
    group.add(tumblerShadow);

    setCastReceive(group);
  } else if (kind === 'valet-tray') {
    shadowRadiusX = 0.25;
    shadowRadiusZ = 0.19;

    const corkBase = new THREE.Mesh(
      new THREE.ExtrudeGeometry(makeRoundedRectShape(0.354, 0.234, 0.024), {
        depth: 0.006,
        bevelEnabled: false,
      }),
      new THREE.MeshStandardMaterial({ map: shared.cork, roughness: 0.94 })
    );
    corkBase.rotation.x = -Math.PI / 2;
    corkBase.position.y = 0.001;
    group.add(corkBase);

    const baseSlab = new THREE.Mesh(
      new THREE.ExtrudeGeometry(makeRoundedRectShape(0.382, 0.262, 0.028), {
        depth: 0.017,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 4,
      }),
      primaryMat
    );
    baseSlab.rotation.x = -Math.PI / 2;
    baseSlab.position.y = 0.009;
    group.add(baseSlab);

    const rimShape = makeRoundedRectShape(0.382, 0.262, 0.028);
    const hole = new THREE.Path();
    const hw = 0.168;
    const hd = 0.108;
    const r = 0.02;
    hole.moveTo(-hw + r, -hd);
    hole.lineTo(hw - r, -hd);
    hole.quadraticCurveTo(hw, -hd, hw, -hd + r);
    hole.lineTo(hw, hd - r);
    hole.quadraticCurveTo(hw, hd, hw - r, hd);
    hole.lineTo(-hw + r, hd);
    hole.quadraticCurveTo(-hw, hd, -hw, hd - r);
    hole.lineTo(-hw, -hd + r);
    hole.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    rimShape.holes.push(hole);

    const rim = new THREE.Mesh(
      new THREE.ExtrudeGeometry(rimShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 3,
      }),
      primaryMat
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.024;
    group.add(rim);

    const dividerLong = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.021, 0.218), primaryMat);
    dividerLong.position.set(0.032, 0.036, 0);
    group.add(dividerLong);

    const dividerShort = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.019, 0.012), primaryMat);
    dividerShort.position.set(0.104, 0.035, 0.005);
    group.add(dividerShort);

    // Pebbled leather inlay inside main pocket
    const linerMat = new THREE.MeshStandardMaterial({
      map: shared.leather,
      roughness: 0.82,
      metalness: 0.02,
    });
    const liner = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.004, 0.204), linerMat);
    liner.position.set(-0.072, 0.029, 0);
    group.add(liner);

    // Corner brass pin
    const cornerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 24), accentMat);
    cornerPin.position.set(0.148, 0.052, 0.095);
    group.add(cornerPin);

    // Turned brass rollerball pen resting inside main slot
    const penBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0062, 0.0066, 0.165, 22),
      new THREE.MeshStandardMaterial({
        color: 0xc59d54,
        metalness: 0.88,
        roughness: 0.26,
        bumpMap: shared.brushedMetal.bumpMap || null,
        bumpScale: 0.001,
      })
    );
    penBody.rotation.z = Math.PI / 2;
    penBody.rotation.y = 0.24;
    penBody.position.set(-0.074, 0.038, -0.044);
    group.add(penBody);

    // Detailed minimalist wristwatch with real watch-face dial, crown & leather strap
    const watchStrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.0072, 12, 36),
      new THREE.MeshStandardMaterial({ map: shared.leather, roughness: 0.78 })
    );
    watchStrap.rotation.x = Math.PI / 2;
    watchStrap.position.set(0.102, 0.038, -0.055);
    group.add(watchStrap);

    const watchBezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.027, 0.027, 0.011, 36),
      new THREE.MeshStandardMaterial({ color: 0xc4a05d, metalness: 0.9, roughness: 0.24 })
    );
    watchBezel.position.set(0.102, 0.045, -0.055);
    group.add(watchBezel);

    const watchCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0035, 0.0035, 0.008, 12),
      new THREE.MeshStandardMaterial({ color: 0xc4a05d, metalness: 0.9, roughness: 0.24 })
    );
    watchCrown.rotation.z = Math.PI / 2;
    watchCrown.position.set(0.13, 0.045, -0.055);
    group.add(watchCrown);

    const watchFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.0235, 36),
      new THREE.MeshPhysicalMaterial({
        map: shared.watchFace,
        roughness: 0.14,
        metalness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      })
    );
    watchFace.rotation.x = -Math.PI / 2;
    watchFace.position.set(0.102, 0.0512, -0.055);
    group.add(watchFace);

    // Key fob + brass keyring
    const keyFob = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.009, 0.038),
      new THREE.MeshStandardMaterial({ map: shared.leather, roughness: 0.65 })
    );
    keyFob.rotation.y = -0.32;
    keyFob.position.set(-0.082, 0.036, 0.048);
    group.add(keyFob);
    const keyRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.014, 0.0022, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0xc9a35d, metalness: 0.9, roughness: 0.24 })
    );
    keyRing.rotation.x = Math.PI / 2;
    keyRing.position.set(-0.038, 0.034, 0.062);
    group.add(keyRing);

    setCastReceive(group);
  } else if (kind === 'espresso-duo') {
    shadowRadiusX = 0.2;
    shadowRadiusZ = 0.17;

    const saucerProfile = [
      new THREE.Vector2(0.002, 0),
      new THREE.Vector2(0.09, 0),
      new THREE.Vector2(0.12, 0.012),
      new THREE.Vector2(0.128, 0.023),
      new THREE.Vector2(0.12, 0.026),
      new THREE.Vector2(0.094, 0.014),
      new THREE.Vector2(0.002, 0.013),
    ];
    group.add(new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 52), primaryMat));

    const makeCup = (x: number, y: number, z: number, withCoffee: boolean, rotY: number) => {
      const cupGroup = new THREE.Group();
      cupGroup.position.set(x, y, z);
      cupGroup.rotation.y = rotY;

      const footMat = new THREE.MeshStandardMaterial({
        color: 0x35322e,
        roughness: 0.9,
        metalness: 0,
        bumpMap: shared.ceramicGlaze.bumpMap || null,
        bumpScale: 0.003,
      });
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.043, 0.025, 40), footMat);
      foot.position.y = 0.0125;
      cupGroup.add(foot);

      const bodyProfile = [
        new THREE.Vector2(0.046, 0.023),
        new THREE.Vector2(0.057, 0.036),
        new THREE.Vector2(0.059, 0.094),
        new THREE.Vector2(0.056, 0.102),
        new THREE.Vector2(0.05, 0.1),
        new THREE.Vector2(0.048, 0.036),
        new THREE.Vector2(0.002, 0.03),
      ];
      cupGroup.add(new THREE.Mesh(new THREE.LatheGeometry(bodyProfile, 48), primaryMat));

      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.056, 0.086, 0),
        new THREE.Vector3(0.086, 0.083, 0),
        new THREE.Vector3(0.087, 0.046, 0),
        new THREE.Vector3(0.055, 0.042, 0),
      ]);
      cupGroup.add(
        new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 22, 0.0082, 14, false), primaryMat)
      );

      if (withCoffee) {
        // Rich crema ring + glossy espresso core
        const crema = new THREE.Mesh(
          new THREE.CircleGeometry(0.048, 36),
          new THREE.MeshPhysicalMaterial({
            color: 0x3b2212,
            roughness: 0.14,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12,
          })
        );
        crema.rotation.x = -Math.PI / 2;
        crema.position.y = 0.087;
        cupGroup.add(crema);

        const foamRing = new THREE.Mesh(
          new THREE.RingGeometry(0.032, 0.047, 36),
          new THREE.MeshStandardMaterial({ color: 0x875a33, roughness: 0.55 })
        );
        foamRing.rotation.x = -Math.PI / 2;
        foamRing.position.y = 0.0878;
        cupGroup.add(foamRing);
      }

      group.add(cupGroup);
    };

    makeCup(-0.02, 0.013, 0.01, true, 0.35);
    makeCup(0.15, 0, -0.042, false, -0.82);

    const cup2Shadow = createContactShadowMesh(0.068, 0.068, shared.contactShadow, 0.002, 0.72);
    cup2Shadow.position.set(0.15, 0.002, -0.042);
    group.add(cup2Shadow);

    const spoonMat = new THREE.MeshStandardMaterial({
      color: 0xc8a056,
      metalness: 0.9,
      roughness: 0.24,
    });
    const spoonStem = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.0038, 0.0082), spoonMat);
    spoonStem.position.set(0.028, 0.024, 0.084);
    spoonStem.rotation.y = -0.32;
    group.add(spoonStem);

    const spoonBowl = new THREE.Mesh(new THREE.SphereGeometry(0.017, 18, 10), spoonMat);
    spoonBowl.scale.set(1.3, 0.26, 0.85);
    spoonBowl.position.set(0.086, 0.024, 0.103);
    group.add(spoonBowl);

    setCastReceive(group);
  } else if (kind === 'pen-rest') {
    shadowRadiusX = 0.19;
    shadowRadiusZ = 0.15;

    secondaryMat.bumpMap = shared.ceramicGlaze.bumpMap || null;
    secondaryMat.bumpScale = 0.004;

    const plinth = new THREE.Mesh(
      new THREE.ExtrudeGeometry(makeRoundedRectShape(0.175, 0.115, 0.013), {
        depth: 0.096,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 4,
      }),
      secondaryMat
    );
    plinth.rotation.x = -Math.PI / 2;
    plinth.position.y = 0.006;
    group.add(plinth);

    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.029, 0.018, 36), accentMat);
    socket.position.set(0, 0.11, 0);
    group.add(socket);

    const penAssembly = new THREE.Group();
    penAssembly.position.set(0, 0.098, 0);
    penAssembly.rotation.z = -0.56;
    penAssembly.rotation.y = 0.16;

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.225, 36), primaryMat);
    barrel.position.y = 0.136;
    penAssembly.add(barrel);

    // Dual knurled rings
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0136, 0.0136, 0.012, 36), accentMat);
    band1.position.y = 0.116;
    penAssembly.add(band1);
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0132, 0.0132, 0.006, 36), accentMat);
    band2.position.y = 0.13;
    penAssembly.add(band2);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0075, 0.052, 32), accentMat);
    grip.position.y = 0.016;
    penAssembly.add(grip);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0102, 0.012, 0.028, 32), primaryMat);
    cap.position.y = 0.26;
    penAssembly.add(cap);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.01, 20, 12), accentMat);
    finial.scale.set(1, 0.45, 1);
    finial.position.y = 0.275;
    penAssembly.add(finial);

    // Curved spring clip
    const clipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.012, 0.258, 0),
      new THREE.Vector3(0.021, 0.25, 0),
      new THREE.Vector3(0.019, 0.175, 0),
      new THREE.Vector3(0.014, 0.165, 0),
    ]);
    penAssembly.add(new THREE.Mesh(new THREE.TubeGeometry(clipCurve, 16, 0.0032, 8, false), accentMat));
    group.add(penAssembly);

    // Companion lathe-turned brass paperweight coin
    const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.047, 0.019, 44), primaryMat);
    weight.position.set(-0.155, 0.0095, 0.055);
    group.add(weight);
    const weightRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0022, 10, 40), accentMat);
    weightRing.rotation.x = Math.PI / 2;
    weightRing.position.set(-0.155, 0.019, 0.055);
    group.add(weightRing);
    const coinShadow = createContactShadowMesh(0.056, 0.056, shared.contactShadow, 0.002, 0.7);
    coinShadow.position.set(-0.155, 0.002, 0.055);
    group.add(coinShadow);

    setCastReceive(group);
  } else if (kind === 'canvas-tote') {
    shadowRadiusX = 0.24;
    shadowRadiusZ = 0.15;

    primaryMat.bumpMap = shared.canvasWeave.bumpMap || null;
    primaryMat.bumpScale = 0.0035;
    primaryMat.roughness = 0.92;
    primaryMat.metalness = 0;

    // 1. Structured boxed-bottom 18oz cotton canvas body with subtle organic drape creases
    const bodyShape = makeRoundedRectShape(0.32, 0.135, 0.018);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.285,
      steps: 10,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 4,
    });
    const pos = bodyGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const t = Math.max(0, Math.min(1, z / 0.29));
      const x = pos.getX(i);
      const y = pos.getY(i);
      // Organic relaxed mid-belly curve + tailored subtle inward top taper
      const flare = 1 + Math.sin(t * Math.PI) * 0.048 + t * 0.03;
      const ripple = Math.sin(x * 26 + t * 4.2) * 0.0036 * Math.sin(t * Math.PI);
      pos.setX(i, x * flare);
      pos.setY(i, y * (1 - t * 0.08) + ripple);
    }
    bodyGeo.computeVertexNormals();
    const body = new THREE.Mesh(bodyGeo, primaryMat);
    body.rotation.x = -Math.PI / 2;
    body.position.y = 0.012;
    group.add(body);

    // Double-stitched rolled canvas hem collar along top rim
    const hemRim = new THREE.Mesh(
      new THREE.ExtrudeGeometry(makeRoundedRectShape(0.338, 0.132, 0.018), {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.003,
        bevelSegments: 3,
      }),
      primaryMat
    );
    hemRim.rotation.x = -Math.PI / 2;
    hemRim.position.y = 0.286;
    group.add(hemRim);

    // 2. Dark interior opening hollow depth
    const innerHollow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.314, 0.108),
      new THREE.MeshStandardMaterial({ color: 0x221f1c, roughness: 0.98 })
    );
    innerHollow.rotation.x = -Math.PI / 2;
    innerHollow.position.y = 0.308;
    group.add(innerHollow);

    // 2b. Minimalist cream sketchbook + brass pen peeking out of the tote (instant life & scale!)
    const notebookMat = new THREE.MeshStandardMaterial({ color: 0xe9e1d2, roughness: 0.88 });
    const notebookCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.115, 0.018),
      new THREE.MeshStandardMaterial({ color: 0x2c2b2e, roughness: 0.82 })
    );
    notebookCover.position.set(0.036, 0.328, -0.012);
    notebookCover.rotation.set(0.08, -0.1, -0.14);
    group.add(notebookCover);
    const notebookPages = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.108, 0.014), notebookMat);
    notebookPages.position.set(0.036, 0.334, -0.011);
    notebookPages.rotation.set(0.08, -0.1, -0.14);
    group.add(notebookPages);

    const peekPen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.075, 16),
      new THREE.MeshStandardMaterial({ color: 0xc9a054, metalness: 0.92, roughness: 0.2 })
    );
    peekPen.position.set(-0.045, 0.326, 0.012);
    peekPen.rotation.set(0.12, 0.1, 0.22);
    group.add(peekPen);

    // 3. Exterior front slip pocket panel + centered woven label patch (clear of straps)
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.146, 0.148, 0.009), primaryMat);
    pocket.position.set(0, 0.126, 0.079);
    group.add(pocket);

    const pocketLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.148, 0.006, 0.011),
      new THREE.MeshStandardMaterial({ color: 0x6b4731, roughness: 0.72 })
    );
    pocketLip.position.set(0, 0.199, 0.08);
    group.add(pocketLip);

    const labelPatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.022, 0.004),
      new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.88 })
    );
    labelPatch.position.set(0, 0.16, 0.084);
    group.add(labelPatch);

    const labelInner = new THREE.Mesh(
      new THREE.PlaneGeometry(0.042, 0.008),
      new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.9 })
    );
    labelInner.position.set(0, 0.16, 0.0865);
    group.add(labelInner);

    // 3b. Vegetable-tanned saddle leather bottom corner guards
    const saddleLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x6b4731,
      roughness: 0.68,
      bumpMap: shared.leather,
      bumpScale: 0.0025,
    });
    for (const xSide of [-1, 1]) {
      const cornerGuard = new THREE.Mesh(
        new THREE.ExtrudeGeometry(makeRoundedRectShape(0.068, 0.166, 0.016), {
          depth: 0.036,
          bevelEnabled: true,
          bevelThickness: 0.003,
          bevelSize: 0.003,
          bevelSegments: 2,
        }),
        saddleLeatherMat
      );
      cornerGuard.rotation.x = -Math.PI / 2;
      cornerGuard.position.set(xSide * 0.136, 0.008, 0);
      group.add(cornerGuard);
    }

    // 4. Dual heavy cotton/leather webbing straps seated cleanly outside flared walls
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x26211e,
      roughness: 0.78,
      metalness: 0.02,
      bumpMap: shared.leather,
      bumpScale: 0.0022,
    });
    const brassRivetMat = new THREE.MeshStandardMaterial({
      color: 0xd0a85b,
      metalness: 0.92,
      roughness: 0.22,
    });

    for (const side of [-1, 1]) {
      const zFace = side * 0.081;
      for (const xSide of [-1, 1]) {
        const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.298, 0.009), strapMat);
        anchor.position.set(xSide * 0.086, 0.162, zFace);
        anchor.rotation.z = xSide * -0.055;
        group.add(anchor);

        // Twin brass grommet + domed rivet
        const grommet = new THREE.Mesh(
          new THREE.CylinderGeometry(0.009, 0.009, 0.008, 18),
          brassRivetMat
        );
        grommet.rotation.x = Math.PI / 2;
        grommet.position.set(xSide * 0.092, 0.278, zFace + side * 0.003);
        group.add(grommet);
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 14, 10), brassRivetMat);
        rivet.scale.set(1, 1, 0.55);
        rivet.position.set(xSide * 0.092, 0.278, zFace + side * 0.0075);
        group.add(rivet);
      }
      // Curved continuous stitched handle arch
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.094, 0.304, zFace),
        new THREE.Vector3(-0.082, 0.432, zFace * 0.84),
        new THREE.Vector3(0, 0.482, zFace * 0.72),
        new THREE.Vector3(0.082, 0.432, zFace * 0.84),
        new THREE.Vector3(0.094, 0.304, zFace),
      ]);
      const handle = new THREE.Mesh(
        new THREE.TubeGeometry(handleCurve, 34, 0.013, 12, false),
        strapMat
      );
      handle.scale.set(1, 1, 0.52);
      group.add(handle);
    }

    setCastReceive(group);
  } else if (kind === 'woven-throw') {
    shadowRadiusX = 0.28;
    shadowRadiusZ = 0.22;
    usesKnitTexture = true;

    primaryMat.map = shared.ribbedKnit.map;
    primaryMat.bumpMap = shared.ribbedKnit.bumpMap || null;
    primaryMat.bumpScale = 0.008;
    primaryMat.roughness = 0.96;
    primaryMat.metalness = 0;

    // 3 softly stacked folded wool-cotton layers with organic wavy pillowing
    const layers = [
      { y: 0.022, w: 0.445, d: 0.31, h: 0.04, rot: 0.022, phase: 0.2 },
      { y: 0.06, w: 0.428, d: 0.296, h: 0.038, rot: -0.028, phase: 1.7 },
      { y: 0.096, w: 0.408, d: 0.282, h: 0.036, rot: 0.016, phase: 3.1 },
    ];
    for (const l of layers) {
      const geo = new THREE.ExtrudeGeometry(makeRoundedRectShape(l.w, l.d, 0.024), {
        depth: l.h,
        steps: 3,
        bevelEnabled: true,
        bevelThickness: 0.013,
        bevelSize: 0.012,
        bevelSegments: 5,
      });
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const pz = pos.getZ(i);
        const puff = Math.cos((px / (l.w * 0.55)) * 1.1) * Math.cos((py / (l.d * 0.55)) * 1.1) * 0.0055;
        const drape = Math.sin(px * 18 + l.phase) * 0.0028;
        pos.setZ(i, pz + puff + drape);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, primaryMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = l.rot;
      mesh.position.y = l.y - l.h / 2;
      group.add(mesh);
    }

    // Soft curved fold roll across right edge
    const foldRoll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.292, 24),
      primaryMat
    );
    foldRoll.rotation.x = Math.PI / 2;
    foldRoll.position.set(0.208, 0.075, 0);
    group.add(foldRoll);

    // Twisted hand-knotted fringe tassels tucked softly under front fold
    const tasselMat = new THREE.MeshStandardMaterial({
      color: 0xd9cfc1,
      roughness: 0.96,
      metalness: 0,
    });
    for (let i = -8; i <= 8; i++) {
      if (Math.abs(i) <= 1) continue;
      const tx = i * 0.0235;
      const tasselCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx, 0.015, 0.145),
        new THREE.Vector3(tx + Math.sin(i * 1.3) * 0.004, 0.008, 0.172),
        new THREE.Vector3(tx + Math.cos(i * 1.7) * 0.006, 0.004, 0.198),
      ]);
      const tassel = new THREE.Mesh(new THREE.TubeGeometry(tasselCurve, 8, 0.0034, 6, false), tasselMat);
      group.add(tassel);
    }

    // Warm embossed kraft/cotton belly band with thin brushed-brass foil pinstripe
    const band = new THREE.Mesh(
      new THREE.ExtrudeGeometry(makeRoundedRectShape(0.068, 0.342, 0.009), {
        depth: 0.136,
        bevelEnabled: true,
        bevelThickness: 0.0025,
        bevelSize: 0.0025,
        bevelSegments: 3,
      }),
      new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.82 })
    );
    band.rotation.x = -Math.PI / 2;
    band.position.set(0, 0.002, 0);
    group.add(band);

    const brassFoilMat = new THREE.MeshStandardMaterial({
      color: 0xc9a054,
      metalness: 0.9,
      roughness: 0.22,
    });
    const bandStripe = new THREE.Mesh(
      new THREE.ExtrudeGeometry(makeRoundedRectShape(0.007, 0.347, 0.001), {
        depth: 0.144,
        bevelEnabled: false,
      }),
      brassFoilMat
    );
    bandStripe.rotation.x = -Math.PI / 2;
    bandStripe.position.set(0, 0.001, 0);
    group.add(bandStripe);

    const frontClasp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.006), brassFoilMat);
    frontClasp.position.set(0, 0.072, 0.174);
    group.add(frontClasp);

    setCastReceive(group);
  } else {
    // 'gallery-frame' — stepped architectural museum gallery frame with brass inner fillet & recessed photo
    shadowRadiusX = 0.23;
    shadowRadiusZ = 0.17;

    const frameGroup = new THREE.Group();
    frameGroup.position.set(0, 0.012, 0);
    frameGroup.rotation.x = -0.17;

    // 1. Deep stepped outer architectural frame
    const outerFrame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(makeRoundedRectShape(0.34, 0.278, 0.006), {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.0035,
        bevelSize: 0.0035,
        bevelSegments: 3,
      }),
      primaryMat
    );
    outerFrame.position.y = 0.15;
    frameGroup.add(outerFrame);

    // 2. Brushed champagne-brass inner fillet trim framing the archival mat
    const fillet = new THREE.Mesh(
      new THREE.BoxGeometry(0.298, 0.236, 0.006),
      accentMat
    );
    fillet.position.set(0, 0.15, 0.0295);
    frameGroup.add(fillet);

    // 3. Recessed warm cotton-rag archival mat board
    const matBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(0.288, 0.226),
      new THREE.MeshStandardMaterial({ color: 0xf4efe5, roughness: 0.94 })
    );
    matBoard.position.set(0, 0.15, 0.0332);
    frameGroup.add(matBoard);

    // 4. Crisp recessed hairline inner shadow border
    const photoBackPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.254, 0.194),
      new THREE.MeshStandardMaterial({ color: 0xddd6c9, roughness: 0.96 })
    );
    photoBackPlate.position.set(0, 0.153, 0.0338);
    frameGroup.add(photoBackPlate);

    // Product image canvas surface with subtle gallery glass clearcoat
    const placeholderTex = createFramedPlaceholderTexture(options?.title || 'KOVA Object');
    const photoMat = new THREE.MeshPhysicalMaterial({
      map: placeholderTex,
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
    const maxW = 0.248;
    const maxH = 0.188;
    const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(maxW, maxH), photoMat);
    photoPlane.position.set(0, 0.153, 0.0348);
    frameGroup.add(photoPlane);

    // Subtle tiny solid-brass museum plaque centered on lower mat
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.009, 0.002), accentMat);
    plaque.position.set(0, 0.052, 0.0342);
    frameGroup.add(plaque);

    let cancelled = false;
    let loadedTexture: THREE.Texture | null = null;
    extraDispose.push(() => {
      cancelled = true;
      placeholderTex.dispose();
      loadedTexture?.dispose();
    });

    if (options?.imageUrl) {
      const rawUrl = options.imageUrl.trim();
      let textureUrl = rawUrl;
      if (/^https?:\/\//i.test(rawUrl) && typeof window !== 'undefined') {
        try {
          const parsed = new URL(rawUrl);
          if (parsed.origin !== window.location.origin) {
            textureUrl = `/api/image-proxy?url=${encodeURIComponent(rawUrl)}`;
          }
        } catch {
          textureUrl = rawUrl;
        }
      }

      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        textureUrl,
        (loadedTex) => {
          if (cancelled) {
            loadedTex.dispose();
            return;
          }
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
          loadedTex.magFilter = THREE.LinearFilter;
          loadedTex.needsUpdate = true;

          // Match natural aspect ratio cleanly inside the archival mat bounds
          const img = loadedTex.image as { width?: number; height?: number } | undefined;
          const natW = img?.width || 0;
          const natH = img?.height || 0;
          if (natW > 0 && natH > 0) {
            const aspect = natW / natH;
            let fitW = maxW;
            let fitH = fitW / aspect;
            if (fitH > maxH) {
              fitH = maxH;
              fitW = fitH * aspect;
            }
            photoPlane.scale.set(fitW / maxW, fitH / maxH, 1);
            photoBackPlate.scale.set((fitW + 0.008) / 0.254, (fitH + 0.008) / 0.194, 1);
          }

          loadedTexture = loadedTex;
          photoMat.map = loadedTex;
          photoMat.needsUpdate = true;
          options.onAsyncTextureReady?.();
        },
        undefined,
        () => {
          // Keep clean archival placeholder texture if image cannot load
        }
      );
    }

    // Tapered solid-brass A-frame easel rear struts
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.215, 0.009), accentMat);
      strut.position.set(side * 0.068, 0.102, -0.056);
      strut.rotation.set(0.49, 0, side * 0.14);
      group.add(strut);
    }

    // Dual architectural brass front easel cradles
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.064), accentMat);
      foot.position.set(side * 0.1, 0.007, 0.014);
      group.add(foot);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.008), accentMat);
      lip.position.set(side * 0.1, 0.018, 0.042);
      group.add(lip);
    }

    group.add(frameGroup);
    setCastReceive(group);
  }

  return {
    group,
    primaryMaterials,
    accentMaterials,
    secondaryMaterials,
    emissiveMaterials,
    lampLight,
    lampPoolMesh,
    baseLampIntensity,
    baseEmissiveIntensity,
    shadowRadiusX,
    shadowRadiusZ,
    usesKnitTexture,
    extraDispose,
  };
}

export function applyObjectFinish(
  handles: ModelHandles,
  finish: ObjectFinish,
  lampOn: boolean,
  lampPowerMultiplier: number,
  shared: SharedStudioTextures
) {
  for (const mat of handles.primaryMaterials) {
    if (handles.usesKnitTexture) {
      // Keep ribbed knit stripe texture tinted gently by finish choice
      mat.color.set(finish.hex).lerp(new THREE.Color(0xffffff), 0.28);
      mat.metalness = 0;
      mat.roughness = 0.95;
      mat.clearcoat = 0;
    } else {
      mat.color.set(finish.hex);
      mat.metalness = finish.metalness;
      mat.roughness = finish.roughness;
      mat.clearcoat = finish.clearcoat;
      mat.clearcoatRoughness = finish.clearcoatRoughness;

      if (finish.textureKind === 'metal') {
        mat.bumpMap = shared.brushedMetal.bumpMap || null;
        mat.bumpScale = 0.0014;
        mat.roughnessMap = shared.brushedMetal.roughnessMap || null;
      } else if (finish.textureKind === 'enamel') {
        mat.bumpMap = null;
        mat.bumpScale = 0;
        mat.roughnessMap = null;
      } else {
        mat.bumpMap = shared.ceramicGlaze.bumpMap || null;
        mat.bumpScale = finish.textureKind === 'stone' ? 0.0038 : 0.0018;
        mat.roughnessMap = shared.ceramicGlaze.roughnessMap || null;
      }
    }
    mat.needsUpdate = true;
  }

  for (const mat of handles.accentMaterials) {
    mat.color.set(finish.accentHex);
    mat.needsUpdate = true;
  }
  if (finish.secondaryHex) {
    for (const mat of handles.secondaryMaterials) {
      mat.color.set(finish.secondaryHex);
      mat.needsUpdate = true;
    }
  }

  const activeFactor = lampOn ? lampPowerMultiplier : 0;
  for (const mat of handles.emissiveMaterials) {
    mat.emissiveIntensity = handles.baseEmissiveIntensity * activeFactor;
    mat.needsUpdate = true;
  }
  if (handles.lampLight) {
    handles.lampLight.intensity = handles.baseLampIntensity * activeFactor;
  }
  if (handles.lampPoolMesh) {
    const mat = handles.lampPoolMesh.material as THREE.MeshBasicMaterial;
    mat.opacity = lampOn ? Math.min(0.85, 0.36 * lampPowerMultiplier) : 0;
    handles.lampPoolMesh.visible = lampOn && lampPowerMultiplier > 0.02;
  }
}

export function buildDeskEnvironment(
  surface: DeskSurfacePreset,
  wallHex: string,
  maxAnisotropy: number,
  shared: SharedStudioTextures
): DeskEnvironmentHandles {
  const root = new THREE.Group();
  const propsGroup = new THREE.Group();

  const tabletopMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: surface.roughness,
    metalness: surface.metalness,
  });
  const edgeBandMaterial = new THREE.MeshStandardMaterial({
    color: surface.grainHex,
    roughness: Math.min(1, surface.roughness + 0.08),
    metalness: surface.metalness,
  });
  const legMaterial = new THREE.MeshStandardMaterial({
    color: surface.legHex,
    roughness: 0.48,
    metalness: 0.56,
  });
  const deskMatMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0,
  });
  const wallMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0,
  });
  const windowShadowMat = new THREE.MeshBasicMaterial({
    map: shared.windowShadow,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Tabletop slab strictly at y = 0
  const deskW = 2.74;
  const deskD = 1.18;
  const deskThick = 0.056;
  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(deskW, deskThick, deskD), [
    edgeBandMaterial,
    edgeBandMaterial,
    tabletopMaterial,
    edgeBandMaterial,
    edgeBandMaterial,
    edgeBandMaterial,
  ]);
  tabletop.position.set(0, -deskThick / 2, 0.02);
  tabletop.receiveShadow = true;
  tabletop.castShadow = true;
  root.add(tabletop);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(deskW - 0.18, 0.042, deskD - 0.22), legMaterial);
  apron.position.set(0, -deskThick - 0.021, 0.02);
  root.add(apron);

  const legGeo = new THREE.CylinderGeometry(0.026, 0.017, 0.95, 22);
  const footMat = new THREE.MeshStandardMaterial({ color: 0xc9a054, metalness: 0.9, roughness: 0.25 });
  for (const [lx, lz] of [
    [-deskW / 2 + 0.22, -deskD / 2 + 0.18],
    [deskW / 2 - 0.22, -deskD / 2 + 0.18],
    [-deskW / 2 + 0.22, deskD / 2 - 0.14],
    [deskW / 2 - 0.22, deskD / 2 - 0.14],
  ] as [number, number][]) {
    const leg = new THREE.Mesh(legGeo, legMaterial);
    leg.position.set(lx, -deskThick - 0.475, lz);
    root.add(leg);
    const footCap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.02, 0.045, 20), footMat);
    footCap.position.set(lx, -deskThick - 0.94, lz);
    root.add(footCap);
  }

  // Limewash back wall + subtle sunlit window shadow overlay
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.4), wallMaterial);
  wall.position.set(0, 1.5, -0.62);
  wall.receiveShadow = true;
  root.add(wall);

  const windowOverlay = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.8), windowShadowMat);
  windowOverlay.position.set(-0.35, 1.15, -0.614);
  root.add(windowOverlay);

  // --- Architectural studio wall depth (slatted oak paneling + floating shelf) ---
  const archGroup = new THREE.Group();
  const oakSlatMat = new THREE.MeshStandardMaterial({ color: 0x8e7255, roughness: 0.78, metalness: 0.02 });
  const dadoMat = new THREE.MeshStandardMaterial({ color: 0xb7aa98, roughness: 0.92, metalness: 0 });
  // Stop dado rail cleanly at the right edge of the oak acoustic slat panel
  const rail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.022, 0.018), dadoMat);
  rail.position.set(1.98, 0.56, -0.611);
  archGroup.add(rail);

  // Left vertical oak acoustic slat panel flanking the workspace
  const slatBacking = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x26211c, roughness: 0.96 })
  );
  slatBacking.position.set(-1.38, 1.05, -0.616);
  archGroup.add(slatBacking);

  for (let i = 0; i < 16; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.036, 3.2, 0.024), oakSlatMat);
    slat.position.set(-1.9 + i * 0.07, 1.05, -0.604);
    slat.castShadow = true;
    slat.receiveShadow = true;
    archGroup.add(slat);
  }

  // Right floating oak gallery shelf positioned gracefully inside studio framing
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.03, 0.16), oakSlatMat);
  shelf.position.set(0.76, 0.72, -0.54);
  shelf.castShadow = true;
  shelf.receiveShadow = true;
  archGroup.add(shelf);

  const miniVessel = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.002, 0),
        new THREE.Vector2(0.034, 0),
        new THREE.Vector2(0.044, 0.045),
        new THREE.Vector2(0.028, 0.095),
        new THREE.Vector2(0.02, 0.125),
      ],
      28
    ),
    new THREE.MeshStandardMaterial({ color: 0xb97558, roughness: 0.8 })
  );
  miniVessel.position.set(0.54, 0.735, -0.52);
  archGroup.add(miniVessel);

  const shelfPrintGroup = new THREE.Group();
  shelfPrintGroup.position.set(0.92, 0.885, -0.575);
  shelfPrintGroup.rotation.x = -0.14;
  const spFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.3, 0.018),
    new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.65 })
  );
  shelfPrintGroup.add(spFrame);
  const spMat = new THREE.Mesh(
    new THREE.PlaneGeometry(0.206, 0.266),
    new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.94 })
  );
  spMat.position.z = 0.0098;
  shelfPrintGroup.add(spMat);
  const spArt = new THREE.Mesh(
    new THREE.CircleGeometry(0.062, 32),
    new THREE.MeshStandardMaterial({ color: 0x2c2a27, roughness: 0.88 })
  );
  spArt.position.set(0, 0.015, 0.0108);
  shelfPrintGroup.add(spArt);
  archGroup.add(shelfPrintGroup);
  root.add(archGroup);

  // --- Lifelike flanking scale-reference props ---
  // 1. Woven linen desk mat tucked left with crisp stitched edge border
  const matMesh = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.005, 0.44), deskMatMaterial);
  matMesh.position.set(-0.92, 0.0025, 0.08);
  matMesh.receiveShadow = true;
  propsGroup.add(matMesh);

  // 2. Partially opened sleek aluminum laptop catching studio softbox light
  const laptopMat = new THREE.MeshStandardMaterial({
    color: 0x7b8088,
    metalness: 0.82,
    roughness: 0.26,
    bumpMap: shared.brushedMetal.bumpMap || null,
    bumpScale: 0.0008,
    roughnessMap: shared.brushedMetal.roughnessMap || null,
  });
  const laptopGroup = new THREE.Group();
  laptopGroup.position.set(-0.94, 0.005, 0.02);
  laptopGroup.rotation.y = 0.34;

  const laptopShape = makeRoundedRectShape(0.35, 0.24, 0.014);
  const laptopBody = new THREE.Mesh(
    new THREE.ExtrudeGeometry(laptopShape, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 3,
    }),
    laptopMat
  );
  laptopBody.rotation.x = -Math.PI / 2;
  laptopBody.position.y = 0.003;
  laptopBody.castShadow = true;
  laptopBody.receiveShadow = true;
  laptopGroup.add(laptopBody);

  // Subtle recessed dark keyboard well on base deck
  const kbWell = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.11),
    new THREE.MeshStandardMaterial({ color: 0x1d1f23, roughness: 0.72 })
  );
  kbWell.rotation.x = -Math.PI / 2;
  kbWell.position.set(0, 0.0156, -0.024);
  laptopGroup.add(kbWell);

  const trackpad = new THREE.Mesh(
    new THREE.PlaneGeometry(0.106, 0.066),
    new THREE.MeshStandardMaterial({ color: 0x62676f, roughness: 0.34, metalness: 0.42 })
  );
  trackpad.rotation.x = -Math.PI / 2;
  trackpad.position.set(0, 0.0156, 0.072);
  laptopGroup.add(trackpad);

  // Hinge barrel + naturally opened aluminum lid (105 deg) facing the user
  const hinge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0055, 0.0055, 0.26, 14),
    new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.48, metalness: 0.5 })
  );
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 0.013, -0.116);
  laptopGroup.add(hinge);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.014, -0.116);
  lidPivot.rotation.x = -Math.PI / 2 - 0.26;

  const lidShell = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.006, 0.232), laptopMat);
  lidShell.position.set(0, 0.003, 0.116);
  lidShell.castShadow = true;
  lidShell.receiveShadow = true;
  lidPivot.add(lidShell);

  const lidBezel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.222),
    new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.38, metalness: 0.08 })
  );
  lidBezel.rotation.x = Math.PI / 2;
  lidBezel.position.set(0, -0.0005, 0.116);
  lidPivot.add(lidBezel);

  const lidScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.316, 0.198),
    new THREE.MeshPhysicalMaterial({
      color: 0x1c2027,
      emissive: 0x0e131b,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    })
  );
  lidScreen.rotation.x = Math.PI / 2;
  lidScreen.position.set(0, -0.0011, 0.118);
  lidPivot.add(lidScreen);
  laptopGroup.add(lidPivot);

  const laptopShadow = createContactShadowMesh(0.21, 0.15, shared.contactShadow, 0.001, 0.78);
  laptopGroup.add(laptopShadow);
  propsGroup.add(laptopGroup);

  // 3. Cloth-bound architectural monographs with embossed typography
  const book1Pages = new THREE.MeshStandardMaterial({ color: 0xe6ded0, roughness: 0.96 });
  const book1Top = new THREE.MeshStandardMaterial({
    map: shared.bookCoverBottom,
    roughness: 0.88,
  });
  const book1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.028, 0.36),
    [book1Top, book1Top, book1Top, book1Top, book1Pages, book1Pages]
  );
  book1.position.set(0.88, 0.014, -0.14);
  book1.rotation.y = -0.18;
  book1.castShadow = true;
  book1.receiveShadow = true;
  propsGroup.add(book1);

  const bookShadow = createContactShadowMesh(0.19, 0.22, shared.contactShadow, 0.002, 0.78);
  bookShadow.position.set(0.88, 0.002, -0.14);
  propsGroup.add(bookShadow);

  const book2Top = new THREE.MeshStandardMaterial({
    map: shared.bookCoverTop,
    roughness: 0.86,
  });
  const book2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.225, 0.024, 0.295),
    [book2Top, book2Top, book2Top, book2Top, book1Pages, book1Pages]
  );
  book2.position.set(0.87, 0.04, -0.15);
  book2.rotation.y = -0.05;
  book2.castShadow = true;
  book2.receiveShadow = true;
  propsGroup.add(book2);

  // 4. Speckled stoneware ribbed vase with sculptural organic leaves
  const vaseMat = new THREE.MeshStandardMaterial({
    color: 0xd0c4b3,
    roughness: 0.68,
    metalness: 0.02,
    bumpMap: shared.ceramicGlaze.bumpMap || null,
    bumpScale: 0.0034,
    roughnessMap: shared.ceramicGlaze.roughnessMap || null,
  });
  const vaseProfile = [
    new THREE.Vector2(0.002, 0),
    new THREE.Vector2(0.044, 0),
    new THREE.Vector2(0.058, 0.055),
    new THREE.Vector2(0.05, 0.145),
    new THREE.Vector2(0.027, 0.205),
    new THREE.Vector2(0.025, 0.242),
    new THREE.Vector2(0.032, 0.248),
    new THREE.Vector2(0.02, 0.246),
    new THREE.Vector2(0.018, 0.19),
  ];
  const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 44), vaseMat);
  vase.position.set(0.73, 0, -0.35);
  vase.castShadow = true;
  vase.receiveShadow = true;
  propsGroup.add(vase);

  const vaseShadow = createContactShadowMesh(0.072, 0.072, shared.contactShadow, 0.002, 0.84);
  vaseShadow.position.set(0.73, 0.002, -0.35);
  propsGroup.add(vaseShadow);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f4134, roughness: 0.92 });
  const leafGeo = makeLeafGeometry();
  const leafMatA = new THREE.MeshStandardMaterial({
    color: 0x5c725a,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const leafMatB = new THREE.MeshStandardMaterial({
    color: 0x768a6d,
    roughness: 0.74,
    side: THREE.DoubleSide,
  });

  const branchA = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.73, 0.22, -0.35),
    new THREE.Vector3(0.69, 0.37, -0.335),
    new THREE.Vector3(0.62, 0.51, -0.31),
  ]);
  propsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(branchA, 18, 0.0032, 6, false), stemMat));

  const branchB = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.73, 0.22, -0.35),
    new THREE.Vector3(0.77, 0.35, -0.325),
    new THREE.Vector3(0.845, 0.45, -0.292),
  ]);
  propsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(branchB, 16, 0.0028, 6, false), stemMat));

  const branchC = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.73, 0.22, -0.35),
    new THREE.Vector3(0.735, 0.39, -0.34),
    new THREE.Vector3(0.755, 0.54, -0.305),
  ]);
  propsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(branchC, 16, 0.0025, 6, false), stemMat));

  const leafPlacements: Array<[number, number, number, number, number, boolean]> = [
    [0.682, 0.355, -0.33, 0.38, 0.65, true],
    [0.658, 0.415, -0.32, 0.22, -0.58, false],
    [0.62, 0.508, -0.31, 0.35, 0.24, true],
    [0.772, 0.33, -0.322, 0.3, -0.45, false],
    [0.808, 0.39, -0.304, 0.42, 0.55, true],
    [0.848, 0.45, -0.292, 0.28, -0.25, false],
    [0.73, 0.38, -0.34, 0.24, -0.62, true],
    [0.742, 0.44, -0.328, 0.36, 0.52, false],
    [0.75, 0.495, -0.316, 0.18, -0.35, true],
    [0.756, 0.545, -0.304, 0.32, 0.18, false],
  ];
  for (const [lx, ly, lz, rx, rz, alt] of leafPlacements) {
    const leaf = new THREE.Mesh(leafGeo, alt ? leafMatA : leafMatB);
    leaf.position.set(lx, ly, lz);
    leaf.scale.set(0.95, 1.15, 1);
    leaf.rotation.set(rx, rz * 0.4, rz);
    propsGroup.add(leaf);
  }

  root.add(propsGroup);

  const env: DeskEnvironmentHandles = {
    root,
    propsGroup,
    tabletopMaterial,
    edgeBandMaterial,
    legMaterial,
    deskMatMaterial,
    wallMaterial,
    windowShadowMat,
    currentTextures: null,
    currentMatTex: null,
    currentWallTex: null,
    dispose: () => {
      env.currentTextures?.dispose();
      env.currentMatTex?.dispose();
      env.currentWallTex?.dispose();
    },
  };

  applyDeskSurface(env, surface, maxAnisotropy);
  applyWallTone(env, wallHex, maxAnisotropy);
  return env;
}

export function applyDeskSurface(
  env: DeskEnvironmentHandles,
  surface: DeskSurfacePreset,
  maxAnisotropy: number
) {
  env.currentTextures?.dispose();
  env.currentMatTex?.dispose();

  const textures =
    surface.kind === 'wood'
      ? createWoodTextures(surface.baseHex, surface.grainHex, 1, 1, maxAnisotropy)
      : createStoneTextures(surface.baseHex, surface.grainHex, surface.kind, maxAnisotropy);

  env.currentTextures = textures;
  env.tabletopMaterial.map = textures.map;
  env.tabletopMaterial.bumpMap = textures.bumpMap || null;
  env.tabletopMaterial.bumpScale = surface.kind === 'wood' ? 0.0036 : 0.0028;
  env.tabletopMaterial.roughnessMap = textures.roughnessMap || null;
  env.tabletopMaterial.color.set(0xffffff);
  env.tabletopMaterial.roughness = surface.roughness;
  env.tabletopMaterial.metalness = surface.metalness;
  env.tabletopMaterial.needsUpdate = true;

  env.edgeBandMaterial.color.set(surface.grainHex);
  env.edgeBandMaterial.roughness = Math.min(1, surface.roughness + 0.06);
  env.edgeBandMaterial.needsUpdate = true;

  env.legMaterial.color.set(surface.legHex);
  env.legMaterial.needsUpdate = true;

  const matTex = createLinenTexture(surface.matHex, maxAnisotropy);
  env.currentMatTex = matTex;
  env.deskMatMaterial.map = matTex;
  env.deskMatMaterial.color.set(0xffffff);
  env.deskMatMaterial.needsUpdate = true;
}

export function applyWallTone(
  env: DeskEnvironmentHandles,
  wallHex: string,
  maxAnisotropy: number
) {
  env.currentWallTex?.dispose();
  const wallTex = createPlasterWallTexture(wallHex, maxAnisotropy);
  env.currentWallTex = wallTex;
  env.wallMaterial.map = wallTex;
  env.wallMaterial.color.set(0xffffff);
  env.wallMaterial.needsUpdate = true;
}
