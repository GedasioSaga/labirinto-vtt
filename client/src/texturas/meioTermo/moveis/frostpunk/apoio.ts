/**
 * O APOIO DO FROSTPUNK (31/12/2026): a neve que se junta, a geada na beira, o gelo pendurado e o vidro embaçado com luz por dentro, que as peças
 * novas e as versões nevadas das de antes dividem. O ferro, o vapor e os rebites vêm de `../vapor/apoio.ts`, e a chapa suja, de `../dieselpunk/apoio.ts`.
 *
 * A NEVE MANDA NA LEITURA: ela é clara e mole ao lado do ferro escuro. Por isso nunca é branca pura nem lisa: a cor é fria, a luz sai do relevo dela, e a
 * beira de baixo à direita escurece para azul.
 */
import { gradiente, passoSuave, type Rgb } from '../../../ruido'
import type { Obra, Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { sorte, VOLTA } from '../basesNoCeu/apoio'
import { caixa, elipse, poligono, type Forma, type Ponto } from '../formas'

export const NEVE: Rgb = [0xd2, 0xdc, 0xe4]
export const NEVE_NA_SOMBRA: Rgb = [0x9c, 0xb0, 0xc6]
export const GELO: Rgb = [0x94, 0xbd, 0xd4]
export const GELO_CLARO: Rgb = [0xd2, 0xea, 0xf4]
export const GELO_FUNDO: Rgb = [0x5e, 0x88, 0xa8]
/** O calor visto pelo vidro. */
export const LUZ_DE_DENTRO: Rgb = [0xf6, 0xa8, 0x5a]
export const VIDRO_FRIO: Rgb = [0x5a, 0x70, 0x80]
export const FERRO_ESCURO: Rgb = [0x5a, 0x58, 0x5c]

/** O ruído mole na régua do desenho: `escala` é o tamanho da mancha, em px. */
export const onda = (x: number, y: number, escala: number, n: number): number => gradiente(x / escala + 128, y / escala + 128, 256, n)

/** As tábuas em `x`: a junta escura, a de cada lado num tom, e o veio comprido. */
export const emTabuas = (passo: number, n: number, deitadas = true): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const [u, v] = deitadas ? [x, y] : [y, x]
  const qual = Math.floor(v / passo + 400)
  s[3] += 0.16 * (sorte(qual * 3 + n) - 0.5) + 0.14 * onda(u * 0.16, v, 4.4, n + 60)
  s[3] -= 0.34 * dentro(Math.abs(v / passo - Math.round(v / passo)) * passo - 0.7, 0.6)
  const emenda = Math.abs(u / 74 + sorte(qual + n + 9) - Math.round(u / 74 + sorte(qual + n + 9))) * 74
  s[3] -= 0.24 * dentro(emenda - 0.6, 0.6)
}

/** Uma mancha de contorno mole: a volta anda com três ondas, cada uma com a fase sorteada. */
export function monte(cx: number, cy: number, rx: number, ry: number, n: number, solto = 0.16): Forma {
  const [f1, f2, f3] = [sorte(n) * VOLTA, sorte(n + 1) * VOLTA, sorte(n + 2) * VOLTA]
  return poligono(Array.from({ length: 30 }, (_nada, i): Ponto => {
    const a = (i / 30) * VOLTA
    const r = 1 + solto * (0.6 * Math.sin(2 * a + f1) + 0.45 * Math.sin(3 * a + f2) + 0.3 * Math.sin(5 * a + f3))
    return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]
  }))
}

/** O relevo mole da neve: a luz sobe do lado de cima à esquerda, e o fundo dos vales puxa para o azul. */
const relevoDaNeve = (n: number): Pincel => (x, y, s) => {
  const [aqui, ali] = [onda(x, y, 27, 9100 + n), onda(x + 4, y + 4, 27, 9100 + n)]
  s[3] += 0.62 * (aqui - ali) + 0.07 * onda(x, y, 7, 9150 + n)
  puxar(s, NEVE_NA_SOMBRA, 0.4 * passoSuave(-0.05, 0.42, -aqui))
}

