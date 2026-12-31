/**
 * AS ESCOLHAS DA CIDADE COM MAR (P46): os padrões, que são os do protótipo aprovado, os limites das réguas e a leitura
 * tolerante do arquivo. Pura.
 */
import type { BeiraDoMar, ConteudoDaIlha, EscolhasDaCosta, EscolhasDasIlhas, EscolhasDoMar, FormaDaCosta, FormaDaIlha, LigacaoDasIlhas, ArrumacaoDasIlhas, MarDaCidade, TerraDoMar, TipoDaCidade } from '../../../types/mapa/cidadeDoMar'
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { EscolhasDoFormato, FormatoDaCidade } from '../../../types/mapa/formatoDaCidade'
import { isRecord } from '../../../lib/fio/validar'
import { limitarNaFaixa, type Faixa } from '../../faixa'
import { entre } from '../contas'
import { formatosDoTipo } from '../formatos/escolhas'
import { lerImperio } from '../imperio/escolhas'
import { FABRICA_DO_IMPERIO } from '../imperio/estilos'

type Opcao<T> = { readonly id: T; readonly nome: string }

export const TIPOS_DE_CIDADE: readonly Opcao<TipoDaCidade | 'murada'>[] = [{ id: 'murada', nome: 'Murada' }, { id: 'costeira', nome: 'Costeira' }, { id: 'arquipelago', nome: 'Arquipélago' }, { id: 'imperio', nome: 'Império' }]
export const COSTAS: readonly Opcao<FormaDaCosta>[] = [{ id: 'baia', nome: 'Baía' }, { id: 'reta', nome: 'Reta' }, { id: 'cabo', nome: 'Cabo' }, { id: 'foz', nome: 'Foz de rio' }]
export const LADOS_DO_MAR: readonly Opcao<0 | 1 | 2 | 3>[] = [{ id: 0, nome: 'Embaixo' }, { id: 1, nome: 'À direita' }, { id: 2, nome: 'Em cima' }, { id: 3, nome: 'À esquerda' }]
export const BEIRAS: readonly Opcao<BeiraDoMar>[] = [{ id: 'mistura', nome: 'Mistura' }, { id: 'praia', nome: 'Praia' }, { id: 'falesia', nome: 'Penhasco' }]
export const LIGACOES: readonly Opcao<LigacaoDasIlhas>[] = [{ id: 'pontes', nome: 'Pontes' }, { id: 'algumas', nome: 'Algumas pontes' }, { id: 'barco', nome: 'Só barco' }]
export const ARRUMACOES: readonly Opcao<ArrumacaoDasIlhas>[] = [{ id: 'volta', nome: 'Em volta' }, { id: 'fila', nome: 'Em fila' }, { id: 'soltas', nome: 'Espalhadas' }]
export const FORMAS_DAS_ILHAS: readonly Opcao<FormaDaIlha | 'sortidas'>[] = [
  { id: 'natural', nome: 'Natural' }, { id: 'redonda', nome: 'Redonda' }, { id: 'comprida', nome: 'Comprida' }, { id: 'recortada', nome: 'Recortada' }, { id: 'lua', nome: 'Meia-lua' }, { id: 'atol', nome: 'Atol' }, { id: 'sortidas', nome: 'Sortidas' },
]
/** As formas de uma ilha só: no cartão dela não há "Sortidas". */
export const FORMAS_DE_UMA_ILHA = FORMAS_DAS_ILHAS.flatMap(({ id, nome }): Opcao<FormaDaIlha>[] => (id === 'sortidas' ? [] : [{ id, nome }]))
export const O_QUE_HA_NA_ILHA: readonly Opcao<ConteudoDaIlha>[] = [
  { id: 'murada', nome: 'Cidade murada' }, { id: 'vila', nome: 'Vila' }, { id: 'farol', nome: 'Farol' }, { id: 'ruina', nome: 'Ruína' }, { id: 'moinho', nome: 'Moinho' }, { id: 'mata', nome: 'Mata fechada' }, { id: 'nada', nome: 'Só mato' },
]
/** O raio de uma ilha pelo cartão: menor que isto não se clica, maior não cabe em mapa nenhum. */
export const RAIO_DA_ILHA = [6, 110] as const // as const: o menor e o maior

