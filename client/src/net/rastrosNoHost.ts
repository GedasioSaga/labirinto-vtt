import { rastrosParaJogador, type PlayerMapView } from '../lib/fogFilter'
import { rastrosDe, rastrosQueValem } from '../regras/rastros'
import { rastrosParaOFio, type RastrosNoFio } from '../regras/rastrosNoFio'
import type { MapData } from '../types/map'
import { type HostScene, sceneKey } from './sessao/mundoDaSessao'
import type { ViewInputs } from './telaEnviadaNoHost'
import type { LeituraDoPatch } from './viewPatch'

/**
 * RASTROS NO HOST (mecânica 1): o lado do mestre das marcas no chão, no molde da `vida` (`net/vidaNoHost.ts`).
 * Um caminho só monta os `rastros` de uma tela: o `snapshotFor` chama `rastrosDoJogador`, e a entrada, o
 * `view.switch`, o broadcast e o patch saem dele. Só a quem avisou `rastros` no `view.patches` (`LeituraDoPatch`);
 * a página antiga não recebe o campo, nem tela por causa dele.
 */

/** Os `rastros` que saíram para um jogador e a chave deles: cena, duração e os números das marcas à vista. */
export interface RastrosFeitos {
  chave: string
  fio: RastrosNoFio
}

export interface ContextoDosRastrosNoHost {
  byClient: ReadonlyMap<string, string>
  patchClients: ReadonlyMap<string, LeituraDoPatch>
  /**
   * Por jogador, o que saiu da última vez. Com as mesmas marcas à vista, sai o MESMO objeto, com as idades de
   * antes: a marca nova num lugar que ela não vê (sala secreta, zona oculta, outro piso) não muda nada no fio, e o
   * patch não sai. A página desbota sozinha pela idade que recebeu. Registrado como `'conexao'`.
   */
  rastrosFeitos: Map<string, RastrosFeitos>
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  floorMapOf: (playerId: string, map: MapData) => MapData
  pisoOf: (playerId: string, map: MapData) => number
  /** O relógio da sessão (`HostSessionOptions.now`), o mesmo das marcas (`MarcaDeRastro.nasceu`). */
  agora: () => number
}

export function criarRastrosNoHost(ctx: ContextoDosRastrosNoHost) {
  const { byClient, patchClients, rastrosFeitos, secretReveals, floorMapOf, pisoOf, agora } = ctx

  /** TODAS as conexões deste jogador avisaram que leem os rastros (como a `vida`: uma aba antiga tira das duas). */
  const entendeRastros = (playerId: string): boolean => {
    let alguma = false
    for (const [clientId, dono] of byClient) {
      if (dono !== playerId) continue
      if (patchClients.get(clientId)?.rastros !== true) return false
      alguma = true
    }
    return alguma
  }

  /** As marcas que o recorte deste jogador acompanha (`ViewInputs.rastros`), por referência, e só se ele as lê. */
  const rastrosQueSeguem = (playerId: string, scene: HostScene): Pick<ViewInputs, 'rastros'> =>
    scene.rastros !== undefined && entendeRastros(playerId) ? { rastros: scene.rastros } : {}

  /** Os `rastros` da tela deste jogador na cena `scene`, já recortados por `view`; `undefined` = o campo nem sai. */
  const rastrosDoJogador = (playerId: string, scene: HostScene, view: PlayerMapView): RastrosNoFio | undefined => {
    const config = rastrosDe(scene.map.rastros)
    const marcas = scene.rastros ?? []
    if (!entendeRastros(playerId) || !config.ligado || marcas.length === 0) {
      rastrosFeitos.delete(playerId)
      return undefined
    }
    const agoraMs = agora()
    const valem = rastrosQueValem(marcas, agoraMs, { config, piso: pisoOf(playerId, scene.map) })
    const vistas = rastrosParaJogador({
      marcas: valem,
      mapa: floorMapOf(playerId, scene.map),
      vista: view,
      zonaReveladaAEla: (zoneId) => secretReveals.get(zoneId)?.has(playerId) === true,
    })
    if (vistas.length === 0) {
      rastrosFeitos.delete(playerId)
      return undefined
    }
    const chave = `${sceneKey(scene)}|${config.duracaoMin}|${vistas.map((m) => m.id).join(',')}`
    const feitos = rastrosFeitos.get(playerId)
    if (feitos !== undefined && feitos.chave === chave) return feitos.fio
    const fio = rastrosParaOFio(vistas, agoraMs, config.duracaoMin)
    rastrosFeitos.set(playerId, { chave, fio })
    return fio
  }

  return { rastrosQueSeguem, rastrosDoJogador }
}
