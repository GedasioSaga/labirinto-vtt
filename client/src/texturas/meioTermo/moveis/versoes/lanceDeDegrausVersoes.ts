/**
 * A VERSÃO GASTA do LANCE DE DEGRAUS (14/12/2026). A escada é a mesma (`montarLance` de `../lanceDeDegraus.ts`), com o
 * abandono por cima: duas quinas perderam um pedaço grande, que está em cacos no degrau de baixo, uma touceira de mato
 * nasceu numa junta do piso e a água parou no fundo do degrau mais baixo.
 */
import { hash, type Rgb } from '../../../ruido'
import { cadeia, elipse, poligono, type Forma, type Ponto } from '../formas'
import { ruido, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { juntaDoPiso, montarLance, type Degrau, type Lance, type QuebraDaQuina } from '../lanceDeDegraus'
import { limitar, pintarPedra, suave, tingir } from '../pedraDeMuralha'
import type { VersoesDesenhadas } from '.'

/** As duas quinas que perderam um pedaço. */
const QUEBRAS: readonly QuebraDaQuina[] = [
  { k: 1, onde: 0.27, meia: 17, sobe: 8.5, desce: 3.6 },
  { k: 2, onde: 0.7, meia: 12, sobe: 6.5, desce: 2.8 },
]
/** Os cacos de cada quebra, a contar do meio dela: ao longo, no piso de baixo, e o raio (px). */
const CACOS: readonly (readonly [number, number, number])[] = [
  [-8, 9, 3.7],
  [4, 12, 2.4],
  [13, 7.5, 1.7],
  [-18, 13, 1.5],
]
/** A touceira: a fiada, a partir de onde procurar a junta, e os tons do mato. */
const MATO = { k: 2, onde: 0.16, folhas: 13 } as const
const VERDES: readonly Rgb[] = [
  [0x58, 0x62, 0x4d],
  [0x6c, 0x74, 0x58],
  [0x4b, 0x55, 0x46],
]
/** A poça: a fiada, o meio (parte do comprimento), a meia largura e até onde ela vem no piso (px). */
const POCA = { k: 3, onde: 0.47, meia: 46, alto: 12.5 } as const
const AGUA: Rgb = [0x44, 0x4f, 0x64]
const REFLEXO: Rgb = [0x8d, 0x99, 0xad]

const emX = (d: Degrau, parte: number): number => d.x0 + (d.x1 - d.x0) * parte

/** O que caiu da quina: pedras de quina viva no degrau de baixo. */
function espalharCacos(c: ContextoDoMovel, cena: Cena, l: Lance, qual: number): void {
  const { k, onde } = QUEBRAS[qual]
  const deBaixo = l.degraus[k + 1]
  const cx = emX(l.degraus[k], onde)
  CACOS.forEach(([a, b, r], i) => {
    const [px, py] = [cx + a * (qual === 0 ? 1 : -0.8), deBaixo.y0 + b]
    const pontos = Array.from({ length: 5 }, (_, j): Ponto => {
      const angulo = (j / 5) * 2 * Math.PI + i * 1.3 + qual
      const raio = r * (0.7 + 0.6 * hash(j, i + qual * 9, 941))
      return [px + Math.cos(angulo) * raio, py + Math.sin(angulo) * raio * 0.82]
    })
    const textura: Textura = (_u, _v, x, y, _p, s) => {
      // Duas faces: a de cima, clara, e a da frente, na sombra.
      const daFrente = y - py > (x - px) * 0.35 + r * 0.12
      pintarPedra(s, l.tons.fratura, (daFrente ? -0.45 : 0.5) + ruido(x * 0.5, y * 0.5) * 0.4)
      s[3] += daFrente ? -0.08 : 0.06
    }
    cena.partes.push(c.peca(poligono(pontos), c.m.pedra, { tabua: 0, bisel: 0.4, contorno: 0.3, textura, projeta: { dist: 1.6, forca: 0.42, suave: 1.3 }, semente: 750 + i + qual * 8 }))
  })
}

/** A touceira que nasceu na junta: as folhas abrem em leque, as de trás mais escuras. */
function plantarMato(c: ContextoDoMovel, cena: Cena, l: Lance): void {
  const d = l.degraus[MATO.k]
  const x = juntaDoPiso(c, d, emX(d, MATO.onde))
  const y = d.y0 + 12.5
  const terra: MaterialDaPeca = { classe: 'liso', rgb: l.tons.escuro }
  cena.partes.push(c.peca(elipse(x + 1.2, y + 0.4, 8, 2.8), terra, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.5, suave: 2.4, semente: 770 }))
  for (let i = 0; i < MATO.folhas; i += 1) {
    const abre = ((i * 5) % MATO.folhas) / (MATO.folhas - 1) - 0.5
    const alto = (6.5 + 9 * hash(i, 1, 951)) * (1 - 0.7 * Math.abs(abre))
    const pe: Ponto = [x + abre * 4.5, y + (hash(i, 2, 951) - 0.5) * 2]
    const ponta: Ponto = [pe[0] + abre * 15 + (hash(i, 3, 951) - 0.5) * 3.5, pe[1] - alto]
    const meio: Ponto = [pe[0] + abre * 4.2, pe[1] - alto * 0.6]
    const folha: MaterialDaPeca = { classe: 'liso', rgb: VERDES[i % VERDES.length] }
    cena.partes.push(c.peca(cadeia([pe, meio, ponta], 0.4), folha, { tabua: 0, bisel: 0, contorno: 0.1, luz: (i / MATO.folhas - 0.5) * 0.2, semente: 771 + i }))
  }
}

