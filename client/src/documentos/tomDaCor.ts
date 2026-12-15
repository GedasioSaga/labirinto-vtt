/**
 * O TOM DE UMA COR, sem nenhum import: o desenho do papel (`desenhoDoPapel.ts`,
 * que o reexporta) e a tinta do cartaz (`cartaz/regrasDoCartaz.ts`) leem daqui.
 * Fica sozinho de propósito: o `desenhoDoPapel.ts` puxa o resolver, e a regra
 * do cartaz é lida pelo leitor leve, que vai até o Worker do Lobby.
 */

/** A cor `#rrggbb` mais clara (`f` > 1) ou mais escura (`f` < 1): a sombra e o brilho da cera, a tinta do cartaz. */
export function tom(hex: string, f: number): string {
  const n = Number.parseInt(hex.slice(1), 16) || 0
  const canais = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))))
  return `#${((1 << 24) | (canais[0] << 16) | (canais[1] << 8) | canais[2]).toString(16).slice(1)}`
}
