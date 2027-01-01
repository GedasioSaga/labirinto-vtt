/**
 * AS PLANTAS E AS PEDRAS DE PÉ da caverna: as pinturas do programa, postas no azulejo com a luz do lugar. Cada uma é pintada
 * uma vez, no primeiro uso, e guardada com as versões menores. Cada desenho entra pelo módulo dele: um índice traria todos
 * para o worker. A peça não gira aqui, porque carimbo girado leva a luz para o lado errado: o giro já vem na pintura.
 */
import { carimbo as cogumeloTijolo, creme as cogumeloCreme } from '../../carimbos/pintados/cogumelosMiudos'
import { carimbo as rosetaAzul, comPedras, lilas, miudo } from '../../carimbos/pintados/cristaisEmRoseta'
import { carimbo as estalagmite, espinho, trio } from '../../carimbos/pintados/estalagmiteDeCima'
import { cacho, carimbo as fungo, tapete } from '../../carimbos/pintados/fungoAceso'
import { carimbo as hera, pontas, seca, tufo } from '../../carimbos/pintados/heraEmCacho'
import { broto, carimbo as folha, mostarda, recortada } from '../../carimbos/pintados/plantaDeFolhaLarga'
import { comMusgo, fina } from '../../carimbos/pintados/raizComprida'
import { almofada, escuro, ralo } from '../../carimbos/pintados/tapeteDeMusgo'
import { metadeDaImagem, type ImagemDoNivel } from '../cidade/imagemDoNivel'
import { G } from '../meioTermo/moveis/contexto'
import { pintarCena, type Cena } from '../meioTermo/moveis/motor'
import type { Rgb } from './cores'
import { LADO_DO_AZULEJO as S, N, NIVEIS, PX, type Azulejo } from './pintorDaRocha'

const CENAS = {
  musgo0: () => escuro.cena(0.3, 2), musgo1: () => escuro.cena(2.1, 5), musgo2: () => ralo.cena(4, 3), musgo3: () => almofada.cena(1.2, 4),
  cogumelo0: () => cogumeloCreme.cena(0.4, 2), cogumelo1: () => cogumeloTijolo.cena(2.4, 4), cogumelo2: () => cogumeloCreme.cena(3.6, 6),
  fungo0: () => fungo.cena(0.6, 3), fungo1: () => cacho.cena(2, 4), fungo2: () => tapete.cena(1, 5),
  hera0: () => tufo.cena(0.3, 2), hera1: () => pontas.cena(2.2, 4), hera2: () => seca.cena(3.9, 3), hera3: () => hera.cena(5.2, 6),
  raiz0: () => fina.cena(0.5, 2), raiz1: () => comMusgo.cena(3.4, 4),
  folha0: () => folha.cena(0.2, 2), folha1: () => recortada.cena(1.4, 3), folha2: () => broto.cena(2.6, 4), folha3: () => mostarda.cena(0.8, 5),
  estalagmite0: () => estalagmite.cena(0.4, 3), estalagmite1: () => trio.cena(2, 5), estalagmite2: () => espinho.cena(1, 4),
  cristal: () => comPedras.cena(0.4, 3), roseta0: () => rosetaAzul.cena(1.2, 4), roseta1: () => miudo.cena(2.6, 5), roseta2: () => lilas.cena(0.2, 6),
} as const satisfies Readonly<Record<string, () => Cena>>

export type NomeDaPeca = keyof typeof CENAS
/** A cena desta peça, para quem a pinta fora do azulejo: a que o mestre pegou. */
export const cenaDaPeca = (nome: NomeDaPeca): Cena => CENAS[nome]()

/** O que tem luz própria não escurece com o lugar. */
const ACESAS = /^(fungo|cristal|roseta)/
const LUZ_DA_ACESA = 0.75
/** Verde de caverna: o das plantas do programa é de sol cheio. */
const DE_FOLHA = /^(musgo|hera|folha)/
const puxada = (canal: number, cinza: number): number => (canal * 0.62 + cinza * 0.38) * 0.86
/** A cor da folha na caverna; a peça que não é folha fica como foi pintada. */
export const tintaDaFolha = (nome: NomeDaPeca, r: number, g: number, b: number, cinza: number): Rgb => (DE_FOLHA.test(nome) ? [puxada(r, cinza), puxada(g, cinza), puxada(b, cinza)] : [r, g, b])

