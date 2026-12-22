/**
 * TOLDO DE CORES (22/12/2026, item 16 do goal, família "Feira e carga da vila"): o pano de barraca torto, preso pelas
 * pontas em postes, visto de cima. É o que cobre a feira, o acampamento e o beco: dois ou três encavalados em ângulos
 * diferentes, com a banca ou o caixote aparecendo por baixo da ponta.
 *
 * O toldo listrado de antes é quadrado e esticado. Este nunca é: cada poste fica num lugar, os lados entram em curva, a
 * barriga cede no meio e uma dobra atravessa o pano na diagonal. A 25% de zoom sobram a estrela de pontas puxadas, as
 * listras largas que entortam com ela e a sombra solta do lado: é a sombra longe do pano que diz "está no alto".
 *
 * Aqui ficam o LISTRADO, em duas cores (o desenho de partida), e quem arma um toldo inteiro; o liso, o de três pontas, o
 * losango, o rasgado e o remendado estão em `versoes/toldoDeCoresVersoes.ts`. O pano pendurado mora em
 * `apoioDoPanoNoAr.ts`. Materiais: `pano` (a cor do toldo), `listra` (a segunda cor) e `madeira` (os postes).
 */
import { misturar, type Rgb } from '../../ruido'
import type { MaterialDaPeca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Forma, Ponto } from './formas'
import type { Cena } from './motor'
import { curva } from './apoioDaPolvoraCaixaEMochila'
import { beiraDosLados, contornoDoPano, noVao, porAmarraDoBico, porPano, porPoste, type CaraDoPano, type Lado, type Vao } from './apoioDoPanoNoAr'

/** O pano cru da feira é mais claro que o linho da casa; as cores vivas ficam como são. */
const CRU_AO_SOL: Rgb = [0xec, 0xe3, 0xcb]
export const corDoPano = (m: MaterialDaPeca): Rgb => (m.fio === 'linho' ? misturar(m.rgb, CRU_AO_SOL, 0.5) : m.rgb)

/** Px do meio do poste ao bico do pano: é o vão em que se vê a corda e o chão. */
const DO_POSTE_AO_BICO = 9.5

/** Um poste, em fração da meia pegada, na volta do relógio; o lado que sai dele entra tantos px e baixa tantos no meio. */
export interface PosteDoToldo {
  readonly em: Ponto
  readonly entra: number
  readonly baixa?: number
}

/** A dobra na diagonal: por onde passa, em fração da meia pegada, a fundura e a largura (px). */
export interface DobraDoToldo {
  readonly por: readonly Ponto[]
  readonly funda: number
  readonly larga: number
}

export interface Toldo {
  readonly postes: readonly PosteDoToldo[]
  readonly dobras: readonly DobraDoToldo[]
  /** De que lado a que lado correm as listras (o número do poste de onde o lado sai) e onde a cor troca; `ate` = um poste, no pano de três pontas. */
  readonly listras?: { readonly de: number; readonly ate: number; readonly naPonta?: boolean; readonly trocas: readonly number[] }
  readonly peso: number
  readonly sem: number
  readonly reforco: Rgb
  readonly cara: (vao: Vao) => CaraDoPano
}

/** Os bicos do pano: cada um a um palmo do poste, na direção do meio do toldo. */
function bicos(postes: readonly Ponto[]): Ponto[] {
  const meio = postes.reduce<Ponto>(([sx, sy], [x, y]) => [sx + x / postes.length, sy + y / postes.length], [0, 0])
  return postes.map(([x, y]) => {
    const l = Math.hypot(meio[0] - x, meio[1] - y) || 1
    return [x + ((meio[0] - x) / l) * DO_POSTE_AO_BICO, y + ((meio[1] - y) / l) * DO_POSTE_AO_BICO]
  })
}

/** Amarra os bicos nos postes: por baixo os postes e as cordas de cada ponta, na ordem dada. */
export function amarrar(c: ContextoDoMovel, cena: Cena, postes: readonly Ponto[], pontas: readonly Ponto[], beira: Forma, reforco: Rgb, sem: number): void {
  postes.forEach((poste, i) => {
    const [bx, by] = pontas[i]
    // A ponta que sobra da corda cai para dentro, de lado, para não sair da pegada nem tapar o pano.
    const sobra = Math.atan2(by - poste[1], bx - poste[0]) + (i % 2 === 0 ? 1.15 : -1.15)
    porAmarraDoBico(c, cena, { bico: pontas[i], poste, beira, reforco, sobra, sem: sem + i * 11 })
    porPoste(c, cena, poste, c.m.madeira, sem + i * 11 + 6)
  })
}

/** Arma um toldo inteiro: os lados entre um poste e o outro, o pano e as amarras. */
export function porToldo(c: ContextoDoMovel, cena: Cena, q: Toldo): void {
  noVao(c, cena, (partida, vao) => {
    const postes = q.postes.map(({ em: [fx, fy] }) => vao.em(fx, fy))
    const pontas = bicos(postes)
    const lados = q.postes.map(({ entra, baixa = 4 }, i): Lado => ({ de: pontas[i], ate: pontas[(i + 1) % pontas.length], entra, baixa }))
    const beira = contornoDoPano(beiraDosLados(lados, q.sem))
    porPano(
      c,
      partida,
      {
        beira,
        lados,
        pontas,
        dobras: q.dobras.map(({ por, funda, larga }) => ({ pontos: curva(por.map(([fx, fy]) => vao.em(fx, fy)), 4), funda, larga })),
        listras: q.listras === undefined ? undefined : { de: lados[q.listras.de], ate: q.listras.naPonta === true ? pontas[q.listras.ate] : lados[q.listras.ate], trocas: q.listras.trocas },
        peso: q.peso,
        sem: q.sem,
      },
      q.cara(vao),
    )
    amarrar(c, partida, postes, pontas, beira, q.reforco, q.sem + 40)
  })
}

/** As trocas de `n` listras quase iguais: tesoura de feirante não corta duas da mesma largura. */
export const listrasQuaseIguais = (n: number, folga: readonly number[]): number[] => Array.from({ length: n - 1 }, (_, i) => (i + 1 + folga[i % folga.length]) / n)

const FOLGAS: readonly number[] = [0.06, -0.09, 0.03, 0.1, -0.05, 0.07, -0.03]

export const montarToldoDeCores: MontarMovel = (c, cena) => {
  const [pano, cru] = [corDoPano(c.m.pano), corDoPano(c.m.listra)]
  porToldo(c, cena, {
    postes: [
      { em: [-0.92, -0.78], entra: 8.5 },
      { em: [0.84, -0.89], entra: 7 },
      { em: [0.92, 0.72], entra: 9 },
      { em: [-0.8, 0.89], entra: 6.5 },
    ],
    dobras: [{ por: [[-0.62, 0.5], [-0.2, 0.16], [0.16, -0.02], [0.58, -0.52]], funda: 2.6, larga: 4.2 }],
    listras: { de: 3, ate: 1, trocas: listrasQuaseIguais(9, FOLGAS) },
    peso: 0.017,
    sem: 610,
    reforco: misturar(pano, [0x4a, 0x3c, 0x34], 0.34),
    cara: () => ({ cor: pano, listra: cru }),
  })
}
