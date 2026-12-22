/**
 * A SEGUNDA BARRA DA FICHA (22/12/2026, item 34; `FichasNaCena.segundaBarra`): a energia, a sanidade ou outro recurso do
 * sistema, embaixo da vida. Pura. Quem conta as barras é a frente F2 (hoje: nenhuma). A leitura do fio e a regra de quem
 * vê já valem: é a mesma da vida (`barraVistaPeloJogador`), e só a proporção vai.
 */
import type { MapData, TokenHealth } from '../types/map'
import type { SegundaBarraDaCena, SegundaBarraNaTela } from '../types/mapa/visualDasFichas'
import { ehNumeroFinito, isRecord } from './fio/validar'
import type { Personagem } from './personagem'
import type { RecursoDoSistema, SistemaDeRpg, TomDoRecurso } from './sistemaDeRpg'
import { ESCALA_DO_JOGADOR, type BarraParaJogador, type BarrasParaJogador, type VidaDaFicha } from './vidaDaFicha'

const TONS: readonly TomDoRecurso[] = ['vida', 'energia', 'neutro']
const NENHUMA: ReadonlyMap<string, { vida: VidaDaFicha; tom: TomDoRecurso }> = new Map()

/** O recurso que a barra lê; `null` = a cena não tem, ou o sistema não tem. */
export function recursoDaSegundaBarra(_sistema: SistemaDeRpg | null, _config: SegundaBarraDaCena | undefined): RecursoDoSistema | null {
  return null
}

/** A segunda barra de cada ficha, nos pontos. Só o mestre lê. */
export function segundasDaCena(
  _map: Pick<MapData, 'tokens' | 'visualDasFichas'>,
  _personagens: readonly Personagem[],
  _sistema: SistemaDeRpg | null,
): ReadonlyMap<string, { vida: VidaDaFicha; tom: TomDoRecurso }> {
  return NENHUMA
}

/** As barras do recorte com a segunda junto. A só do mestre (`soMestre`) nunca entra aqui. */
export function comSegundaBarra(
  barras: BarrasParaJogador,
  _map: Pick<MapData, 'tokens' | 'visualDasFichas'>,
  _personagens: readonly Personagem[],
  _sistema: SistemaDeRpg | null,
): BarrasParaJogador {
  return barras
}

/** A segunda barra que este jogador vê no token: onde ele já vê a vida, e em mais nenhum lugar. */
export function segundaVistaPeloJogador(barra: BarraParaJogador | undefined, controla: boolean): SegundaBarraNaTela | undefined {
  if (barra?.segunda === undefined || (!barra.deJogador && !controla)) return undefined
  return { proporcao: { ...barra.segunda.proporcao }, tom: barra.segunda.tom }
}

function lerProporcao(valor: unknown): TokenHealth | null {
  if (!isRecord(valor) || !ehNumeroFinito(valor.current) || valor.max !== ESCALA_DO_JOGADOR) return null
  if (valor.current < 0 || valor.current > ESCALA_DO_JOGADOR) return null
  return { current: valor.current, max: ESCALA_DO_JOGADOR, shownToPlayers: true }
}

/** A que chega pela rede; torta = `null` (a ficha fica só com a vida). */
export function lerSegundaBarraNaTela(valor: unknown): SegundaBarraNaTela | null {
  if (!isRecord(valor)) return null
  const proporcao = lerProporcao(valor.proporcao)
  const tom = TONS.find((candidato) => candidato === valor.tom)
  return proporcao === null || tom === undefined ? null : { proporcao, tom }
}
