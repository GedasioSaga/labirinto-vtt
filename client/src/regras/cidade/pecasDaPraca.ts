/**
 * AS PEÇAS DA PRAÇA NA MÃO DO MESTRE: o chafariz, as barracas e os bancos que a cidade pinta no calçamento se tiram, trocam e mudam de lugar
 * um a um. Enquanto ninguém mexe, elas nascem do lugar da praça (`pecasDaPraca`, `praca.ts`); depois da primeira mudança a praça passa a guardar
 * a lista dela, medida a partir do meio, e a praça que anda com a ilha leva as peças junto. Puro.
 */
import type { MapData } from '../../types/map'
import type { BairroDoMapa, PecaDaPraca, PracaDoBairro } from '../../types/mapa/cidade'
import type { EstiloBranco } from '../../types/mapa/estiloDaCidade'
import type { GrupoDoLugar, TiradoDaCidade } from '../../types/mapa/tiradoDaCidade'
import { PECAS_DO_QUINTAL, type NomeDaPecaDoQuintal, type PecaPintada } from './blocoDoQuintal'
import { comprimento, curto, dentroDoContorno, type Caixa, type Ponto } from './contas'
import { celulasDoGesto, marcar, SEGUE } from './doLugar/marcas'
import { cantosDoLugar, voltaDoCirculo } from './modelos'
import { pecasDaPraca } from './praca'
import { semMudar, type ResultadoDoGesto } from './resultado'
import type { CenaDaCidade } from './terreno'

/** Quem é a peça, dentro da praça do bairro: duas nunca têm o mesmo nome no mesmo lugar. */
export type QualPeca = Pick<PecaDaPraca, 'peca' | 'x' | 'y'>

/** `levar` = o lugar novo, em casas a partir do meio da praça. */
export type MudancaDaPeca = { readonly tirar: true } | { readonly trocar: NomeDaPecaDoQuintal } | { readonly levar: Ponto }
export type GestoNaPraca =
  | { readonly tipo: 'mexerNaPraca'; readonly bairro: number; readonly qual: QualPeca; readonly faz: MudancaDaPeca }
  | { readonly tipo: 'limparAPraca'; readonly bairro: number }

/** O que o desenho de cada peça ocupa no chão, em casas da grade da cidade; `redonda` = pelo diâmetro. A copa conta pelo tamanho dela. */
export const PEGADA_DA_PECA: Partial<Record<NomeDaPecaDoQuintal, { readonly medida: readonly [number, number]; readonly redonda?: true }>> = {
  chafariz: { medida: [4, 4], redonda: true },
  poco: { medida: [2, 2], redonda: true },
  estatua: { medida: [2, 2] },
  barraca0: { medida: [2, 2] },
  barraca1: { medida: [2, 2] },
  banca: { medida: [2, 1] },
  carroca: { medida: [2, 3] },
  banco0: { medida: [2, 1] },
  banco90: { medida: [1, 2] },
  canteiro: { medida: [2, 2] },
  barril: { medida: [1, 1], redonda: true },
  laranjeira: { medida: [2.4, 2.4], redonda: true },
  campanario: { medida: [3.4, 3.4] },
}
/** O diâmetro da copa de tamanho 1. */
const DIAMETRO_DA_COPA = 2.4
const LADOS_DO_REDONDO = 12

const NOMES: Partial<Record<NomeDaPecaDoQuintal, string>> = {
  chafariz: 'Chafariz', poco: 'Poço', estatua: 'Estátua', barraca0: 'Barraca', barraca1: 'Barraca', carroca: 'Carroça', banco0: 'Banco', banco90: 'Banco', canteiro: 'Canteiro', barril: 'Barril', laranjeira: 'Laranjeira', campanario: 'Torre do sino',
}
export const nomeDaPeca = (peca: string): string => (peca.startsWith('copa') ? 'Árvore' : (Object.entries(NOMES).find(([id]) => id === peca)?.[1] ?? 'Peça da praça'))

