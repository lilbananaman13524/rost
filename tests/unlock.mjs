import { tsImport } from "tsx/esm/api";
export const { derive, unseal, seal, random } = await tsImport(
  "../src/privacy.ts",
  import.meta.url,
);