/** A neve apoiada na altura `z`. A beira desmancha: sem traço em volta, e mais azul onde ela acaba. */
export function porNeve(o: Obra, forma: Forma, z: number, n: number, { camada = 7, alto = 5 }: { readonly camada?: number; readonly alto?: number } = {}): void {
  o.sombra(forma, alto * 0.7, 0.16, true)
  o.bloco(forma, z, z + alto, NEVE, n, { camada, bisel: Math.min(3.4, alto * 0.6), contorno: 0.08, suave: 1.8, frente: 0.86, pincel: juntar(relevoDaNeve(n), (x, y, s) => puxar(s, NEVE_NA_SOMBRA, 0.55 * passoSuave(-6, 0, forma.d(x, y)))) })
}
const juntar = (a: Pincel, b: Pincel): Pincel => (x, y, s, z, topo) => { a(x, y, s, z, topo); b(x, y, s, z, topo) }

/** A neve corrida ao longo de uma linha: uma tira só, que engrossa, afina e às vezes falta. */
export function porNeveNaBeira(o: Obra, [x0, y0]: Ponto, [x1, y1]: Ponto, r: number, z: number, n: number, { camada = 7, falta = 0.2, alto = 4 }: { readonly camada?: number; readonly falta?: number; readonly alto?: number } = {}): void {
  const longo = Math.hypot(x1 - x0, y1 - y0)
  const q = o.em(x0, y0, Math.atan2(y1 - y0, x1 - x0))
  // Os trechos: compridos, com uma falha curta entre um e outro.
  for (let u = 0, i = 0; u < longo - r; i += 1) {
    const trecho = Math.min(longo - u, r * (5 + 8 * sorte(n + i * 7)) * (1.6 - falta))
    if (trecho > r) porNeve(q, tira(u, u + trecho, r, n + i * 13), z, n + i, { camada, alto })
    u += trecho + r * falta * (1 + 4 * sorte(n + i * 7 + 3))
  }
}
/** A tira de `u0` a `u1`, com as duas beiras onduladas cada uma por si e as pontas finas. */
function tira(u0: number, u1: number, r: number, n: number): Forma {
  const passos = Math.max(6, Math.round((u1 - u0) / 4))
  const beira = (lado: 1 | -1) => Array.from({ length: passos + 1 }, (_nada, i): Ponto => {
    const u = u0 + ((u1 - u0) * i) / passos
    const ponta = Math.sin(Math.PI * Math.min(1, Math.max(0, Math.min(i, passos - i) / passos) * 3.4 + 0.02) * 0.5)
    return [u, lado * r * ponta * Math.max(0.3, 0.84 + 0.95 * onda(u, lado * 90, 3.1 * r, 9900 + n) + 0.3 * onda(u, lado * 90, 1.3 * r, 9930 + n))]
  })
  return poligono([...beira(-1), ...beira(1).reverse()])
}

/** A neve fina que ficou por cima de uma chapa: manchas moles, mais cheias do lado de cima. */
export const salpicado = (quanto: number, n: number, periodo = 40): Pincel => (x, y, s, _z, topo) => {
  if (!topo || quanto <= 0) return
  const g = onda(x, y, periodo, 9300 + n) + 0.4 * onda(x, y, periodo * 0.38, 9340 + n)
  const cobre = passoSuave(0.52 - quanto, 0.66 - quanto, g + 0.1)
  if (cobre <= 0) return
  puxar(s, NEVE, 0.94 * cobre)
  s[3] = s[3] * (1 - cobre * 0.7) + 0.24 * cobre * (g - onda(x + 4, y + 4, periodo, 9300 + n) - 0.4 * onda(x + 4, y + 4, periodo * 0.38, 9340 + n))
  s[4] *= 1 - cobre
}

/** A geada: o metal clareia e azula em plumas. */
export const comGeada = (quanto: number, n: number): Pincel => (x, y, s) => {
  if (quanto <= 0) return
  const g = 0.5 + onda(x, y, 22, 9500 + n) + 0.5 * onda(x * 0.5 + y, y * 0.5 - x, 9, 9540 + n)
  puxar(s, GELO_CLARO, Math.min(0.72, quanto * passoSuave(0.2, 1, g)))
  s[4] *= 1 - quanto
}

