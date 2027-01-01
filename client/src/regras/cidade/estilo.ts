/**
 * O ESTILO BRANCO E AZUL (P46): as escolhas dele com os padrões do protótipo aprovado, a leitura tolerante do arquivo e a VESTE de
 * cada casa: telhado reto, cúpula, cone, abóbada ou armazém, a altura e o que há no terraço. A veste sai só do lugar da casa e das
 * escolhas: trocar de estilo não mexe em nenhum lote. Pura.
 */
import type { CasaLeve, CidadeDoMapa } from '../../types/mapa/cidade'
import type { CorDoDetalhe, EscolhasDosMoinhos, EstiloBranco, MoinhoDaCidade, MoinhosDaCidade, ParedeBranca, PierDoEstilo, TintasDoEstilo } from '../../types/mapa/estiloDaCidade'
import { isRecord } from '../../lib/fio/validar'
import { limitarNaFaixa, type Faixa } from '../faixa'
import { entre, sorte } from './contas'
import { ruido } from './mar/curvas'
import { BAIRRO, COR, MODELO, PINTURA, medidaDoModelo, temRoupaPropria, tintaDaCasa, X, Y, ehArmazem } from './modelos'

export type Cor = readonly [r: number, g: number, b: number]
type Opcao<T> = { readonly id: T; readonly nome: string }

export const ESTILOS: readonly Opcao<'telhas' | 'branca'>[] = [{ id: 'telhas', nome: 'Telhas' }, { id: 'branca', nome: 'Branca e azul' }]
export const PAREDES: readonly (Opcao<ParedeBranca> & { readonly rgb: Cor })[] = [
  { id: 'branca', nome: 'Branca', rgb: [237, 232, 221] }, { id: 'creme', nome: 'Creme', rgb: [236, 222, 192] }, { id: 'areia', nome: 'Areia', rgb: [224, 199, 158] },
]
export const CORES_DO_DETALHE: readonly (Opcao<'azul' | 'agua' | 'terracota'> & { readonly cor: `#${string}` })[] = [
  { id: 'azul', nome: 'Azul', cor: '#4270b0' }, { id: 'agua', nome: 'Verde-água', cor: '#3f9a94' }, { id: 'terracota', nome: 'Terracota', cor: '#b8613f' },
]
export const PIERES_DO_ESTILO: readonly Opcao<PierDoEstilo>[] = [{ id: 'pedra', nome: 'Pedra clara' }, { id: 'madeira', nome: 'Madeira' }]

export const ESTILO_DE_FABRICA: EstiloBranco = { parede: 'branca', cor: 'azul', cupulas: 0.35, cones: 0.35, abobadas: 0.35, terracos: 0.5, flores: 0.5, palmeiras: 0.5, sino: true, pier: 'pedra' }

export const QUANTOS_MOINHOS: Faixa = { minimo: 0, maximo: 12, padrao: 0 }
/** A régua pede até 12; o que o mestre põe um a um passa disso, até aqui. */
export const LUGARES_PARA_MOINHO = 60
export const TAMANHO_DO_MOINHO = { minimo: 0.4, maximo: 1.6, padrao: 1 }
export const VENTO_DE_FABRICA = 0.4
export const MOINHOS_DE_FABRICA: EscolhasDosMoinhos = { quantos: QUANTOS_MOINHOS.padrao, tamanho: TAMANHO_DO_MOINHO.padrao, vento: VENTO_DE_FABRICA }

const daLista = <T>(lista: readonly Opcao<T>[], v: unknown, padrao: T): T => lista.find((o) => o.id === v)?.id ?? padrao
const fracao = (v: unknown, padrao: number): number => (typeof v === 'number' && Number.isFinite(v) ? entre(v, 0, 1) : padrao)

const HEX = /^#[0-9a-f]{6}$/i
const ehHex = (v: unknown): v is `#${string}` => typeof v === 'string' && HEX.test(v)
/** Um dos três prontos, um `#rrggbb` ou, para o que não se entende, o azul. */
const lerCor = (v: unknown): CorDoDetalhe => (ehHex(v) ? v : daLista<CorDoDetalhe>(CORES_DO_DETALHE, v, 'azul'))

export const lerTintas = (v: unknown): TintasDoEstilo | undefined =>
  isRecord(v) ? { parede: daLista(PAREDES, v.parede, 'branca'), cor: lerCor(v.cor), pier: daLista(PIERES_DO_ESTILO, v.pier, 'pedra') } : undefined

