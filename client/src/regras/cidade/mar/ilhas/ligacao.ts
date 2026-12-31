/**
 * COMO SE VAI DE UMA ILHA À OUTRA (P46): por ponte, por algumas, ou só de barco. A escolha geral troca a travessia de cada rua e
 * nenhuma casa em terra sai por isso. A rua guarda em `deAntes` a que tinha, e "Algumas pontes" a devolve. Pura.
 */
import type { LigacaoDasIlhas, ObraDaRua, TipoDaObra, TravessiaDaRua } from '../../../../types/mapa/cidadeDoMar'
import { travessiasDa } from '../travessias'

const PONTES: readonly TipoDaObra[] = ['madeira', 'pedra', 'casas', 'torres']
/** No modo de pontes, a mais curta que isto (e estreita) é de madeira; a mais comprida, de pedra. */
const CURTA_PARA_MADEIRA = 14
const LARGA_PARA_MADEIRA = 3

/** Uma rua que cruza a água de margem a margem. */
export interface Travessia<T> {
  readonly rua: T
  readonly largura: number
  readonly obra: ObraDaRua
  readonly tipos: readonly TipoDaObra[]
  /** A maior distância de água dela, na medida dos trechos. */
  readonly comprida: number
}

export function travessiaDaRua<T>(rua: T, largura: number, obra: ObraDaRua | undefined): Travessia<T>[] {
  const daRua = travessiasDa(obra)
  return obra === undefined || daRua.length === 0 ? [] : [{ rua, largura, obra, tipos: daRua.map(([tipo]) => tipo), comprida: Math.max(...daRua.map(([, de, ate]) => ate - de)) }]
}

const temPonte = ({ tipos }: Pick<Travessia<unknown>, 'tipos'>): boolean => tipos.every((t) => PONTES.includes(t))

/** `null` = nada cruza a água. */
export function qualLigacao(todas: readonly Pick<Travessia<unknown>, 'tipos'>[]): LigacaoDasIlhas | null {
  const tipos = todas.flatMap((l) => l.tipos)
  if (tipos.length === 0) return null
  const [ponte, barco] = [tipos.some((t) => PONTES.includes(t)), tipos.some((t) => !PONTES.includes(t))]
  return ponte && barco ? 'algumas' : ponte ? 'pontes' : 'barco'
}

export interface TrocaDaTravessia<T> {
  readonly rua: T
  /** `undefined` = a que a rua escolhe sozinha. */
  readonly travessia: TravessiaDaRua | undefined
  readonly deAntes: ObraDaRua['deAntes']
}

const NADA_CRUZA = 'Nenhuma rua cruza a água ainda. Puxe uma rua de uma ilha até outra.'
const SO_UMA = 'Só há uma ligação neste mapa. Clique nela para escolher entre ponte e barco.'
export const DITOS_DA_LIGACAO: Readonly<Record<LigacaoDasIlhas, string>> = {
  pontes: 'Toda ilha ligada por ponte. Clique numa ponte para trocar só aquela.',
  algumas: 'As travessias longas ficaram de barco. Clique numa delas para trocar só aquela.',
  barco: 'Só dá para ir de barco: as ruas acabam no píer. Clique numa travessia para trocar só aquela.',
}

const escolhidaDe = (obra: ObraDaRua): NonNullable<ObraDaRua['deAntes']> => obra.deAntes ?? obra.travessia ?? 'auto'
const semAuto = (t: NonNullable<ObraDaRua['deAntes']>): TravessiaDaRua | undefined => (t === 'auto' ? undefined : t)

/** O que mudar em cada rua para a cidade ficar com esta ligação, ou o recado de por que não dá. `grade` = a medida dos trechos. */
export function trocarALigacao<T>(todas: readonly Travessia<T>[], qual: LigacaoDasIlhas, grade: number): readonly TrocaDaTravessia<T>[] | string {
  if (todas.length === 0) return NADA_CRUZA
  if (qualLigacao(todas) === qual) return []
  const trocar = (l: Travessia<T>, travessia: TravessiaDaRua): TrocaDaTravessia<T> => {
    const era = escolhidaDe(l.obra)
    return { rua: l.rua, travessia, deAntes: era === travessia ? undefined : era }
  }
  const daPonte = (l: Travessia<T>): TravessiaDaRua => {
    const { deAntes } = l.obra
    if (deAntes === 'madeira' || deAntes === 'pedra' || deAntes === 'casas' || deAntes === 'torres') return deAntes
    return l.comprida <= CURTA_PARA_MADEIRA * grade && l.largura <= LARGA_PARA_MADEIRA ? 'madeira' : 'pedra'
  }
  if (qual === 'barco') return todas.map((l) => trocar(l, 'barco'))
  if (qual === 'pontes') return todas.filter((l) => !temPonte(l)).map((l) => trocar(l, daPonte(l)))
  const mudadas = todas.filter((l) => l.obra.deAntes !== undefined)
  if (mudadas.length > 0) return mudadas.map((l) => ({ rua: l.rua, travessia: semAuto(escolhidaDe(l.obra)), deAntes: undefined }))
  return metadeDeBarco(todas, trocar, daPonte)
}

/** Metade das ligações, as mais compridas, fica de barco; com uma só não há o que misturar. */
function metadeDeBarco<T>(todas: readonly Travessia<T>[], trocar: (l: Travessia<T>, travessia: TravessiaDaRua) => TrocaDaTravessia<T>, daPonte: (l: Travessia<T>) => TravessiaDaRua): readonly TrocaDaTravessia<T>[] | string {
  if (todas.length < 2) return SO_UMA
  return [...todas].sort((a, b) => b.comprida - a.comprida).flatMap((l, k) => {
    const deBarco = k < Math.floor(todas.length / 2)
    if (deBarco && temPonte(l)) return [trocar(l, 'barco')]
    return !deBarco && !temPonte(l) ? [trocar(l, daPonte(l))] : []
  })
}
