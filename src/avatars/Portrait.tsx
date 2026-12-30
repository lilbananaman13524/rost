import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw, LoaderCircle } from "lucide-react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { State } from "../model";
import { Character } from "./engine";
import { studio } from "./render";

// Vertical center, half height, minimum half width and share of the height delta.
const views = {
  shoes: [0.18, 0.32, 0.4, 0],
  full: [1.124, 1.31, 0.69, 0.5],
  top: [1.405, 0.984, 0.68, 0.85],
  bottom: [0.625, 0.756, 0.52, 0.28],
  head: [1.88, 0.534, 0.43, 1],
  hair: [1.865, 0.57, 0.465, 1],
  face: [1.815, 0.45, 0.383, 1],
  eyes: [1.815, 0.318, 0.315, 1],
  lips: [1.726, 0.302, 0.29, 1],
} as const;
export type Focus = keyof typeof views;

function mount(
  canvas: HTMLCanvasElement,
  sample: boolean,
  reduce: boolean,
  onFailure: () => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  const avatar = new T.Group();
  scene.add(avatar);
  const actor = new Character(avatar);
  studio(renderer, scene);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.02, 0.108),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 point;
      void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 point;
      void main(){gl_FragColor=vec4(.15,.102,.049,.18*(1.-smoothstep(.0,1.,length(point))));}`,
    }),
  );
  scene.add(shadow);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enabled = !sample;
  orbit.enablePan = false;
  orbit.enableDamping = !reduce;
  orbit.dampingFactor = 0.18;
  orbit.rotateSpeed = 0.64;
  orbit.minPolarAngle = 1.03;
  orbit.maxPolarAngle = 1.9;
  orbit.minZoom = 0.65;
  orbit.maxZoom = 2.45;
  camera.position.set(0, 0.29, 8);
  orbit.update();
  let focus: Focus = "head",
    width = 1,
    height = 1;
  let half = 0,
    center = 0,
    frame = 0,
    last = 0,
    rest = 0;
  let ready = false,
    disposed = false,
    drag = false,
    reacted = -1e5;
  const animate = !sample && !reduce;
  function request() {
    if (!frame && !disposed && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  function resize() {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        sample ? 1.4 : 2,
        1400 / Math.max(width, height),
      ),
    );
    renderer.setSize(width, height, false);
    request();
  }
  function draw(time: number) {
    frame = 0;
    if (!ready || disposed || document.hidden) return;
    const dt = Math.min(0.09, (time - last) / 1000);
    last = time;
    const [y, h, w, k] = views[focus];
    const delta = actor.heightDelta;
    const goal = y + delta * k;
    const span = Math.max(
      h + (focus === "full" ? delta * 0.5 : 0),
      (w * height) / width,
    );
    const target = span / camera.zoom;
    const moving = Math.abs(target - half) + Math.abs(goal - center) > 0.0005;
    const step = !animate || !half || !moving ? 1 : 1 - Math.exp(-dt * 15);
    center += (goal - center) * step;
    half += (target - half) * step;
    camera.position.y += center - orbit.target.y;
    orbit.target.y = center;
    camera.top = half * camera.zoom;
    camera.bottom = -camera.top;
    camera.right = (camera.top * width) / height;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    orbit.update();
    shadow.quaternion.copy(camera.quaternion);
    if (animate) {
      const age = (time - reacted) / 1000;
      const reaction =
        age < 0.8 && !drag ? Math.sin((Math.PI * age) / 0.8) ** 2 : 0;
      const blink = (time % 4670) / 195;
      actor.idle(
        drag ? 0 : Math.sin(time * 0.00175),
        !drag && blink < 1 ? Math.sin(Math.PI * blink) ** 2 : 0,
        reaction,
      );
    }
    renderer.render(scene, camera);
    if (moving && animate) request();
    if (animate) {
      clearTimeout(rest);
      rest = window.setTimeout(
        request,
        time - reacted < 850 || time % 4670 < 230 ? 24 : 80,
      );
    }
  }
  function show(next: Focus) {
    if (focus !== next) {
      focus = next;
      camera.zoom = 1;
    }
    canvas.dataset.focus = focus;
    request();
  }
  function turn(angle: number) {
    camera.position
      .sub(orbit.target)
      .applyAxisAngle(new T.Vector3(0, 1, 0), angle)
      .add(orbit.target);
    orbit.update();
    request();
  }
  function reset() {
    orbit.enableDamping = false;
    orbit.update();
    orbit.enableDamping = !reduce;
    camera.position.set(0, orbit.target.y + 0.29, 8);
    camera.zoom = 1;
    orbit.update();
    request();
  }
  function zoom(factor: number) {
    camera.zoom = T.MathUtils.clamp(
      camera.zoom * factor,
      orbit.minZoom,
      orbit.maxZoom,
    );
    request();
  }
  function keyboard(e: KeyboardEvent) {
    switch (e.key) {
      case "ArrowLeft":
        turn(-Math.PI / 8);
        break;
      case "ArrowRight":
        turn(Math.PI / 8);
        break;
      case "ArrowUp":
      case "+":
        zoom(1.2);
        break;
      case "ArrowDown":
      case "-":
        zoom(1 / 1.2);
        break;
      case "Home":
        reset();
        break;
      default:
        return;
    }
    e.preventDefault();
  }
  function visibility() {
    clearTimeout(rest);
    cancelAnimationFrame(frame);
    frame = 0;
    request();
  }
  orbit.addEventListener("change", request);
  orbit.addEventListener("start", () => {
    drag = true;
    request();
  });
  orbit.addEventListener("end", () => {
    drag = false;
    request();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", visibility);
  canvas.addEventListener("webglcontextlost", onFailure);
  canvas.addEventListener("keydown", keyboard);
  resize();
  return {
    show,
    zoom,
    reset,
    async update(s: State) {
      const female = s.gender === "female";
      const applied = await actor.apply(
        female,
        s.appearance ?? {},
        !!s.slots.wear,
      );
      if (!applied || disposed) return;
      if (ready && ["top", "bottom", "full", "hair", "head"].includes(focus))
        reacted = performance.now();
      ready = true;
      canvas.dataset.ready = female ? "female" : "male";
      request();
    },
    dispose() {
      disposed = true;
      visibility();
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", onFailure);
      canvas.removeEventListener("keydown", keyboard);
      observer.disconnect();
      orbit.dispose();
      actor.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      renderer.dispose();
    },
  };
}
export default function Portrait({
  s,
  focus,
  sample,
}: {
  s: State;
  focus: Focus;
  sample: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<ReturnType<typeof mount> | null>(null);
  const [attempt, retry] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const signature = JSON.stringify([s.gender, s.appearance, s.slots.wear]);
  useEffect(() => {
    try {
      const current = mount(canvas.current!, sample, s.reduce, () =>
        setStatus("failed"),
      );
      viewer.current = current;
      return () => {
        current.dispose();
        viewer.current = null;
      };
    } catch (error) {
      console.warn(error);
      setStatus("failed");
    }
  }, [attempt, sample, s.reduce]);
  useEffect(
    () => viewer.current?.show(focus),
    [attempt, focus, sample, s.reduce],
  );
  useEffect(() => {
    let active = true;
    viewer.current?.update(s).then(
      () => {
        if (active) setStatus("ready");
      },
      (error) => {
        if (active) {
          console.warn(error);
          setStatus("failed");
        }
      },
    );
    return () => {
      active = false;
    };
  }, [signature, attempt, sample, s.reduce]);
  return (
    <div className="scene portrait">
      <canvas
        key={attempt}
        ref={canvas}
        tabIndex={sample ? -1 : 0}
        aria-label="Аватар. Поворот перетаскиванием, масштаб колесом или двумя пальцами. Доступны клавиши со стрелками."
      />
      {status === "loading" && (
        <span className="portraitStatus" role="status">
          <LoaderCircle size={20} />
          Загрузка…
        </span>
      )}
      {status === "failed" && (
        <span className="portraitStatus" role="alert">
          Не удалось загрузить 3D
          {!sample && (
            <button
              onClick={() => {
                setStatus("loading");
                retry((n) => n + 1);
              }}
            >
              Повторить
            </button>
          )}
        </span>
      )}
      {!sample && status === "ready" && (
        <aside aria-label="Камера аватара" className="portraitControls">
          <button
            aria-label="Отдалить"
            onClick={() => viewer.current?.zoom(1 / 1.22)}
          >
            <Minus size={17} />
          </button>
          <button
            aria-label="Приблизить"
            onClick={() => viewer.current?.zoom(1.22)}
          >
            <Plus size={17} />
          </button>
          <button
            aria-label="Вернуть камеру"
            onClick={() => viewer.current?.reset()}
          >
            <RotateCcw size={17} />
          </button>
        </aside>
      )}
    </div>
  );
}