interface PecaPintada {
  /** Do meio da peça ao canto da imagem, em px do nível 0. */
  readonly x: number
  readonly y: number
  readonly mips: readonly ImagemDoNivel[]
}
const prontas = new Map<NomeDaPeca, PecaPintada>()

function pintar(nome: NomeDaPeca): PecaPintada {
  const pronta = prontas.get(nome)
  if (pronta !== undefined) return pronta
  const escala = PX / G
  const { limites, pixels } = pintarCena(CENAS[nome](), escala)
  const px = new Float32Array(limites.W * limites.H * 4)
  for (let o = 0; o < px.length; o += 4) {
    const a = pixels[o + 3] / 255
    for (let k = 0; k < 3; k += 1) px[o + k] = pixels[o + k] * a
    px[o + 3] = a
  }
  const mips: ImagemDoNivel[] = [{ L: limites.W, A: limites.H, x: 0, y: 0, px }]
  for (let m = 1; m <= NIVEIS && mips[m - 1].L > 3 && mips[m - 1].A > 3; m += 1) mips.push(metadeDaImagem(mips[m - 1]))
  const peca = { x: limites.x0 * escala, y: limites.y0 * escala, mips }
  prontas.set(nome, peca)
  return peca
}

/** Põe a peça com o meio em (x, y). `tinge` pinta a pedra dela com a cor da rocha da caverna. */
export function porPeca(T: Azulejo, cor: Float32Array, claro: Float32Array, nome: NomeDaPeca, x: number, y: number, tam: number, tinge: Rgb | null): void {
  const o = pintar(nome)
  const [inteira] = o.mips
  const escala = (PX * T.passo) / tam
  const m = Math.min(o.mips.length - 1, Math.max(0, Math.round(Math.log2(escala))))
  const img = o.mips[m]
  const fator = escala / 2 ** m
  const [esq, cima] = [(x + (o.x * tam) / PX - T.x0) / T.passo, (y + (o.y * tam) / PX - T.y0) / T.passo]
  const [w, h] = [(inteira.L * tam) / PX / T.passo, (inteira.A * tam) / PX / T.passo]
  if (esq > S || cima > S || esq + w < 0 || cima + h < 0) return
  const acesa = ACESAS.test(nome) ? LUZ_DA_ACESA : 0
  const folha = DE_FOLHA.test(nome)
  const j1 = Math.min(S, Math.ceil(cima + h))
  const i1 = Math.min(S, Math.ceil(esq + w))
  for (let j = Math.max(0, Math.floor(cima)); j < j1; j += 1) {
    const v = (j + 0.5 - cima) * fator - 0.5
    const vj = Math.floor(v)
    for (let i = Math.max(0, Math.floor(esq)); i < i1; i += 1) {
      const u = (i + 0.5 - esq) * fator - 0.5
      const ui = Math.floor(u)
      let [r, g, b, a] = [0, 0, 0, 0]
      for (let k = 0; k < 4; k += 1) {
        const [pi, pj] = [ui + (k & 1), vj + (k >> 1)]
        if (pi < 0 || pj < 0 || pi >= img.L || pj >= img.A) continue
        const p = ((k & 1) === 1 ? u - ui : 1 - u + ui) * (k > 1 ? v - vj : 1 - v + vj)
        const f = (pj * img.L + pi) * 4
        r += img.px[f] * p
        g += img.px[f + 1] * p
        b += img.px[f + 2] * p
        a += img.px[f + 3] * p
      }
      if (a < 0.004) continue
      const c = (j * S + i) * 3
      if (tinge !== null) {
        const cinza = (r * 0.3 + g * 0.59 + b * 0.11) / 150
        r = tinge[0] * cinza
        g = tinge[1] * cinza
        b = tinge[2] * cinza
      } else if (folha) {
        const cinza = r * 0.3 + g * 0.59 + b * 0.11
        r = puxada(r, cinza)
        g = puxada(g, cinza)
        b = puxada(b, cinza)
      }
      const luz = Math.max(claro[j * N + i] * 1.02, acesa)
      cor[c] = cor[c] * (1 - a) + r * luz
      cor[c + 1] = cor[c + 1] * (1 - a) + g * luz
      cor[c + 2] = cor[c + 2] * (1 - a) + b * luz
    }
  }
}
