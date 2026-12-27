import { type HostScene, type HostWorld, allScenes, noLadoDeChegada } from './mundoDaSessao'
import { type ValidTravel } from './registrosDaSessao'
import { escondidosDosJogadores, semParedesDaZonaPara } from '../../lib/nevoa/escondidoDosJogadores'
import { fichasDeJogadorNoMapa } from '../../lib/npcWatch'
import { pisoDe } from '../../lib/pisos'
import { veiculoDaPorta, veiculosComPorta } from '../../lib/veiculo/mapaDeDentro'
import { lotacaoDoVeiculo, veiculoSemLugar, type EhDeJogador } from '../../regras/veiculo/lotacao'
import { casaDeSaida } from '../../regras/veiculo/saida'
import { type Token } from '../../types/map'

/**
 * O MAPA DE DENTRO DO VEÍCULO NA SESSÃO (V1, 26/12/2026): por que o pedido do jogador não entra nem sai do veículo agora.
 * Vale só para o pedido dele: o "Deixar ir" e o "Mandar para…" do mestre passam por cima. O motivo é só "cheio" ou "sem
 * saída": quantos lugares, quem está lá e onde o veículo está nunca vão pelo fio.
 */

type Posse = Readonly<Record<string, readonly string[]>>

/** A ficha é de jogador, pela mesma régua do painel do mestre. */
export function deJogador(cenas: readonly HostScene[], world: HostWorld, posse: Posse): EhDeJogador {
  const ids = fichasDeJogadorNoMapa(cenas.flatMap((c) => c.map.tokens), world.rpg?.personagens ?? [], posse)
  return (token) => ids.has(token.id)
}

/** `cheio` = não cabe quem entra; `sem_saida` = em volta do veículo só há água que barra, abismo ou parede. `null` = pode ir. */
export function recusaDaPortaDoVeiculo(
  travel: ValidTravel,
  quem: readonly Token[],
  world: HostWorld,
  posse: Posse,
  dela: { playerId: string; secretReveals: ReadonlyMap<string, ReadonlySet<string>> },
): 'cheio' | 'sem_saida' | null {
  const cenas = allScenes(world)
  if (veiculosComPorta(cenas).length === 0) return null
  if (veiculoSemLugar(cenas, travel.from.sceneId, travel.to.sceneId, quem, deJogador(cenas, world, posse)) !== null) return 'cheio'
  if (veiculoDaPorta(travel.to.map, travel.partner) === null) return null
  const naChegada = noLadoDeChegada(travel.token, travel.to.map, travel.from.sceneId !== travel.to.sceneId)
  // A parede que a zona oculta esconde não conta: "sem saída" num lugar que para ela é chão aberto diria que há parede ali.
  // É o mapa em que a casa de chegada é escolhida (`seenOnArrival`, `chegadasNaSessao.ts`).
  const mapaDela = semParedesDaZonaPara(travel.to.map, pisoDe(travel.partner), dela.playerId, dela.secretReveals)
  return casaDeSaida(mapaDela, travel.partner, naChegada, naChegada.size, escondidosDosJogadores(mapaDela)) === null ? 'sem_saida' : null
}

/** O "Subir": o veículo `vehicleId` de `scene` já não tem lugar, contando quem está no mapa de dentro. */
export function veiculoLotado(scene: HostScene, vehicleId: string, world: HostWorld, posse: Posse): boolean {
  const token = scene.map.tokens.find((t) => t.id === vehicleId)
  if (token?.veiculo?.entrada === undefined) return false
  const cenas = allScenes(world)
  const lotacao = lotacaoDoVeiculo(cenas, scene.sceneId, token, deJogador(cenas, world, posse))
  return lotacao !== null && lotacao.ocupados >= lotacao.lugares
}
