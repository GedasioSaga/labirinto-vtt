import { congeladaPresaA } from '../../lib/congelar'
import { keyNamed } from '../../lib/doorKey'
import { filterMapForPlayer } from '../../lib/fogFilter'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import { passagemFechada } from '../../regras/abreEFecha/estado'
import { fraseDeQuemMoveu } from '../../regras/abreEFecha/textos'
import { porQueNaoMove, quemEstaNaPonte } from '../../regras/abreEFecha/trocar'
import { alcancaAColheita } from '../../regras/colheita/alcance'
import type { MapData, Token } from '../../types/map'
import type { PassagemPlayerMessage, RecusaNaPassagem } from '../protocoloDaPassagem'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import type { HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'

// A GRADE, A JAULA E O PORTÃO NA SESSÃO (ideia 8 do dono, 26/12/2026): quem pede, se a mão alcança, e se a peça se move. A conta é
// refeita sobre o mapa de AGORA. DECISÃO DO CLAUDE, 26/12/2026: como a porta, vale também no meio da batalha.

/** A peça que a mão dela moveu. `destranca` = foi com a chave; `texto` = o aviso do mestre. */
export interface AppliedPassagem {
  propId: string
  abrir: boolean
  destranca: boolean
  sceneId?: string
  texto: string
}

type ContextoDaPassagem = Pick<
  ContextoDosMinijogos,
  'players' | 'byClient' | 'ownership' | 'pinAudiences' | 'loansFor' | 'tokenRadiusIn' | 'statusOf' | 'memoryFor' | 'sceneFor' | 'inPausedScene' | 'backgroundSceneId' | 'reply'
> & { chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token) => ChaoDaChegada }

export function criarPassagemNaSessao(ctx: ContextoDaPassagem): (clientId: string, msg: PassagemPlayerMessage, world: HostWorld) => HostResult {
  const { players, byClient, ownership, pinAudiences, chaoDeQuemChega, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply } = ctx

  return (clientId, msg, world) => {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const { propId, abrir } = msg
    const recusa = (motivo: RecusaNaPassagem): HostResult => reply(clientId, { type: 'passagem.recusado', propId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null) return recusa('indisponivel')
    if (inPausedScene(scene)) return recusa('pausa')
    const { map } = scene
    const prop = map.props.find((p) => p.id === propId)
    if (prop === undefined) return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    const { map: recorte } = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    // A peça que ela não vê responde como a que não existe: a recusa não conta que há algo ali.
    if (!recorte.props.some((p) => p.id === propId && p.passagemNaTela?.toca === true)) return recusa('indisponivel')
    const noRecorte = new Set(recorte.tokens.map(({ id }) => id))
    // A parede que a zona oculta ou a sala secreta fechada escondem não conta: "longe" ao lado da peça diria que há parede ali.
    const minhas = quemPisaNoChao(map, ownership[playerId])
    const encostadas = map.tokens.filter(
      (t) => noRecorte.has(t.id) && minhas.has(t.id) && alcancaAColheita(prop, t, chaoDeQuemChega(playerId, map, t).mapa),
    )
    if (encostadas.length === 0) return recusa('longe')
    const livres = encostadas.filter((t) => congeladaPresaA(map, [t.id]) === null)
    if (livres.length === 0) return recusa('parado')
    // Outra já moveu enquanto o pedido vinha: a tela dela já vai mostrar.
    if (passagemFechada(prop) !== abrir) return { outbound: [] }
    const motivo = porQueNaoMove(prop)
    const chave = motivo === 'trancado' ? keyNamed(prop.abreEFecha?.chave, livres) : null
    if (motivo === 'trancado' && chave === null) return recusa('trancado')
    if (motivo === 'quebrado') return recusa('quebrado')
    if (motivo !== null && motivo !== 'trancado') return recusa('indisponivel')
    // A ponte com gente em cima não sobe pela mão dela. Se quem segura não está na tela dela, a frase não diz que há alguém.
    const emCima = abrir || prop.abreEFecha?.sobeComGente === true ? [] : quemEstaNaPonte(map, prop)
    if (emCima.length > 0) return recusa(emCima.every(({ id }) => noRecorte.has(id)) ? 'ocupado' : 'indisponivel')
    return {
      outbound: [],
      applyPassagem: {
        propId,
        abrir,
        destranca: chave !== null,
        ...backgroundSceneId(scene, world),
        texto: fraseDeQuemMoveu(prop, { nome: players.get(playerId)?.name ?? '', abrir, ...(chave === null ? {} : { chave: chave.item.nome }) }),
      },
    }
  }
}
