const moduleBytes = 64_267_606;
const moduleDigest =
  '9b21b471b5d6b6e8f9bc874f306218c6716a517a75b8945c34b1e8cf221d9ec6';

export async function verifyPandoc(
  file: File,
): Promise<WebAssembly.Module | null> {
  if (file.size !== moduleBytes) return null;
  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  if (hex !== moduleDigest) return null;
  return WebAssembly.compile(bytes);
}
