/** Bytes em base64 e de volta, para o fio da memória do jogador. */
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/
/** `String.fromCharCode(...bytes)` estoura a pilha com array grande: converte em pedaços. */
const BASE64_CHUNK = 0x8000

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + BASE64_CHUNK))
  }
  return btoa(binary)
}

/** Vem pela rede: texto torto ou maior que `maxBytes` devolve `null`, nunca lança. */
export function base64ToBytes(value: string, maxBytes: number): Uint8Array | null {
  // Confere o tamanho antes do atob: string gigante não chega a ser decodificada.
  if (value.length % 4 !== 0 || value.length > Math.ceil(maxBytes / 3) * 4 || !BASE64_PATTERN.test(value)) return null
  let binary: string
  try {
    binary = atob(value)
  } catch {
    return null
  }
  if (binary.length > maxBytes) return null
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i)
  return out
}
