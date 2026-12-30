/**
 * O CATÁLOGO DAS FORMAS: que materiais cada uma aceita, quais opções valem nela, e se ela cabe na sala. Puro: o painel, o
 * pintor e o Sortear leem daqui.
 *
 * A forma que não cabe é trocada só no desenho, pela parecida mais próxima, e a escolha fica guardada: aumentou a sala, a
 * forma pedida aparece.
 */
import { jaEAForma, MODELOS_DO_TETO, type ModeloDoTeto } from '../../lib/telhado/paletas'
import type { FormaDoTelhado, TelhadoDaSala } from '../../types/mapa/telhados'
import { comprimentoDe, larguraDe, type PlantaDoTelhado } from './planta'

const INCLINADAS: readonly ModeloDoTeto[] = ['telhas', 'madeira', 'palha', 'ardosia', 'metal', 'tabuinhas']
const SEM_PALHA: readonly ModeloDoTeto[] = ['telhas', 'madeira', 'ardosia', 'metal', 'tabuinhas']
/** No piso, a telha é ladrilho, a madeira é deck e a ardósia é lajota. */
const DE_PISO: readonly ModeloDoTeto[] = ['telhas', 'madeira', 'ardosia', 'metal']

/** Os materiais de cada forma; o primeiro é o que entra quando o de agora não serve. */
export const MATERIAIS_DA_FORMA: Readonly<Record<FormaDoTelhado, readonly ModeloDoTeto[]>> = {
  quatroAguas: INCLINADAS,
  duasAguas: INCLINADAS,
  umaAgua: INCLINADAS,
  mansarda: SEM_PALHA,
  celeiro: INCLINADAS,
  duploM: INCLINADAS,
  borboleta: SEM_PALHA,
  dentesDeSerra: ['metal', 'telhas', 'ardosia', 'madeira'],
  terraco: DE_PISO,
  berco: ['metal', 'madeira', 'tabuinhas', 'ardosia'],
  piramide: INCLINADAS,
  cone: INCLINADAS,
  pagode: SEM_PALHA,
  cruzado: INCLINADAS,
  octogonal: INCLINADAS,
  jardim: DE_PISO,
}

/** O que o painel oferece com esta forma: os que ela aceita, na ordem de sempre, e a cúpula e a lona, que trocam a forma toda. */
const NO_PAINEL = Object.fromEntries(Object.entries(MATERIAIS_DA_FORMA).map(([forma, aceitos]) => [forma, MODELOS_DO_TETO.filter((m) => jaEAForma(m) || aceitos.includes(m))]))
export const modelosDaForma = (forma: FormaDoTelhado): readonly ModeloDoTeto[] => NO_PAINEL[forma] ?? MODELOS_DO_TETO

/** O material de verdade: o pedido, se a forma o aceita; senão, o primeiro dela. A cúpula e a lona não são forma nenhuma e passam reto. */
export function materialDaForma(forma: FormaDoTelhado, modelo: ModeloDoTeto): ModeloDoTeto {
  const aceitos = MATERIAIS_DA_FORMA[forma]
  return aceitos.includes(modelo) ? modelo : aceitos[0]
}

export const ehLaje = (forma: FormaDoTelhado): boolean => forma === 'terraco' || forma === 'jardim'
/** A cumeeira pode trocar de lado: só onde há uma cumeeira e a sala não decide por ela. */
export const temLadoDaCumeeira = (forma: FormaDoTelhado, planta: PlantaDoTelhado | null): boolean =>
  planta?.tipo !== 'asas' && ['duasAguas', 'celeiro', 'duploM', 'borboleta', 'berco', 'dentesDeSerra'].includes(forma)
/** A linha do alto existe e aceita as contas da cumeeira enfeitada. */
export const temCumeeira = (forma: FormaDoTelhado): boolean => !ehLaje(forma) && !['umaAgua', 'borboleta', 'dentesDeSerra', 'berco', 'cone'].includes(forma)
export const temDescida = (forma: FormaDoTelhado): boolean => forma === 'umaAgua' || forma === 'dentesDeSerra'

/**
 * O telhado que se PINTA igual ao de fábrica, mesmo com o campo presente: a fumaça e a janela apagada vão por cima da pintura,
 * e as outras daqui só valem noutra forma, ou com a chaminé ligada. Ligar a fumaça não pode trocar o telhado do vizinho por
 * outro. `chamine` = a chaminé é desenhada.
 */
export function pintaComoODeFabrica(telhado: TelhadoDaSala, chamine: boolean): boolean {
  const { forma, quantasChamines, fumaca: _fumaca, lucarnasApagadas: _apagadas, descida: _descida, atravessada: _atravessada, semNoTerraco: _semNo, ...pintado } = telhado
  return (forma ?? 'quatroAguas') === 'quatroAguas' && !(chamine && quantasChamines !== undefined) && Object.keys(pintado).length === 0
}

/** Por que outra forma entrou no lugar da pedida. */
export type MotivoDaTroca = 'salaRedonda' | 'soEmSalaRedonda' | 'salaRecortada' | 'poucosLados' | 'salaCurta' | 'salaEstreita'

export interface FormaQueCabe {
  readonly forma: FormaDoTelhado
  /** Ausente = a pedida coube. */
  readonly motivo?: MotivoDaTroca
}

/** Casas que a sala precisa ter para o desenho se ler. */
const CASAS_NO_MINIMO = 3
const FORMAS_QUE_VIRAM_CONE: readonly FormaDoTelhado[] = ['duasAguas', 'celeiro', 'duploM', 'berco', 'cruzado', 'octogonal']

/** A forma que entra nesta sala, e o motivo quando não é a pedida. `grade` = px do mapa por casa. */
export function formaQueCabe(forma: FormaDoTelhado, planta: PlantaDoTelhado, grade: number): FormaQueCabe {
  const minimo = CASAS_NO_MINIMO * grade - 0.5
  if (planta.tipo === 'redonda') {
    if (FORMAS_QUE_VIRAM_CONE.includes(forma)) return { forma: 'cone', motivo: 'salaRedonda' }
    if (forma === 'borboleta') return { forma: 'umaAgua', motivo: 'salaRedonda' }
  } else if (forma === 'cone') return planta.convexa ? { forma: 'piramide', motivo: 'soEmSalaRedonda' } : { forma: 'quatroAguas', motivo: 'salaRecortada' }
  if ((forma === 'piramide' || forma === 'octogonal') && !planta.convexa) return { forma: 'quatroAguas', motivo: 'salaRecortada' }
  if (forma === 'octogonal' && planta.tipo === 'livre' && planta.lados !== 8) return { forma: 'piramide', motivo: 'poucosLados' }
  if (forma === 'dentesDeSerra' && comprimentoDe(planta.caixa) < minimo) return { forma: 'umaAgua', motivo: 'salaCurta' }
  if (forma === 'duploM' && larguraDe(planta.asas[0]) < minimo) return { forma: 'duasAguas', motivo: 'salaEstreita' }
  if (forma === 'pagode' && larguraDe(planta.asas[0]) < minimo) return { forma: 'quatroAguas', motivo: 'salaEstreita' }
  return { forma }
}
