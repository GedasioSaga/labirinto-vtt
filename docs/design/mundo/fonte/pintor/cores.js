/** Cores e telas do pintor: serve igual ao navegador e ao node, que só trocam quem cria a tela. */
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
export const mistoCor = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const css = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`
export const clarear = (c, t) => mistoCor(c, [255, 250, 236], t)
export const escurecer = (c, t) => mistoCor(c, [22, 20, 30], t)

export let novaTela = null
/** O navegador passa OffscreenCanvas; a folha de provas passa a tela do node. */
export function usarTela(f) { novaTela = f }
