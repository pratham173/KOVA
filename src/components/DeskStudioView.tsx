import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowLeft,
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Hand,
  Lamp,
  Layers,
  Moon,
  Move,
  Palette,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sun,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { formatCurrency } from '../lib/commerce';
import type { Product } from '../types/store';
import {
  CAMERA_PRESETS,
  DEFAULT_DESK_CATALOGUE,
  DESK_BOUNDS,
  DESK_SURFACES,
  LIGHTING_MOODS,
  MAX_PLACED_OBJECTS,
  OBJECT_FINISHES,
  SCALE_BOUNDS,
  clampPlacement,
  clampRotationDeg,
  clampScale,
  findOpenDeskSlot,
  formatCoordCm,
  getCameraPresetById,
  getDeskSurfaceById,
  getFinishById,
  getLightingMoodById,
  isLampModel,
  mapProductsToDeskCatalogue,
  resolveSculptedModelKind,
  type CameraPresetId,
  type DeskStudioProduct,
  type LightingMoodId,
  type PlacedDeskItem,
} from '../lib/deskStudioConfig';
import {
  applyDeskSurface,
  applyObjectFinish,
  applyWallTone,
  buildContactShadow,
  buildDeskEnvironment,
  buildProductModel,
  buildSelectionRing,
  createSharedStudioTextures,
  type DeskEnvironmentHandles,
  type ModelHandles,
  type SharedStudioTextures,
} from '../lib/deskProceduralModels';
import { buildStudioEnvScene } from '../lib/deskProceduralTextures';

type DockTab = 'color' | 'desk' | 'object' | 'scene';
type InteractionMode = 'auto' | 'move';

interface PlacedSceneInstance {
  instanceId: string;
  holder: THREE.Group;
  handles: ModelHandles;
  shadowMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  modelKind: string;
  imageUrl?: string;
  targetX: number;
  targetZ: number;
  targetRotY: number;
  targetScale: number;
}

const SOFTWARE_GL_RE = /SwiftShader|llvmpipe|Software|VirtualBox|Mesa OffScreen/i;

function disposeObjectSubtree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) m?.dispose();
    }
  });
}

function getQueryProductSlug(): string {
  if (typeof window === 'undefined') return '';
  return (new URLSearchParams(window.location.search).get('product') || '').trim().toLowerCase();
}

let instanceCounter = 1;
function nextInstanceId(): string {
  instanceCounter += 1;
  return `obj-${instanceCounter}`;
}

function createInitialPlacedItem(slug?: string): PlacedDeskItem {
  const match =
    (slug && DEFAULT_DESK_CATALOGUE.find((p) => p.slug.toLowerCase() === slug.toLowerCase())) ||
    DEFAULT_DESK_CATALOGUE[0];
  return {
    instanceId: 'obj-1',
    slug: match.slug,
    modelKind: match.modelKind,
    finishId: match.recommendedFinishId,
    x: 0,
    z: 0,
    rotationDeg: 18,
    scale: 1,
    lampOn: true,
    imageUrl: match.image,
  };
}

