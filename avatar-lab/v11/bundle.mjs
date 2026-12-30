import { build } from "esbuild";
import {
  readFileSync as read,
  writeFileSync as write,
  readdirSync,
} from "node:fs";
const root = "avatar-lab/v11/",
  path = "public/avatars/";
const html =
  '<!doctype html><html lang="ru"><meta charset=utf-8><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,">';
const files = {};
for (const f of readdirSync(path, { recursive: true }).map((x) =>
  x.replaceAll("\\", "/"),
))
  if (f !== "thumb") files[f] = read(path + f).toString("base64");
const { outputFiles } = await build({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  jsx: "automatic",
  write: false,
  outdir: "dist",
  minify: true,
  define: {
    "import.meta.env.PROD": "false",
    "process.env.NODE_ENV": '"production"',
  },
});
const output = (ext) => outputFiles.find((f) => f.path.endsWith(ext)).text;
write(
  root + "Rost-v11.html",
  html +
    "<title>Рост · Мой мир</title><style>" +
    output(".css") +
    '</style><body style="margin:0"><div id="root">Загрузка…</div><script>window.avatarFiles={}; for(const [k,s] of Object.entries(' +
    JSON.stringify(files) +
    '))avatarFiles[k]=URL.createObjectURL(new Blob([Uint8Array.from(atob(s),x=>x.charCodeAt(0))],{type:k.endsWith(".webp")?"image/webp":"application/octet-stream"}));</script><script>' +
    output(".js").replaceAll("</script", "<\\/script") +
    "</script></body></html>",
);