export const PIERES: Faixa = { minimo: 0, maximo: 9, padrao: 2 }
/** Fora da cidade cheia o cais é curto: mais do que isto não cabe. */
export const PIERES_DA_COMUM = 6
export const ARMAZENS: Faixa = { minimo: 0, maximo: 8, padrao: 4 }
export const QUANTAS_ILHAS: Faixa = { minimo: 1, maximo: 24, padrao: 9 }
export const TAMANHO_DA_PRINCIPAL: Faixa = { minimo: 30, maximo: 110, padrao: 66 }
export const TAMANHO_DAS_OUTRAS: Faixa = { minimo: 10, maximo: 50, padrao: 17 }
export const MAR_ENTRE_ELAS: Faixa = { minimo: 4, maximo: 40, padrao: 9 }
export const ILHAS_SEM_CASA: Faixa = { minimo: 0, maximo: 23, padrao: 0 }
export const BARCOS_NO_MAR: Faixa = { minimo: 0, maximo: 30, padrao: 12 }

/** O de fábrica do arquipélago cheio, onde ele é outro. */
export const ILHAS_DA_CHEIA = 8
export const MAR_DA_CHEIA = 12

export const COSTA_DE_FABRICA: EscolhasDaCosta = { costa: 'baia', lado: null, beira: 'mistura', pieres: null, armazens: null, pierEmL: false, navio: false, quebraMar: true, farol: true }
export const ILHAS_DE_FABRICA: EscolhasDasIlhas = {
  ligacao: 'algumas', quantas: null, arruma: 'volta', forma: 'natural', principal: TAMANHO_DA_PRINCIPAL.padrao, outras: TAMANHO_DAS_OUTRAS.padrao, varia: 0.5, distancia: null, semCasa: null, beira: 'mistura', farol: true,
}
export const MAR_DE_FABRICA: EscolhasDoMar = { barcos: BARCOS_NO_MAR.padrao, mata: 0.5, rochas: 0.5 }

const daFaixa = (faixa: Faixa, v: unknown): number => (typeof v === 'number' ? limitarNaFaixa(v, faixa) : faixa.padrao)
const daFaixaOuNulo = (faixa: Faixa, v: unknown): number | null => (typeof v === 'number' ? limitarNaFaixa(v, faixa) : null)
const deZeroAUm = (v: unknown, padrao: number): number => (typeof v === 'number' && Number.isFinite(v) ? entre(v, 0, 1) : padrao)
const daLista = <T>(lista: readonly Opcao<T>[], v: unknown, padrao: T): T => lista.find((o) => o.id === v)?.id ?? padrao
const campos = (v: unknown): Record<string, unknown> => (isRecord(v) ? v : {})

function lerCosta(v: unknown): EscolhasDaCosta {
  const e = campos(v)
  return {
    costa: daLista(COSTAS, e.costa, 'baia'), lado: LADOS_DO_MAR.find((l) => l.id === e.lado)?.id ?? null, beira: daLista(BEIRAS, e.beira, 'mistura'),
    pieres: daFaixaOuNulo(PIERES, e.pieres), armazens: daFaixaOuNulo(ARMAZENS, e.armazens),
    pierEmL: e.pierEmL === true, navio: e.navio === true, quebraMar: e.quebraMar !== false, farol: e.farol !== false,
  }
}

