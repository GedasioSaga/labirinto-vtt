/**
 * BARRIL DE PÓLVORA (22/12/2026, item 16 do goal, família "Pólvora, caixa e mochila", 0,7 x 0,7 casa): o barril que
 * avisa. Vai sozinho num canto de arsenal, em trio na mina ou enchendo o porão de um navio, e o jogador precisa saber,
 * antes de acender a tocha, que aquele não é o de vinho.
 *
 * A 25% de zoom sobram duas coisas: um disco vermelho dentro de um aro claro. É o par que o separa do barril do catálogo,
 * que tem a tampa da cor da madeira. Por isso a tampa é PINTADA e o aro de cima é largo e de metal claro; caveira ou
 * letreiro na tampa seriam meia dúzia de pixels ilegíveis. O fio de pó que vaza da fresta e o pavio dizem o resto para
 * quem chega perto.
 *
 * Aqui ficam o barril FECHADO (o desenho de partida) e as partes que os outros quatro reusam; eles estão em
 * `versoes/barrilDePolvoraVersoes.ts`. Lugares: `madeira` (as aduelas), `aros` e `pintura` (a tampa).
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { anel, capsula, dentroDe, elipse, poligono, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from './motor'
import { mancha, porNoLugar, rebite, sombraNoChao, type Lugar, type Por } from './apoioDosCaixotes'
import { liso, noLugar, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { corda } from './apoioDosFardosSacosEVasos'
import { curva, ESCURO_DA_POLVORA, porPo, preso } from './apoioDaPolvoraCaixaEMochila'

/** A medida em que o barril é desenhado (px do protótipo) e a altura dele, em casas. */
export const PEGADA_DO_BARRIL: Ponto = [39.2, 39.2]
export const ALTURA_DO_BARRIL = 0.5
/** O raio da barriga do barril sozinho (px): os aros e a tampa são frações dele. */
export const RAIO_DO_BARRIL = 17.3

export interface BarrilEmPe extends Lugar {
  readonly raio: number
  /** A altura do tampo (px). */
  readonly topo: number
  readonly sem: number
}

/** Em frações do raio: o aro largo do tampo (de fora e de dentro) e a tampa. */
const ARO_DE_FORA = 0.925
const ARO_DE_DENTRO = 0.752
const RAIO_DA_TAMPA = 0.712

export const raioDaTampa = (raio: number): number => raio * RAIO_DA_TAMPA

/** As aduelas à mostra em volta: uma a cada tantos px. */
const PX_POR_ADUELA = 5

/** O barril em pé, sem a tampa: a sombra redonda, a barriga de aduelas, o aro largo com a emenda rebitada e a boca. */
export function barrilEmPe(c: ContextoDoMovel, cena: Cena, q: BarrilEmPe): Por {
  const { x, y, raio: R, topo, sem } = q
  const k = R / RAIO_DO_BARRIL
  const { madeira, aros } = c.m
  const por = porNoLugar(c, cena, q)
  const corpo = elipse(x, y, R, R)
  sombraNoChao(cena, corpo, topo, true)
  cena.sombras.push({ forma: corpo, z: 0, suave: 2.8 * k, forca: 0.3 })
  const roda = { cx: x, cy: y, r: R }
  const larga = (Math.PI * 2 * R) / Math.round((Math.PI * 2 * R) / PX_POR_ADUELA)
  cena.partes.push(c.peca(corpo, madeira, { polar: roda, tabua: larga, bisel: 2.2 * k, contorno: 0.24, tom: 1.06, semente: sem, projeta: { dist: 3 * k, forca: 0.36, suave: 1.4 } }))
  const [fora, dentro] = [R * ARO_DE_FORA, R * ARO_DE_DENTRO]
  // A boca: a ponta das aduelas, por dentro do aro, e o vão escuro em volta da tampa.
  cena.partes.push(c.peca(elipse(x, y, dentro + 0.4, dentro + 0.4), madeira, { polar: roda, tabua: larga, bisel: 0, contorno: 0, tom: 0.92, semente: sem + 1 }))
  const aro = anel(0, 0, fora, fora, dentro, dentro)
  por(aro, aros, { tabua: 0, bisel: 1.05 * k, contorno: 0.24, metal: 0.1, tom: 1.02, semente: sem + 2, projeta: { dist: 1 * k, forca: 0.36, suave: 0.6 } })
  // A emenda do aro: a ponta que passa por cima da outra, com dois rebites.
  const setor = (a: number, b: number): Ponto[] => [[Math.cos(a) * fora, Math.sin(a) * fora], [Math.cos(b) * fora, Math.sin(b) * fora], [Math.cos(b) * dentro, Math.sin(b) * dentro], [Math.cos(a) * dentro, Math.sin(a) * dentro]]
  por(dentroDe(poligono(setor(-0.34, 0.16)), aro), aros, { tabua: 0, bisel: 0.5 * k, contorno: 0.3, metal: 0.12, tom: 1.12, semente: sem + 3, projeta: { dist: 0.7 * k, forca: 0.4, suave: 0.4 } })
  const meio = (fora + dentro) / 2
  for (const a of [-0.2, 0.03]) rebite(por, Math.cos(a) * meio, Math.sin(a) * meio, 0.72 * k, aros, 0.86)
  return por
}

// ---------- a tampa ----------

/** O claro da tinta gasta, o fundo dela na sombra do aro e a madeira que aparece onde ela saiu. */
const TINTA_GASTA: Rgb = [0xc0, 0x74, 0x64]
const TINTA_FUNDA: Rgb = [0x62, 0x2c, 0x30]
const ESCURO_DA_FRESTA: Rgb = [0x40, 0x30, 0x2e]

