import * as T from "three";

function texture(
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, height);
  paint(ctx);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function finishes() {
  const wood = texture(1024, 128, (ctx) => {
    for (let i = 0; i < 130; i++) {
      ctx.strokeStyle = "rgba(104,55,22," + (0.05 + (0.09 * (i % 7)) / 7) + ")";
      ctx.lineWidth = i % 4 === 0 ? 2.5 : 0.85;
      ctx.beginPath();
      for (let x = 0; x <= 1024; x += 4) {
        const y =
          i +
          Math.sin(x * 0.019 + i * 0.12) * 2 +
          Math.sin(x * 0.006) * 4 +
          Math.sin(i * 0.22) * Math.exp(-(((x - 380) / 95) ** 2)) * 6;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
  const linen = texture(256, 256, (ctx) => {
    ctx.fillStyle = "rgba(98,70,65,.105)";
    for (let i = 0; i < 256; i += 4) {
      ctx.fillRect(i, 0, 1, 256);
      ctx.fillRect(0, i, 256, 1);
    }
  });
  const shade = texture(128, 128, (ctx) => {
    ctx.clearRect(0, 0, 128, 128);
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(60,30,24,.38)");
    gradient.addColorStop(0.58, "rgba(70,36,22,.23)");
    gradient.addColorStop(1, "rgba(90,40,15,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
  const plane = new T.PlaneGeometry(1, 1);
  const shadow = new T.MeshBasicMaterial({
    map: shade,
    transparent: true,
    depthWrite: false,
  });
  function contact(parent: T.Object3D, w: number, d: number, z = 0) {
    const mesh = new T.Mesh(plane, shadow);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, 0.026, z);
    mesh.scale.set(w, d, 1);
    mesh.raycast = () => {};
    parent.add(mesh);
  }
  function dispose() {
    for (const item of [wood, linen, shade, shadow, plane]) item.dispose();
  }
  return { wood, linen, contact, dispose };
}
