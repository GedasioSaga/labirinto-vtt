import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { Epoca, PadraoDaZona } from '../../../../types/mapa/epoca'
import type { CadeirasDaMesa, CandidatoDaPeca, EpocaDoModelo, OndeFica, PapelDaPeca, PecaDoModelo } from '../../modelos'

/*
 * O AJUDANTE DAS VARIANTES: uma peça por linha. As variantes da pesquisa são 69; escritas por extenso, como os
 * modelos de base, passariam de 2 mil linhas. Só monta o mesmo `PecaDoModelo` de sempre.
 */

/** Quantas: mínimo, máximo e, opcional, mais uma a cada tantas casas. Sem o terceiro e com máximo maior: a cada 6 casas. */
export type Quantas = readonly [number, number, number?]

/** Mais uma a cada tantas casas, quando a pesquisa diz só "0-1" ou "1-2": aparece em qualquer sala de 6 casas ou mais. */
const POR_CASAS_PADRAO = 6

export interface ExtrasDaPeca {
  readonly obrigatoria?: boolean
  readonly padroes?: readonly PadraoDaZona[]
  readonly cadeiras?: CadeirasDaMesa
  readonly ordem?: boolean
  /** `false`: a peça é a única da sala, mesmo na sala grande (a cama do casal, a mesa do detetive). `salaGrande.ts`. */
  readonly repetivel?: boolean
  /** As camas lado a lado na mesma parede (o Dormitório, o Alojamento). `PecaDoModelo.emFila`. */
  readonly emFila?: boolean
  /** Nada entra na frente da peça de parede. `PecaDoModelo.frenteLivre`. */
  readonly frenteLivre?: true
}

/** Uma peça: id, papel, onde, quantas, candidatos e, opcional, obrigatória, padrões, cadeiras, ordem, repetível, em fila e frente livre. */
export function peca(id: string, papel: PapelDaPeca, onde: OndeFica, q: Quantas, candidatos: readonly CandidatoDaPeca[], extras: ExtrasDaPeca = {}): PecaDoModelo {
  const [min, max, porCasas] = q
  const quantas = porCasas !== undefined ? { min, max, porCasas } : max > min ? { min, max, porCasas: POR_CASAS_PADRAO } : { min, max }
  return {
    id,
    papel,
    onde,
    quantas,
    obrigatoria: extras.obrigatoria ?? false,
    candidatos,
    ...(extras.padroes ? { padroes: extras.padroes } : {}),
    ...(extras.cadeiras ? { cadeiras: extras.cadeiras } : {}),
    ...(extras.ordem ? { ordem: true } : {}),
    ...(extras.repetivel !== undefined ? { repetivel: extras.repetivel } : {}),
    ...(extras.emFila === true ? { emFila: true } : {}),
    ...(extras.frenteLivre === true ? { frenteLivre: true as const } : {}),
  }
}

/** Um candidato: o tipo, a época (ausente = ambas) e os padrões (ausente = os três). */
export function c(tipo: TipoMobilia, epoca?: EpocaDoModelo, padroes?: readonly PadraoDaZona[]): CandidatoDaPeca {
  return { tipo, ...(epoca !== undefined ? { epoca } : {}), ...(padroes !== undefined ? { padroes } : {}) }
}

/** As cadeiras da mesa. */
export function cadeiras(candidatos: readonly CandidatoDaPeca[], min: number, max: number): CadeirasDaMesa {
  return { candidatos, min, max }
}

export const OBRIG: ExtrasDaPeca = { obrigatoria: true }
/**
 * A peça obrigatória e única: a sala grande não a repete (volta 2 do conselho, 18/12/2026: o Casal com lareira de 8x8
 * saía com 2 camas de casal, e a Câmara do nobre de 10x10 com 2 camas de dossel).
 */
export const OBRIG_UNICA: ExtrasDaPeca = { obrigatoria: true, repetivel: false }
/** As camas obrigatórias em fila, lado a lado na mesma parede: o Dormitório, o Alojamento, a cela coletiva. */
export const OBRIG_EM_FILA: ExtrasDaPeca = { obrigatoria: true, emFila: true }
export const EM_FILA: ExtrasDaPeca = { emFila: true }
export const MEDIEVAL: Epoca = 'medieval'
export const MODERNO: Epoca = 'moderno'
export const RICO: readonly PadraoDaZona[] = ['rico']
export const MEDIO: readonly PadraoDaZona[] = ['medio']
export const POBRE: readonly PadraoDaZona[] = ['pobre']
export const RICO_E_MEDIO: readonly PadraoDaZona[] = ['rico', 'medio']
export const MEDIO_E_POBRE: readonly PadraoDaZona[] = ['medio', 'pobre']

/** Os "onde" mais usados. */
export const PAREDE: OndeFica = { em: 'parede' }
export const PAREDE_LONGE: OndeFica = { em: 'parede', porta: 'longe' }
export const PAREDE_PERTO: OndeFica = { em: 'parede', porta: 'perto' }
export const CANTO: OndeFica = { em: 'canto' }
export const CANTO_LONGE: OndeFica = { em: 'canto', porta: 'longe' }
export const CANTO_PERTO: OndeFica = { em: 'canto', porta: 'perto' }
export const MEIO: OndeFica = { em: 'meio' }
export const FILEIRA: OndeFica = { em: 'fileira' }
export const junto = (de: string, lado?: 'norte' | 'sul' | 'leste' | 'oeste'): OndeFica => (lado === undefined ? { em: 'junto', de } : { em: 'junto', de, lado })
export const cadaLado = (de: string): OndeFica => ({ em: 'junto', de, cadaLado: true })
/** Atrás da outra (o lado norte, o de quem atende no balcão) e, sem lugar ali, ao lado dela: o lojista. */
export const atrasSenaoAoLado = (de: string): OndeFica => ({ em: 'junto', de, lado: 'norte', senaoAoLado: true })
export const defronte = (de: string, folga?: number): OndeFica => (folga === undefined ? { em: 'defronte', de } : { em: 'defronte', de, folga })
/** Embaixo da outra (P4, 18/12/2026): o tapete sob a cama ou o sofá. `cobre` (0 a 1): quanto dele fica embaixo dela. */
export const sob = (de: string, cobre?: number): OndeFica => (cobre === undefined ? { em: 'sob', de } : { em: 'sob', de, cobre })
/** Em linha com a outra (P4, 18/12/2026): a bancada colada ao fogão ou à bancada de antes, na parede, ou em L no canto. */
export const emLinha = (de: string): OndeFica => ({ em: 'junto', de, emLinha: true })
export const oposta = (a: string, porta?: 'longe' | 'perto'): OndeFica => (porta === undefined ? { em: 'parede', oposta: a } : { em: 'parede', oposta: a, porta })
