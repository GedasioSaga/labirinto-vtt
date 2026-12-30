/**
 * AS ESCOLHAS DO DIRIGÍVEL (29/12/2026): quantos gomos tem o balão, quantas hélices, a escada de corda e o emblema. Moram juntas num
 * campo só do objeto (`Prop.mobiliaForma`, o texto `voo:<gomos>:<hélices>:<escada>:<emblema>`), pela mesma porta das outras formas:
 * o que é de fábrica não é gravado, e o texto torto some na leitura e na travessia. Pura.
 */
import type { Prop, TipoMobilia } from '../../types/map'

/** Os emblemas que vêm no programa, o balão liso e a imagem do mestre. */
export const EMBLEMAS_DO_DIRIGIVEL = ['rosa', 'engrenagem', 'asas', 'imagem', 'sem'] as const
export type EmblemaDoDirigivel = (typeof EMBLEMAS_DO_DIRIGIVEL)[number]
export const ROTULO_DO_EMBLEMA: Record<EmblemaDoDirigivel, string> = { rosa: 'Rosa dos ventos', engrenagem: 'Engrenagem', asas: 'Asas', imagem: 'Imagem sua', sem: 'Sem emblema' }

export interface FormaDoDirigivel {
  gomos: number
  helices: number
  escada: boolean
  emblema: EmblemaDoDirigivel
}

/** O desenho dos que voam tem estes px por casa: o lugar de cada canhão no casco sai da mesma conta na arte e na regra. */
export const PX_DO_CASCO_POR_CASA = 56
/** Do eixo do casco à casamata de cada canhão de bordo, em px do desenho. */
export const LADO_DOS_CANHOES_PX = 92
const CANHOES_DE_CADA_LADO = [-176, -108, -40, 28, 96, 160]
/** Com seis hélices, os braços delas tomam o lugar de um. */
const CANHOES_COM_SEIS_HELICES = [-150, -78, -6, 66, 138]

export const temCanhoesDeBordo = (tipo: string | undefined): boolean => tipo === 'dirigivelDeGuerra'
/** Onde fica cada canhão de um lado do casco, da popa à proa, em px do desenho a partir do meio. Peça sem canhão de bordo: nenhum. */
export const canhoesDoCasco = (tipo: string | undefined, helices: number): readonly number[] => (!temCanhoesDeBordo(tipo) ? [] : helices === 6 ? CANHOES_COM_SEIS_HELICES : CANHOES_DE_CADA_LADO)

/** O texto que o arquivo guarda. */
export type FormaGravadaDoDirigivel = `voo:${string}`

interface EscolhasDaPeca {
  /** De quantos a quantos gomos; ausente = esta peça não tem balão de gomos. */
  readonly gomos?: readonly [menos: number, mais: number]
  /** Quantas hélices ela aceita; ausente = não tem hélice. */
  readonly helices?: readonly number[]
  readonly partida: FormaDoDirigivel
}

const ESCOLHAS = {
  dirigivelDeGomos: { gomos: [5, 11], helices: [2, 4, 6], partida: { gomos: 8, helices: 2, escada: true, emblema: 'rosa' } },
  dirigivelPequeno: { gomos: [4, 8], helices: [1, 2], partida: { gomos: 6, helices: 2, escada: true, emblema: 'asas' } },
  dirigivelDeCarga: { gomos: [5, 11], helices: [2, 4, 6], partida: { gomos: 9, helices: 4, escada: true, emblema: 'engrenagem' } },
  dirigivelDeGuerra: { gomos: [5, 11], helices: [2, 4, 6], partida: { gomos: 7, helices: 4, escada: true, emblema: 'engrenagem' } },
  balaoDeCesto: { gomos: [8, 16], partida: { gomos: 12, helices: 0, escada: true, emblema: 'rosa' } },
  planadorAVapor: { helices: [1, 2], partida: { gomos: 0, helices: 1, escada: true, emblema: 'asas' } },
} as const satisfies Partial<Record<TipoMobilia, EscolhasDaPeca>>

export type TipoQueVoa = keyof typeof ESCOLHAS
export const TIPOS_QUE_VOAM = Object.keys(ESCOLHAS).filter((tipo): tipo is TipoQueVoa => tipo in ESCOLHAS)