export function lerEstilo(v: unknown): EstiloBranco | undefined {
  const tintas = lerTintas(v)
  if (tintas === undefined || !isRecord(v)) return undefined
  const f = ESTILO_DE_FABRICA
  return {
    ...tintas, cupulas: fracao(v.cupulas, f.cupulas), cones: fracao(v.cones, f.cones), abobadas: fracao(v.abobadas, f.abobadas), terracos: fracao(v.terracos, f.terracos),
    flores: fracao(v.flores, f.flores), palmeiras: fracao(v.palmeiras, f.palmeiras), sino: v.sino !== false,
  }
}

const tamanhoLido = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? entre(v, TAMANHO_DO_MOINHO.minimo, TAMANHO_DO_MOINHO.maximo) : TAMANHO_DO_MOINHO.padrao)
/** Menor que isto deixa de parecer moinho: é até onde ele encolhe para caber. */
export const MENOR_MOINHO = 0.35

export function lerEscolhasDosMoinhos(v: unknown): EscolhasDosMoinhos | undefined {
  if (!isRecord(v)) return undefined
  return { quantos: typeof v.quantos === 'number' ? limitarNaFaixa(v.quantos, QUANTOS_MOINHOS) : QUANTOS_MOINHOS.padrao, tamanho: tamanhoLido(v.tamanho), vento: fracao(v.vento, VENTO_DE_FABRICA) }
}

/** As de `MARCAS_DO_MOINHO` somadas (`moinho.ts`). */
const TODAS_AS_MARCAS = 3
/** Sem nenhum de pé, a cidade fica sem o campo. */
export function lerMoinhos(v: unknown): MoinhosDaCidade | undefined {
  if (!isRecord(v) || !Array.isArray(v.lugares)) return undefined
  const lidos: readonly unknown[] = v.lugares
  const vistos = new Set<number>()
  const lugares = lidos.flatMap((m): MoinhoDaCidade[] => {
    if (!Array.isArray(m) || (m.length !== 4 && m.length !== 6)) return []
    const [id, x, y, tam, rumo = 0, marcas = 0]: unknown[] = m
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || vistos.has(id)) return []
    if (typeof x !== 'number' || typeof y !== 'number' || typeof tam !== 'number' || ![x, y, tam].every(Number.isFinite)) return []
    vistos.add(id)
    const t = entre(tam, MENOR_MOINHO, TAMANHO_DO_MOINHO.maximo)
    // O lado e as marcas tortos não levam o moinho junto: ele fica como nasceu.
    const inteiro = typeof rumo === 'number' && Number.isFinite(rumo) && typeof marcas === 'number' && Number.isInteger(marcas) && marcas >= 0 && marcas <= TODAS_AS_MARCAS
    return [!inteiro || (rumo === 0 && marcas === 0) ? [id, x, y, t] : [id, x, y, t, rumo, marcas]]
  }).slice(0, LUGARES_PARA_MOINHO)
  return lugares.length === 0 ? undefined : { vento: fracao(v.vento, VENTO_DE_FABRICA), tamanho: tamanhoLido(v.tamanho), lugares }
}

/** A força com que as janelas e as lanternas da cidade nova nascem. */
export const LUZES_DE_FABRICA = 0.7

/** A força das luzes, de 0 a 1. Torta, elas ficam apagadas. */
export const lerLuzes = (v: unknown): { readonly luzes?: number } => (typeof v === 'number' && Number.isFinite(v) ? { luzes: entre(v, 0, 1) } : {})

/** A força dos postes da rua quando o mestre os acende. */
export const RUAS_ACESAS_DE_FABRICA = 0.7
export const lerRuasAcesas = (v: unknown): { readonly ruasAcesas?: number } => (typeof v === 'number' && Number.isFinite(v) ? { ruasAcesas: entre(v, 0, 1) } : {})

/** Onde as pás deste moinho partem, em radianos: as de cada um param num jeito diferente. */
export const giroDoMoinho = (x: number, y: number): number => sorte(121, Math.round(x), Math.round(y), 0) * 1.5

const emNumeros = (hex: string): Cor => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]

/** A cor dos detalhes em `#rrggbb`. */
export const corDoDetalhe = (cor: CorDoDetalhe): string => CORES_DO_DETALHE.find((c) => c.id === cor)?.cor ?? cor

/** As duas cores do estilo, prontas para o pintor. */
export const tintasEmNumeros = ({ parede, cor }: Pick<TintasDoEstilo, 'parede' | 'cor'>): { readonly parede: Cor; readonly tinta: Cor } => (
  { parede: (PAREDES.find((p) => p.id === parede) ?? PAREDES[0]).rgb, tinta: emNumeros(corDoDetalhe(cor)) }
)