/** Pelo que o mestre troca, na ordem do cartão. */
export const TROCAS_DA_PRACA: readonly { readonly id: NomeDaPecaDoQuintal; readonly nome: string }[] = [
  { id: 'chafariz', nome: 'Chafariz' }, { id: 'poco', nome: 'Poço' }, { id: 'estatua', nome: 'Estátua' },
  { id: 'barraca0', nome: 'Barraca' }, { id: 'barraca1', nome: 'Outra barraca' }, { id: 'carroca', nome: 'Carroça' },
  { id: 'banco0', nome: 'Banco deitado' }, { id: 'banco90', nome: 'Banco em pé' }, { id: 'canteiro', nome: 'Canteiro' },
  { id: 'laranjeira', nome: 'Laranjeira' }, { id: 'copa0', nome: 'Árvore' }, { id: 'barril', nome: 'Barril' },
]

/** O meio da praça, em parte do raio: o chafariz, os bancos e os canteiros dele. A feira fica em volta. */
const MEIO_DA_PRACA = 0.6

export const ehPecaDoQuintal = (nome: unknown): nome is NomeDaPecaDoQuintal => PECAS_DO_QUINTAL.some((p) => p === nome)

export function contornoDaPeca({ peca, x, y, giro, tam }: PecaPintada): readonly Ponto[] {
  const { medida, redonda } = PEGADA_DA_PECA[peca] ?? { medida: [DIAMETRO_DA_COPA, DIAMETRO_DA_COPA] as const, redonda: true } // as const: a medida como par
  const [largura, altura] = [medida[0] * tam, medida[1] * tam]
  return redonda === true ? voltaDoCirculo(x, y, largura / 2, LADOS_DO_REDONDO) : cantosDoLugar({ x, y, giro, modelo: 0, medida: [largura, altura] })
}

/** A torre do sino é uma casa de pedra: a festa não a tira de onde ela está. */
export const seTiraDaPraca = ({ peca }: PecaPintada): boolean => peca !== 'campanario'

