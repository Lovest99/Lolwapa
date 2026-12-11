// src/components/webgl/Estate3DViewer.tsx
// Interactive 3D Architectural Estate & Unit Twin for PropertyDetailPage.
// Composite procedural multi-part residences (travertine plinth, pitched roofs, veranda columns,
// solar arrays, glazed interior windows colored live by occupancy/maintenance status),
// RoomEnvironment PBR IBL, OrbitControls with damped presets, raycast selection, and on-demand rendering.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Eye, Layers, RotateCcw } from 'lucide-react';
import {
  formatCurrency,
  type CurrencyCode,
  type Tenant,
  type Unit,
  type UnitStatus,
} from '../../../packages/core/schemas/lolwapa';
import {
  createConfiguredRenderer,
  detectWebGlSupport,
  disposeObject3D,
  prefersReducedMotion,
} from './webglUtils';

export interface Estate3DViewerProps {
  propertyName: string;
  units: Unit[];
  tenants: Tenant[];
  currency: CurrencyCode;
  brandColor?: string;
  selectedUnitId: string | null;
  onSelectUnit: (unit: Unit) => void;
}

type CameraPreset = 'perspective' | 'courtyard' | 'top';

const PRESET_COORDS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  perspective: { pos: [11.5, 8.2, 12.2], target: [0, 0.7, 0] },
  courtyard: { pos: [0.4, 3.6, 10.8], target: [0, 0.9, -0.4] },
  top: { pos: [0, 17.5, 2.2], target: [0, 0, 0] },
};

const STATUS_WINDOW_HEX: Record<UnitStatus, number> = {
  occupied: 0xd97236, // glowing Lolwapa copper
  vacant: 0x94a3b8, // architectural slate glass
  maintenance: 0xf59e0b, // warm maintenance amber
};

const STATUS_LABEL: Record<UnitStatus, string> = {
  occupied: 'Occupied',
  vacant: 'Vacant',
  maintenance: 'Maintenance',
};

const STATUS_DOT_CLASS: Record<UnitStatus, string> = {
  occupied: 'bg-amber-500',
  vacant: 'bg-slate-400',
  maintenance: 'bg-yellow-400',
};

