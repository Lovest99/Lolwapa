// src/components/webgl/AtmosphericShaderCanvas.tsx
// Custom GLSL domain-warped liquid caustics & architectural contour WebGL field for dark editorial hero & console surfaces.
// Strictly follows Three.js lifecycle: zero backdrop-blur overlays, IntersectionObserver pause, reduced-motion static frame, clean disposal.

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  createConfiguredRenderer,
  detectWebGlSupport,
  disposeObject3D,
  prefersReducedMotion,
  scheduleAfterDraw,
} from './webglUtils';

export interface AtmosphericShaderCanvasProps {
  accentHex?: string;
  warmHex?: string;
  intensity?: number;
  className?: string;
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform vec3 uAccent;
  uniform vec3 uWarm;
  uniform float uIntensity;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 uv = (vUv - 0.5) * vec2(aspect, 1.0);
    vec2 ptr = (uPointer - 0.5) * vec2(aspect, 1.0);

    float t = uTime * 0.16;

    // Two-stage domain-warped liquid flow for silky caustic currents
    vec2 q = vec2(
      fbm(uv * 1.85 + vec2(t * 0.7, -t * 0.4)),
      fbm(uv * 1.85 + vec2(-t * 0.5, t * 0.6) + vec2(4.2, 1.9))
    );
    vec2 r = vec2(
      fbm(uv * 2.3 + q * 1.35 + vec2(1.7, 9.2) + t * 0.35 + ptr * 0.18),
      fbm(uv * 2.3 + q * 1.35 + vec2(8.3, 2.8) - t * 0.28 - ptr * 0.14)
    );

    float fluid = fbm(uv * 2.0 + r * 1.55);

    // Liquid caustic sheen & architectural contour bands
    float causticBand = pow(clamp(1.0 - abs(sin(fluid * 9.5 - t * 1.6)), 0.0, 1.0), 6.0);
    float contourWave = abs(fract(fluid * 10.5) - 0.5);
    float contourLine = smoothstep(0.05, 0.01, contourWave);

    // Interactive pointer wake & radial aurora blooms
    float ptrWake = exp(-length(uv - ptr * 0.72) * 2.8);
    float beam = smoothstep(1.05, 0.05, length(uv - vec2(0.32 + ptr.x * 0.16, 0.18 + ptr.y * 0.16)));
    float warmSpot = smoothstep(0.88, 0.0, length(uv - vec2(-0.42 + ptr.x * 0.12, -0.24)));

    vec3 deepEspresso = vec3(0.068, 0.035, 0.018);
    vec3 specularCopper = mix(uAccent, vec3(0.99, 0.89, 0.74), 0.48);

    vec3 col = deepEspresso;
    col += uAccent * (0.28 * beam + 0.19 * fluid + 0.18 * ptrWake) * uIntensity;
    col += uWarm * (0.12 * warmSpot + 0.06 * causticBand) * uIntensity;
    col += specularCopper * (causticBand * 0.22 + contourLine * 0.13) * uIntensity;

    // Gentle edge vignette so foreground copy always retains >7:1 contrast
    float vignette = smoothstep(1.38, 0.24, length(uv));
    col *= mix(0.66, 1.0, vignette);

    gl_FragColor = vec4(col, 0.88);
  }
`;

const PARTICLES_VERTEX = `
  attribute float aScale;
  varying float vAlpha;
  uniform float uTime;
  uniform vec2 uPointer;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * 0.52 + position.x * 1.3) * 0.11;
    pos.x += cos(uTime * 0.36 + position.z * 1.1) * 0.08 + (uPointer.x - 0.5) * 0.22;
    pos.y += (uPointer.y - 0.5) * 0.16;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aScale * (215.0 / max(1.0, -mvPos.z));
    vAlpha = clamp(0.4 + 0.36 * sin(uTime * 0.85 + position.x * 2.7), 0.12, 0.78);
  }
`;

const PARTICLES_FRAGMENT = `
  precision mediump float;
  varying float vAlpha;
  uniform vec3 uAccent;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float glow = smoothstep(0.5, 0.05, dist);
    gl_FragColor = vec4(mix(uAccent, vec3(0.99, 0.91, 0.78), 0.55), glow * vAlpha);
  }
