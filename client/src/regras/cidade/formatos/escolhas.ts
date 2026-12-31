/**
 * AS ESCOLHAS DO FORMATO (P66): os padrões, que são os do protótipo aprovado, os limites das réguas, quais valem em cada formato e a
 * leitura tolerante do arquivo. Com o que é de fábrica e um centro só, a cidade é a de sempre, feita pelo gerador antigo. Pura.
 */
import type { EscolhasDaCidade, MuralhaDoMapa } from '../../../types/mapa/cidade'
import type { TipoDaCidade } from '../../../types/mapa/cidadeDoMar'
import type { CaraDoBairro, EntradaDaAgua, EscolhasDoFormato, FormatoDaCidade, MargemDaCidade, PontesDaCidade, TracadoDoBairro } from '../../../types/mapa/formatoDaCidade'
import { isRecord } from '../../../lib/fio/validar'
import { limitarNaFaixa, type Faixa } from '../../faixa'
import { entre } from '../contas'
import { lerClasse } from '../imperio/escolhas'
import { CORES_DO_BAIRRO } from './manchas'
import { MAIS_BAIRROS, temCastelo } from './qualFormato'

type Opcao<T> = { readonly id: T; readonly nome: string }
export const FORMATOS: readonly Opcao<FormatoDaCidade>[] = [
  { id: 'centro', nome: 'Um centro' }, { id: 'rio', nome: 'Rio no meio' }, { id: 'volta', nome: 'Na volta do rio' }, { id: 'circulos', nome: 'Círculos' },
  { id: 'degraus', nome: 'Em degraus' }, { id: 'fortaleza', nome: 'Ilha-fortaleza' }, { id: 'peninsula', nome: 'Península' }, { id: 'separados', nome: 'Entre canais' },
]
const DO_IMPERIO: readonly FormatoDaCidade[] = ['centro', 'rio', 'volta', 'circulos', 'degraus', 'peninsula']
/** Os formatos que cabem neste tipo de cidade. */
export const formatosDoTipo = (tipo: TipoDaCidade | undefined): readonly Opcao<FormatoDaCidade>[] => (tipo === undefined ? FORMATOS : tipo === 'imperio' ? FORMATOS.filter((f) => DO_IMPERIO.includes(f.id)) : [])
/** Por que faltam formatos neste tipo; `null` = não falta nenhum. */
export const porQueFaltam = (tipo: TipoDaCidade | undefined): string | null =>
  tipo === 'imperio' ? 'Na ilha-fortaleza e entre canais o palácio não acha chão, por isso eles não estão aqui.'
    : tipo === 'costeira' ? 'Na costeira quem dá a forma é a costa. Para rio, canais ou península, escolha a cidade Murada.'
      : tipo === 'arquipelago' ? 'No arquipélago quem dá a forma são as ilhas. Para bairros entre canais, escolha a cidade Murada.' : null

export const ENTRADAS: readonly Opcao<EntradaDaAgua | 'sorteado'>[] = [{ id: 'sorteado', nome: 'Sorteado' }, { id: 'lado', nome: 'Dos lados' }, { id: 'cima', nome: 'De cima' }, { id: 'diagonal', nome: 'Em diagonal' }]
export const MARGENS: readonly Opcao<MargemDaCidade>[] = [{ id: 'areia', nome: 'Areia' }, { id: 'pedra', nome: 'Pedra' }, { id: 'cais', nome: 'Cais' }]
export const PONTES: readonly Opcao<PontesDaCidade>[] = [{ id: 'mistas', nome: 'Variadas' }, { id: 'pedra', nome: 'Pedra' }, { id: 'madeira', nome: 'Madeira' }, { id: 'casas', nome: 'Com casas' }, { id: 'torres', nome: 'Com torres' }]
export const TRACADOS_DO_BAIRRO: readonly Opcao<TracadoDoBairro>[] = [{ id: 'redondo', nome: 'Em roda' }, { id: 'grade', nome: 'Em grade' }, { id: 'torto', nome: 'Torto' }]

const faixa = (minimo: number, maximo: number, padrao: number): Faixa => ({ minimo, maximo, padrao })
export const LIMITES_DO_FORMATO = {
  circulos: faixa(2, 5, 4), degraus: faixa(2, 6, 4), pedacos: faixa(3, 9, 6), rios: faixa(0, 3, 0), pontes: faixa(1, 9, 5), bairros: faixa(1, MAIS_BAIRROS, 5), sorteioDasCaras: faixa(0, 999, 0),
  pracas: faixa(0, 12, 2), aldeias: faixa(0, 10, 3), favela: faixa(0, 5, 0), tamanho: faixa(70, 150, 100), pracaTam: faixa(60, 160, 100), torres: faixa(12, 60, 26), folga: faixa(0, 80, 0),
} as const satisfies Partial<Record<keyof EscolhasDoFormato, Faixa>> // as const: cada régua com o nome dela
type Regua = keyof typeof LIMITES_DO_FORMATO

