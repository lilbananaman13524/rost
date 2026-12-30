import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { commit, repo } from "../../server/engine/semantic.ts";
const files = {
  "config.json":
    "CB99455288675345E1A4F411438D5D0ADBBA5FBD3A67EA4FB03C015433B996C1",
  "tokenizer_config.json":
    "A1D6BC8734A6F635DC158508BEF000F8E2E5A759C7D92F984B2C86E5FF53425B",
  "tokenizer.json":
    "0B44A9D7B51C3C62626640CDA0E2C2F70FDACDC25BBBD68038369D14EBDF4C39",
  "onnx/model_quantized.onnx":
    "F80102D3F2A1229F387D3C81909990D8945513E347B0EAB049F7DE3C6F98C193",
};
const hash = (data: Uint8Array) =>
  createHash("sha256").update(data).digest("hex").toUpperCase();
for (const [file, expected] of Object.entries(files)) {
  const target = resolve(".rost-private", "models", repo, file);
  const existing = await readFile(target).catch(
    (err: NodeJS.ErrnoException) => {
      if (err.code !== "ENOENT") throw err;
    },
  );
  if (existing && hash(existing) === expected) {
    console.log("Verified", file);
    continue;
  }
  const response = await fetch(
    "https://huggingface.co/" + repo + "/resolve/" + commit + "/" + file,
    { signal: AbortSignal.timeout(240000) },
  );
  if (!response.ok) throw Error("Model download failed: " + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (hash(bytes) !== expected)
    throw Error("Model file checksum mismatch: " + file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, bytes);
  console.log("Installed", file);
}
