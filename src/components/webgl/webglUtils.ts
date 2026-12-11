// src/components/webgl/webglUtils.ts
// Shared WebGL hardware/software detection, ACES Filmic renderer setup, and clean resource disposal.

import * as THREE from 'three';

const SOFTWARE_RENDERER_RE = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Microsoft Basic/i;

let cachedIsSoftwareGl: boolean | null = null;
let cachedSupportsWebGl: boolean | null = null;

export function detectWebGlSupport(): { supported: boolean; isSoftwareGl: boolean } {
  if (cachedSupportsWebGl !== null && cachedIsSoftwareGl !== null) {
    return { supported: cachedSupportsWebGl, isSoftwareGl: cachedIsSoftwareGl };
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedSupportsWebGl = false;
    cachedIsSoftwareGl = true;
    return { supported: false, isSoftwareGl: true };
  }

  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);

    if (!gl) {
      cachedSupportsWebGl = false;
      cachedIsSoftwareGl = true;
      return { supported: false, isSoftwareGl: true };
    }

    let isSoft = false;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const rendererName = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
      isSoft = SOFTWARE_RENDERER_RE.test(rendererName);
    }

    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) {
      loseExt.loseContext();
    }

    cachedSupportsWebGl = true;
    cachedIsSoftwareGl = isSoft;
    return { supported: true, isSoftwareGl: isSoft };
  } catch {
    cachedSupportsWebGl = false;
    cachedIsSoftwareGl = true;
    return { supported: false, isSoftwareGl: true };
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function createConfiguredRenderer(
  container: HTMLElement,
  opts: { alpha?: boolean; isSoftwareGl: boolean; exposure?: number }
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !opts.isSoftwareGl,
    alpha: Boolean(opts.alpha),
    powerPreference: 'high-performance',
    stencil: false,
    depth: true,
  });

  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  renderer.setPixelRatio(opts.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1.08;

  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  return renderer;
}

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
  'envMap',
] as const;

function disposeMaterial(mat: THREE.Material): void {
  const record = mat as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const tex = record[key];
    if (tex && typeof (tex as THREE.Texture).dispose === 'function') {
      (tex as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    const material = mesh.material;
    if (Array.isArray(material)) {
      material.forEach(disposeMaterial);
    } else if (material) {
      disposeMaterial(material);
    }
  });
}

/**
 * Software-GL frame pacer: waits for the current frame fence to flush + a short idle window
 * before scheduling the next animation frame so headless/software WebGL stays responsive.
 */
export function scheduleAfterDraw(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  isSoftwareGl: boolean,
  tick: () => void
): { cancel: () => void } {
  let cancelled = false;
  let rafId = 0;
  let timerId: number | undefined;

  if (!isSoftwareGl) {
    rafId = window.requestAnimationFrame(() => {
      if (!cancelled) tick();
    });
    return {
      cancel: () => {
        cancelled = true;
        if (rafId) window.cancelAnimationFrame(rafId);
      },
    };
  }

  const isWebGl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  if (isWebGl2) {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (fence) {
      gl.flush();
      const pollFence = () => {
        if (cancelled) {
          gl.deleteSync(fence);
          return;
        }
        const status = gl.clientWaitSync(fence, 0, 0);
        if (status === gl.TIMEOUT_EXPIRED) {
          timerId = window.setTimeout(pollFence, 16);
          return;
        }
        gl.deleteSync(fence);
        timerId = window.setTimeout(() => {
          if (!cancelled) {
            rafId = window.requestAnimationFrame(() => {
              if (!cancelled) tick();
            });
          }
        }, 72);
      };
      timerId = window.setTimeout(pollFence, 16);
      return {
        cancel: () => {
          cancelled = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          if (timerId !== undefined) window.clearTimeout(timerId);
        },
      };
    }
  }

  timerId = window.setTimeout(() => {
    if (!cancelled) {
      rafId = window.requestAnimationFrame(() => {
        if (!cancelled) tick();
      });
    }
  }, 80);

  return {
    cancel: () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    },
  };
}
