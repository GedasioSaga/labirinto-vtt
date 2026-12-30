import type { MapData } from '../../types/map'
import { temRumoLivre } from '../../regras/paradaDoTiro'
import { atingidos, canhaoDaPeca, canhaoLigado, DANO_DO_CANHAO, mirar, soltarTiro, type CanhaoResolvido } from '../../regras/canhao'
import { comCanhoesDeBordo } from '../../regras/veiculo/canhoesDeBordo'
import type { PedidoDeAcao } from '../batalha/combate'

/**
 * O CANHÃO NA LUTA DE TESTE (25/12/2026): o canhão ligado na cena aberta entra no "Comparar e balancear". O do grupo é dos
 * Aliados e o inimigo é dos Inimigos; de cada lado, o que mais tira. Um canhão, uma pessoa: um tiro por rodada em cada lado,
 * na vez de quem ganha mais atirando do que golpeando, e o tiro gasta a Simples (`BatalhaState.tiroDeCanhao`), como na mesa.
 * O canhão com parede na frente em todo rumo que ele alcança não entra (`temRumoLivre`). Os de bordo do dirigível de guerra contam (30/12/2026).
 */
export interface CanhoesDaLuta {
  /** O dano de um tiro dos Aliados. Ausente = sem canhão deste lado. */
  readonly a?: number
  readonly b?: number
}

/** O teto do que o pedido pode dizer: a bala mais forte da ficha, com todas as balas do órgão no alvo. */
export const DANO_DO_TIRO_MAX = DANO_DO_CANHAO.max * 9
const FIRME = 1
const SORTE_NO_MEIO = () => 0.5

/** Quanto um tiro tira de um alvo no meio do alcance, com a mira firme: as balas que pegam nele, pela conta da mesa. */
export function danoDeUmTiro(canhao: CanhaoResolvido, grid = 50): number {
  const origem = { x: 0, y: 0 }
  const alvo = { id: 'alvo', x: ((canhao.min + canhao.max) / 2) * grid, y: 0 }
  const { quedas } = soltarTiro(canhao, origem, mirar(canhao, origem, 0, alvo, grid), FIRME, SORTE_NO_MEIO, grid)
  return atingidos(canhao, origem, quedas, [alvo], grid)[0]?.dano ?? 0
}

export function canhoesDaCena(map: MapData): CanhoesDaLuta {
  const maior = (lado: 'grupo' | 'inimigo'): number => Math.max(0, ...comCanhoesDeBordo(map).props.flatMap((p) => (canhaoLigado(p) && p.canhao.lado === lado && temRumoLivre(map, p) ? [danoDeUmTiro(canhaoDaPeca(p))] : [])))
  const a = maior('grupo')
  const b = maior('inimigo')
  return { ...(a > 0 ? { a } : {}), ...(b > 0 ? { b } : {}) }
}

/** O valor que veio no pedido ao worker, relido: torto ou fora da faixa = sem canhão daquele lado. */
export function canhoesDoFio(valor: unknown): CanhoesDaLuta {
  if (typeof valor !== 'object' || valor === null) return {}
  const doLado = (lado: 'a' | 'b'): CanhoesDaLuta => {
    const dano: unknown = Object.entries(valor).find(([chave]) => chave === lado)?.[1]
    return typeof dano === 'number' && Number.isInteger(dano) && dano > 0 && dano <= DANO_DO_TIRO_MAX ? { [lado]: dano } : {}
  }
  return { ...doLado('a'), ...doLado('b') }
}

/** O melhor golpe da vez: em quem e quanto. `null` = nenhum golpe com dano (o robô anda, cura ou concentra). */
function golpeDaVez(golpes: readonly PedidoDeAcao[]): { alvo: string; dano: number } | null {
  for (const golpe of golpes) {
    if (!('alvos' in golpe)) continue
    const dano = golpe.alvos.reduce((soma, alvo) => soma + (alvo.dano ?? 0), 0)
    if (dano > 0 && golpe.alvos[0] !== undefined) return { alvo: golpe.alvos[0].tokenId, dano }
  }
  return null
}

/**
 * Em quem o robô atira nesta vez, ou `null`. O canhão entra no lugar do golpe que tira menos que ele; a cura e o apoio que
 * o robô já escolheu ficam (o canhão não passa na frente de quem está caindo). Sem nada a fazer, ele atira em `maisFerido`.
 */
export function alvoDoCanhao(golpes: readonly PedidoDeAcao[], dano: number, maisFerido: string | null): string | null {
  const golpe = golpeDaVez(golpes)
  if (golpe !== null) return dano > golpe.dano ? golpe.alvo : null
  return golpes.every((pedido) => pedido.tipo === 'concentrar') ? maisFerido : null
}
