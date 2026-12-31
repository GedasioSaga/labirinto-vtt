/** A COR NO FROSTPUNK: a mesma escolha do lugar pronto pinta a faixa das paredes (`dieselpunk/cores.ts`), a faixa do silo e a lataria do trenó. Pura. */
import { LUGARES_DE_MATERIAL } from '../../texturas/meioTermo/materiais'
import type { Prop, TipoMobilia } from '../../types/map'
import type { CorDoLugar } from '../../types/mapa/lugares'
import { corDaTinta } from '../dieselpunk/cores'

/** A parte pintada de cada máquina da casa. O resto fica na cor de fábrica. */
const PARTE_PINTADA: Readonly<Partial<Record<TipoMobilia, string>>> = { siloComFaixa: 'faixa', trenoAVapor: 'pintura' }
/** Onde o mapa guarda a primeira e a segunda cor de um objeto. */
const CAMPOS = ['mobiliaCor', 'mobiliaCorDaLinha'] as const // as const: os nomes dos campos são os do `Prop`

export function tingirDoFrio(tipo: TipoMobilia, cor: CorDoLugar): Pick<Prop, 'mobiliaCor' | 'mobiliaCorDaLinha'> {
  const parte = PARTE_PINTADA[tipo]
  const campo = parte === undefined ? undefined : CAMPOS[(LUGARES_DE_MATERIAL[tipo] ?? []).findIndex(({ id }) => id === parte)]
  return campo === undefined ? {} : { [campo]: corDaTinta(cor) }
}