/** O que a mesa recebe do estilo, sem o resto das escolhas. */
export const soAsTintas = ({ parede, cor, pier }: TintasDoEstilo): TintasDoEstilo => ({ parede, cor, pier })

export type FormaDaVeste = 'reto' | 'cupula' | 'cone' | 'abobada' | 'armazem'
const FORMAS: readonly FormaDaVeste[] = ['reto', 'cupula', 'cone', 'abobada', 'armazem']

export interface VesteDaCasa {
  readonly forma: FormaDaVeste
  /** Em casas. */
  readonly alto: number
  /** Semeia o que há em cima. */
  readonly h: number
  readonly terraco: boolean
  /** A faixa pintada em volta da beirada. */
  readonly faixa: boolean
}

/** O sorteio da casa branca: `k` de 0 a 4. */
const sorteDaVeste = (x: number, y: number, k: number): number => sorte(131, Math.round(x * 8), Math.round(y * 8), k)

/** A tinta das casas de telha vai até 29. Entre estas duas ela diz a forma da casa branca, e dali em diante é da capital (`modelos.ts`). */
const PRIMEIRA_BRANCA = 100
const DEPOIS_DA_BRANCA = 200
const [COM_TERRACO, COM_FAIXA] = [FORMAS.length, FORMAS.length * 2]

/** A tinta que se vê da casa branca: a forma, o terraço e a faixa, e nada das escolhas. É ela que vai no telhado que a jogadora conhece. */
export function tintaBranca(estilo: EstiloBranco, casa: CasaLeve): number {
  const [x, y, modelo] = [casa[X], casa[Y], casa[MODELO]]
  const [w, d] = medidaDoModelo(modelo)
  const quadrada = Math.abs(w - d) <= 2
  const h = sorteDaVeste(x, y, 0)
  const cupula = estilo.cupulas * (quadrada ? 0.34 : 0.1)
  const cone = quadrada && Math.min(w, d) >= 5 ? estilo.cones * 0.36 : 0
  const forma: FormaDaVeste = ehArmazem(modelo) ? 'armazem' : h < cupula ? 'cupula' : h < cupula + cone ? 'cone' : h < cupula + cone + estilo.abobadas * 0.36 ? 'abobada' : 'reto'
  const terraco = forma === 'reto' && sorteDaVeste(x, y, 3) < estilo.terracos * 1.1
  return PRIMEIRA_BRANCA + FORMAS.indexOf(forma) + (terraco ? COM_TERRACO : 0) + (sorteDaVeste(x, y, 4) < 0.4 ? COM_FAIXA : 0)
}

export const ehTintaBranca = (tinta: number): boolean => tinta >= PRIMEIRA_BRANCA && tinta < DEPOIS_DA_BRANCA

/** A tinta de cada telhado como se vê de fora, no mapa do mestre e no da jogadora: a roupa da própria casa vence o estilo da cidade. */
export function tintaQueSeVe({ bairros, estilo }: Pick<CidadeDoMapa, 'bairros' | 'estilo'>): (casa: CasaLeve) => number {
  const paletas = new Map(bairros.map((b) => [b.id, b.paleta]))
  return (casa) => (estilo === undefined || temRoupaPropria(casa[PINTURA], casa[COR]) ? tintaDaCasa(paletas.get(casa[BAIRRO]) ?? 'barro', casa[COR]) : tintaBranca(estilo, casa))
}

/** A veste da casa neste lugar, com esta tinta. A encosta sobe e desce em ondas largas: a fileira de cima passa por cima da de baixo. */
export function vesteDaTinta(tinta: number, x: number, y: number): VesteDaCasa {
  const v = tinta - PRIMEIRA_BRANCA
  const forma = FORMAS[v % FORMAS.length] ?? 'reto'
  const alto = 1.15 + (ruido(x * 0.045, y * 0.045) + 0.5) * 1.5 + sorteDaVeste(x, y, 1) * 0.55 + (forma === 'cone' ? 0.8 : forma === 'armazem' ? 0.3 : 0)
  return { forma, alto: Math.round(alto * 100) / 100, h: Math.floor(sorteDaVeste(x, y, 2) * 1e6), terraco: v % COM_FAIXA >= COM_TERRACO, faixa: v >= COM_FAIXA }
}

/** O anexo baixo que enche o vão entre as casas. `jeito` é o número que ele já traz do quintal. */
export const vesteDoAnexo = (jeito: number): VesteDaCasa => (
  { forma: jeito % 7 === 0 ? 'abobada' : 'reto', alto: 0.55 + (jeito % 10) / 22, h: jeito * 7919, terraco: jeito % 5 === 1, faixa: jeito % 4 === 0 }
)
