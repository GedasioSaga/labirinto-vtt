/** AS PEÇAS que se repetem nas obras: canhões, catapulta, balista, torre de pedra, estátua gigante, guarda. Tudo em sólidos. */
import { curto, sorte } from '../contas.js'
import { daqui } from './solidos.js'

/** `por(f, u, v, resto)` põe uma peça a `u` para a frente e `v` para a direita do lugar, já girada e na escala dele. */
export function pondoEm(lista, x, y, g, tam = 1, resto = null) {
  const em = daqui(x, y, g, tam)
  return (f, u, v, o) => {
    const [px, py] = em(u, v)
    const naEscala = Object.fromEntries(['a', 'b', 'b2', 'furo', 'z0', 'z1'].filter((k) => o[k] !== undefined).map((k) => [k, curto(o[k] * tam)]))
    lista.push({ f, x: curto(px), y: curto(py), ...resto, ...o, ...naEscala, g: Math.round((g + (o.g || 0)) * 1000) / 1000 })
  }
}

const MADEIRA_ESCURA = [92, 66, 44]
const CANO = { pequeno: [2, 0.27, 0.2], comprido: [3.7, 0.33, 0.23], torre: [4.4, 0.52, 0.38] }

export const ARMAS = {
  pequeno: (por) => canhao(por, 'pequeno'),
  comprido: (por) => canhao(por, 'comprido'),
  torre: (por) => canhao(por, 'torre'),
  catapulta,
  balista,
}

/** O cano olha para `u` positivo; o meio da peça é o do reparo de madeira. */
function canhao(por, qual) {
  const [comprido, atras, boca] = CANO[qual]
  const u0 = qual === 'pequeno' ? -0.75 : -1.25
  const deTorre = qual === 'torre'
  if (deTorre) {
    por('roda', 0, 0, { a: 1.75, z0: 0, z1: 0.3, m: 'metal', fiada: 0.7, gasto: 0.5 })
    por('roda', 0, 0, { a: 1.75, furo: 1.5, z0: 0, z1: 0.2, m: 'ferro' })
  }
  const [longo, largo] = deTorre ? [2.3, 1.5] : qual === 'comprido' ? [2, 0.95] : [1.45, 0.72]
  for (const lado of [-1, 1]) por('caixa', -0.15, lado * (largo / 2), { a: longo, b: 0.24, z0: 0, z1: 0.6, m: 'madeira' })
  por('caixa', -0.15, 0, { a: longo * 0.86, b: largo - 0.1, z0: 0, z1: 0.3, m: 'madeira', c: MADEIRA_ESCURA, atraves: true })
  if (!deTorre) for (const u of [-0.15 - longo * 0.3, -0.15 + longo * 0.3]) for (const lado of [-1, 1]) por('caixa', u, lado * (largo / 2 + 0.2), { a: 0.52, b: 0.17, z0: 0, z1: 0.4, m: 'madeira', c: MADEIRA_ESCURA })
  por('cano', u0, 0, { a: comprido, b: atras, b2: boca, z0: 0, z1: deTorre ? 1.3 : 1, m: 'bronze', c: deTorre ? undefined : [92, 92, 98] })
  for (const t of [0.06, 0.34, 0.62]) por('caixa', u0 + comprido * t, 0, { a: 0.13, b: 2 * (atras + (boca - atras) * t) + 0.1, z0: 0, z1: 0, m: 'ferro' })
  por('caixa', u0 + comprido - 0.1, 0, { a: 0.24, b: boca * 2 + 0.16, z0: 0, z1: 0, m: 'ferro' })
  por('roda', u0 - atras - 0.08, 0, { a: 0.13, z0: 0, z1: 0, m: 'ferro' })
  // As balas, num monte ao lado.
  if (!deTorre) for (const [u, v] of [[0, 0], [0.24, 0.02], [0.12, 0.2]]) por('ovo', u - 0.7, largo / 2 + 0.52 + v, { a: 0.13, b: 0.13, z0: 0, z1: 0.16, m: 'ferro' })
}

