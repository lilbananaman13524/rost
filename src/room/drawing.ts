import type { Decor } from "./decor";

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element.getContext("2d")!;
}
export function drawPaper(pattern: Decor["rear"]) {
  if (pattern === "plain") return;
  const c = canvas(256, 256);
  c.fillStyle = "white";
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = c.strokeStyle = "rgba(57,48,42,.22)";
  c.lineWidth = 5;
  if (pattern === "stripe") {
    for (let i = 0; i < 256; i += 64) c.fillRect(i, 0, 24, 256);
  } else if (pattern === "brick") {
    for (let i = 0; i < 4; i++)
      for (let j = -1; j < 2; j++)
        c.fillRect(j * 128 + (i % 2) * 64 + 3, i * 64 + 3, 122, 58);
  } else if (pattern === "diamond") {
    c.moveTo(128, 0);
    c.lineTo(256, 128);
    c.lineTo(128, 256);
    c.lineTo(0, 128);
    c.closePath();
    c.stroke();
    c.fillRect(118, 118, 20, 20);
  } else {
    for (const x of [64, 192]) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 256);
      c.stroke();
      for (let j = 0; j < 4; j++) {
        const side = (j % 2 ? 1 : -1) * (x === 64 ? 1 : -1);
        c.beginPath();
        c.ellipse(
          x + side * 22,
          32 + j * 64,
          31,
          13,
          -side * 0.75,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
  }
  return c;
}

export function drawLandscape(
  d: Decor,
  night: boolean,
  view: number,
  panes: number,
  frame: string,
) {
  const w = d.width * 3,
    h = d.height * 3;
  const c = canvas(w, h);
  const path = new Path2D();
  if (d.shape === "oval")
    path.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (d.shape === "arch") {
    const r = Math.min(w / 2, h * 0.57);
    path.moveTo(0, h);
    path.lineTo(0, r);
    path.ellipse(w / 2, r, w / 2, r, 0, Math.PI, 2 * Math.PI);
    path.lineTo(w, h);
    path.closePath();
  } else path.rect(0, 0, w, h);
  c.clip(path);
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, night ? "#263461" : "#62b6e6");
  sky.addColorStop(1, night ? "#bd91a1" : "#fff0c9");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.fillStyle = night ? "#fff4d8" : "#ffdc81";
  c.beginPath();
  c.arc(0.65 * w, 0.32 * h, Math.min(w, h) * 0.095, 0, Math.PI * 2);
  c.fill();
  if (night)
    for (let i = 0; i < 52; i++)
      c.fillRect((i * 179) % w, (i * 113) % (h * 0.62), 4, 4);
  if (view === 0) {
    for (let i = 0; i < 3; i++) {
      c.fillStyle = (
        night
          ? ["#454971", "#333758", "#222e48"]
          : ["#91bda4", "#679883", "#407868"]
      )[i];
      c.beginPath();
      c.ellipse(
        w * (i % 2 ? 0.85 : 0.22),
        h * (1 + i * 0.12),
        w * 0.69,
        h * 0.46,
        0,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  } else if (view === 1) {
    for (let i = 0; i < 12; i++) {
      const top = h * (0.41 + 0.24 * Math.abs(Math.sin(i * 3.8)));
      c.fillStyle = i % 2 ? "#445878" : "#7284a1";
      c.fillRect((i * w) / 12, top, w / 12 + 1, h);
      c.fillStyle = night ? "#ffd681" : "#cadfea";
      for (let y = top + 18; y < h; y += 32)
        c.fillRect(((i + 0.25) * w) / 12, y, w / 24, 12);
    }
  } else if (view === 2) {
    c.fillStyle = night ? "#264367" : "#349abe";
    c.fillRect(0, 0.57 * h, w, h);
    c.fillStyle = "#ffffff70";
    for (let i = 0; i < 24; i++)
      c.fillRect((i * 137) % w, h * (0.58 + i * 0.017), w * 0.13, 4);
  }
  c.strokeStyle = c.fillStyle = frame;
  c.lineWidth = 46;
  c.stroke(path);
  for (let i = 1; i <= panes; i++)
    c.fillRect((w * i) / (panes + 1) - 8, 0, 16, h);
  return c;
}