function lerIlhas(v: unknown): EscolhasDasIlhas {
  const e = campos(v)
  return {
    ligacao: daLista(LIGACOES, e.ligacao, 'algumas'), quantas: daFaixaOuNulo(QUANTAS_ILHAS, e.quantas), arruma: daLista(ARRUMACOES, e.arruma, 'volta'), forma: daLista(FORMAS_DAS_ILHAS, e.forma, 'natural'),
    principal: daFaixa(TAMANHO_DA_PRINCIPAL, e.principal), outras: daFaixa(TAMANHO_DAS_OUTRAS, e.outras), varia: deZeroAUm(e.varia, ILHAS_DE_FABRICA.varia),
    distancia: daFaixaOuNulo(MAR_ENTRE_ELAS, e.distancia), semCasa: daFaixaOuNulo(ILHAS_SEM_CASA, e.semCasa), beira: daLista(BEIRAS, e.beira, 'mistura'), farol: e.farol !== false,
  }
}

export function lerMar(v: unknown): EscolhasDoMar {
  const e = campos(v)
  return { barcos: daFaixa(BARCOS_NO_MAR, e.barcos), mata: deZeroAUm(e.mata, MAR_DE_FABRICA.mata), rochas: deZeroAUm(e.rochas, MAR_DE_FABRICA.rochas) }
}

/** O mapa não tem mais ilhas do que isto: o resto do arquivo é lixo. */
const TETO_DE_TERRAS = 400

/** O que o cartão lembra de cada ilha. A torta sai, e a ilha dela volta a ser natural. */
export function lerTerras(v: unknown): { readonly terras?: readonly TerraDoMar[] } {
  if (!Array.isArray(v)) return {}
  const lidas: readonly unknown[] = v.slice(0, TETO_DE_TERRAS)
  const terras = lidas.flatMap((t): TerraDoMar[] => {
    if (!isRecord(t)) return []
    const { x, y, r, giro, k } = t
    if (typeof x !== 'number' || typeof y !== 'number' || typeof r !== 'number' || typeof giro !== 'number' || typeof k !== 'number' || ![x, y, r, giro].every(Number.isFinite) || !Number.isInteger(k) || r <= 0) return []
    const tem = O_QUE_HA_NA_ILHA.find((o) => o.id === t.tem)?.id
    return [{ x, y, r: entre(r, 1, RAIO_DA_ILHA[1] * 4), forma: daLista(FORMAS_DE_UMA_ILHA, t.forma, 'natural'), giro, k, ...(tem === undefined ? {} : { tem }) }]
  })
  return { terras }
}

/** Nestes dois a água em volta é o mar; nos outros é de rio e de lago. */
const MAR_ABERTO: readonly FormatoDaCidade[] = ['peninsula', 'separados']

/** A água de um formato enfeita como o mar de fábrica, e o campo em volta tem a mata de sempre. No abismo nenhum barco anda e nenhuma rocha nasce. */
function enfeitesDoFormato({ qual, abismo }: Pick<EscolhasDoFormato, 'qual' | 'abismo'>, mata: number): Omit<MarDaCidade, 'agua'> {
  if (qual === 'degraus' && abismo) return { abismo: true, navio: false, barcos: 0, mata, rochas: 0 }
  return { ...(MAR_ABERTO.includes(qual) ? {} : { doce: true }), navio: false, ...MAR_DE_FABRICA, mata }
}

/** O que enfeita o mar da cidade que nasce com estas escolhas. Na capital de um formato, a mata é o verde que o mestre escolheu para ela. */
export const enfeitesDoMar = ({ tipo, costa, noMar, imperio, formato }: Pick<EscolhasDaCidade, 'tipo' | 'costa' | 'noMar' | 'imperio' | 'formato'>): Omit<MarDaCidade, 'agua'> => (formato !== undefined ? enfeitesDoFormato(formato, imperio?.mata ?? MAR_DE_FABRICA.mata) : tipo === 'imperio' ? { canal: true, navio: false, barcos: 0, mata: 0, rochas: 0 } : { navio: costa?.navio ?? false, ...(noMar ?? MAR_DE_FABRICA) })