/** A água parada no fundo do degrau, encostada no espelho de cima: escura, com um pouco de céu na beira de cá. */
function encherPoca(c: ContextoDoMovel, cena: Cena, l: Lance): void {
  const d = l.degraus[POCA.k]
  const cx = emX(d, POCA.onde)
  /** Até onde a água vem no piso, em `x` (px a contar do fundo). */
  const margem = (x: number): number => {
    const t = (x - cx) / POCA.meia
    const cheia = 1 - t * t
    return cheia <= 0 ? -Math.abs(t) * 2 : POCA.alto * Math.pow(cheia, 0.7) * (0.84 + ruido(x * 0.055 + 2.3, 4.1) * 0.6 + ruido(x * 0.2, 9.4) * 0.2)
  }
  const poca = (folga: number): Forma => ({
    b: [cx - POCA.meia - folga - 2, d.y0 + 0.3, cx + POCA.meia + folga + 2, d.y0 + POCA.alto * 1.5 + folga],
    d: (x, y) => (y - d.y0 - margem(x)) * 0.8 - folga,
  })
  const escura: MaterialDaPeca = { classe: 'liso', rgb: l.tons.espelho.escuro }
  cena.partes.push(c.peca(poca(2), escura, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.32, suave: 1.7, semente: 790 }))
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    // No fundo a água reflete o espelho do degrau, escuro; na beira de cá, o céu, em faixas quebradas.
    const ateABeira = limitar(1 - (y - d.y0) / Math.max(1, margem(x)), 0, 1)
    const ceu = suave(0.7, 0.15, ateABeira) * suave(-0.16, 0.16, ruido(x * 0.05 + 7, y * 0.34))
    tingir(s, REFLEXO, ceu * 0.62 + suave(0.12, 0.02, ateABeira) * 0.3)
    s[3] -= 0.12 * ateABeira
  }
  cena.partes.push(c.peca(poca(0), { classe: 'liso', rgb: AGUA }, { tabua: 0, bisel: 0, contorno: 0.12, alfa: 0.94, textura, semente: 791 }))
}

const montarGasto: MontarMovel = (c, cena) => {
  const l = montarLance(c, cena, QUEBRAS)
  QUEBRAS.forEach((_, i) => espalharCacos(c, cena, l, i))
  encherPoca(c, cena, l)
  plantarMato(c, cena, l)
}

export const versoesDoLanceDeDegraus: VersoesDesenhadas = {
  gasto: montarGasto,
}
