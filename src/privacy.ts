import { CompactEncrypt, compactDecrypt, base64url } from "jose";

export const random = (size: number) =>
  base64url.encode(crypto.getRandomValues(new Uint8Array(size)));
export async function derive(password: string, salt: string) {
  const bytes = base64url.decode(salt);
  if (bytes.length !== 16) throw Error("Invalid salt");
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 600000,
      salt: new Uint8Array(bytes),
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
type Key = CryptoKey | Uint8Array;
export function seal(key: Key, typ: string, data: unknown, alg = "dir") {
  return new CompactEncrypt(new TextEncoder().encode(JSON.stringify(data)))
    .setProtectedHeader({ alg, enc: "A256GCM", typ })
    .encrypt(key);
}
export async function unseal(
  key: Key,
  typ: string,
  token: string,
  alg = "dir",
) {
  const { plaintext, protectedHeader } = await compactDecrypt(token, key, {
    keyManagementAlgorithms: [alg],
    contentEncryptionAlgorithms: ["A256GCM"],
  });
  if (protectedHeader.typ !== typ) throw Error("Unexpected data type");
  return JSON.parse(new TextDecoder().decode(plaintext));
}