export function caixaDaPeca(p: PecaPintada): Caixa {
  const contorno = contornoDaPeca(p)
  const [xs, ys] = [contorno.map(([x]) => x), contorno.map(([, y]) => y)]
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

export const seTocam = (a: Caixa, b: Caixa): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** Quem continua na praça com estes lugares abertos pela festa (`chaoLimpoDaFesta`). */
export function quemFicaNaPraca(limpas: readonly Caixa[]): (p: PecaPintada) => boolean {
  return (p) => limpas.length === 0 || !seTiraDaPraca(p) || !limpas.some((c) => seTocam(caixaDaPeca(p), c))
}

const daqui = ({ x, y }: PracaDoBairro, p: PecaPintada): PecaDaPraca => ({ peca: p.peca, x: curto(p.x - x), y: curto(p.y - y), giro: p.giro, tam: p.tam })
/** A praça fora do centésimo certo arredonda a conta de ida e a de volta para lados diferentes. */
const MESMO_LUGAR = 0.03
const ehEsta = (a: QualPeca, b: QualPeca): boolean => a.peca === b.peca && Math.abs(a.x - b.x) < MESMO_LUGAR && Math.abs(a.y - b.y) < MESMO_LUGAR

/** Uma peça de praça no mapa, com quem ela é. */
export interface PecaNoMapa {
  readonly bairro: number
  readonly qual: QualPeca
  readonly pintada: PecaPintada
}

function daPraca({ id, praca }: BairroDoMapa, estilo: EstiloBranco | undefined): PecaNoMapa[] {
  return praca === undefined ? [] : pecasDaPraca(praca, estilo).map((pintada) => {
    const { peca, x, y } = daqui(praca, pintada)
    return { bairro: id, qual: { peca, x, y }, pintada }
  })
}

/** A peça da praça neste ponto, em casas: a de cima é a pintada por último. `noChao` = a peça está pintada agora (a festa pode ter aberto lugar). */
export function pecaNoPonto({ cidade }: Pick<MapData, 'cidade'>, x: number, y: number, noChao: (p: PecaPintada) => boolean): PecaNoMapa | null {
  for (const bairro of cidade?.bairros ?? []) {
    const { praca } = bairro
    if (praca === undefined || comprimento(praca.x - x, praca.y - y) > praca.raio * 2) continue
    const achada = daPraca(bairro, cidade?.estilo).filter(({ pintada }) => noChao(pintada) && dentroDoContorno(contornoDaPeca(pintada), x, y)).at(-1)
    if (achada !== undefined) return achada
  }
  return null
}

/** A peça escolhida, se ainda está na praça. */
export function pecaEscolhida({ cidade }: Pick<MapData, 'cidade'>, numero: number, qual: QualPeca): PecaNoMapa | null {
  const bairro = cidade?.bairros.find((b) => b.id === numero)
  return bairro === undefined ? null : (daPraca(bairro, cidade?.estilo).find((p) => ehEsta(p.qual, qual)) ?? null)
}

const noMeio = (praca: PracaDoBairro, { x, y }: Pick<PecaDaPraca, 'x' | 'y'>): boolean => comprimento(x, y) < praca.raio * MEIO_DA_PRACA
/** Há o que limpar no meio desta praça? */
export const temOQueLimpar = ({ praca }: BairroDoMapa, estilo: EstiloBranco | undefined): boolean => praca !== undefined && pecasDaPraca(praca, estilo).some((p) => noMeio(praca, daqui(praca, p)))

/** O lugar pedido, dentro da praça: a peça não sai para a rua nem para cima das casas. */
export function lugarNaPraca(praca: PracaDoBairro, [x, y]: Ponto): Ponto {
  const longe = comprimento(x, y)
  const k = longe > praca.raio ? praca.raio / longe : 1
  return [curto(x * k), curto(y * k)]
}

/** Quem a peça passa a ser depois da mudança; `null` = saiu. */
export const depoisDaMudanca = (qual: QualPeca, faz: MudancaDaPeca): QualPeca | null =>
  'tirar' in faz ? null : 'trocar' in faz ? { ...qual, peca: faz.trocar } : { ...qual, x: faz.levar[0], y: faz.levar[1] }

/** O que há numa praça: a árvore dela e o resto. */
const DA_PRACA: readonly GrupoDoLugar[] = ['arvores', 'coisas']
/** A peça que o mestre pôs agora onde tinha tirado outra coisa aparece: a marca velha daquele ponto não a esconde. */
export function semMarcaNaPecaNova(tirado: TiradoDaCidade | undefined, antes: readonly BairroDoMapa[], depois: readonly BairroDoMapa[], estilo: EstiloBranco | undefined): TiradoDaCidade | undefined {
  if (tirado === undefined) return undefined
  const novas = depois.flatMap(({ id, praca }): readonly Ponto[] => {
    const era = antes.find((b) => b.id === id)?.praca
    if (praca?.pecas === undefined || era === undefined) return []
    const tinha = era.pecas ?? pecasDaPraca(era, estilo).map((p) => daqui(era, p))
    return praca.pecas.filter((p) => !tinha.some((t) => ehEsta(t, p))).map((p): Ponto => [praca.x + p.x, praca.y + p.y])
  })
  return novas.length === 0 ? tirado : marcar(tirado, celulasDoGesto(null, novas), DA_PRACA, SEGUE)
}

export function mexerNaPraca(cena: CenaDaCidade, bairro: BairroDoMapa, gesto: GestoNaPraca): ResultadoDoGesto {
  const { praca } = bairro
  if (praca === undefined) return semMudar(cena)
  const antes = pecasDaPraca(praca, cena.estilo).map((p) => daqui(praca, p))
  const mudar = (p: PecaDaPraca): PecaDaPraca[] => {
    if (gesto.tipo === 'limparAPraca') return noMeio(praca, p) ? [] : [p]
    if (!ehEsta(p, gesto.qual)) return [p]
    if ('tirar' in gesto.faz) return []
    if ('trocar' in gesto.faz) return [{ peca: gesto.faz.trocar, x: p.x, y: p.y, giro: 0, tam: 1 }]
    const [x, y] = lugarNaPraca(praca, gesto.faz.levar)
    return [{ ...p, x, y }]
  }
  const pecas = antes.flatMap(mudar)
  if (JSON.stringify(pecas) === JSON.stringify(antes)) return semMudar(cena)
  const { x, y, raio } = praca
  return { ...semMudar({ ...cena, bairros: cena.bairros.map((b) => (b.id === bairro.id ? { ...bairro, praca: { ...praca, pecas } } : b)) }), bairro: bairro.id, mexida: [x - raio, y - raio, x + raio, y + raio] }
}
