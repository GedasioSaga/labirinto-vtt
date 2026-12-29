import { distanciaAoObjeto } from '../../lib/itemNoMapa'
import { pisoDe } from '../../lib/pisos'
import { comExtintorUsado, extintorPronto, fogosAoAlcance, quantosFogos, type FogoQueConta } from '../../regras/extintor'
import type { RespostaDoExtintor } from '../../regras/quadro/textos'
import type { RegionPoint } from '../../types/map'
import type { HostWorld } from './mundoDaSessao'
import { fichasLivres, type ContextoDasPecasDeUso, type MaoDaJogadora, type PecaAoAlcance } from './pecasDeUsoNaSessao'
import type { HostResult } from './resultadoDaSessao'

// O EXTINTOR NA MÃO DELA (29/12/2026, `regras/extintor.ts`). O fogo contado é só o que ela vê, a partir da ficha dela: o que está fora
// da tela não apaga, não gasta carga e não muda a resposta.

const forma = (pontos: readonly RegionPoint[]): string => pontos.map(({ x, y }) => `${x},${y}`).join(' ')

/** O fogo que está no recorte dela: a sala cujo fogo ela vê e o móvel que ela recebeu. */
function fogoQueElaVe({ scene, recorte, perigos }: PecaAoAlcance): FogoQueConta {
  const emFogo = new Set(perigos.filter(({ kind }) => kind === 'fogo').map(({ points }) => forma(points)))
  const salas = new Set(recorte.regions.map(({ id }) => id))
  const pecas = new Set(recorte.props.map(({ id }) => id))
  return {
    sala: (id) => {
      const sala = salas.has(id) ? scene.map.regions.find((r) => r.id === id) : undefined
      return sala !== undefined && emFogo.has(forma(sala.points))
    },
    peca: (id) => pecas.has(id),
  }
}

export function criarExtintorNaSessao(
  { players, backgroundSceneId, reply }: ContextoDasPecasDeUso,
  mao: MaoDaJogadora,
): (clientId: string, playerId: string, propId: string, world: HostWorld) => HostResult {
  return (clientId, playerId, propId, world) => {
    const responde = (como: RespostaDoExtintor): HostResult => reply(clientId, { type: 'extintor.resposta', propId, como })
    const peca = mao.alcancar(playerId, propId, world, (p) => p.extintorNaTela === true, { naPausa: false })
    if (typeof peca === 'string') return responde(peca)
    const { scene, prop } = peca
    const [ficha] = [...fichasLivres(scene.map, peca.fichas)].sort((a, b) => distanciaAoObjeto(prop, a) - distanciaAoObjeto(prop, b))
    if (ficha === undefined) return responde('parado')
    const extintor = extintorPronto(prop)
    if (extintor === null) return responde('indisponivel')
    const fogos = fogosAoAlcance(scene.map, extintor, { x: ficha.x, y: ficha.y }, pisoDe(ficha), fogoQueElaVe(peca))
    if (quantosFogos(fogos) === 0) return responde('semFogo')
    return {
      ...responde('apagou'),
      applyNaPeca: {
        ...backgroundSceneId(scene, world),
        mudar: (map) => comExtintorUsado(map, propId, fogos),
        aviso: `${players.get(playerId)?.name ?? 'Alguém'} usou o extintor.`,
      },
    }
  }
}