export interface TampaPintada {
  readonly raio: number
  readonly sem: number
  /** Solta, deitada em cima do chão ou do pó: sem o rebaixo do aro. */
  readonly solta?: boolean
}

/** Onde caem os cortes entre as quatro tábuas da tampa de raio `r`, de cima para baixo. */
function cortesDaTampa(r: number, sem: number): number[] {
  return [-0.5, 0, 0.5].map((f, i) => r * (f + (hash(i, sem, 981) - 0.5) * 0.1))
}

/** A tampa de quatro tábuas pintadas: a tinta gasta no rumo do veio, a fresta funda e o vão escuro junto do aro. */
export function tampaPintada(por: Por, lugar: Lugar, { raio: r, sem, solta = false }: TampaPintada, pintura: MaterialDaPeca): void {
  const cor = pintura.rgb
  const [clara, funda] = [misturar(cor, TINTA_GASTA, 0.5), misturar(cor, TINTA_FUNDA, 0.55)]
  const cortes = cortesDaTampa(r, sem)
  por(elipse(0, 0, r, r), liso(cor), {
    tabua: 0,
    bisel: solta ? 0.9 : 0.4,
    contorno: solta ? 0.26 : 0.1,
    recesso: solta ? undefined : { k: 1.9, forca: 0.34 },
    semente: sem,
    projeta: solta ? { dist: 1.4, forca: 0.4, suave: 0.9 } : undefined,
    textura: noLugar(lugar, (px, py, s, escala) => {
      let i = 0
      while (i < cortes.length && py > cortes[i]) i += 1
      s[3] += (hash(i, sem, 982) - 0.5) * 0.24 + ruido(px * 0.06 + i * 9, py * 1.3 + sem) * 0.12 + ruido(px * 0.4 + sem, py * 2.4) * 0.06
      const gasta = preso((ruido(px * 0.1 + sem * 3, py * 0.75 + i * 7) + 0.04) * 4.4, 0, 1)
      tingir(s, clara, 0.7 * gasta)
      const longe = Math.hypot(px, py) / r
      tingir(s, funda, 0.62 * preso((longe - 0.7) / 0.3, 0, 1))
      for (const y of cortes) {
        tingir(s, ESCURO_DA_FRESTA, 0.86 * traco(py - y, 0.42, escala))
        s[3] += 0.12 * traco(py - y - 0.85, 0.3, escala)
      }
    }),
  })
}

// ---------- o pavio ----------

/** O pavio: algodão torcido, claro. É a única linha clara em cima do vermelho. */
const PAVIO: Rgb = [0xdb, 0xc7, 0x98]
const MEIO_PAVIO = 0.86

/** O pavio pelos pontos, saindo do furo que ele tem na tampa. */
export function pavio(c: ContextoDoMovel, por: Por, lugar: Lugar, pontos: readonly Ponto[], m = MEIO_PAVIO): void {
  const [x, y] = pontos[0]
  por(elipse(x, y, m * 1.7, m * 1.7), liso(ESCURO_DA_FRESTA), { bisel: 0, contorno: 0, suave: 0.4 })
  corda(c, por, lugar, curva(pontos), m, { cor: PAVIO, volta: 1.9, projeta: { dist: 1.3, forca: 0.42, suave: 0.7 } })
}

/** A pólvora que escapou: o fio que corre da fresta, passa por cima do aro e o montinho no pé do barril. */
function poQueVaza(c: ContextoDoMovel, cena: Cena, lugar: Lugar, por: Por, sem: number): void {
  const r = raioDaTampa(RAIO_DO_BARRIL)
  const y = cortesDaTampa(r, sem)[2]
  porPo(c, por, lugar, { forma: capsula(-r * 0.12, y, -r * 0.86, y + 0.5, 0.75), solto: 1.6, alto: 0.6, rampa: 1, sem: 31 })
  porPo(c, por, lugar, { forma: mancha([[-r * 0.8, y - 1], [-r * 1.02, y - 0.6], [-r * 1.32, y + 1.4], [-r * 1.3, y + 3.2], [-r * 1.06, y + 2.2], [-r * 0.82, y + 1.3]]), solto: 1.4, alto: 1.2, rampa: 1.6, sem: 32 })
  const monte = mancha([[-11, 13.4], [-14.2, 10.6], [-17, 11.8], [-17.3, 14.6], [-14.8, 17.2], [-11.2, 16.8]])
  cena.sombras.push(contato(monte, 0.24))
  const noChao: Lugar = { x: 0, y: 0, ang: 0 }
  // O montinho fica no chão, por baixo da barriga: entra na cena antes de tudo.
  const chao: Cena = { partes: [], sombras: [] }
  porPo(c, porNoLugar(c, chao, noChao), noChao, { forma: monte, solto: 1.7, alto: 2.4, rampa: 3.4, sem: 33 })
  cena.partes.unshift(...chao.partes)
}

export const montarBarrilDePolvora: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DO_BARRIL, (alvo) => {
    alvo.corDoPiso = ESCURO_DA_POLVORA
    const q: BarrilEmPe = { x: 0, y: 0, ang: -0.16, raio: RAIO_DO_BARRIL, topo: c.g * ALTURA_DO_BARRIL, sem: 700 }
    const por = barrilEmPe(c, alvo, q)
    tampaPintada(por, q, { raio: raioDaTampa(q.raio), sem: 700 }, c.m.pintura)
    poQueVaza(c, alvo, q, por, 700)
    pavio(c, por, q, [[1.4, -2.8], [4, -6.2], [8.4, -7], [11.6, -10], [15.6, -10.4]])
  })
}
