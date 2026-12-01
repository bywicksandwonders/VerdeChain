import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCharacterRig, CharacterRigHandles } from '../three/characterBuilder';
import { CharacterAppearance } from '../types/game';

interface CharacterPreviewCanvasProps {
  appearance: CharacterAppearance;
}

export const CharacterPreviewCanvas: React.FC<CharacterPreviewCanvasProps> = ({
  appearance,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<CharacterRigHandles | null>(null);
  const charRootRef = useRef<THREE.Group | null>(null);
  const yawRef = useRef(0.35);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 260;
    const height = container.clientHeight || 280;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c1119');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.2, 20);
    camera.position.set(0, 1.18, 2.75);
    camera.lookAt(0, 0.9, 0);

    // 3-point studio lighting
    const hemi = new THREE.HemisphereLight('#93c5fd', '#1e293b', 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fef3c7', 1.45);
    keyLight.position.set(2.4, 3.6, 2.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.85);
    rimLight.position.set(-2.5, 2.4, -2.2);
    scene.add(rimLight);

    // Pedestal plinth
    const plinthGeo = new THREE.CylinderGeometry(0.68, 0.76, 0.14, 16);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.65,
      metalness: 0.25,
      flatShading: true,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.07;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const ringGeo = new THREE.RingGeometry(0.62, 0.68, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const plinthRing = new THREE.Mesh(ringGeo, ringMat);
    plinthRing.rotation.x = -Math.PI / 2;
    plinthRing.position.y = 0.005;
    scene.add(plinthRing);

    const charRoot = new THREE.Group();
    scene.add(charRoot);
    charRootRef.current = charRoot;

    const rig = buildCharacterRig(appearance, { withBackpack: true });
    rigRef.current = rig;
    charRoot.add(rig.group);

    const canvas = renderer.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height);
    });
    ro.observe(container);

    let disposed = false;
    let frameId = 0;
    let startTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 32);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 32);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (status === gl.TIMEOUT_EXPIRED) {
          frameId = window.setTimeout(poll, 4);
        } else {
          gl.deleteSync(sync);
          cb();
        }
      };
      frameId = window.setTimeout(poll, 0);
    };

    const tick = () => {
      if (disposed) return;
      const t = (performance.now() - startTime) * 0.001;
      if (!draggingRef.current) {
        yawRef.current += 0.0045;
      }
      charRoot.rotation.y = yawRef.current;

      const curRig = rigRef.current;
      if (curRig) {
        curRig.leftArm.rotation.x = Math.sin(t * 1.8) * 0.05;
        curRig.rightArm.rotation.x = -Math.sin(t * 1.8) * 0.05;
        curRig.headGroup.rotation.y = Math.sin(t * 0.9) * 0.08;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      rigRef.current?.dispose();
      rigRef.current = null;
      charRootRef.current = null;
      plinthGeo.dispose();
      plinthMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild rig cleanly when appearance options change
  useEffect(() => {
    const root = charRootRef.current;
    if (!root) return;
    if (rigRef.current) {
      root.remove(rigRef.current.group);
      rigRef.current.dispose();
    }
    const nextRig = buildCharacterRig(appearance, { withBackpack: true });
    rigRef.current = nextRig;
    root.add(nextRig.group);
  }, [appearance]);

  return (
    <div className="relative w-full h-[240px] sm:h-[280px] rounded-xl border border-slate-800 bg-[#0c1119] overflow-hidden select-none">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          draggingRef.current = true;
          lastXRef.current = e.clientX;
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          const dx = e.clientX - lastXRef.current;
          lastXRef.current = e.clientX;
          yawRef.current += dx * 0.015;
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          try {
            (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
      />

      {contextLost && (
        <div className="absolute inset-0 bg-[#0c1119] flex items-center justify-center p-4 text-center text-xs text-slate-400">
          3D preview paused — WebGL context unavailable.
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded bg-[#0c1119]/90 border border-slate-800 text-[10px] font-mono text-slate-400 whitespace-nowrap">
        Drag to rotate 360°
      </div>
    </div>
  );
};
