/**
 * PALIÇADA DE TORAS (22/12/2026, item 16 do goal, família "Cerca, paliçada e guarda-corpo"): o muro do forte, visto pelo
 * alto. Uma fila de toras em pé, da altura de um homem e meio, encostadas umas nas outras: o topo serrado de cada uma, cor
 * de palha, e embaixo o pé da fila, a face escura da casca com a travessa amarrada.
 *
 * A 25% de zoom sobra o colar de discos claros com a barra escura embaixo e a sombra larga: é muro, não cerca. As toras
 * têm grossuras, tons e lugares diferentes: iguais e em linha certa, liam como fila de moedas.
 *
 * A FACE fica sempre embaixo na tela, como a das paredes, em qualquer giro e também com a fila esticada em pé (aí cada
 * tora tapa a face da de trás). Esticada, a paliçada ganha toras, sem engrossar nenhuma.
 *
 * Barra a visão e o passo. Material: `madeira`. As versões estão em `versoes/palicadaDeTorasVersoes.ts`.
 */
import { hash, passoSuave } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { montadaNaTela } from './andaimeDaTresQuartos'
import { ESCURO_DA_CERCA, passoDaSombra, porAmarra, porDegrau, porRolico, porTopoDeTora, tonsDaCerca, type TonsDaCerca } from './apoioDasCercas'
import { caixa, capsula, type Forma } from './formas'
import { contato, ruido, type Cena, type Textura } from './motor'

/** As medidas, em casas: a face que aparece embaixo, a grossura média de uma tora e a altura do muro. */
const FACE = 0.3
const GROSSURA = 0.37
const ALTURA_DO_MURO = 1.5
/** Px de folga entre a fila e a beira da pegada. */
const FOLGA = 0.8

/** Uma tora em pé, na tela: o meio do topo, o raio, quanto da face aparece (px) e há quanto tempo foi serrada (0 a 1). */
export interface ToraEmPe {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly face: number
  readonly velho: number
  readonly sem: number
}

/** As toras da pegada, do fundo para a frente da tela: deitada, a fila corre de lado; em pé, para baixo. */
export function torasDaPalicada(c: ContextoDoMovel): ToraEmPe[] {
  const deitada = c.w >= c.h
  const face = Math.min(FACE * c.g, 0.42 * c.h)
  const comprimento = (deitada ? c.w : c.h - face) - 2 * FOLGA
  const n = Math.max(1, Math.round(comprimento / (GROSSURA * c.g)))
  const pesos = Array.from({ length: n }, (_, i) => 0.86 + 0.3 * hash(i, 3, 691))
  const soma = pesos.reduce((a, b) => a + b, 0)
  const cabe = (deitada ? c.h - face : c.w) / 2 - FOLGA
  let ao = -comprimento / 2
  return pesos.map((peso, i) => {
    const larga = (peso / soma) * comprimento
    // Um nada maior que o lugar dela: vizinhas encostam, sem vão.
    const r = Math.min(cabe, larga * 0.515)
    const meio = ao + larga / 2
    ao += larga
    const fora = (hash(i, 5, 691) - 0.5) * 2 * Math.max(0, Math.min(2.6, cabe - r))
    const sem = 101 + i * 17
    // Uma ou outra é de outra árvore, mais parda que as vizinhas.
    const velho = hash(i, 7, 691) < 0.2 ? 0.85 : 0.34 * hash(i, 9, 691)
    const doMeio = -face / 2 + fora
    return deitada ? { x: meio, y: doMeio, r, face, velho, sem } : { x: fora, y: meio - face / 2, r, face, velho, sem }
  })
}

/** O fuste: a casca de lado, com os sulcos em pé. Olha contra a luz: só a beira da esquerda acende. */
export function porFuste(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, t: ToraEmPe): void {
  const { x: x0, y: y0, r, face, sem } = t
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const l = Math.min(0.98, Math.max(-0.98, (x - x0) / r))
    const desce = y - y0
    const onde = ((Math.asin(l) + 0.2 * ruido(desce * 0.1 + sem, 3.3)) / Math.PI + 0.5) * 5
    const k = Math.floor(onde)
    const daDivisa = Math.abs(onde - Math.round(onde)) * (Math.PI / 5) * r * Math.sqrt(1 - l * l)
    let tom = 1.42 + 1.3 * passoSuave(-0.2, -0.95, l) - 0.75 * passoSuave(0.1, 0.9, l) + 0.75 * (hash(k, sem, 692) - 0.5) + 0.9 * ruido(desce * 0.16 + k * 11, sem)
    tom -= 0.75 * Math.max(0, 1 - daDivisa / 0.9)
    // O pé, úmido e na sombra do muro.
    tom -= 0.7 * passoSuave(face - 5, face + r * 0.7, desce)
    porDegrau(s, tons.casca, tom)
  }
  cena.partes.push(c.peca(capsula(x0, y0, x0, y0 + face, r * 0.98), { classe: 'liso', rgb: tons.casca[1] }, { textura, bisel: 0.9, contorno: 0.24, semente: sem % 97 }))
}