`;

export const AtmosphericShaderCanvas: React.FC<AtmosphericShaderCanvasProps> = ({
  accentHex = '#D97236',
  warmHex = '#F59E0B',
  intensity = 1,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectWebGlSupport();
    if (!supported) return;

    const reducedMotion = prefersReducedMotion();
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = createConfiguredRenderer(container, { alpha: true, isSoftwareGl, exposure: 1.08 });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      50
    );
    camera.position.set(0, 0, 5);

    const accentColor = new THREE.Color(accentHex);
    const warmColor = new THREE.Color(warmHex);

    const shaderUniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(container.clientWidth, container.clientHeight) },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uAccent: { value: accentColor },
      uWarm: { value: warmColor },
      uIntensity: { value: intensity },
    };

    const backdropGeo = new THREE.PlaneGeometry(2, 2);
    const backdropMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: shaderUniforms,
      depthWrite: false,
      depthTest: false,
      transparent: true,
    });
    const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
    backdropMesh.frustumCulled = false;
    backdropMesh.renderOrder = -1;
    scene.add(backdropMesh);

    const particleCount = isSoftwareGl ? 24 : 64;
    const positions = new Float32Array(particleCount * 3);
    const scales = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 9.5;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 4.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 3.0;
      scales[i] = 0.55 + Math.random() * 0.95;
    }
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ptsGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

    const ptsUniforms = {
      uTime: { value: 0 },
      uPointer: shaderUniforms.uPointer,
      uAccent: { value: accentColor },
    };
    const ptsMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLES_VERTEX,
      fragmentShader: PARTICLES_FRAGMENT,
      uniforms: ptsUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(ptsGeo, ptsMat);
    scene.add(points);

    let targetPtrX = 0.5;
    let targetPtrY = 0.5;
    let isVisible = true;
    let contextLost = false;
    let disposed = false;
    let pacer: { cancel: () => void } | null = null;
    let lastTime = performance.now();

    const parentEl = container.parentElement ?? container;
    const onPointerMove = (e: PointerEvent) => {
      const rect = parentEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetPtrX = THREE.MathUtils.clamp((e.clientX - rect.left) / rect.width, 0, 1);
      targetPtrY = THREE.MathUtils.clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
    };
    parentEl.addEventListener('pointermove', onPointerMove, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed || !renderer) return;
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.round(entry.contentRect.width));
      const h = Math.max(1, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      shaderUniforms.uResolution.value.set(w, h);
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible && !reducedMotion && !contextLost && !disposed) {
          scheduleNext();
        }
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      pacer?.cancel();
    };
    const onContextRestored = () => {
      contextLost = false;
      if (!disposed) scheduleNext();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const drawFrame = () => {
      if (disposed || !renderer || contextLost) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!reducedMotion) {
        shaderUniforms.uTime.value += dt;
        ptsUniforms.uTime.value += dt;
      }
      shaderUniforms.uPointer.value.x = THREE.MathUtils.damp(
        shaderUniforms.uPointer.value.x,
        targetPtrX,
        5.0,
        dt
      );
      shaderUniforms.uPointer.value.y = THREE.MathUtils.damp(
        shaderUniforms.uPointer.value.y,
        targetPtrY,
        5.0,
        dt
      );

      renderer.render(scene, camera);
    };

    const scheduleNext = () => {
      pacer?.cancel();
      if (disposed || !renderer || !isVisible || document.hidden || reducedMotion || contextLost) {
        return;
      }
      const gl = renderer.getContext();
      pacer = scheduleAfterDraw(gl, isSoftwareGl, () => {
        drawFrame();
        scheduleNext();
      });
    };

    const onVisibilityChange = () => {
      if (!document.hidden && isVisible && !reducedMotion && !disposed) {
        lastTime = performance.now();
        scheduleNext();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    drawFrame();
    if (!reducedMotion) {
      scheduleNext();
    }

    return () => {
      disposed = true;
      pacer?.cancel();
      parentEl.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      if (renderer) {
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        disposeObject3D(scene);
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, [accentHex, warmHex, intensity]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    />
  );
};
