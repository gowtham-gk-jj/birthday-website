import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { PAGE_PHYSICS_CONFIG } from '../utils/pagePhysicsConfig';
import {
  PAGE_HEIGHT,
  PAGE_WIDTH,
  createPageCurlGeometry,
  deformPageGeometry,
} from '../utils/paperCurlGeometry';
import {
  createDummyWhiteTexture,
  disposeAllCachedPageTextures,
  getOrRenderPageTexture,
  getSyncCachedTexture,
} from '../utils/pageTextureRenderer';

const initGlobalTelemetry = () => {
  if (typeof window === 'undefined') return;
  if (!Array.isArray(window.__COMIC_PERF_HISTORY__)) {
    window.__COMIC_PERF_HISTORY__ = [];
  }
  if (!window.__COMIC_PERF__) {
    window.__COMIC_PERF__ = {
      initialized: true,
      turnsRecorded: 0,
      avgFps: null,
      minFps: null,
      maxFrameMs: null,
      framesOver33Ms: 0,
      framesOver50Ms: 0,
      deformMsAvg: null,
      deformMsMax: null,
      renderMsAvg: null,
      renderMsMax: null,
      frontCacheHit: null,
      backCacheHit: null,
      releaseDurationMs: null,
    };
  }
};

const createCastShadowTexture = () => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 16;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.38, 'rgba(0,0,0,0.6)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
};

/**
 * Persistent single-context WebGL Physical Page-Curl Engine (Phase 11).
 * - Immediately initializes window.__COMIC_PERF__ & window.__COMIC_PERF_HISTORY__ on mount.
 * - Eliminates Three.js StrictMode GL_INVALID_VALUE (glGetProgramiv) warnings by deferring
 *   initial shader compilation past StrictMode's synchronous mount/unmount tick and guarding
 *   all WebGL calls against lost/disposed contexts.
 * - Uses separate non-shared disposal on backMesh UV buffer so shared VBOs are disposed once.
 */
