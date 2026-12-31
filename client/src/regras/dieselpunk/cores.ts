/** A COR NA INDÚSTRIA: a mesma escolha do lugar pronto vira a tinta da faixa das paredes e a das máquinas pintadas. Pura. */
import { LUGARES_DE_MATERIAL, MATERIAIS, type IdDoMaterial } from '../../texturas/meioTermo/materiais'
import type { Prop, TipoMobilia } from '../../types/map'
import type { CorDoLugar } from '../../types/mapa/lugares'

export const TINTAS_DA_INDUSTRIA: Readonly<Record<CorDoLugar, { readonly nome: string; readonly tinta: IdDoMaterial }>> = {
  vinho: { nome: 'Vermelho de aviso', tinta: 'vinho' },
  azul: { nome: 'Azul esmaltado', tinta: 'azul' },
  verde: { nome: 'Verde de máquina', tinta: 'musgo' },
  ocre: { nome: 'Amarelo de aviso', tinta: 'ocre' },
  roxo: { nome: 'Ardósia', tinta: 'ardosia' },
  cinza: { nome: 'Cinza de chumbo', tinta: 'cinza' },
}

export const corDaTinta = (cor: CorDoLugar): string => MATERIAIS[TINTAS_DA_INDUSTRIA[cor].tinta].hex

/** Só as máquinas do lugar: o caminhão e o tanque de guerra são de quem passa, e ficam na cor deles. */
const DA_CASA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['prensaHidraulica', 'ponteRolante', 'sirene', 'bombaDeGasolina', 'turbogerador', 'motorADiesel'])
/** Onde o mapa guarda a primeira e a segunda cor de um objeto. */
const CAMPOS = ['mobiliaCor', 'mobiliaCorDaLinha'] as const // as const: os nomes dos campos são os do `Prop`

/** A fachada: o fundo do letreiro leva a tinta, e o nome, o tom claro dela. */
const NA_FACHADA: TipoMobilia = 'letreiroDeco'

export function tingirMaquina(tipo: TipoMobilia, cor: CorDoLugar): Pick<Prop, 'mobiliaCor' | 'mobiliaCorDaLinha'> {
  const pintado = tipo === NA_FACHADA ? 'corpo' : DA_CASA.has(tipo) ? 'pintura' : undefined
  const campo = pintado === undefined ? undefined : CAMPOS[(LUGARES_DE_MATERIAL[tipo] ?? []).findIndex(({ id }) => id === pintado)]
  return campo === undefined ? {} : { [campo]: corDaTinta(cor) }
}