/** Os pingentes de gelo numa beira, vistos de cima: pontas de comprimento sorteado que caem para fora dela. */
export function porPingentes(o: Obra, [x0, x1]: Ponto, y: number, z: number, n: number, { longo = 12, passo = 7, camada = 6, raiz = 2.4 }: { readonly longo?: number; readonly passo?: number; readonly camada?: number; readonly raiz?: number } = {}): void {
  for (let x = x0 + passo * 0.5, i = 0; x < x1 - passo * 0.3; i += 1) {
    const largo = passo * (0.34 + 0.3 * sorte(n + i * 5))
    const cai = longo * (0.35 + 0.65 * sorte(n + i * 5 + 1) ** 1.3)
    if (sorte(n + i * 5 + 2) > 0.14) {
      o.bloco(poligono([[x - largo, y - raiz], [x + largo, y - raiz], [x + largo * 0.62, y + cai * 0.5], [x + 0.4, y + cai], [x - largo * 0.5, y + cai * 0.52]]), z - cai * 0.5, z, GELO, n + i, {
        camada, bisel: 1.6, contorno: 0.34, frente: 0.9,
        pincel: (px, py, s) => { const t = (py - y + raiz) / (cai + raiz); puxar(s, GELO_CLARO, 0.75 * dentro(Math.abs(px - x + largo * 0.3) - largo * 0.24, 0.6)); puxar(s, GELO_FUNDO, 0.34 * (1 - t) * passoSuave(0, largo, px - x)) },
      })
    }
    x += passo * (0.8 + 0.7 * sorte(n + i * 5 + 3))
  }
}

/** A capa de gelo grosso que escorreu: azul no fundo, com o brilho de cima. */
export function porGelo(o: Obra, forma: Forma, z: number, alto: number, n: number, camada = 6): void {
  o.bloco(forma, z, z + alto, GELO, n, {
    camada, bisel: Math.min(4, alto), contorno: 0.32, frente: 0.9,
    pincel: (x, y, s) => {
      const g = onda(x, y, 26, 9700 + n)
      puxar(s, g > 0 ? GELO_CLARO : GELO_FUNDO, Math.min(0.6, Math.abs(g) * 1.3))
      s[3] += 0.16 * dentro(Math.abs(g - 0.12) - 0.02, 0.05)
    },
  })
}

/** O vidro embaçado: aceso, o calor aparece no meio e a geada fecha os cantos; frio, ele é cinza-azulado. */
export function porVidroEmbacado(o: Obra, [x0, y0, x1, y1]: readonly [number, number, number, number], z: number, n: number, camada: number, aceso: boolean): void {
  const [cx, cy, mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2]
  o.chapa(caixa(x0, y0, x1, y1, 1.6), z, aceso ? LUZ_DE_DENTRO : VIDRO_FRIO, n, {
    camada, contorno: 0.44, bisel: 0.3,
    pincel: (x, y, s) => {
      const canto = Math.max(Math.abs(x - cx) / mx, Math.abs(y - cy) / my) + 0.5 * onda(x, y, 13, 9800 + n)
      if (aceso) { puxar(s, [0xff, 0xd8, 0x98], 0.6 * passoSuave(0.7, 0.1, canto)); s[4] = Math.max(s[4], 0.5 * passoSuave(1.1, 0.3, canto)) }
      puxar(s, GELO_CLARO, (aceso ? 0.72 : 0.6) * passoSuave(0.66, 1.05, canto))
    },
  })
}

/** Uma roda de montes de neve encostados no pé de uma peça redonda, com falhas. */
export function porNeveNoPe(o: Obra, r: number, n: number, quantos: number, tamanho = 0.2): void {
  for (let i = 0; i < quantos; i += 1) {
    const a = ((i + 0.7 * sorte(n + i)) / quantos) * VOLTA
    const [mx, my] = [r * tamanho * (0.9 + 0.8 * sorte(n + i + 20)), r * tamanho * (0.4 + 0.3 * sorte(n + i + 40))]
    porNeve(o.em(Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2), monte(0, 0, mx, my, n + i * 3, 0.26), 0, n + i, { camada: 2, alto: 6 })
  }
}

/** Rebites avulsos, um em cada ponto. */
export const emPontos = (pontos: readonly Ponto[], r: number): Forma => {
  const [xs, ys] = [pontos.map(([x]) => x), pontos.map(([, y]) => y)]
  return { b: [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r], d: (x, y) => Math.min(...pontos.map(([px, py]) => Math.hypot(x - px, y - py))) - r }
}

export const roda = (r: number, x = 0, y = 0): Forma => elipse(x, y, r, r)