export type DoTipo = Pick<EscolhasDaCidade, 'tipo' | 'costa' | 'ilhas' | 'noMar' | 'imperio' | 'estilo' | 'moinhos'> & {
  /** Quantas muralhas o mestre queria em cada tipo de cidade. */
  readonly muralhas?: Partial<Readonly<Record<TipoDaCidade | 'murada', EscolhasDaCidade['muralhas']>>>
  /** O formato que ele queria em cada tipo. `undefined` = a cidade de sempre. */
  readonly formatos?: Partial<Readonly<Record<TipoDaCidade | 'murada', EscolhasDoFormato | undefined>>>
}

/** O que o tipo da cidade leva. A murada não leva nada: o arquivo dela segue igual ao de antes. */
export function doTipoLido(v: unknown): DoTipo {
  const e = campos(v)
  if (e.tipo === 'costeira') return { tipo: 'costeira', costa: lerCosta(e.costa), noMar: lerMar(e.noMar) }
  if (e.tipo === 'arquipelago') return { tipo: 'arquipelago', ilhas: lerIlhas(e.ilhas), noMar: lerMar(e.noMar) }
  if (e.tipo === 'imperio') return { tipo: 'imperio', imperio: lerImperio(e.imperio) }
  return {}
}

/** As escolhas com outro tipo de cidade. O que o mestre já tinha escolhido naquele tipo (`guardadas`) volta. */
export function comOTipo(escolhas: EscolhasDaCidade, tipo: TipoDaCidade | 'murada', guardadas: DoTipo): EscolhasDaCidade {
  const { tipo: _tipo, costa: _costa, ilhas: _ilhas, noMar: _noMar, imperio: _imperio, formato: _formato, ...semFormato } = escolhas
  // O formato segue junto para o outro tipo que também o tem; o que o mestre já tinha escolhido lá vence.
  const formato = guardadas.formatos !== undefined && Object.hasOwn(guardadas.formatos, tipo) ? guardadas.formatos[tipo] : escolhas.formato
  const resto = formato !== undefined && formatosDoTipo(tipo === 'murada' ? undefined : tipo).some((o) => o.id === formato.qual) ? { ...semFormato, formato } : semFormato
  if (tipo === 'imperio') {
    // A capital tem as casas e os telhados dela: a branca e azul e os moinhos esperam o mestre voltar a outro tipo.
    const { estilo: _estilo, moinhos: _moinhos, ...semVeste } = resto
    return { ...semVeste, tipo, imperio: guardadas.imperio ?? FABRICA_DO_IMPERIO }
  }
  // A costeira branca nasce sem muro nenhum, e isso é dela: a murada volta com o de antes.
  const veste = escolhas.tipo !== 'imperio' ? {} : { ...(guardadas.estilo === undefined ? {} : { estilo: guardadas.estilo }), ...(guardadas.moinhos === undefined ? {} : { moinhos: guardadas.moinhos }) }
  const comuns = { ...resto, ...veste, muralhas: guardadas.muralhas?.[tipo] ?? guardadas.muralhas?.murada ?? escolhas.muralhas }
  const noMar = guardadas.noMar ?? MAR_DE_FABRICA
  if (tipo === 'costeira') return { ...comuns, tipo, costa: guardadas.costa ?? COSTA_DE_FABRICA, noMar }
  return tipo === 'arquipelago' ? { ...comuns, tipo, ilhas: guardadas.ilhas ?? ILHAS_DE_FABRICA, noMar } : comuns
}

export const quantasIlhas = (ilhas: EscolhasDasIlhas, cheia: boolean): number => ilhas.quantas ?? (cheia ? ILHAS_DA_CHEIA : QUANTAS_ILHAS.padrao)
export const marEntreElas = (ilhas: EscolhasDasIlhas, cheia: boolean): number => ilhas.distancia ?? (cheia ? MAR_DA_CHEIA : MAR_ENTRE_ELAS.padrao)
