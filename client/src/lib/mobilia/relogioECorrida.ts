/**
 * O RELÓGIO e a CORRIDA na ficha do objeto (31/12/2026): que peça tem cada um, e a leitura tolerante deles. O valor torto some e a peça volta ao de
 * fábrica; a largada e o trecho que vai à página da jogadora nunca vêm do arquivo.
 */
import { CORRIDA_DE_FABRICA, corridaDoObjeto, corridaNaTela } from '../../regras/corrida/corrida'
import { faseDoId } from '../../regras/luz/compasso'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import { TETO_DE_ANIMAIS, type CorridaDeAnimais, type CorridaNaTela } from '../../types/mapa/corrida'
import { isRecord } from '../fio/validar'

export const ehRelogioDaCena = (tipo: TipoMobilia | undefined): boolean => tipo === 'torreDoRelogio'
export const ehPistaDeCorrida = (tipo: TipoMobilia | undefined): boolean => tipo === 'corridaDeAnimais'

const HORAS_DO_DIA = 24
const finito = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function lerRelogio(tipo: TipoMobilia | undefined, valor: unknown): Prop['relogio'] {
  if (!ehRelogioDaCena(tipo) || !isRecord(valor) || !finito(valor.hora)) return undefined
  return { hora: ((valor.hora % HORAS_DO_DIA) + HORAS_DO_DIA) % HORAS_DO_DIA }
}

export function lerCorrida(tipo: TipoMobilia | undefined, valor: unknown): CorridaDeAnimais | undefined {
  if (!ehPistaDeCorrida(tipo) || !isRecord(valor)) return undefined
  const { animais, voltas, segundos, vencedor, semente } = valor
  if (!finito(animais) || !finito(voltas) || !finito(segundos) || !finito(semente)) return undefined
  return corridaDoObjeto({ animais, voltas, segundos, semente, ...(finito(vencedor) ? { vencedor } : {}) })
}

const SEMENTES = 1_000_000

/** A próxima corrida desta pista. A que o mestre pôs e ainda não ajustou sorteia pelo id dela: duas pistas novas não correm iguais. */
export const corridaDaPista = ({ id, corrida }: Pick<Prop, 'id' | 'corrida'>): CorridaDeAnimais =>
  corridaDoObjeto(corrida ?? { ...CORRIDA_DE_FABRICA, semente: Math.floor(faseDoId(id) * SEMENTES) })

/** O objeto como o disco o deixa abrir. Sem nenhum dos campos: o mesmo objeto. */
export function comRelogioECorridaLidos(prop: Prop): Prop {
  if (!('relogio' in prop) && !('corrida' in prop) && !('largada' in prop) && !('corridaNaTela' in prop)) return prop
  const { relogio, corrida, largada: _largada, corridaNaTela: _naTela, ...resto } = prop
  const [lido, corre] = [lerRelogio(prop.mobilia, relogio), lerCorrida(prop.mobilia, corrida)]
  return { ...resto, ...(lido === undefined ? {} : { relogio: lido }), ...(corre === undefined ? {} : { corrida: corre }) }
}

/** O mapa como vai ao arquivo: a largada só existe com o app aberto, e no disco os animais estão no box. Nenhuma corrida andando: o mesmo mapa. */
export function semLargadas(map: MapData): MapData {
  if (!map.props.some((p) => p.largada !== undefined)) return map
  return {
    ...map,
    props: map.props.map((p) => {
      if (p.largada === undefined) return p
      const { largada: _largada, ...resto } = p
      return resto
    }),
  }
}

/** O que a ficha da pista muda. `vencedor: null` = volta ao sorteio. */
export type MudancaDaCorrida = Partial<Omit<CorridaDeAnimais, 'vencedor'>> & { readonly vencedor?: number | null }

/** O pedido da ficha aplicado: o que voltou ao de fábrica tira o campo, e a peça de outro tipo não muda. */
export function comRelogioECorridaMudados(prop: Prop, { relogio, corrida }: { readonly relogio?: { readonly hora: number } | null; readonly corrida?: MudancaDaCorrida }): Prop {
  let feito = prop
  if (relogio !== undefined && ehRelogioDaCena(prop.mobilia)) {
    const { relogio: _antes, ...resto } = feito
    const lido = lerRelogio(prop.mobilia, relogio)
    feito = lido === undefined ? resto : { ...resto, relogio: lido }
  }
  if (corrida !== undefined && ehPistaDeCorrida(prop.mobilia)) {
    const { vencedor, ...muda } = corrida
    const { vencedor: deAntes, ...antes } = corridaDaPista(prop)
    const ganha = vencedor === undefined ? deAntes : (vencedor ?? undefined)
    feito = { ...feito, corrida: corridaDoObjeto({ ...antes, ...muda, ...(ganha === undefined ? {} : { vencedor: ganha }) }) }
  }
  return feito
}

/** O que a página da jogadora recebe da corrida: onde cada animal está nos próximos segundos; sem largada, só quantos esperam no box. */
export function corridaParaJogador(prop: Pick<Prop, 'mobilia' | 'corrida' | 'largada'>): CorridaNaTela | undefined {
  if (!ehPistaDeCorrida(prop.mobilia)) return undefined
  if (prop.largada !== undefined) return corridaNaTela(prop.largada)
  const { animais } = corridaDoObjeto(prop.corrida)
  return animais === TETO_DE_ANIMAIS ? undefined : { n: 0, andadoMs: 0, animais, nos: Array.from({ length: animais }, () => [0]) }
}