export const FORMATO_DE_FABRICA: EscolhasDoFormato = {
  qual: 'centro', circulos: 4, degraus: 4, pedacos: 6, alturaDegrau: 0.5, divisas: true, abismo: true, castelo: null,
  rios: null, largRio: 0.4, serpente: 0.5, entra: null, afluente: false, anel: null, lago: false, margem: 'areia', pontes: null, ponte: 'mistas',
  bairros: LIMITES_DO_FORMATO.bairros.padrao, sorteioDasCaras: 0, caras: [], parque: false, parqueTam: 0.5, pracas: null, aldeias: null, favela: 0,
  tamanho: 100, pracaTam: 100, torres: 26, folga: 0,
}

/** O lago da fortaleza nasce um pouco mais largo que o rio dos outros. */
export const larguraDeFabrica = (qual: FormatoDaCidade): number => (qual === 'fortaleza' ? 0.5 : FORMATO_DE_FABRICA.largRio)
/** Tudo de fábrica neste formato. */
export const fabricaDoFormato = (qual: FormatoDaCidade): EscolhasDoFormato => ({ ...FORMATO_DE_FABRICA, qual, largRio: larguraDeFabrica(qual) })

/** Quantos rios cada formato aceita. Fora daqui o rio é do próprio formato, ou não há. */
const RIOS: Partial<Readonly<Record<FormatoDaCidade, readonly [minimo: number, maximo: number]>>> = { centro: [0, 3], rio: [1, 3], circulos: [1, 2], peninsula: [0, 2] }
export const riosDoFormato = (qual: FormatoDaCidade): readonly [minimo: number, maximo: number] => RIOS[qual] ?? [0, 0]
export const quantosRios = ({ qual, rios }: Pick<EscolhasDoFormato, 'qual' | 'rios'>): number => entre(rios ?? riosDoFormato(qual)[0], ...riosDoFormato(qual))
const temRio = (f: EscolhasDoFormato): boolean => f.qual === 'volta' || f.qual === 'fortaleza' || quantosRios(f) > 0
/** Entre os círculos o rio só tem um caminho: quem o desenha são eles. */
const rioSolto = (f: EscolhasDoFormato): boolean => temRio(f) && f.qual !== 'circulos'
const temAgua = (f: EscolhasDoFormato): boolean => temRio(f) || f.lago || (f.anel ?? f.qual === 'circulos') || f.qual === 'peninsula' || f.qual === 'separados'

/** Esta escolha muda alguma coisa neste formato? A que não muda não aparece no cartão. Entre dois muros dos degraus não cabe lago, parque nem praça. */
const VALE: Partial<Readonly<Record<keyof EscolhasDoFormato, (f: EscolhasDoFormato, tipo: TipoDaCidade | undefined) => boolean>>> = {
  circulos: ({ qual }) => qual === 'circulos', degraus: ({ qual }) => qual === 'degraus', pedacos: ({ qual }) => qual === 'separados',
  alturaDegrau: ({ qual }) => qual === 'degraus', divisas: ({ qual }) => qual === 'degraus', abismo: ({ qual }) => qual === 'degraus',
  // Na capital o palácio já é o castelo.
  castelo: (_f, tipo) => tipo === undefined,
  rios: ({ qual }) => RIOS[qual] !== undefined, largRio: temRio, serpente: (f) => rioSolto(f) || f.qual === 'separados' || f.qual === 'peninsula',
  entra: (f) => rioSolto(f) || f.qual === 'degraus' || f.qual === 'peninsula', afluente: (f) => temRio(f) && f.qual !== 'fortaleza',
  lago: ({ qual }) => qual !== 'degraus', margem: (f) => temAgua(f) && f.qual !== 'degraus', pontes: ({ qual }) => qual === 'rio' || qual === 'volta' || qual === 'fortaleza',
  ponte: (f) => temAgua(f) && f.qual !== 'degraus' && (f.qual !== 'peninsula' || temRio(f)),
  parque: ({ qual }) => qual !== 'degraus', parqueTam: (f) => f.parque && f.qual !== 'degraus', pracas: ({ qual }) => qual !== 'degraus', favela: ({ qual }) => qual !== 'peninsula',
}
export const valeNoFormato = (qual: keyof EscolhasDoFormato, f: EscolhasDoFormato, tipo: TipoDaCidade | undefined): boolean => VALE[qual]?.(f, tipo) ?? true
export const MAIS_PONTES_NA_FORTALEZA = 4

/** Quantas casas a cidade pronta de cada formato tem: os degraus pedem mais chão que os outros. */
const CASAS_DA_PRONTA: Readonly<Record<FormatoDaCidade, number>> = { centro: 700, rio: 1200, volta: 1200, circulos: 1250, degraus: 1500, fortaleza: 1250, peninsula: 1150, separados: 1150 }
/** A capital já nasce grande: metade do que ela tem é palácio, avenida e monumento. */
const CASAS_DA_CAPITAL = 1700
export const casasDaProntaNoFormato = ({ qual, tamanho }: Pick<EscolhasDoFormato, 'qual' | 'tamanho'>, tipo: TipoDaCidade | undefined): number => Math.round((tipo === 'imperio' ? CASAS_DA_CAPITAL : CASAS_DA_PRONTA[qual]) * (tamanho / 100) ** 2)