export function DeskStudioView() {
  const { path, navigate, theme, toggleTheme, addToCart, catalogVersion } = useStore();
  const isDark = theme === 'dark';

  const initialQuerySlug = useMemo(() => getQueryProductSlug(), []);
  const initialQueryKnownLocally = useMemo(
    () =>
      !initialQuerySlug ||
      DEFAULT_DESK_CATALOGUE.some((p) => p.slug.toLowerCase() === initialQuerySlug.toLowerCase()),
    [initialQuerySlug]
  );

  const [catalogue, setCatalogue] = useState<DeskStudioProduct[]>(DEFAULT_DESK_CATALOGUE);
  const [resolvingInitialSlug, setResolvingInitialSlug] = useState<boolean>(
    !initialQueryKnownLocally
  );
  const [focusTick, setFocusTick] = useState(0);
  const [items, setItems] = useState<PlacedDeskItem[]>(() => [
    createInitialPlacedItem(initialQuerySlug),
  ]);
  const [selectedId, setSelectedId] = useState<string>('obj-1');
  const [deskId, setDeskId] = useState<string>('natural-oak');
  const [moodId, setMoodId] = useState<LightingMoodId>('daylight');
  const [cameraId, setCameraId] = useState<CameraPresetId>('perspective');
  const [showProps, setShowProps] = useState<boolean>(true);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(false);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('auto');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dockTab, setDockTab] = useState<DockTab>('color');
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState<boolean>(false);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);

  const userInteractedRef = useRef(false);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const selectedItem = useMemo(
    () => items.find((i) => i.instanceId === selectedId) || items[0],
    [items, selectedId]
  );

  const activeProduct = useMemo(() => {
    return (
      catalogue.find((p) => p.slug.toLowerCase() === selectedItem.slug.toLowerCase()) ||
      catalogue[0]
    );
  }, [catalogue, selectedItem.slug]);

  const activeFinish = useMemo(() => getFinishById(selectedItem.finishId), [selectedItem.finishId]);
  const activeDesk = useMemo(() => getDeskSurfaceById(deskId), [deskId]);
  const activeMood = useMemo(() => getLightingMoodById(moodId), [moodId]);
  const productIsLamp = isLampModel(selectedItem.modelKind);
  const hudIsDark = isDark || moodId === 'evening';

  useEffect(() => {
    const onFocus = () => setFocusTick((t) => t + 1);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  // Fetch live catalogue from API and preserve user selections
  useEffect(() => {
    let active = true;
    apiFetch<{ products: Product[] }>('/api/products')
      .then((res) => {
        if (!active || !Array.isArray(res.products)) return;
        const mapped = mapProductsToDeskCatalogue(res.products);
        setCatalogue(mapped);
        const querySlug = getQueryProductSlug();
        if (querySlug && !userInteractedRef.current) {
          const found = mapped.find((p) => p.slug.toLowerCase() === querySlug);
          if (found) {
            setItems([
              {
                instanceId: 'obj-1',
                slug: found.slug,
                modelKind: found.modelKind,
                finishId: found.recommendedFinishId,
                x: 0,
                z: 0,
                rotationDeg: 18,
                scale: 1,
                lampOn: true,
                imageUrl: found.image,
              },
            ]);
            setSelectedId('obj-1');
          }
        }
        setResolvingInitialSlug(false);
      })
      .catch(() => {
        if (active) setResolvingInitialSlug(false);
      });
    return () => {
      active = false;
    };
  }, [catalogVersion, focusTick]);

  // Sync URL query param on client navigation
  useEffect(() => {
    const queryPart = path.includes('?') ? path.split('?')[1] : '';
    const slugParam = (new URLSearchParams(queryPart).get('product') || '').trim().toLowerCase();
    if (!slugParam) return;
    const match = catalogue.find((p) => p.slug.toLowerCase() === slugParam);
    if (match && items.length === 1 && items[0].slug.toLowerCase() !== slugParam && !userInteractedRef.current) {
      setItems([
        {
          instanceId: 'obj-1',
          slug: match.slug,
          modelKind: match.modelKind,
          finishId: match.recommendedFinishId,
          x: 0,
          z: 0,
          rotationDeg: 18,
          scale: 1,
          lampOn: true,
          imageUrl: match.image,
        },
      ]);
      setSelectedId('obj-1');
    }
  }, [path, catalogue, items]);

  // Keyboard shortcuts: H toggles dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const updateSelectedItem = (patch: Partial<PlacedDeskItem>) => {
    userInteractedRef.current = true;
    setItems((prev) =>
      prev.map((item) => (item.instanceId === selectedId ? { ...item, ...patch } : item))
    );
  };

  // Three.js imperative engine ref
  const engineRef = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    keyLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    rimLight: THREE.DirectionalLight;
    envHandles: DeskEnvironmentHandles;
    shared: SharedStudioTextures;
    objectsRoot: THREE.Group;
    instances: Map<string, PlacedSceneInstance>;
    currentDeskId: string;
    currentWallHex: string;
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    targetCamPos: THREE.Vector3 | null;
    targetCamLook: THREE.Vector3 | null;
    targetCamFov: number | null;
    requestRender: () => void;
  } | null>(null);

  const stateRef = useRef({
    items,
    selectedId,
    activeDesk,
    activeMood,
    catalogue,
    showProps,
    snapToGrid,
    interactionMode,
    isDark,
  });
  stateRef.current = {
    items,
    selectedId,
    activeDesk,
    activeMood,
    catalogue,
    showProps,
    snapToGrid,
    interactionMode,
    isDark,
  };

  // Mount Three.js scene ONCE
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('3D preview is unavailable in this browser environment.');
      return;
    }

    const gl = renderer.getContext();
    let gpuRenderer = '';
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) gpuRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    } catch {
      gpuRenderer = '';
    }
    const isSoftwareGl = SOFTWARE_GL_RE.test(gpuRenderer);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    const scene = new THREE.Scene();
    const initialMood = stateRef.current.activeMood;
    const initialBg = stateRef.current.isDark ? initialMood.bgDark : initialMood.bgLight;
    const initialWall = stateRef.current.isDark ? initialMood.wallDark : initialMood.wallLight;
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.Fog(initialBg, 5.4, 12);

    // Rich custom studio softbox PMREM reflections (cures flat plastic CGI look!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studioEnvScene = buildStudioEnvScene();
    const envTarget = pmrem.fromScene(studioEnvScene, 0.035);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = stateRef.current.isDark
      ? initialMood.envIntensityDark
      : initialMood.envIntensityLight;
    pmrem.dispose();
    disposeObjectSubtree(studioEnvScene);

    const initCam = getCameraPresetById('perspective');
    const camera = new THREE.PerspectiveCamera(initCam.fov, width / height, 0.08, 28);
    camera.position.set(...initCam.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 0.65;
    controls.maxDistance = 3.2;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    const keyLight = new THREE.DirectionalLight(
      initialMood.keyColor,
      stateRef.current.isDark ? initialMood.keyIntensityDark : initialMood.keyIntensityLight
    );
    keyLight.position.set(...initialMood.keyPosition);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 9;
    keyLight.shadow.camera.left = -1.7;
    keyLight.shadow.camera.right = 1.7;
    keyLight.shadow.camera.top = 1.5;
    keyLight.shadow.camera.bottom = -1.0;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(
      stateRef.current.isDark ? initialMood.hemiSkyDark : initialMood.hemiSkyLight,
      stateRef.current.isDark ? initialMood.hemiGroundDark : initialMood.hemiGroundLight,
      stateRef.current.isDark ? initialMood.hemiIntensityDark : initialMood.hemiIntensityLight
    );
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(initialMood.rimColor, initialMood.rimIntensity);
    rimLight.position.set(...initialMood.rimPosition);
    scene.add(rimLight);

    const shared = createSharedStudioTextures(maxAnisotropy);
    const envHandles = buildDeskEnvironment(
      stateRef.current.activeDesk,
      initialWall,
      maxAnisotropy,
      shared
    );
    envHandles.propsGroup.visible = stateRef.current.showProps;
    envHandles.windowShadowMat.opacity = stateRef.current.isDark
      ? initialMood.windowShadowOpacity * 0.3
      : initialMood.windowShadowOpacity;
    scene.add(envHandles.root);

    const objectsRoot = new THREE.Group();
    scene.add(objectsRoot);

    const instances = new Map<string, PlacedSceneInstance>();

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let drawDirty = false;
    let drawing = false;
    let lastTickMs = performance.now();

    const afterDraw = (done: () => void) => {
      if (!isSoftwareGl) {
        done();
        return;
      }
      const gl2 = gl as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        const poll = () => {
          if (disposed || !sync) return;
          if (gl2.getSyncParameter(sync, gl2.SYNC_STATUS) === gl2.SIGNALED) {
            gl2.deleteSync(sync);
            done();
          } else {
            timerId = window.setTimeout(poll, 16);
          }
        };
        timerId = window.setTimeout(poll, 12);
      } else {
        timerId = window.setTimeout(done, 80);
      }
    };

    const tick = () => {
      rafId = 0;
      if (disposed || drawing) return;
      drawDirty = false;
      drawing = true;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTickMs) / 1000));
      lastTickMs = now;
      let needsMore = false;
      const eng = engineRef.current;

      if (eng) {
        if (eng.targetCamPos && eng.targetCamLook) {
          if (isSoftwareGl) {
            camera.position.copy(eng.targetCamPos);
            controls.target.copy(eng.targetCamLook);
            if (eng.targetCamFov !== null) {
              camera.fov = eng.targetCamFov;
              camera.updateProjectionMatrix();
            }
            eng.targetCamPos = null;
            eng.targetCamLook = null;
            eng.targetCamFov = null;
          } else {
            const k = 7.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, eng.targetCamPos.x, k, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, eng.targetCamPos.y, k, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, eng.targetCamPos.z, k, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, eng.targetCamLook.x, k, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, eng.targetCamLook.y, k, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, eng.targetCamLook.z, k, dt);
            if (eng.targetCamFov !== null) {
              camera.fov = THREE.MathUtils.damp(camera.fov, eng.targetCamFov, k, dt);
              camera.updateProjectionMatrix();
            }
            if (
              camera.position.distanceTo(eng.targetCamPos) < 0.004 &&
              controls.target.distanceTo(eng.targetCamLook) < 0.004
            ) {
              camera.position.copy(eng.targetCamPos);
              controls.target.copy(eng.targetCamLook);
              eng.targetCamPos = null;
              eng.targetCamLook = null;
              eng.targetCamFov = null;
            } else {
              needsMore = true;
            }
          }
        }

        for (const inst of eng.instances.values()) {
          if (isSoftwareGl) {
            inst.holder.position.set(inst.targetX, 0, inst.targetZ);
            inst.holder.rotation.y = inst.targetRotY;
            inst.holder.scale.setScalar(inst.targetScale);
          } else {
            const nx = THREE.MathUtils.damp(inst.holder.position.x, inst.targetX, 14, dt);
            const nz = THREE.MathUtils.damp(inst.holder.position.z, inst.targetZ, 14, dt);
            const nr = THREE.MathUtils.damp(inst.holder.rotation.y, inst.targetRotY, 12, dt);
            const ns = THREE.MathUtils.damp(inst.holder.scale.x, inst.targetScale, 12, dt);
            inst.holder.position.set(nx, 0, nz);
            inst.holder.rotation.y = nr;
            inst.holder.scale.setScalar(ns);
            if (
              Math.abs(nx - inst.targetX) > 0.001 ||
              Math.abs(nz - inst.targetZ) > 0.001 ||
              Math.abs(nr - inst.targetRotY) > 0.002 ||
              Math.abs(ns - inst.targetScale) > 0.002
            ) {
              needsMore = true;
            }
          }
        }
      }

      controls.update();
      renderer.render(scene, camera);

      afterDraw(() => {
        drawing = false;
        if (!disposed && (needsMore || drawDirty)) {
          scheduleRender();
        }
      });
    };

    const scheduleRender = () => {
      if (disposed) return;
      drawDirty = true;
      if (!rafId && !drawing) {
        rafId = requestAnimationFrame(tick);
      }
    };

    // --- True User-Controlled Raycast Drag & Drop on Desk Plane ---
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();
    const dragOffset = new THREE.Vector3();
    let activeDragInstanceId: string | null = null;
    let movedDuringDrag = false;
    let startedInMoveMode = false;
    let downX = 0;
    let downY = 0;

    const setPointerFromEvent = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const safeCapture = (pointerId: number) => {
      try {
        renderer.domElement.setPointerCapture?.(pointerId);
      } catch {
        // Ignore synthetic events without an active pointer ID
      }
    };

    const safeRelease = (pointerId: number) => {
      try {
        renderer.domElement.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore if not captured
      }
    };

    const hitTestObjects = (): string | null => {
      raycaster.setFromCamera(pointerNdc, camera);
      const modelTargets: THREE.Object3D[] = [];
      for (const inst of instances.values()) {
        modelTargets.push(inst.handles.group);
      }
      const hits = raycaster.intersectObjects(modelTargets, true);
      for (const h of hits) {
        let cur: THREE.Object3D | null = h.object;
        while (cur && cur !== objectsRoot) {
          if (typeof cur.userData?.instanceId === 'string') {
            return cur.userData.instanceId;
          }
          cur = cur.parent;
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      setPointerFromEvent(e);
      const hitId = hitTestObjects();

      if (hitId) {
        e.stopPropagation();
        e.stopImmediatePropagation();
        userInteractedRef.current = true;
        setSelectedId(hitId);
        activeDragInstanceId = hitId;
        movedDuringDrag = false;
        startedInMoveMode = false;
        downX = e.clientX;
        downY = e.clientY;
        const inst = instances.get(hitId);
        if (inst && raycaster.ray.intersectPlane(deskPlane, hitPoint)) {
          dragOffset.set(inst.holder.position.x - hitPoint.x, 0, inst.holder.position.z - hitPoint.z);
          inst.ringMesh.visible = true;
        }
        controls.enabled = false;
        setDraggingId(hitId);
        renderer.domElement.style.cursor = 'grabbing';
        safeCapture(e.pointerId);
        scheduleRender();
      } else if (stateRef.current.interactionMode === 'move') {
        // In explicit Place mode, clicking/dragging anywhere on the desk places the selected item
        const selId = stateRef.current.selectedId;
        const inst = instances.get(selId);
        raycaster.setFromCamera(pointerNdc, camera);
        if (inst && raycaster.ray.intersectPlane(deskPlane, hitPoint)) {
          e.stopPropagation();
          e.stopImmediatePropagation();
          userInteractedRef.current = true;
          activeDragInstanceId = selId;
          movedDuringDrag = false;
          startedInMoveMode = true;
          downX = e.clientX;
          downY = e.clientY;
          dragOffset.set(0, 0, 0);
          const next = clampPlacement(hitPoint.x, hitPoint.z, stateRef.current.snapToGrid);
          inst.targetX = next.x;
          inst.targetZ = next.z;
          inst.holder.position.set(next.x, 0, next.z);
          inst.ringMesh.visible = true;
          controls.enabled = false;
          setDraggingId(selId);
          renderer.domElement.style.cursor = 'grabbing';
          safeCapture(e.pointerId);
          scheduleRender();
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      setPointerFromEvent(e);
      if (activeDragInstanceId) {
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 3) {
          movedDuringDrag = true;
        }
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(deskPlane, hitPoint)) {
          const next = clampPlacement(
            hitPoint.x + dragOffset.x,
            hitPoint.z + dragOffset.z,
            stateRef.current.snapToGrid
          );
          const inst = instances.get(activeDragInstanceId);
          if (inst) {
            inst.targetX = next.x;
            inst.targetZ = next.z;
            inst.holder.position.set(next.x, 0, next.z);
            inst.ringMesh.visible = true;
            scheduleRender();
          }
        }
        return;
      }

      // Hover cursor affordance
      if (stateRef.current.interactionMode === 'move') {
        renderer.domElement.style.cursor = 'move';
      } else {
        const hoverId = hitTestObjects();
        renderer.domElement.style.cursor = hoverId ? 'grab' : '';
      }
    };

    const finishDrag = (e: PointerEvent) => {
      if (!activeDragInstanceId) return;
      e.stopPropagation();
      e.stopImmediatePropagation();
      const doneId = activeDragInstanceId;
      const shouldCommit = movedDuringDrag || startedInMoveMode;
      const inst = instances.get(doneId);
      activeDragInstanceId = null;
      startedInMoveMode = false;
      controls.enabled = true;
      setDraggingId(null);
      renderer.domElement.style.cursor =
        stateRef.current.interactionMode === 'move' ? 'move' : '';
      safeRelease(e.pointerId);

      if (inst && shouldCommit) {
        const finalPos = clampPlacement(inst.targetX, inst.targetZ, stateRef.current.snapToGrid);
        inst.targetX = finalPos.x;
        inst.targetZ = finalPos.z;
        inst.holder.position.set(finalPos.x, 0, finalPos.z);
        setItems((prev) =>
          prev.map((item) =>
            item.instanceId === doneId ? { ...item, x: finalPos.x, z: finalPos.z } : item
          )
        );
      }
      scheduleRender();
    };

    // Capture phase ensures object drag & Place mode run BEFORE OrbitControls sees pointer events
    renderer.domElement.addEventListener('pointerdown', onPointerDown, true);
    renderer.domElement.addEventListener('pointermove', onPointerMove, true);
    renderer.domElement.addEventListener('pointerup', finishDrag, true);
    renderer.domElement.addEventListener('pointercancel', finishDrag, true);

    const onControlsStart = () => {
      if (engineRef.current) {
        engineRef.current.targetCamPos = null;
        engineRef.current.targetCamLook = null;
        engineRef.current.targetCamFov = null;
      }
    };
    const onControlsChange = () => scheduleRender();
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', onControlsChange);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context paused. Reopen this view to restore.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      scheduleRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const rw = Math.max(240, Math.floor(entry.contentRect.width));
      const rh = Math.max(240, Math.floor(entry.contentRect.height));
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      scheduleRender();
    });
    ro.observe(container);

    engineRef.current = {
      scene,
      renderer,
      camera,
      controls,
      keyLight,
      hemiLight,
      rimLight,
      envHandles,
      shared,
      objectsRoot,
      instances,
      currentDeskId: stateRef.current.activeDesk.id,
      currentWallHex: initialWall,
      isSoftwareGl,
      maxAnisotropy,
      targetCamPos: null,
      targetCamLook: null,
      targetCamFov: null,
      requestRender: scheduleRender,
    };

    scheduleRender();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown, true);
      renderer.domElement.removeEventListener('pointermove', onPointerMove, true);
      renderer.domElement.removeEventListener('pointerup', finishDrag, true);
      renderer.domElement.removeEventListener('pointercancel', finishDrag, true);
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      for (const inst of instances.values()) {
        for (const fn of inst.handles.extraDispose) fn();
      }
      disposeObjectSubtree(objectsRoot);
      disposeObjectSubtree(envHandles.root);
      envHandles.dispose();
      shared.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, []);

  // Sync placed items array -> Three.js scene instances
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (resolvingInitialSlug) {
      eng.requestRender();
      return;
    }

    const liveIds = new Set(items.map((i) => i.instanceId));

    // Remove deleted instances
    for (const [id, inst] of eng.instances.entries()) {
      if (!liveIds.has(id)) {
        eng.objectsRoot.remove(inst.holder);
        for (const fn of inst.handles.extraDispose) fn();
        disposeObjectSubtree(inst.holder);
        eng.instances.delete(id);
      }
    }

    // Add or update active instances
    for (const item of items) {
      let inst = eng.instances.get(item.instanceId);
      const needsRebuild =
        !inst ||
        inst.modelKind !== item.modelKind ||
        (item.modelKind === 'gallery-frame' && inst.imageUrl !== item.imageUrl);

      if (needsRebuild) {
        if (inst) {
          eng.objectsRoot.remove(inst.holder);
          for (const fn of inst.handles.extraDispose) fn();
          disposeObjectSubtree(inst.holder);
          eng.instances.delete(item.instanceId);
        }

        const catMatch = stateRef.current.catalogue.find(
          (p) => p.slug.toLowerCase() === item.slug.toLowerCase()
        );
        const holder = new THREE.Group();
        holder.userData.instanceId = item.instanceId;
        holder.position.set(item.x, 0, item.z);
        holder.rotation.y = THREE.MathUtils.degToRad(clampRotationDeg(item.rotationDeg));
        holder.scale.setScalar(clampScale(item.scale));

        const handles = buildProductModel(item.modelKind, eng.isSoftwareGl, eng.shared, {
          imageUrl: item.imageUrl || catMatch?.image,
          title: catMatch?.name || 'KOVA Object',
          onAsyncTextureReady: () => eng.requestRender(),
        });
        const shadowMesh = buildContactShadow(
          handles.shadowRadiusX,
          handles.shadowRadiusZ,
          eng.shared.contactShadow
        );
        const ringMesh = buildSelectionRing(
          Math.max(handles.shadowRadiusX, handles.shadowRadiusZ),
          eng.shared.selectionRing
        );
        holder.add(shadowMesh);
        holder.add(ringMesh);
        holder.add(handles.group);
        eng.objectsRoot.add(holder);

        const created: PlacedSceneInstance = {
          instanceId: item.instanceId,
          holder,
          handles,
          shadowMesh,
          ringMesh,
          modelKind: item.modelKind,
          imageUrl: item.imageUrl,
          targetX: item.x,
          targetZ: item.z,
          targetRotY: THREE.MathUtils.degToRad(clampRotationDeg(item.rotationDeg)),
          targetScale: clampScale(item.scale),
        };
        eng.instances.set(item.instanceId, created);
        inst = created;
      }

      if (!inst) continue;

      const finish = getFinishById(item.finishId);
      applyObjectFinish(
        inst.handles,
        finish,
        item.lampOn,
        activeMood.lampPowerMultiplier,
        eng.shared
      );

      inst.targetX = item.x;
      inst.targetZ = item.z;
      inst.targetRotY = THREE.MathUtils.degToRad(clampRotationDeg(item.rotationDeg));
      inst.targetScale = clampScale(item.scale);

      // Show crisp selection ring when dragging OR when multiple objects are placed
      const isSelected = item.instanceId === selectedId;
      inst.ringMesh.visible = isSelected && (draggingId === selectedId || items.length > 1);
    }

    eng.requestRender();
  }, [items, selectedId, draggingId, activeMood.lampPowerMultiplier, resolvingInitialSlug]);

  // Sync desk surface
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || eng.currentDeskId === activeDesk.id) return;
    applyDeskSurface(eng.envHandles, activeDesk, eng.maxAnisotropy);
    eng.currentDeskId = activeDesk.id;
    eng.requestRender();
  }, [activeDesk]);

  // Sync lighting mood & theme
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    const bgHex = isDark ? activeMood.bgDark : activeMood.bgLight;
    const wallHex = isDark ? activeMood.wallDark : activeMood.wallLight;
    eng.scene.background = new THREE.Color(bgHex);
    if (eng.scene.fog instanceof THREE.Fog) eng.scene.fog.color.set(bgHex);

    eng.keyLight.color.set(activeMood.keyColor);
    eng.keyLight.intensity = isDark ? activeMood.keyIntensityDark : activeMood.keyIntensityLight;
    eng.keyLight.position.set(...activeMood.keyPosition);

    eng.hemiLight.color.set(isDark ? activeMood.hemiSkyDark : activeMood.hemiSkyLight);
    eng.hemiLight.groundColor.set(isDark ? activeMood.hemiGroundDark : activeMood.hemiGroundLight);
    eng.hemiLight.intensity = isDark ? activeMood.hemiIntensityDark : activeMood.hemiIntensityLight;

    eng.rimLight.color.set(activeMood.rimColor);
    eng.rimLight.intensity = activeMood.rimIntensity;
    eng.rimLight.position.set(...activeMood.rimPosition);

    eng.scene.environmentIntensity = isDark
      ? activeMood.envIntensityDark
      : activeMood.envIntensityLight;
    eng.renderer.toneMappingExposure = isDark ? activeMood.exposureDark : activeMood.exposureLight;
    eng.envHandles.windowShadowMat.opacity = isDark
      ? activeMood.windowShadowOpacity * 0.28
      : activeMood.windowShadowOpacity;

    if (eng.currentWallHex !== wallHex) {
      applyWallTone(eng.envHandles, wallHex, eng.maxAnisotropy);
      eng.currentWallHex = wallHex;
    }

    eng.requestRender();
  }, [activeMood, isDark]);

  // Sync props toggle
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.envHandles.propsGroup.visible = showProps;
    eng.requestRender();
  }, [showProps]);

  const handleSelectCamera = (nextId: CameraPresetId) => {
    setCameraId(nextId);
    const eng = engineRef.current;
    if (!eng) return;
    const preset = getCameraPresetById(nextId);
    eng.targetCamPos = new THREE.Vector3(...preset.position);
    eng.targetCamLook = new THREE.Vector3(...preset.target);
    eng.targetCamFov = preset.fov;
    eng.requestRender();
  };

  const handleResetView = () => {
    setCameraId('perspective');
    updateSelectedItem({ x: 0, z: 0, rotationDeg: 18, scale: 1 });
    const eng = engineRef.current;
    if (!eng) return;
    const preset = getCameraPresetById('perspective');
    eng.targetCamPos = new THREE.Vector3(...preset.position);
    eng.targetCamLook = new THREE.Vector3(...preset.target);
    eng.targetCamFov = preset.fov;
    eng.requestRender();
  };

  const handleReplaceSelectedProduct = (prod: DeskStudioProduct) => {
    userInteractedRef.current = true;
    setAddedFeedback(false);
    setItems((prev) =>
      prev.map((item) =>
        item.instanceId === selectedId
          ? {
              ...item,
              slug: prod.slug,
              modelKind: prod.modelKind,
              finishId: prod.recommendedFinishId,
              lampOn: true,
              imageUrl: prod.image,
            }
          : item
      )
    );
  };

  const handleAddProductToDesk = (prod: DeskStudioProduct) => {
    if (items.length >= MAX_PLACED_OBJECTS) return;
    userInteractedRef.current = true;
    const slot = findOpenDeskSlot(items);
    const id = nextInstanceId();
    const newItem: PlacedDeskItem = {
      instanceId: id,
      slug: prod.slug,
      modelKind: prod.modelKind,
      finishId: prod.recommendedFinishId,
      x: slot.x,
      z: slot.z,
      rotationDeg: 12,
      scale: 1,
      lampOn: true,
      imageUrl: prod.image,
    };
    setItems((prev) => [...prev, newItem]);
    setSelectedId(id);
  };

  const handleRemoveSelected = () => {
    if (items.length <= 1) return;
    const remaining = items.filter((i) => i.instanceId !== selectedId);
    setItems(remaining);
    setSelectedId(remaining[remaining.length - 1].instanceId);
  };

  const handleAddToCart = async () => {
    if (addingToCart) return;
    setAddingToCart(true);
    const ok = await addToCart(activeProduct.id, 1, activeProduct.name);
    setAddingToCart(false);
    if (ok) {
      setAddedFeedback(true);
      window.setTimeout(() => setAddedFeedback(false), 2000);
    }
  };

  // Solid / translucent surface tokens — ZERO backdrop-filter over WebGL canvas
  const hudCardClass = hudIsDark
    ? 'bg-[rgba(20,20,24,0.92)] border-white/12 text-[#F3F1EC]'
    : 'bg-[rgba(247,244,239,0.92)] border-[#171716]/12 text-[#171716]';
  const hudSubtleText = hudIsDark ? 'text-[#A6A198]' : 'text-[#5C5851]';
  const hudDivider = hudIsDark ? 'border-white/10' : 'border-[#171716]/10';
  const activeTabBtn = hudIsDark
    ? 'bg-[#F3F1EC] text-[#171716]'
    : 'bg-[#171716] text-[#FAF9F6]';
  const inactiveTabBtn = hudIsDark
    ? 'text-[#B5B0A7] hover:text-[#F3F1EC] hover:bg-white/8'
    : 'text-[#5C5851] hover:text-[#171716] hover:bg-[#171716]/6';

  return (
    <div
      data-testid="desk-studio-view"
      data-model={selectedItem.modelKind}
      data-finish={activeFinish.id}
      data-desk={activeDesk.id}
      data-mood={activeMood.id}
      data-camera={cameraId}
      data-count={items.length}
      data-props={showProps ? 'on' : 'off'}
      data-lamp-on={selectedItem.lampOn ? 'on' : 'off'}
      className={`relative h-[100dvh] w-full overflow-hidden select-none transition-colors duration-300 ${
        hudIsDark ? 'bg-[#141418]' : 'bg-[#CFC6B8]'
      }`}
    >
      {/* Full-viewport isolated WebGL mount */}
      <div ref={canvasMountRef} data-testid="desk-studio-canvas" className="absolute inset-0" />

      {webglError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-6">
          <div className={`max-w-sm rounded-sm border p-6 text-center space-y-3 shadow-xl ${hudCardClass}`}>
            <Box className="w-7 h-7 mx-auto opacity-75" />
            <h2 className="font-display text-lg font-semibold">3D Preview Unavailable</h2>
            <p className={`text-sm ${hudSubtleText}`}>{webglError}</p>
            <button
              type="button"
              onClick={() => navigate(`/product/${activeProduct.slug}`)}
              className="mt-2 h-10 px-4 rounded-[3px] bg-[#171716] dark:bg-[#F3F1EC] text-[#FAF9F6] dark:text-[#171716] text-xs font-semibold hover:bg-[#3B66F5] hover:text-white transition-colors cursor-pointer"
            >
              Return to Object
            </button>
          </div>
        </div>
      )}

      {/* Top Overlay: Minimal Corner Title + Actions (No backdrop-blur!) */}
      <header className="pointer-events-none absolute top-0 inset-x-0 z-10 p-3 sm:p-5 flex items-start justify-between gap-2 sm:gap-3">
        <div className="pointer-events-auto flex items-start gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Back to store"
            className={`h-10 px-2.5 sm:px-3 rounded-[3px] border flex items-center gap-1.5 text-xs font-medium shadow-md transition-colors cursor-pointer shrink-0 ${hudCardClass} hover:border-[#3B66F5]`}
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Back</span>
          </button>

          <div className={`rounded-[3px] border px-2.5 sm:px-3 py-1.5 sm:py-2 shadow-md min-w-0 ${hudCardClass}`}>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${hudSubtleText}`}>
                <span className="sm:hidden">3D</span>
                <span className="hidden sm:inline">3D Desk Studio</span>
              </span>
              <span className={`text-[10px] ${hudSubtleText}`}>·</span>
              <span className={`text-[10px] font-medium truncate ${hudSubtleText}`}>
                {items.length > 1 ? `${items.length} on desk` : activeProduct.categoryName}
              </span>
            </div>
            <h1 className="font-display text-sm sm:text-base font-semibold leading-tight tracking-[-0.02em] truncate">
              {resolvingInitialSlug ? 'Loading object…' : activeProduct.name}
            </h1>
            <p className={`hidden sm:block text-[11px] mt-0.5 ${hudSubtleText}`}>
              Drag objects to arrange ·{' '}
              <span className="font-mono font-medium">
                {formatCurrency(activeProduct.priceMinor, activeProduct.currency)}
              </span>
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Orbit / Place toggle (header on sm+, beside dock toggle on mobile) */}
          <div className={`hidden sm:flex items-center rounded-[3px] border p-0.5 shadow-md ${hudCardClass}`}>
            <button
              type="button"
              data-testid="mode-auto"
              onClick={() => setInteractionMode('auto')}
              title="Orbit camera & drag objects directly"
              className={`h-8 px-2.5 rounded-[2px] text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                interactionMode === 'auto' ? activeTabBtn : inactiveTabBtn
              }`}
            >
              <Hand className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Orbit</span>
            </button>
            <button
              type="button"
              data-testid="mode-move"
              onClick={() => setInteractionMode('move')}
              title="Click anywhere on desk to place object"
              className={`h-8 px-2.5 rounded-[2px] text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                interactionMode === 'move' ? activeTabBtn : inactiveTabBtn
              }`}
            >
              <Move className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Place</span>
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Light theme' : 'Dark theme'}
            className={`h-10 w-10 rounded-[3px] border flex items-center justify-center shadow-md transition-colors cursor-pointer shrink-0 ${hudCardClass} hover:border-[#3B66F5]`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset camera and object position"
            title="Reset view"
            className={`hidden sm:flex h-10 w-10 rounded-[3px] border items-center justify-center shadow-md transition-colors cursor-pointer shrink-0 ${hudCardClass} hover:border-[#3B66F5]`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={addingToCart || activeProduct.stock <= 0}
            aria-label={`Add ${activeProduct.name} to cart`}
            className={`h-10 px-2.5 sm:px-4 rounded-[3px] text-xs font-semibold flex items-center gap-1.5 sm:gap-2 shadow-md transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
              addedFeedback
                ? 'bg-[#22C55E] text-[#0B1F11]'
                : hudIsDark
                  ? 'bg-[#F3F1EC] text-[#171716] hover:bg-[#3B66F5] hover:text-white'
                  : 'bg-[#171716] text-[#FAF9F6] hover:bg-[#3B66F5] hover:text-white'
            }`}
          >
            {addedFeedback ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Add to Cart ·</span>
                <span className="font-mono text-[11px] sm:text-xs">
                  {formatCurrency(activeProduct.priceMinor, activeProduct.currency)}
                </span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Bottom Collapsible Control Dock */}
      <div className="pointer-events-none absolute bottom-0 inset-x-0 z-10 p-3 sm:p-5 flex flex-col items-center gap-2">
        {draggingId && (
          <div className={`text-[11px] font-mono font-medium px-3 py-1 rounded-[2px] border shadow-md ${hudCardClass}`}>
            {activeProduct.name} · X {formatCoordCm(selectedItem.x)} · Z {formatCoordCm(selectedItem.z)}
          </div>
        )}

        {!dockOpen && !draggingId && (
          <p className={`text-[11px] font-medium px-2.5 py-1 rounded-[2px] border ${hudCardClass} ${hudSubtleText}`}>
            Drag object to place · Drag background to orbit · H for controls
          </p>
        )}

        <div className="pointer-events-auto w-full max-w-[820px] flex flex-col items-center">
          <div className="flex items-center gap-1.5 mb-1.5">
            <div className={`flex sm:hidden items-center rounded-[2px] border p-0.5 shadow-sm ${hudCardClass}`}>
              <button
                type="button"
                data-testid="mode-auto-mobile"
                onClick={() => setInteractionMode('auto')}
                aria-label="Orbit mode"
                className={`h-6 px-2 rounded-[2px] text-[10px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                  interactionMode === 'auto' ? activeTabBtn : inactiveTabBtn
                }`}
              >
                <Hand className="w-3 h-3" aria-hidden="true" />
                <span>Orbit</span>
              </button>
              <button
                type="button"
                data-testid="mode-move-mobile"
                onClick={() => setInteractionMode('move')}
                aria-label="Place mode"
                className={`h-6 px-2 rounded-[2px] text-[10px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                  interactionMode === 'move' ? activeTabBtn : inactiveTabBtn
                }`}
              >
                <Move className="w-3 h-3" aria-hidden="true" />
                <span>Place</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="dock-toggle"
              onClick={() => setDockOpen((prev) => !prev)}
              className={`h-7 px-3 rounded-[2px] border text-[11px] font-medium flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer ${hudCardClass} hover:border-[#3B66F5]`}
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Hide Controls</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Show Controls</span>
                </>
              )}
            </button>
          </div>

          {dockOpen && (
            <div
              data-testid="desk-studio-dock"
              className={`w-full rounded-[4px] border shadow-2xl overflow-hidden ${hudCardClass}`}
            >
              {/* Tab Header */}
              <div className={`px-2 sm:px-2.5 py-2 border-b flex items-center justify-between gap-2 ${hudDivider}`}>
                <div className="min-w-0 flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'color', label: 'Color', icon: Palette },
                      { id: 'desk', label: 'Desk & Place', icon: Layers },
                      { id: 'object', label: 'Objects', icon: Box },
                      { id: 'scene', label: 'Lighting & View', icon: Camera },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`dock-tab-${id}`}
                      onClick={() => setDockTab(id)}
                      className={`h-7 px-2 sm:px-2.5 rounded-[2px] text-[11px] font-semibold flex items-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                        dockTab === id ? activeTabBtn : inactiveTabBtn
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      {id === 'desk' ? (
                        <>
                          <span className="sm:hidden">Place</span>
                          <span className="hidden sm:inline">{label}</span>
                        </>
                      ) : id === 'scene' ? (
                        <>
                          <span className="sm:hidden">Scene</span>
                          <span className="hidden sm:inline">{label}</span>
                        </>
                      ) : (
                        <span>{label}</span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {activeProduct.image && resolveSculptedModelKind(activeProduct) !== 'gallery-frame' && (
                    <button
                      type="button"
                      data-testid="toggle-view-representation"
                      onClick={() => {
                        const sculpted = resolveSculptedModelKind(activeProduct);
                        const nextKind = selectedItem.modelKind === 'gallery-frame' ? sculpted : 'gallery-frame';
                        updateSelectedItem({ modelKind: nextKind });
                      }}
                      className={`h-7 px-2.5 rounded-[2px] border text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${hudDivider} ${inactiveTabBtn}`}
                      title="Switch between real product photo easel and sculpted 3D form"
                    >
                      <Box className="w-3 h-3" />
                      <span className="hidden sm:inline">
                        {selectedItem.modelKind === 'gallery-frame' ? '3D Shape' : 'Photo Easel'}
                      </span>
                    </button>
                  )}

                  {productIsLamp && (
                    <button
                      type="button"
                      data-testid="lamp-light-toggle"
                      onClick={() => updateSelectedItem({ lampOn: !selectedItem.lampOn })}
                      className={`h-7 px-2.5 rounded-[2px] border text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                        selectedItem.lampOn
                          ? 'bg-[#C8A35E]/20 border-[#C8A35E] text-[#A87A2A] dark:text-[#E5C687]'
                          : `${hudDivider} ${hudSubtleText}`
                      }`}
                    >
                      <Lamp className="w-3 h-3" />
                      <span className="hidden sm:inline">
                        {selectedItem.lampOn ? 'Lamp On' : 'Lamp Off'}
                      </span>
                    </button>
                  )}

                  {items.length > 1 && (
                    <button
                      type="button"
                      data-testid="remove-selected-object"
                      onClick={handleRemoveSelected}
                      title={`Remove ${activeProduct.name} from desk`}
                      aria-label={`Remove ${activeProduct.name}`}
                      className={`h-7 px-2 rounded-[2px] border text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${hudDivider} text-[#B91C1C] dark:text-[#F87171] hover:bg-[#B91C1C]/10`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Tab Content Body */}
              <div className="px-3.5 py-3">
                {dockTab === 'color' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: activeFinish.swatch }}
                        />
                        <span className="font-semibold truncate">{activeFinish.name}</span>
                        <span className={`truncate hidden sm:inline ${hudSubtleText}`}>
                          — {activeFinish.finishLabel}
                        </span>
                      </div>
                      <span className={`text-[11px] font-mono shrink-0 ${hudSubtleText}`}>
                        {OBJECT_FINISHES.length} finishes
                      </span>
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {OBJECT_FINISHES.map((finish) => {
                        const selected = finish.id === activeFinish.id;
                        return (
                          <button
                            key={finish.id}
                            type="button"
                            data-testid={`finish-${finish.id}`}
                            aria-label={`${finish.name} — ${finish.finishLabel}`}
                            title={finish.name}
                            onClick={() => updateSelectedItem({ finishId: finish.id })}
                            className={`group shrink-0 flex flex-col items-center gap-1 py-1 px-1 rounded-[3px] transition-all cursor-pointer ${
                              selected
                                ? hudIsDark
                                  ? 'ring-1 ring-[#F3F1EC] bg-white/8'
                                  : 'ring-1 ring-[#171716] bg-[#171716]/5'
                                : 'opacity-90 hover:opacity-100'
                            }`}
                          >
                            <span
                              className="w-7 h-7 rounded-full border border-black/20 shadow-inner transition-transform group-hover:scale-105 flex items-center justify-center"
                              style={{ backgroundColor: finish.swatch }}
                            >
                              {selected && (
                                <Check
                                  className={`w-3.5 h-3.5 ${
                                    finish.id === 'chalk' ||
                                    finish.id === 'sand' ||
                                    finish.id === 'brass'
                                      ? 'text-[#171716]'
                                      : 'text-white'
                                  }`}
                                />
                              )}
                            </span>
                            <span className="text-[10px] leading-none font-medium max-w-[58px] truncate">
                              {finish.shortName}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {dockTab === 'desk' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                      {DESK_SURFACES.map((surface) => {
                        const selected = surface.id === activeDesk.id;
                        return (
                          <button
                            key={surface.id}
                            type="button"
                            data-testid={`desk-${surface.id}`}
                            onClick={() => setDeskId(surface.id)}
                            className={`shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-[3px] border text-left transition-colors cursor-pointer ${
                              selected
                                ? hudIsDark
                                  ? 'border-[#F3F1EC] bg-white/10'
                                  : 'border-[#171716] bg-[#171716]/6'
                                : `${hudDivider} hover:border-[#3B66F5]/60`
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-[2px] border border-black/15 shrink-0"
                              style={{ backgroundImage: surface.swatchGradient }}
                            />
                            <div>
                              <div className="text-[11px] font-semibold leading-tight whitespace-nowrap">
                                {surface.name}
                              </div>
                              <div className={`text-[10px] leading-tight whitespace-nowrap ${hudSubtleText}`}>
                                {surface.subtitle}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className={`pt-2 border-t grid grid-cols-2 sm:grid-cols-4 gap-3 ${hudDivider}`}>
                      <label className="flex flex-col gap-1">
                        <span className={`text-[10px] font-medium flex justify-between ${hudSubtleText}`}>
                          <span>Left / Right</span>
                          <span className="font-mono">{formatCoordCm(selectedItem.x)}</span>
                        </span>
                        <input
                          type="range"
                          data-testid="slider-x"
                          min={DESK_BOUNDS.minX}
                          max={DESK_BOUNDS.maxX}
                          step={0.01}
                          value={selectedItem.x}
                          onChange={(e) => {
                            const next = clampPlacement(Number(e.target.value), selectedItem.z, snapToGrid);
                            updateSelectedItem({ x: next.x });
                          }}
                          className="accent-[#3B66F5] cursor-pointer"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className={`text-[10px] font-medium flex justify-between ${hudSubtleText}`}>
                          <span>Front / Back</span>
                          <span className="font-mono">{formatCoordCm(selectedItem.z)}</span>
                        </span>
                        <input
                          type="range"
                          data-testid="slider-z"
                          min={DESK_BOUNDS.minZ}
                          max={DESK_BOUNDS.maxZ}
                          step={0.01}
                          value={selectedItem.z}
                          onChange={(e) => {
                            const next = clampPlacement(selectedItem.x, Number(e.target.value), snapToGrid);
                            updateSelectedItem({ z: next.z });
                          }}
                          className="accent-[#3B66F5] cursor-pointer"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className={`text-[10px] font-medium flex justify-between ${hudSubtleText}`}>
                          <span>Rotate</span>
                          <span className="font-mono">{selectedItem.rotationDeg}°</span>
                        </span>
                        <input
                          type="range"
                          data-testid="slider-rot"
                          min={-180}
                          max={180}
                          step={1}
                          value={selectedItem.rotationDeg}
                          onChange={(e) => updateSelectedItem({ rotationDeg: Number(e.target.value) })}
                          className="accent-[#3B66F5] cursor-pointer"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className={`text-[10px] font-medium flex justify-between ${hudSubtleText}`}>
                          <span>Scale</span>
                          <span className="font-mono">{Math.round(selectedItem.scale * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          data-testid="slider-scale"
                          min={SCALE_BOUNDS.min}
                          max={SCALE_BOUNDS.max}
                          step={0.01}
                          value={selectedItem.scale}
                          onChange={(e) => updateSelectedItem({ scale: clampScale(Number(e.target.value)) })}
                          className="accent-[#3B66F5] cursor-pointer"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-[11px] ${hudSubtleText}`}>
                        Tip: Drag any piece directly on the desk to position it freely.
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateSelectedItem({ x: 0, z: 0 })}
                          className={`h-7 px-2.5 rounded-[2px] border text-[11px] font-medium cursor-pointer ${hudDivider} ${inactiveTabBtn}`}
                        >
                          Center
                        </button>
                        <button
                          type="button"
                          onClick={() => setSnapToGrid((prev) => !prev)}
                          className={`h-7 px-2.5 rounded-[2px] border text-[11px] font-medium cursor-pointer ${
                            snapToGrid ? `${activeTabBtn} border-transparent` : `${hudDivider} ${hudSubtleText}`
                          }`}
                        >
                          Snap {snapToGrid ? 'On' : 'Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowProps((prev) => !prev)}
                          className={`h-7 px-2.5 rounded-[2px] border text-[11px] font-medium cursor-pointer ${
                            showProps ? `${activeTabBtn} border-transparent` : `${hudDivider} ${hudSubtleText}`
                          }`}
                        >
                          Props {showProps ? 'On' : 'Off'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {dockTab === 'object' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={hudSubtleText}>
                        Click to swap selected · Click <strong>+</strong> to place multiple objects together
                      </span>
                      <span className={`font-mono ${hudSubtleText}`}>
                        {items.length}/{MAX_PLACED_OBJECTS} placed
                      </span>
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                      {catalogue.map((item) => {
                        const selected = item.slug === activeProduct.slug;
                        return (
                          <div
                            key={item.slug}
                            className={`shrink-0 flex items-center gap-1 rounded-[3px] border p-1 pr-1.5 transition-colors ${
                              selected
                                ? hudIsDark
                                  ? 'border-[#F3F1EC] bg-white/10'
                                  : 'border-[#171716] bg-[#171716]/6'
                                : `${hudDivider} hover:border-[#3B66F5]/60`
                            }`}
                          >
                            <button
                              type="button"
                              data-testid={`object-${item.slug}`}
                              onClick={() => handleReplaceSelectedProduct(item)}
                              className="flex items-center gap-2 text-left cursor-pointer pr-1"
                            >
                              <div className="w-10 h-10 rounded-[2px] overflow-hidden bg-black/10 shrink-0">
                                {item.image ? (
                                  <img
                                    src={item.image}
                                    alt={item.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center">
                                    <Box className="w-4 h-4 opacity-50" />
                                  </div>
                                )}
                              </div>
                              <div>
                                <div className="text-[11px] font-semibold whitespace-nowrap leading-tight">
                                  {item.name}
                                </div>
                                <div className={`text-[10px] font-mono whitespace-nowrap ${hudSubtleText}`}>
                                  {formatCurrency(item.priceMinor, item.currency)}
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              data-testid={`add-object-${item.slug}`}
                              disabled={items.length >= MAX_PLACED_OBJECTS}
                              onClick={() => handleAddProductToDesk(item)}
                              title={`Place ${item.name} alongside existing objects`}
                              aria-label={`Place ${item.name} on desk`}
                              className={`h-7 w-7 rounded-[2px] border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${hudDivider} hover:bg-[#3B66F5] hover:border-[#3B66F5] hover:text-white`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {dockTab === 'scene' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <div className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${hudSubtleText}`}>
                        Lighting Mood
                      </div>
                      <div className="flex items-center gap-1.5">
                        {LIGHTING_MOODS.map((mood) => (
                          <button
                            key={mood.id}
                            type="button"
                            data-testid={`mood-${mood.id}`}
                            onClick={() => setMoodId(mood.id)}
                            className={`flex-1 h-8 px-2 rounded-[2px] border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              moodId === mood.id
                                ? `${activeTabBtn} border-transparent`
                                : `${hudDivider} hover:border-[#3B66F5]/60`
                            }`}
                          >
                            {mood.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${hudSubtleText}`}>
                        Camera Angle
                      </div>
                      <div className="flex items-center gap-1.5">
                        {CAMERA_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            data-testid={`camera-${preset.id}`}
                            onClick={() => handleSelectCamera(preset.id)}
                            className={`flex-1 h-8 px-2 rounded-[2px] border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              cameraId === preset.id
                                ? `${activeTabBtn} border-transparent`
                                : `${hudDivider} hover:border-[#3B66F5]/60`
                            }`}
                          >
                            {preset.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
