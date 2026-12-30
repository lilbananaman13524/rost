import { production } from "./public.js";
const { server } = production(process.env);
server.listen(
  Number(process.env.PORT || 8443),
  process.env.BIND || "127.0.0.1",
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.close());