/** Um centro só, com tudo de fábrica: é a cidade de sempre, e as escolhas não guardam formato nenhum. As medidas que ninguém tocou não contam. */
export function ehACidadeDeSempre(f: EscolhasDoFormato): boolean {
  return f.qual === 'centro' && !temCastelo(f) && !temAgua(f) && !f.parque && f.pracas === null && f.favela === 0 && (f.aldeias ?? 0) === 0
    && f.bairros === FORMATO_DE_FABRICA.bairros && f.sorteioDasCaras === 0 && f.caras.every((c) => c === null)
}
/** As escolhas com este formato. O que é a cidade de sempre não deixa rastro. */
export function comOFormato(escolhas: EscolhasDaCidade, f: EscolhasDoFormato): EscolhasDaCidade {
  const { formato: _antes, ...resto } = escolhas
  const inteiro = formatosDoTipo(escolhas.tipo).some((o) => o.id === f.qual) ? f : { ...f, qual: FORMATO_DE_FABRICA.qual }
  return ehACidadeDeSempre(inteiro) || formatosDoTipo(escolhas.tipo).length === 0 ? resto : { ...resto, formato: inteiro }
}

const naRegua = (qual: Regua, v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? limitarNaFaixa(v, LIMITES_DO_FORMATO[qual]) : LIMITES_DO_FORMATO[qual].padrao)
const naReguaOuNulo = (qual: Regua, v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? limitarNaFaixa(v, LIMITES_DO_FORMATO[qual]) : null)
const deZeroAUm = (v: unknown, padrao: number): number => (typeof v === 'number' && Number.isFinite(v) ? entre(v, 0, 1) : padrao)
const daLista = <T>(lista: readonly Opcao<T>[], v: unknown): T | undefined => lista.find((o) => o.id === v)?.id
const simNaoOuNulo = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)

export function lerCara(v: unknown): CaraDoBairro | null {
  if (!isRecord(v)) return null
  const cara: CaraDoBairro = {
    cor: CORES_DO_BAIRRO.find((c) => c === v.cor) ?? lerClasse(v.cor) ?? null,
    aperto: typeof v.aperto === 'number' && Number.isFinite(v.aperto) ? Math.round(entre(v.aperto, 0, 100)) : null,
    traca: daLista(TRACADOS_DO_BAIRRO, v.traca) ?? null,
    ...(v.semCasas === true ? { semCasas: true } : {}),
  }
  return cara.cor === null && cara.aperto === null && cara.traca === null && cara.semCasas !== true ? null : cara
}

/** O que veio do arquivo, dentro dos limites; o formato que não se conhece não fica. */
export function lerFormato(v: unknown): EscolhasDoFormato | undefined {
  if (!isRecord(v)) return undefined
  const qual = daLista(FORMATOS, v.qual)
  if (qual === undefined) return undefined
  const caras: readonly unknown[] = Array.isArray(v.caras) ? v.caras.slice(0, MAIS_BAIRROS) : []
  return {
    qual, circulos: naRegua('circulos', v.circulos), degraus: naRegua('degraus', v.degraus), pedacos: naRegua('pedacos', v.pedacos), alturaDegrau: deZeroAUm(v.alturaDegrau, 0.5),
    divisas: v.divisas !== false, abismo: v.abismo !== false, castelo: simNaoOuNulo(v.castelo),
    rios: naReguaOuNulo('rios', v.rios), largRio: deZeroAUm(v.largRio, larguraDeFabrica(qual)), serpente: deZeroAUm(v.serpente, FORMATO_DE_FABRICA.serpente),
    entra: v.entra === 'lado' || v.entra === 'cima' || v.entra === 'diagonal' ? v.entra : null, afluente: v.afluente === true, anel: simNaoOuNulo(v.anel), lago: v.lago === true,
    margem: daLista(MARGENS, v.margem) ?? 'areia', pontes: naReguaOuNulo('pontes', v.pontes), ponte: daLista(PONTES, v.ponte) ?? 'mistas',
    bairros: naRegua('bairros', v.bairros), sorteioDasCaras: naRegua('sorteioDasCaras', v.sorteioDasCaras), caras: caras.map(lerCara),
    parque: v.parque === true, parqueTam: deZeroAUm(v.parqueTam, 0.5), pracas: naReguaOuNulo('pracas', v.pracas), aldeias: naReguaOuNulo('aldeias', v.aldeias), favela: naRegua('favela', v.favela),
    tamanho: naRegua('tamanho', v.tamanho), pracaTam: naRegua('pracaTam', v.pracaTam), torres: naRegua('torres', v.torres), folga: naRegua('folga', v.folga),
  }
}

/** De quantas casas é o degrau da muralha: a sombra dela tem este tamanho. */
export const degrauDoMuro = ({ alturaDegrau }: Pick<EscolhasDoFormato, 'alturaDegrau'>): NonNullable<MuralhaDoMapa['degrau']> => Math.round((4 + 17 * alturaDegrau) * 100) / 100
