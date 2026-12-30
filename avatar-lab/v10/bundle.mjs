import { build } from "esbuild";
import {
  readFileSync as read,
  writeFileSync as write,
  readdirSync,
} from "node:fs";
const root = "avatar-lab/v9/",
  path = "public/avatars/";
const lib = JSON.parse(read(root + "proofs/library.json"));
const html =
  '<!doctype html><html lang="ru"><meta charset=utf-8><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,">';
let catalog =
  html +
  `<title>Рост · Каталог внешности</title><style>
*{box-sizing:border-box}body{margin:0 auto;background:#f4f6ef;color:#143d33;font:15px system-ui;max-width:1180px;padding:20px}
header,nav,figcaption{display:flex;align-items:center;justify-content:space-between;gap:8px}header{flex-wrap:wrap}nav{background:#f4f6ef;position:sticky;top:0;overflow:auto;padding:14px 0}
a,button{white-space:nowrap;cursor:pointer;text-decoration:none;color:inherit;background:white;font:600 14px system-ui;padding:10px 14px;border:1px solid #d5e0d9;border-radius:20px}
button[aria-pressed=true],a:hover{background:#185c49;color:white}section{scroll-margin-top:94px}article{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(185px,42%),1fr));gap:12px}
figure{margin:0;background:white;overflow:hidden;border-radius:18px}img{display:block;width:100%;aspect-ratio:1;object-fit:contain;background:#e3ebe5}figcaption{padding:10px;font-weight:600;font-size:14px}i{width:20px;height:20px;border-radius:50%}small{color:#54756a}body.m .f,body.f .m{display:none}h1{font-size:clamp(23px,4vw,36px);margin:8px 0}
</style><body class=m><header><div><small>РОСТ　 /　 СТУДИЯ 09</small><h1>Каталог внешности</h1></div><div><button aria-pressed=true onclick="swap('m')">Мика</button> <button aria-pressed=false onclick="swap('f')">Лина</button></div></header>
<nav>` +
  Object.entries(lib)
    .map(([k, v]) => '<a href="#' + k + '">' + v.title + "</a>")
    .join("") +
  "</nav>";
for (const [k, { title, items }] of Object.entries(lib)) {
  catalog +=
    '<section id="' +
    k +
    '"><h2>' +
    title +
    "　<small>" +
    items.length +
    "</small></h2><article>";
  for (const { id, name, color } of items) {
    catalog +=
      "<figure>" +
      ["m", "f"]
        .map(
          (s) =>
            '<img alt="' +
            name +
            '" class="' +
            s +
            '" src="data:image/webp;base64,' +
            read(
              (color ? root + "proofs/" : path + "thumb/") +
                s +
                "-" +
                id +
                ".webp",
            ).toString("base64") +
            '">',
        )
        .join("") +
      "<figcaption>" +
      name +
      (color ? '<i style="background:' + color + '"></i>' : "") +
      "</figcaption></figure>";
  }
  catalog += "</article></section>";
}
write(
  "avatar-lab/v10/Catalog.html",
  catalog +
    `<script>function swap(s){document.body.className=s;document.querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',s==='m'?!i:!!i))}</script></body></html>`,
);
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
  "avatar-lab/v10/Rost-v10.html",
  html +
    "<title>Рост · Мой мир</title><style>" +
    output(".css") +
    '</style><body style="margin:0"><div id="root">Загрузка…</div><script>window.avatarFiles={}; for(const [k,s] of Object.entries(' +
    JSON.stringify(files) +
    '))avatarFiles[k]=URL.createObjectURL(new Blob([Uint8Array.from(atob(s),x=>x.charCodeAt(0))],{type:k.endsWith(".webp")?"image/webp":"application/octet-stream"}));</script><script>' +
    output(".js").replaceAll("</script", "<\\/script") +
    "</script></body></html>",
);