export default function PageTurn({
  turnState,
  book,
  isSingleMode,
  progressRef,
  gripYRef,
  frontContent,
  backContent,
  onRendererReady,
  onComplete,
}) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const turnStateRef = useRef(turnState);
  turnStateRef.current = turnState;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onRendererReadyRef = useRef(onRendererReady);
  onRendererReadyRef.current = onRendererReady;
  const [webglFailed, setWebglFailed] = useState(false);

  // Initialize telemetry immediately on reader mount (never undefined)
  useEffect(() => {
    initGlobalTelemetry();
  }, []);

  // Initialize persistent Three.js WebGL context safely across React StrictMode
  useEffect(() => {
    initGlobalTelemetry();
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);

    const scene = new THREE.Scene();

    const fov = 34;
    const camZ = (PAGE_HEIGHT / 2) / Math.tan((fov * Math.PI) / 360);
    const camera = new THREE.PerspectiveCamera(fov, 4 / 3, 0.1, 20);
    camera.position.set(0, 0, camZ);
    camera.lookAt(0, 0, 0);

    const ambient = new THREE.AmbientLight(
      0xfff9ee,
      PAGE_PHYSICS_CONFIG.ambientLightIntensity
    );
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(
      0xfff6e5,
      PAGE_PHYSICS_CONFIG.directionalLightIntensity
    );
    dirLight.position.set(1.1, 1.3, 2.9);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.22);
    rimLight.position.set(-1.3, -0.4, 1.8);
    scene.add(rimLight);

    const sharedGeom = createPageCurlGeometry();
    const backGeom = new THREE.BufferGeometry();
    backGeom.setIndex(sharedGeom.getIndex());
    backGeom.setAttribute('position', sharedGeom.attributes.position);
    backGeom.setAttribute('normal', sharedGeom.attributes.normal);

    const srcUv = sharedGeom.attributes.uv;
    const backUvArr = new Float32Array(srcUv.array.length);
    for (let i = 0; i < srcUv.count; i += 1) {
      backUvArr[i * 2] = 1 - srcUv.array[i * 2];
      backUvArr[i * 2 + 1] = srcUv.array[i * 2 + 1];
    }
    backGeom.setAttribute('uv', new THREE.BufferAttribute(backUvArr, 2));

    const dummyTex = createDummyWhiteTexture();

    const frontMat = new THREE.MeshStandardMaterial({
      color: 0xfdfaf0,
      map: dummyTex,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.FrontSide,
    });

    const backMat = new THREE.MeshStandardMaterial({
      color: 0xfbf7eb,
      map: dummyTex,
      roughness: 0.82,
      metalness: 0.02,
      side: THREE.BackSide,
    });

    const frontMesh = new THREE.Mesh(sharedGeom, frontMat);
    const backMesh = new THREE.Mesh(backGeom, backMat);
    backMesh.position.z = -PAGE_PHYSICS_CONFIG.pageThickness;
    scene.add(frontMesh);
    scene.add(backMesh);

    const shadowTex = createCastShadowTexture();
    const shadowGeom = new THREE.PlaneGeometry(0.65, PAGE_HEIGHT);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeom, shadowMat);
    shadowMesh.position.set(0.5, 0, 0.0005);
    scene.add(shadowMesh);

    const updateSize = () => {
      const parent = canvas.parentElement;
      const w = parent?.clientWidth || 600;
      const h = parent?.clientHeight || 450;
      const gl = renderer.getContext?.();
      if (gl && !gl.isContextLost()) {
        renderer.setSize(w, h, false);
      }
    };
    updateSize();

    const eng = {
      renderer,
      scene,
      camera,
      camZ,
      sharedGeom,
      backGeom,
      frontMat,
      backMat,
      dummyTex,
      shadowMesh,
      shadowMat,
      rafId: 0,
      disposed: false,
      contextLost: false,
      activeTurnKey: null,
      velocityP: 0,
      lastVelocitySeeded: false,
      lastTime: 0,
    };
    engineRef.current = eng;

    // Defer shader warm-up past React StrictMode's synchronous double-mount cycle
    // so glGetProgramiv is never called on a program being disposed simultaneously!
    const compileTimer = window.setTimeout(() => {
      if (eng.disposed || eng.contextLost) return;
      const gl = renderer.getContext?.();
      if (!gl || gl.isContextLost()) return;
      try {
        renderer.initTexture(dummyTex);
        renderer.initTexture(shadowTex);
        renderer.render(scene, camera);
        renderer.clear();
        onRendererReadyRef.current?.(renderer);
      } catch {
        // Ignore transient compile errors
      }
    }, 16);

    const onContextLost = (e) => {
      e.preventDefault();
      eng.contextLost = true;
      if (eng.rafId) {
        cancelAnimationFrame(eng.rafId);
        eng.rafId = 0;
      }
    };

    const onContextRestored = () => {
      eng.contextLost = false;
      updateSize();
      try {
        renderer.initTexture(dummyTex);
        renderer.initTexture(shadowTex);
      } catch {
        // Ignore restore errors
      }
    };

    const handleVisibilityChange = () => {
      eng.lastTime = performance.now();
    };

    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', updateSize);

    return () => {
      eng.disposed = true;
      window.clearTimeout(compileTimer);
      if (eng.rafId) cancelAnimationFrame(eng.rafId);
      onRendererReadyRef.current?.(null);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', updateSize);
      sharedGeom.dispose();
      // Only dispose backGeom metadata cleanly without double-freeing shared buffers
      backGeom.deleteAttribute('position');
      backGeom.deleteAttribute('normal');
      backGeom.setIndex(null);
      backGeom.dispose();
      shadowGeom.dispose();
      frontMat.dispose();
      backMat.dispose();
      dummyTex.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      disposeAllCachedPageTextures();
      renderer.dispose();
      engineRef.current = null;
    };
  }, []);

  // Update camera aspect whenever layout mode changes (desktop spread vs mobile single)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || eng.disposed || eng.contextLost) return;
    const aspect = isSingleMode ? PAGE_WIDTH / PAGE_HEIGHT : (PAGE_WIDTH * 2) / PAGE_HEIGHT;
    eng.camera.aspect = aspect;
    const camX = isSingleMode ? PAGE_WIDTH / 2 : 0;
    eng.camera.position.set(camX, 0, eng.camZ);
    eng.camera.lookAt(camX, 0, 0);
    eng.camera.updateProjectionMatrix();

    const parent = canvasRef.current?.parentElement;
    const gl = eng.renderer.getContext?.();
    if (parent && gl && !gl.isContextLost()) {
      eng.renderer.setSize(parent.clientWidth || 600, parent.clientHeight || 450, false);
    }
  }, [isSingleMode]);

  // Controlled single rAF loop strictly active during a turn
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || eng.disposed || eng.contextLost) return undefined;

    if (!turnState) {
      if (eng.rafId) {
        cancelAnimationFrame(eng.rafId);
        eng.rafId = 0;
      }
      eng.activeTurnKey = null;
      eng.lastVelocitySeeded = false;
      const gl = eng.renderer.getContext?.();
      if (gl && !gl.isContextLost()) {
        eng.renderer.clear();
      }
      return undefined;
    }

    const turnKey = `${turnState.fromIndex}->${turnState.toIndex}::${turnState.direction}`;
    let frontHit = false;
    let backHit = false;

    if (eng.activeTurnKey !== turnKey) {
      eng.activeTurnKey = turnKey;
      eng.velocityP = 0;
      eng.lastVelocitySeeded = false;

      const syncFront = getSyncCachedTexture(turnState.frontPage, book, turnState.frontIsInsideCover);
      const syncBack = getSyncCachedTexture(turnState.backPage, book, turnState.backIsInsideCover);

      if (syncFront) {
        eng.frontMat.map = syncFront;
        frontHit = true;
      } else {
        eng.frontMat.map = eng.dummyTex;
      }

      if (syncBack) {
        eng.backMat.map = syncBack;
        backHit = true;
      } else {
        eng.backMat.map = eng.dummyTex;
      }

      if (!syncFront || !syncBack) {
        Promise.all([
          getOrRenderPageTexture(turnState.frontPage, book, turnState.frontIsInsideCover, eng.renderer),
          getOrRenderPageTexture(turnState.backPage, book, turnState.backIsInsideCover, eng.renderer),
        ]).then(([fTex, bTex]) => {
          if (eng.disposed || eng.contextLost || eng.activeTurnKey !== turnKey) return;
          if (fTex) eng.frontMat.map = fTex;
          if (bTex) eng.backMat.map = bTex;
        });
      }
    }

    if (eng.rafId) return undefined;

    const isMirrorPrev = turnState.direction === 'prev';
    let currentP = progressRef.current;
    eng.lastTime = performance.now();
    let releaseStartTime = 0;

    const releaseFrameDts = [];
    let deformSum = 0;
    let deformMax = 0;
    let renderSum = 0;
    let renderMax = 0;
    let measuredFrames = 0;

    const tick = (now) => {
      if (eng.disposed || eng.contextLost) return;
      const activeTurn = turnStateRef.current;
      if (!activeTurn) {
        eng.rafId = 0;
        return;
      }

      const rawDtMs = now - eng.lastTime;
      eng.lastTime = now;
      const dt = Math.min(0.033, Math.max(0.001, rawDtMs / 1000));

      const rel = activeTurn.releaseState;
      if (rel) {
        if (!eng.lastVelocitySeeded) {
          eng.lastVelocitySeeded = true;
          releaseStartTime = now;
          eng.velocityP = rel.cancelled
            ? -Math.abs(rel.initialVelocity || 0)
            : Math.max(0, rel.initialVelocity || 0);
        } else {
          releaseFrameDts.push(rawDtMs);
        }

        const target = rel.targetProgress;
        const { springStrength, damping } = PAGE_PHYSICS_CONFIG;
        const SUB_STEPS = 4;
        const subDt = dt / SUB_STEPS;

        for (let s = 0; s < SUB_STEPS; s += 1) {
          const force = (target - currentP) * springStrength;
          eng.velocityP += (force - eng.velocityP * damping) * subDt;
          currentP += eng.velocityP * subDt;
        }
        currentP = Math.max(0, Math.min(1, currentP));
        progressRef.current = currentP;

        if (Math.abs(target - currentP) < 0.008 && Math.abs(eng.velocityP) < 0.06) {
          currentP = target;
          progressRef.current = target;
          eng.rafId = 0;

          if (releaseFrameDts.length > 0) {
            initGlobalTelemetry();
            const avgMs = releaseFrameDts.reduce((a, b) => a + b, 0) / releaseFrameDts.length;
            const maxMs = Math.max(...releaseFrameDts);
            const metrics = {
              turnKey,
              direction: activeTurn.direction,
              cancelled: Boolean(rel.cancelled),
              frontCacheHit: frontHit,
              backCacheHit: backHit,
              releaseDurationMs: Math.round(now - releaseStartTime),
              frames: releaseFrameDts.length,
              avgFps: Math.round(1000 / Math.max(1, avgMs)),
              minFps: Math.round(1000 / Math.max(1, maxMs)),
              maxFrameMs: Math.round(maxMs * 10) / 10,
              framesOver33Ms: releaseFrameDts.filter((m) => m > 33.4).length,
              framesOver50Ms: releaseFrameDts.filter((m) => m > 50).length,
              deformMsAvg: measuredFrames ? Math.round((deformSum / measuredFrames) * 100) / 100 : 0,
              deformMsMax: Math.round(deformMax * 100) / 100,
              renderMsAvg: measuredFrames ? Math.round((renderSum / measuredFrames) * 100) / 100 : 0,
              renderMsMax: Math.round(renderMax * 100) / 100,
            };
            window.__COMIC_PERF_HISTORY__.push(metrics);
            if (window.__COMIC_PERF_HISTORY__.length > 40) {
              window.__COMIC_PERF_HISTORY__.shift();
            }
            window.__COMIC_PERF__ = {
              initialized: true,
              turnsRecorded: window.__COMIC_PERF_HISTORY__.length,
              ...metrics,
            };
          }

          onCompleteRef.current?.(!rel.cancelled);
          return;
        }
      } else {
        const alpha = 1 - Math.exp(-PAGE_PHYSICS_CONFIG.pointerFollowRate * dt);
        currentP += (progressRef.current - currentP) * alpha;
      }

      const effectiveP = isMirrorPrev
        ? isSingleMode
          ? 1 - currentP
          : currentP
        : currentP;
      const mirrorFlag = isMirrorPrev && !isSingleMode;
      const gripY = gripYRef.current ?? 0.25;

      const t0 = performance.now();
      deformPageGeometry(eng.sharedGeom, effectiveP, gripY, mirrorFlag);
      const t1 = performance.now();

      const foldWorldX = (1.0 - effectiveP * 2.0) * (isSingleMode ? 0.5 : 0.88);
      eng.shadowMesh.position.x = mirrorFlag ? -foldWorldX : foldWorldX;
      eng.shadowMat.opacity =
        Math.sin(Math.max(0, Math.min(1, effectiveP)) * Math.PI) *
        PAGE_PHYSICS_CONFIG.castShadowMaxOpacity;

      const gl = eng.renderer.getContext?.();
      if (gl && !gl.isContextLost()) {
        eng.renderer.render(eng.scene, eng.camera);
      }
      const t2 = performance.now();

      if (rel && eng.lastVelocitySeeded) {
        const dMs = t1 - t0;
        const rMs = t2 - t1;
        deformSum += dMs;
        renderSum += rMs;
        if (dMs > deformMax) deformMax = dMs;
        if (rMs > renderMax) renderMax = rMs;
        measuredFrames += 1;
      }

      eng.rafId = requestAnimationFrame(tick);
    };

    eng.rafId = requestAnimationFrame(tick);
    return undefined;
  }, [turnState, book, isSingleMode, progressRef, gripYRef]);

  if (webglFailed && turnState) {
    const isNext = turnState.direction === 'next';
    return (
      <motion.div
        className={`page-turn-leaf ${isNext ? 'direction-next' : 'direction-prev'}`}
        initial={{ rotateY: 0 }}
        animate={{ rotateY: turnState.releaseState?.cancelled ? 0 : isNext ? -180 : 180 }}
        transition={{ duration: 0.58, ease: [0.42, 0, 0.22, 1] }}
        onAnimationComplete={() => onCompleteRef.current?.(!turnState.releaseState?.cancelled)}
      >
        <div className="page-turn-face front">{frontContent}</div>
        <div className="page-turn-face back">{backContent}</div>
      </motion.div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 35,
        visibility: turnState ? 'visible' : 'hidden',
      }}
    />
  );
}
