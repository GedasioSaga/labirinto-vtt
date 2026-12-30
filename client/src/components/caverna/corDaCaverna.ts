/** Uma cor de 0 a 255 por canal, como o seletor de cor a lê. */
export const emHex = (cor: readonly number[]): string => `#${cor.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`