export const ehDirigivel = (tipo: string | undefined): tipo is TipoQueVoa => tipo !== undefined && Object.hasOwn(ESCOLHAS, tipo)

/** O que o painel oferece para esta peça. */
export const escolhasDoDirigivel = (tipo: TipoQueVoa): EscolhasDaPeca => ESCOLHAS[tipo]

const gravada = ({ gomos, helices, escada, emblema }: FormaDoDirigivel): FormaGravadaDoDirigivel => `voo:${gomos}:${helices}:${escada ? 1 : 0}:${emblema}`

/** O texto do arquivo como escolhas. Cada parte que não serve volta à de fábrica. */
function ler(tipo: TipoQueVoa, valor: unknown): FormaDoDirigivel {
  const { gomos: faixa, helices: aceitas, partida }: EscolhasDaPeca = ESCOLHAS[tipo]
  if (typeof valor !== 'string' || !valor.startsWith('voo:')) return partida
  const [, gomosLidos, helicesLidas, escada, emblema] = valor.split(':')
  const gomos = Number(gomosLidos)
  const helices = Number(helicesLidas)
  return {
    gomos: faixa !== undefined && Number.isInteger(gomos) && gomos >= faixa[0] && gomos <= faixa[1] ? gomos : partida.gomos,
    helices: aceitas?.includes(helices) === true ? helices : partida.helices,
    escada: escada === '0' ? false : partida.escada,
    emblema: EMBLEMAS_DO_DIRIGIVEL.find((e) => e === emblema) ?? partida.emblema,
  }
}

/** As escolhas que valem agora. Peça que não voa: `null`. */
export const formaDoDirigivel = (prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): FormaDoDirigivel | null => (ehDirigivel(prop.mobilia) ? ler(prop.mobilia, prop.mobiliaForma) : null)

/** A forma como o arquivo a guarda; `undefined` = a de fábrica, ou a peça não voa. */
export function normalizarFormaDoDirigivel(tipo: string | undefined, valor: unknown): FormaGravadaDoDirigivel | undefined {
  if (!ehDirigivel(tipo)) return undefined
  const texto = gravada(ler(tipo, valor))
  return texto === gravada(ESCOLHAS[tipo].partida) ? undefined : texto
}

/** A forma com a mudança do painel, pronta para gravar. */
export const comMudancaNaForma = (prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>, mudanca: Partial<FormaDoDirigivel>): FormaGravadaDoDirigivel | undefined => {
  const forma = formaDoDirigivel(prop)
  return forma === null ? undefined : normalizarFormaDoDirigivel(prop.mobilia, gravada({ ...forma, ...mudanca }))
}

/** O dirigível desce uma escada de corda quando voa baixo. */
export const temEscadaDeCorda = (prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): boolean => formaDoDirigivel(prop)?.escada === true

/** A imagem do mestre está à mostra no balão. */
export const mostraImagemNoDirigivel = (prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): boolean => formaDoDirigivel(prop)?.emblema === 'imagem'

/**
 * A forma num número só, para o desenho e para a chave da imagem guardada (a `variante`, como a da pintura). 0 = a de fábrica. A escada
 * entra: ela aparece enrolada na borda da gôndola.
 */
export function varianteDoDirigivel(prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): number {
  if (normalizarFormaDoDirigivel(prop.mobilia, prop.mobiliaForma) === undefined) return 0
  const forma = formaDoDirigivel(prop)
  if (forma === null) return 0
  return 1 + forma.gomos * 1000 + forma.helices * 100 + (forma.escada ? 10 : 0) + EMBLEMAS_DO_DIRIGIVEL.indexOf(forma.emblema)
}

/** O caminho de volta, para o desenho: o tipo e a `variante` dizem as escolhas. */
export function formaDaVariante(tipo: TipoQueVoa, variante: number): FormaDoDirigivel {
  if (!(variante > 0)) return ESCOLHAS[tipo].partida
  const v = variante - 1
  return {
    gomos: Math.floor(v / 1000),
    helices: Math.floor((v % 1000) / 100),
    escada: Math.floor((v % 100) / 10) === 1,
    emblema: EMBLEMAS_DO_DIRIGIVEL[v % 10] ?? 'sem',
  }
}
