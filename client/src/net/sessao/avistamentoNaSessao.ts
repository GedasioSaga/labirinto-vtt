import { escondidoDela, type OQueAbriuParaEla } from '../../lib/nevoa/escondidoDela'
import { pisoDoJogador } from '../../lib/nevoa/olhos'
import { zonaAbertaA } from '../../lib/nevoa/salaSecreta'
import { pisoDe } from '../../lib/pisos'
import type { MapData, Token } from '../../types/map'
import type { PlayerMemory } from '../memoriaNoHost'
import type { HostMessage } from '../protocol'
import type { TelaMontada } from '../telaEnviadaNoHost'
import { allScenes, type HostWorld } from './mundoDaSessao'
import { comoElaConheceAsPassagens } from './oQueElaSabe'

/**
 * O AVISTAMENTO QUE NÃO DEIXA MARCA (28/12/2026, `protocoloDoAvistamento.ts`): das fichas que saíram da tela, as que o mestre
 * esconde não viram o contorno "há 2 s". Quem só andou para fora da visão, trocou de andar ou saiu da cena segue virando.
 */
export interface ContextoDoAvistamento {
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  ownership: Record<string, string[]>
  /** "Revelar para…": por zona, a quem o mestre a abriu. */
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  /** A última tela de cada jogadora: o mapa como saiu para ela. */
  telaDoJogador: ReadonlyMap<string, MapData>
}

type Tela = Pick<MapData, 'id' | 'tokens'>

export function criarAvistamentoNaSessao(ctx: ContextoDoAvistamento) {
  /** A última tela da mesa: todas as TVs recebem a mesma. */
  let telaDaMesa: Tela | undefined

  /** As que estavam numa tela e já não estão na seguinte, da mesma cena. */
  const sairam = (antes: Tela | undefined, agora: Tela | undefined): readonly Token[] => {
    if (antes === undefined || agora === undefined || antes.id !== agora.id || antes.tokens === agora.tokens) return []
    const ficaram = new Set(agora.tokens.map(({ id }) => id))
    return antes.tokens.filter(({ id }) => !ficaram.has(id))
  }

  const recado = (quais: readonly Token[], map: MapData, piso: number, abriu: OQueAbriuParaEla): HostMessage[] => {
    const { ficha } = escondidoDela(map, piso, abriu)
    const ids = new Set(quais.map(({ id }) => id))
    // Noutro andar ela não está escondida: só saiu daquele.
    const tokenIds = map.tokens.filter((t) => ids.has(t.id) && pisoDe(t) === piso && ficha(t)).map(({ id }) => id)
    return tokenIds.length === 0 ? [] : [{ type: 'ficha.semMarca', tokenIds }]
  }

  return {
    /** Monta a tela dela (`montar`) e, para ir na frente, o recado das fichas que saíram dela escondidas. */
    comATela(playerId: string, world: HostWorld, montar: () => HostMessage[]): { avistamento: HostMessage[]; tela: HostMessage[] } {
      const antes = ctx.telaDoJogador.get(playerId)
      const tela = montar()
      const agora = ctx.telaDoJogador.get(playerId)
      const dela = ctx.ownership[playerId] ?? []
      const foram = sairam(antes, agora).filter(({ id }) => !dela.includes(id))
      const map = foram.length === 0 ? undefined : allScenes(world).find((scene) => scene.map.id === agora?.id)?.map
      if (map === undefined) return { avistamento: [], tela }
      const piso = pisoDoJogador(map, playerId, ctx.ownership)
      const memoria = ctx.existingMemory(playerId, map)
      const conhecido = comoElaConheceAsPassagens(map, memoria, dela, piso, [])
      return { avistamento: recado(foram, conhecido, piso, { salasDescobertas: memoria?.secretRooms, reveladoAEla: zonaAbertaA(playerId, ctx.secretReveals) }), tela }
    },
    /**
     * O da tela da mesa. A TV é de todos: toda sala secreta conta como fechada, também a que o grupo já achou, e quem entra nela
     * só fica sem o contorno.
     */
    naMesa(world: HostWorld, tela: TelaMontada): HostMessage[] {
      const antes = telaDaMesa
      telaDaMesa = tela.type === 'snapshot' ? tela.map : undefined
      const foram = sairam(antes, telaDaMesa)
      const map = foram.length === 0 ? undefined : allScenes(world).find((scene) => scene.map.id === telaDaMesa?.id)?.map
      return map === undefined ? [] : recado(foram, map, pisoDe(foram[0]), {})
    },
  }
}

export type AvistamentoNaSessao = ReturnType<typeof criarAvistamentoNaSessao>