function catapulta(por) {
  for (const lado of [-1, 1]) por('caixa', 0, lado * 0.75, { a: 3, b: 0.26, z0: 0, z1: 0.6, m: 'madeira' })
  for (const u of [-1.3, -0.4, 1.3]) por('caixa', u, 0, { a: 0.24, b: 1.7, z0: 0, z1: 0.5, m: 'madeira', atraves: true })
  for (const u of [-1.05, 1.05]) for (const lado of [-1, 1]) por('caixa', u, lado * 1.02, { a: 0.62, b: 0.2, z0: 0, z1: 0.6, m: 'madeira', c: MADEIRA_ESCURA })
  por('caixa', 0.45, 0, { a: 0.3, b: 2, z0: 0, z1: 1.8, m: 'madeira', atraves: true, c: [122, 88, 56] })
  por('caixa', -0.5, 0, { a: 2.5, b: 0.24, z0: 0, z1: 1.2, m: 'tabua' })
  por('roda', -1.75, 0, { a: 0.46, z0: 0, z1: 1.1, m: 'madeira', c: MADEIRA_ESCURA })
  por('ovo', -1.75, 0, { a: 0.31, b: 0.29, z0: 0, z1: 0.2, m: 'rocha' })
  por('cano', -0.95, -0.7, { g: Math.PI / 2, a: 1.4, b: 0.13, z0: 0, z1: 0.3, m: 'pano', c: [196, 176, 138] })
}

function balista(por) {
  por('roda', 0, 0, { a: 0.8, lados: 8, z0: 0, z1: 0.4, m: 'madeira', c: MADEIRA_ESCURA })
  por('caixa', -0.1, 0, { a: 3, b: 0.36, z0: 0, z1: 0.9, m: 'madeira' })
  for (const lado of [-1, 1]) {
    por('caixa', 0.95, lado * 0.62, { g: -lado * 0.34, a: 0.2, b: 1.3, z0: 0, z1: 1, m: 'tabua', c: [128, 88, 52] })
    por('caixa', 0.14, lado * 0.6, { g: lado * 0.98, a: 0.05, b: 1.44, z0: 0, z1: 0, m: 'pano', c: [226, 218, 196] })
    por('caixa', 0.95, lado * 0.24, { a: 0.4, b: 0.22, z0: 0, z1: 1.1, m: 'ferro' })
  }
  por('caixa', 0.35, 0, { a: 2.4, b: 0.1, z0: 0, z1: 0.2, m: 'tabua', c: [206, 184, 142] })
  por('caixa', 1.62, 0, { g: Math.PI / 4, a: 0.2, b: 0.2, z0: 0, z1: 0, m: 'ferro' })
}

/** Uma torre redonda ou quadrada vista de cima: o eirado com ameias, ou o chapéu. */
export function torre(por, u, v, raio, { alta = 9, chapeu = null, m = 'pedra', lados } = {}) {
  por('roda', u, v, { a: raio, z0: 0, z1: alta, m, lados, sombra: 0.5 })
  por('roda', u, v, { a: raio - 0.5, z0: 0, z1: 0, m: 'laje', c: [150, 144, 132], lados })
  const ameias = Math.max(8, Math.round(raio * 4.4))
  for (let k = 0; k < ameias; k += 1) {
    const giro = (k / ameias) * Math.PI * 2
    por('caixa', u + Math.cos(giro) * (raio - 0.26), v + Math.sin(giro) * (raio - 0.26), { g: giro, a: 0.52, b: 0.66, z0: 0, z1: 0.7, m: 'laje', liso: true })
  }
  if (chapeu) {
    por('roda', u, v, { a: raio * 0.74, z0: 0, z1: 2.4, m: chapeu, topo: 'cone', lados: lados || 12 })
    por('roda', u, v, { a: 0.26, z0: 0, z1: 1.6, m: 'ouro' })
  }
}

