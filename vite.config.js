import { readdirSync, readFileSync } from "node:fs";
import { defineConfig, loadEnv } from "vite";
async function configureRoutes(server) {
  if (server.config.mode !== "ai-test") {
    if (["development", "production", "pages"].includes(server.config.mode)) {
      const { localBackups } = await import("./server/local-backups.js");
      localBackups(server);
    }
    server.middlewares.use((req, res, next) => {
      if (/^\/(?:api|auth|ai-admin)(?:[/?]|$)/.test(req.url)) {
        res.writeHead(404).end();
        return;
      }
      next();
    });
    return;
  }
  const { createAiMiddleware } = await import("./server/ai.js");
  const env = loadEnv(server.config.mode, server.config.root, [
    "AI_",
    "OPENROUTER_API_KEY",
  ]);
  const api = createAiMiddleware(env);
  server.middlewares.use("/api/v1/ai", api);
  server.httpServer?.once("close", api.close);
}
export default defineConfig(({ mode }) => ({
  define: {
    __AI_TEST__: mode === "ai-test",
    __BACKUPS__: mode === "pages" || mode === "development",
  },
  build: {
    outDir: mode === "ai-test" ? "node_modules/.cache/rost-ai-test" : "dist",
  },
  envPrefix: [],
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.rost-private/**",
        "**/*.sqlite*",
      ],
    },
    watch: { ignored: ["**/.rost-private/**"] },
  },
  preview: { headers: { "Cache-Control": "no-cache" } },
  plugins: [
    {
      name: "local-routes",
      configureServer: configureRoutes,
      configurePreviewServer: configureRoutes,
    },
    {
      name: "offline",
      enforce: "post",
      generateBundle(_, bundle) {
        const files = [
          "/",
          "/icon.svg",
          "/icon-192.png",
          "/icon-512.png",
          "/manifest.webmanifest",
          ...readdirSync("public/avatars", {
            recursive: true,
            withFileTypes: true,
          })
            .filter((x) => x.isFile())
            .map(
              (x) =>
                "/avatars/" +
                (x.parentPath.endsWith("thumb") ? "thumb/" : "") +
                x.name,
            ),
          ...Object.keys(bundle)
            .filter((x) => x.startsWith("assets/"))
            .map((x) => "/" + x),
        ];
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `const cacheName = "rost-${Date.now()}";
const files = ${JSON.stringify(files)};
${readFileSync(new URL("./tools/offline.js", import.meta.url), "utf8")}`,
        });
      },
    },
  ],
}));