export const Estate3DViewer: React.FC<Estate3DViewerProps> = ({
  propertyName,
  units,
  tenants,
  currency,
  brandColor = '#B8531E',
  selectedUnitId,
  onSelectUnit,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const presetTriggerRef = useRef<((preset: CameraPreset) => void) | null>(null);
  const syncSelectionRef = useRef<((unitId: string | null) => void) | null>(null);
  const selectedUnitIdRef = useRef<string | null>(selectedUnitId);
  selectedUnitIdRef.current = selectedUnitId;
  const selectedCallbackRef = useRef(onSelectUnit);
  selectedCallbackRef.current = onSelectUnit;

  const [preset, setPreset] = useState<CameraPreset>('perspective');
  const [hoveredUnitId, setHoveredUnitId] = useState<string | null>(null);
  const [webglReady, setWebglReady] = useState(true);

  const unitLookup = useMemo(() => {
    const map = new Map<string, Unit>();
    units.forEach((u) => map.set(u.id, u));
    return map;
  }, [units]);

  const activeUnit = useMemo(() => {
    const targetId = hoveredUnitId ?? selectedUnitId;
    return targetId ? unitLookup.get(targetId) ?? null : null;
  }, [hoveredUnitId, selectedUnitId, unitLookup]);

  const activeTenant = useMemo(() => {
    if (!activeUnit?.currentTenantId) return null;
    return tenants.find((t) => t.id === activeUnit.currentTenantId) ?? null;
  }, [activeUnit, tenants]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectWebGlSupport();
    if (!supported) {
      setWebglReady(false);
      return;
    }

    const reducedMotion = prefersReducedMotion();
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = createConfiguredRenderer(container, { alpha: false, isSoftwareGl, exposure: 1.08 });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const bgHex = 0x140c08;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.022);

    // RoomEnvironment IBL for realistic architectural travertine, bronze, and glass
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.65;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80
    );
    camera.position.set(...PRESET_COORDS.perspective.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.465;
    controls.minPolarAngle = 0.12;
    controls.minDistance = 6.5;
    controls.maxDistance = 26;
    controls.target.set(...PRESET_COORDS.perspective.target);
    controls.update();

    // Lighting rig: golden Zimbabwe afternoon key + warm ivory hemisphere + copper rim fill
    const hemiLight = new THREE.HemisphereLight(0xf6e6d3, 0x2b1b13, 0.68);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.25);
    keyLight.position.set(11, 16, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 36;
      keyLight.shadow.camera.left = -12;
      keyLight.shadow.camera.right = 12;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd97236, 0.72);
    rimLight.position.set(-10, 6, -9);
    scene.add(rimLight);

    // Architectural Estate Masterplan Group
    const estateGroup = new THREE.Group();
    scene.add(estateGroup);

    const displayUnits = units.slice(0, 12);
    const cols = displayUnits.length <= 2 ? displayUnits.length : displayUnits.length <= 6 ? 3 : 4;
    const rows = Math.max(1, Math.ceil(displayUnits.length / Math.max(1, cols)));
    const spacingX = 3.5;
    const spacingZ = 3.8;
    const plinthW = Math.max(9, cols * spacingX + 2.8);
    const plinthD = Math.max(8, rows * spacingZ + 2.8);

    // Subtle ground horizon + soft contact radial glow plane
    const groundGeo = new THREE.CircleGeometry(36, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x1b100b,
      roughness: 0.94,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.18;
    ground.receiveShadow = !isSoftwareGl;
    estateGroup.add(ground);

    // Architectural Estate Base Plinth (travertine concrete + recessed edge step)
    const plinthGeo = new THREE.BoxGeometry(plinthW, 0.24, plinthD);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x2b1b14,
      roughness: 0.85,
      metalness: 0.08,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.06;
    plinth.receiveShadow = !isSoftwareGl;
    estateGroup.add(plinth);

    // Courtyard central reflection strip
    const walkwayGeo = new THREE.BoxGeometry(plinthW - 1.6, 0.04, 0.72);
    const walkwayMat = new THREE.MeshStandardMaterial({
      color: 0x463025,
      roughness: 0.72,
      metalness: 0.14,
    });
    const walkway = new THREE.Mesh(walkwayGeo, walkwayMat);
    walkway.position.set(0, 0.07, 0);
    walkway.receiveShadow = !isSoftwareGl;
    estateGroup.add(walkway);

    // Shared architectural materials (reused across residence modules)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xefe3d2, // warm Lolwapa sandstone cream plaster
      roughness: 0.78,
      metalness: 0.04,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x2d1c13, // deep espresso bronze trim
      roughness: 0.42,
      metalness: 0.55,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x463024, // roasted bronze zinc roof
      roughness: 0.48,
      metalness: 0.35,
    });
    const solarMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f2738,
      roughness: 0.18,
      metalness: 0.7,
      clearcoat: 0.8,
      clearcoatRoughness: 0.15,
    });
    const treeFoliageMat = new THREE.MeshStandardMaterial({
      color: 0x1b5e4a,
      roughness: 0.85,
      metalness: 0.02,
    });
    const treeTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x5d4636,
      roughness: 0.9,
      metalness: 0.02,
    });

    // Shared geometries across unit residences
    const unitBaseGeo = new THREE.BoxGeometry(2.55, 0.14, 2.35);
    const bodyGeo1 = new THREE.BoxGeometry(2.25, 1.25, 1.95);
    const bodyGeo2 = new THREE.BoxGeometry(2.25, 1.75, 1.95);
    const roofOverhangGeo = new THREE.BoxGeometry(2.6, 0.14, 2.32);
    const roofCrownGeo = new THREE.BoxGeometry(1.75, 0.24, 1.45);
    const solarPanelGeo = new THREE.BoxGeometry(0.95, 0.05, 0.65);
    const pillarGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.15, 10);
    const windowFrontGeo = new THREE.BoxGeometry(1.65, 0.58, 0.08);
    const windowSideGeo = new THREE.BoxGeometry(0.08, 0.54, 1.1);
    const selRingGeo = new THREE.RingGeometry(1.52, 1.68, 36);

    const interactiveMeshes: THREE.Mesh[] = [];
    const unitGroupMap = new Map<string, THREE.Group>();
    const unitWindowMatMap = new Map<string, THREE.MeshStandardMaterial>();
    const unitRoofTrimMap = new Map<string, THREE.Mesh>();

    const brandTint = new THREE.Color(brandColor);

    displayUnits.forEach((unit, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = (col - (cols - 1) / 2) * spacingX;
      const z = (row - (rows - 1) / 2) * spacingZ;
      const isDoubleStorey = unit.bedrooms >= 3;
      const bodyHeight = isDoubleStorey ? 1.75 : 1.25;

      const unitGroup = new THREE.Group();
      unitGroup.position.set(x, 0.06, z);
      unitGroup.userData.unitId = unit.id;

      // 1. Concrete terrace pad
      const pad = new THREE.Mesh(unitBaseGeo, trimMat);
      pad.position.y = 0.07;
      pad.receiveShadow = !isSoftwareGl;
      pad.castShadow = !isSoftwareGl;
      pad.userData.unitId = unit.id;
      unitGroup.add(pad);
      interactiveMeshes.push(pad);

      // 2. Main sandstone plaster residence volume
      const body = new THREE.Mesh(isDoubleStorey ? bodyGeo2 : bodyGeo1, wallMat);
      body.position.y = 0.14 + bodyHeight / 2;
      body.castShadow = !isSoftwareGl;
      body.receiveShadow = !isSoftwareGl;
      body.userData.unitId = unit.id;
      unitGroup.add(body);
      interactiveMeshes.push(body);

      // 3. Status-tinted architectural glazing (front + back + side)
      const statusHex = STATUS_WINDOW_HEX[unit.status];
      const windowMat = new THREE.MeshStandardMaterial({
        color: unit.status === 'occupied' ? brandTint : new THREE.Color(statusHex),
        emissive: new THREE.Color(unit.status === 'occupied' ? 0xd97236 : statusHex),
        emissiveIntensity: unit.status === 'vacant' ? 0.12 : unit.status === 'maintenance' ? 0.55 : 0.42,
        roughness: 0.15,
        metalness: 0.45,
      });
      unitWindowMatMap.set(unit.id, windowMat);

      const frontWindow = new THREE.Mesh(windowFrontGeo, windowMat);
      frontWindow.position.set(0, 0.14 + bodyHeight * 0.52, 0.96);
      frontWindow.userData.unitId = unit.id;
      unitGroup.add(frontWindow);

      const backWindow = new THREE.Mesh(windowFrontGeo, windowMat);
      backWindow.position.set(0, 0.14 + bodyHeight * 0.52, -0.96);
      backWindow.userData.unitId = unit.id;
      unitGroup.add(backWindow);

      const sideWindow = new THREE.Mesh(windowSideGeo, windowMat);
      sideWindow.position.set(1.11, 0.14 + bodyHeight * 0.52, 0);
      sideWindow.userData.unitId = unit.id;
      unitGroup.add(sideWindow);

      // 4. Cantilevered roof overhang + parapet crown
      const roof = new THREE.Mesh(roofOverhangGeo, roofMat);
      roof.position.y = 0.14 + bodyHeight + 0.07;
      roof.castShadow = !isSoftwareGl;
      roof.userData.unitId = unit.id;
      unitGroup.add(roof);
      interactiveMeshes.push(roof);
      unitRoofTrimMap.set(unit.id, roof);

      const crown = new THREE.Mesh(roofCrownGeo, trimMat);
      crown.position.y = 0.14 + bodyHeight + 0.24;
      crown.castShadow = !isSoftwareGl;
      unitGroup.add(crown);

      // 5. Tilted Zimbabwe rooftop solar array panel
      const solar = new THREE.Mesh(solarPanelGeo, solarMat);
      solar.position.set(0.2, 0.14 + bodyHeight + 0.4, -0.1);
      solar.rotation.x = 0.26;
      unitGroup.add(solar);

      // 6. Two front veranda columns
      const pillarL = new THREE.Mesh(pillarGeo, trimMat);
      pillarL.position.set(-1.05, 0.72, 1.06);
      const pillarR = new THREE.Mesh(pillarGeo, trimMat);
      pillarR.position.set(1.05, 0.72, 1.06);
      unitGroup.add(pillarL, pillarR);

      estateGroup.add(unitGroup);
      unitGroupMap.set(unit.id, unitGroup);
    });

    // Add perimeter architectural acacia/msasa trees along plinth corners (4 trees)
    const treeTrunkGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.65, 8);
    const treeCanopyGeo = new THREE.DodecahedronGeometry(0.48, 1);
    const cornerPositions: [number, number][] = [
      [-plinthW / 2 + 0.75, -plinthD / 2 + 0.75],
      [plinthW / 2 - 0.75, -plinthD / 2 + 0.75],
      [-plinthW / 2 + 0.75, plinthD / 2 - 0.75],
      [plinthW / 2 - 0.75, plinthD / 2 - 0.75],
    ];
    cornerPositions.forEach(([tx, tz]) => {
      const tree = new THREE.Group();
      tree.position.set(tx, 0.06, tz);
      const trunk = new THREE.Mesh(treeTrunkGeo, treeTrunkMat);
      trunk.position.y = 0.32;
      trunk.castShadow = !isSoftwareGl;
      const canopy = new THREE.Mesh(treeCanopyGeo, treeFoliageMat);
      canopy.position.y = 0.85;
      canopy.scale.set(1.25, 0.72, 1.25);
      canopy.castShadow = !isSoftwareGl;
      tree.add(trunk, canopy);
      estateGroup.add(tree);
    });

    // Dynamic selection & hover floor ring
    const selRingMat = new THREE.MeshBasicMaterial({
      color: 0xf4a261,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const selRing = new THREE.Mesh(selRingGeo, selRingMat);
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = 0.12;
    selRing.visible = false;
    estateGroup.add(selRing);

    // Pre-allocated math objects (zero allocations in frame loop)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const desiredCamPos = new THREE.Vector3(...PRESET_COORDS.perspective.pos);
    const desiredTarget = new THREE.Vector3(...PRESET_COORDS.perspective.target);
    let transitionActive = false;
    let currentHoverId: string | null = null;
    let rafId = 0;
    let renderPending = false;
    let disposed = false;
    let lastTime = performance.now();

    const syncHighlightVisuals = (focusId: string | null) => {
      if (focusId && unitGroupMap.has(focusId)) {
        const grp = unitGroupMap.get(focusId)!;
        selRing.position.set(grp.position.x, 0.11, grp.position.z);
        selRing.visible = true;
      } else {
        selRing.visible = false;
      }

      unitGroupMap.forEach((grp, id) => {
        const isFocus = id === focusId;
        grp.position.y = isFocus ? 0.14 : 0.06;
        const winMat = unitWindowMatMap.get(id);
        if (winMat) {
          const u = unitLookup.get(id);
          const baseIntensity =
            u?.status === 'vacant' ? 0.14 : u?.status === 'maintenance' ? 0.58 : 0.42;
          winMat.emissiveIntensity = isFocus ? 0.95 : baseIntensity;
        }
      });
    };

    syncHighlightVisuals(hoveredUnitId ?? selectedUnitIdRef.current);

    const requestRender = () => {
      if (disposed || renderPending) return;
      renderPending = true;
      rafId = window.requestAnimationFrame(tick);
    };

    syncSelectionRef.current = (unitId: string | null) => {
      syncHighlightVisuals(currentHoverId ?? unitId);
      requestRender();
    };

    const tick = () => {
      renderPending = false;
      if (disposed || !renderer) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let needsMore = false;

      if (transitionActive) {
        if (reducedMotion) {
          camera.position.copy(desiredCamPos);
          controls.target.copy(desiredTarget);
          transitionActive = false;
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 6.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 6.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 6.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 6.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 6.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 6.5, dt);

          const dist =
            camera.position.distanceTo(desiredCamPos) + controls.target.distanceTo(desiredTarget);
          if (dist < 0.03) {
            camera.position.copy(desiredCamPos);
            controls.target.copy(desiredTarget);
            transitionActive = false;
          } else {
            needsMore = true;
          }
        }
      }

      if (controls.update()) {
        needsMore = true;
      }

      renderer.render(scene, camera);
      if (needsMore) requestRender();
    };

    presetTriggerRef.current = (nextPreset: CameraPreset) => {
      const cfg = PRESET_COORDS[nextPreset];
      desiredCamPos.set(...cfg.pos);
      desiredTarget.set(...cfg.target);
      transitionActive = true;
      requestRender();
    };

    const onControlStart = () => {
      transitionActive = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    let pointerDownPos: { x: number; y: number } | null = null;
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const resolveUnitAtPointer = (clientX: number, clientY: number): string | null => {
      const rect = renderer!.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      const uid = hits[0]?.object?.userData?.unitId;
      return typeof uid === 'string' ? uid : null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const hitId = resolveUnitAtPointer(e.clientX, e.clientY);
      if (hitId !== currentHoverId) {
        currentHoverId = hitId;
        setHoveredUnitId(hitId);
        renderer!.domElement.style.cursor = hitId ? 'pointer' : 'grab';
        syncHighlightVisuals(hitId ?? selectedUnitIdRef.current);
        requestRender();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (moved > 6) return; // was an orbit drag, not a unit click
      const hitId = resolveUnitAtPointer(e.clientX, e.clientY);
      if (hitId) {
        const unit = unitLookup.get(hitId);
        if (unit) {
          syncHighlightVisuals(hitId);
          requestRender();
          selectedCallbackRef.current(unit);
        }
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed || !renderer) return;
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.round(entry.contentRect.width));
      const h = Math.max(1, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
    const onContextRestored = () => {
      if (!disposed) requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    requestRender();

    return () => {
      disposed = true;
      presetTriggerRef.current = null;
      syncSelectionRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      if (renderer) {
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        disposeObject3D(scene);
        envTarget.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, [units, brandColor, unitLookup]);

  useEffect(() => {
    syncSelectionRef.current?.(selectedUnitId);
  }, [selectedUnitId]);

  const handlePreset = (next: CameraPreset) => {
    setPreset(next);
    presetTriggerRef.current?.(next);
  };

  if (!webglReady || units.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={`Interactive 3D architectural model of ${propertyName}`}
      className="relative rounded-3xl overflow-hidden border border-[#23140A]/20 bg-[#140C08] shadow-[0_18px_42px_-20px_rgba(20,11,6,0.55)]"
    >
      {/* Dedicated WebGL Mount Container (isolated from HUD siblings, zero backdrop-blur) */}
      <div ref={mountRef} className="w-full h-[300px] sm:h-[360px]" />

      {/* Top-Left Compact Legend & Unit Context HUD (solid opaque dark card, no backdrop-blur) */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-start justify-between gap-2">
        <div className="rounded-2xl bg-[#140B07]/94 border border-white/14 px-3.5 py-2 text-white shadow-lg">
          <p className="text-[11px] font-mono uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Layers className="h-3 w-3" />
            3D Estate Twin · {Math.min(units.length, 12)} units
          </p>
          <p className="text-xs text-stone-300 mt-0.5">
            Drag to orbit · Click any residence to inspect unit
          </p>
        </div>

        {/* Status Legend */}
        <div className="hidden sm:flex items-center gap-3 rounded-2xl bg-[#140B07]/94 border border-white/14 px-3.5 py-2 text-[11px] text-stone-200 shadow-lg">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Occupied
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-slate-400" />
            Vacant
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-yellow-400" />
            Maintenance
          </span>
        </div>
      </div>

      {/* Bottom Bar: Selected/Hovered Residence Summary + Compact Camera Presets */}
      <div className="absolute bottom-3.5 inset-x-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pointer-events-none">
        {activeUnit ? (
          <div className="pointer-events-auto rounded-2xl bg-[#140B07]/95 border border-amber-400/35 px-3.5 py-2 text-white shadow-xl flex items-center gap-3 max-w-full sm:max-w-md">
            <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${STATUS_DOT_CLASS[activeUnit.status]}`} />
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">
                {activeUnit.label} · {STATUS_LABEL[activeUnit.status]}
              </p>
              <p className="text-[11px] text-stone-300 font-mono truncate">
                {activeUnit.bedrooms} bed · {formatCurrency(activeUnit.monthlyRent, currency)}/mo
                {activeTenant ? ` · ${activeTenant.fullName}` : ' · Ready for lease'}
              </p>
            </div>
          </div>
        ) : (
          <div />
        )}

        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-2xl bg-[#140B07]/94 border border-white/14 p-1 shadow-lg self-start sm:self-auto">
          {(
            [
              { id: 'perspective', label: 'Perspective' },
              { id: 'courtyard', label: 'Courtyard' },
              { id: 'top', label: 'Top plan' },
            ] as const
          ).map((item) => {
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePreset(item.id)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#B8531E] text-white'
                    : 'text-stone-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {item.id === 'perspective' && <Eye className="h-3 w-3 inline mr-1 -mt-0.5" />}
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            aria-label="Reset camera"
            onClick={() => handlePreset('perspective')}
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