/** Uma tora inteira: a face e, por cima dela, o topo serrado. */
export function porToraEmPe(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, t: ToraEmPe): void {
  porFuste(c, cena, tons, t)
  porTopoDeTora(c, cena, tons, { x: t.x, y: t.y, r: t.r, sem: t.sem, velho: t.velho, casca: 1.9, espiral: 1, projeta: { dist: 1.3, forca: 0.36, suave: 0.8 } })
}

/**
 * A sombra do muro: o contato no pé e a faixa larga que ele joga, com os topos redondos na beira de lá. É desenhada já
 * esticada até onde cai (arrastar a fila do pé ao alto, tora por tora, custava mais que o desenho todo).
 */
export function sombraDaPalicada(c: ContextoDoMovel, cena: Cena, toras: readonly ToraEmPe[]): void {
  if (toras.length === 0) return
  const [ox, oy] = passoDaSombra(c, ALTURA_DO_MURO * c.g)
  const passo = Math.hypot(ox, oy)
  const [ux, uy] = [ox / passo, oy / passo]
  const pes = toras.map((t) => ({ x: t.x, y: t.y + t.face, r: t.r * 0.96 }))
  const b = [Math.min(...pes.map((p) => p.x - p.r)), Math.min(...pes.map((p) => p.y - p.r)), Math.max(...pes.map((p) => p.x + p.r)), Math.max(...pes.map((p) => p.y + p.r))] as const
  const chao: Forma = {
    b: [b[0] + Math.min(0, ox), b[1] + Math.min(0, oy), b[2] + Math.max(0, ox), b[3] + Math.max(0, oy)],
    d: (x, y) => {
      let menor = Infinity
      for (const p of pes) {
        const dx = x - p.x
        const dy = y - p.y
        const ao = Math.min(passo, Math.max(0, dx * ux + dy * uy))
        const longe = Math.hypot(dx - ao * ux, dy - ao * uy) - p.r
        if (longe < menor) menor = longe
      }
      return menor
    },
  }
  cena.sombras.push({ forma: chao, z: 0, suave: 2.6, forca: 0.3 })
  for (const p of pes) cena.sombras.push(contato(capsula(p.x, p.y, p.x, p.y, p.r), 0.34))
}

/** O escuro que aparece entre uma tora e outra. */
export function porFundoDaFila(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, toras: readonly ToraEmPe[]): void {
  for (let i = 0; i + 1 < toras.length; i += 1) {
    const [a, b] = [toras[i], toras[i + 1]]
    if (Math.abs(b.x - a.x) < Math.abs(b.y - a.y)) continue
    const y = Math.max(a.y, b.y)
    cena.partes.push(c.peca(caixa(a.x, y - 1, b.x, y + a.face + 1), { classe: 'liso', rgb: tons.casca[0] }, { bisel: 0, contorno: 0, tom: 0.8, semente: 2 }))
  }
}

/** Em que altura da face a travessa corre, e a grossura dela (px). */
const DA_TRAVESSA = { desce: 7.6, r: 2.7 } as const
/** Uma amarra a cada tantas toras. */
const TORAS_POR_AMARRA = 3

/** A travessa que segura a fila pelo lado de dentro, amarrada de tantas em tantas toras. Só com a fila deitada: em pé ela fica atrás das toras. */
export function porTravessa(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, toras: readonly ToraEmPe[]): void {
  if (toras.length < 2 || c.w < c.h) return
  const [a, b] = [toras[0], toras[toras.length - 1]]
  const medio = toras.reduce((soma, t) => soma + t.y + t.r, 0) / toras.length + DA_TRAVESSA.desce
  porRolico(c, cena, tons, { de: [a.x - a.r * 0.6, medio + 0.5], ate: [b.x + b.r * 0.6, medio - 0.5], r: DA_TRAVESSA.r, sem: 7, descascado: true, tom: 0.8, projeta: { dist: 2.4, forca: 0.5, suave: 1.1 } })
  for (let i = 1; i < toras.length; i += TORAS_POR_AMARRA) porAmarra(c, cena, toras[i].x, medio, 0.12 * (i % 2 === 0 ? 1 : -1), DA_TRAVESSA.r + 0.9, 3)
}

export const montarPalicadaDeToras: MontarMovel = montadaNaTela((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const toras = torasDaPalicada(c)
  const naTela = { ...c, giro: 0 }
  sombraDaPalicada(naTela, cena, toras)
  porFundoDaFila(naTela, cena, tons, toras)
  for (const t of toras) porToraEmPe(naTela, cena, tons, t)
  porTravessa(naTela, cena, tons, toras)
})