/**
 * Uma estátua gigante vista de cima, olhando para `u`: ombros, manto, cabeça com coroa, um braço erguido para a frente e o
 * outro no escudo. A altura se lê pela sombra comprida e pelo pedestal pequeno debaixo dela.
 */
export function estatua(por, material) {
  const pedra = { m: material, liso: true }
  por('roda', 0, 0, { a: 4.4, lados: 8, z0: 0, z1: 2.2, m: 'pedra' })
  por('roda', 0, 0, { a: 3.6, lados: 8, z0: 0, z1: 0.8, m: 'laje' })
  // O corpo inteiro numa peça alta só: é ela que faz a sombra comprida.
  por('ovo', -0.7, 0, { ...pedra, a: 1.9, b: 2.5, z0: 0, z1: 13, sombra: 0.5 })
  for (const v of [-1.5, -0.5, 0.5, 1.5]) por('caixa', -1.7 + Math.abs(v) * 0.2, v, { ...pedra, a: 1.5, b: 0.2, z0: 0, z1: 0, opaco: 0.4, m: 'pedraEscura' })
  por('ovo', 0, 0, { ...pedra, a: 1.15, b: 2.55, z0: 0, z1: 1.2 })
  for (const lado of [-1, 1]) por('ovo', 0.05, lado * 2.05, { ...pedra, a: 0.95, b: 0.85, z0: 0, z1: 0.9 })
  por('cano', 0.2, 2.2, { ...pedra, g: -0.3, a: 2.9, b: 0.62, b2: 0.42, z0: 0, z1: 2 })
  por('cano', 2.7, 1.3, { g: -0.12, a: 4.6, b: 0.3, b2: 0.12, z0: 0, z1: 2.4, m: material === 'marmore' ? 'ouro' : 'verdete' })
  por('caixa', 3, 1.28, { g: -0.12, a: 0.34, b: 1.5, z0: 0, z1: 2.2, m: 'ouro' })
  por('roda', 0.9, -2.5, { a: 1.6, z0: 0, z1: 1.4, m: material === 'marmore' ? 'ouro' : 'verdete' })
  por('roda', 0.9, -2.5, { a: 1.2, furo: 0.95, z0: 0, z1: 0.2, m: 'ouro' })
  por('roda', 0.9, -2.5, { a: 0.4, z0: 0, z1: 0.4, m: 'ouro' })
  por('ovo', 0.35, 0, { ...pedra, a: 0.98, b: 0.86, z0: 0, z1: 2 })
  por('roda', 0.3, 0, { a: 0.82, furo: 0.6, z0: 0, z1: 0.4, m: 'ouro' })
  for (let k = 0; k < 7; k += 1) por('caixa', 0.3 + Math.cos(k * 0.9) * 0.9, Math.sin(k * 0.9) * 0.9, { g: k * 0.9, a: 0.4, b: 0.16, z0: 0, z1: 0.4, m: 'ouro' })
}

/** Um guarda pequeno: capa, elmo e lança. */
export function guarda(por, u, v, giro, n) {
  por('ovo', u, v, { g: giro, a: 0.26, b: 0.4, z0: 0, z1: 0.7, m: 'pano', c: sorte(91, n) < 0.5 ? [150, 54, 48] : [66, 84, 120] })
  por('roda', u + Math.cos(giro) * 0.05, v + Math.sin(giro) * 0.05, { a: 0.19, z0: 0, z1: 0.3, m: 'metal', c: [178, 180, 184] })
  por('caixa', u + Math.cos(giro) * 0.36 - Math.sin(giro) * 0.42, v + Math.sin(giro) * 0.36 + Math.cos(giro) * 0.42, { g: giro, a: 1.5, b: 0.07, z0: 0, z1: 0.5, m: 'madeira' })
}
