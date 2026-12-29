import { comEsperasDaPonte } from '../../regras/abreEFecha/trocar'
import type { MapData } from '../../types/map'
import type { ToastSink } from '../avisosDaPonte'
import type { HostBridge } from '../hostBridge'
import type { HostWorld } from '../hostSession'
import { criarMotorDaAutomacao } from '../motorDaAutomacao'
import { entregarNaSala } from '../ponte/entregaDaRodada'
import { criarVigiaDasPlacas } from '../vigiaDasPlacas'
import { criarDonoDoTeste, type FontesDaAutomacao, type RelogiosDoTeste } from './automacaoDeTeste'
import { destinoDaCamada, type CamadaDeTeste } from './camadaDeTeste'

/**
 * VISÃO DE JOGADOR — a PLACA DE PRESSÃO e a ponte que espera esvaziar no TESTE (29/12/2026): a mesma vigia do app (`net/vigiaDasPlacas.ts`)
 * sobre o mundo do teste. O que ela afunda, abre e revela entra só na camada, os relógios são os da janela (param no fechar), e o "eu
 * aprovo" cai em "Pedidos do teste". O relato ("Ana pisou na placa") é `info` e fica mudo no teste, como o da alavanca.
 *
 * A ficha que o mestre arrasta no editor também anda aqui, porque o mundo vivo é a base: ela pesa onde está, e nunca conta como quem passou.
 */
export interface PlacasDeTeste {
  /** Relê o mundo do teste. Barato quando nada mudou: cada cena é a mesma referência. */
  conferir(): void
}

export interface ContextoDasPlacasDeTeste {
  camada: CamadaDeTeste
  /** O mundo vivo do editor, SEM a camada. */
  mundoBase: () => HostWorld
  fontes: FontesDaAutomacao
  relogios: RelogiosDoTeste
  /** A ficha de quem testa: conta como jogador mesmo sem a marca. */
  ficha: () => string
  /** A ponte e os avisos da geração de agora; `null` = entre uma e outra. */
  ponte: () => HostBridge | null
  avisos: () => ToastSink | null
}

export function criarPlacasDeTeste(ctx: ContextoDasPlacasDeTeste): PlacasDeTeste {
  const { camada, mundoBase, fontes, relogios, ficha, ponte, avisos } = ctx
  const destino = destinoDaCamada(camada, mundoBase)
  const mundo = (): HostWorld => camada.aplicarNoMundo(mundoBase())
  const donoDoMundo = criarDonoDoTeste(ctx)
  /** A cena viva e a do teste na última conferência. */
  const vistas = new Map<string, { viva: MapData; noTeste: MapData }>()

  const vigia = criarVigiaDasPlacas({
    mapaDaCena: donoDoMundo.mapaDaCena,
    cenaDoMapa: (mapaId) => {
      const { open, background } = mundo()
      if (open.map.id === mapaId) return {}
      const sceneId = background.find((cena) => cena.map.id === mapaId)?.sceneId ?? null
      return sceneId === null ? null : { sceneId }
    },
    paraPesar: (map) => map,
    gravar: (sceneId, transform) => {
      destino.aplicar(sceneId, transform)
      ponte()?.notifyMapChanged()
    },
    motor: criarMotorDaAutomacao(donoDoMundo),
    fixas: () => new Set([ficha()]),
    entregar: (quemPisou) => (rodada) => {
      const sala = ponte()
      if (sala !== null) entregarNaSala(sala, rodada, quemPisou)
    },
    estados: donoDoMundo.estados,
    ehJogador: () => {
      const [deQuemTesta, doApp] = [ficha(), fontes.ehJogador?.()]
      return (token) => token.id === deQuemTesta || token.playerCharacter === true || doApp?.(token) === true
    },
    donoDaFicha: (tokenId) => ponte()?.players().find(({ tokenIds }) => tokenIds.includes(tokenId))?.playerId,
    recado: (playerId, texto) => {
      if (playerId !== undefined && texto !== '') ponte()?.playerNote(playerId, texto)
    },
    avisos: {
      push: (kind, text, durationMs, extras) => avisos()?.push(kind, text, durationMs, extras) ?? '',
      dismiss: (id) => avisos()?.dismiss(id),
    },
    esperar: relogios.esperar,
  })

  return {
    conferir() {
      const base = mundoBase()
      const { open, background } = camada.aplicarNoMundo(base)
      ;[open, ...background].forEach(({ sceneId, map }, i) => {
        const viva = i === 0 ? base.open.map : base.background[i - 1].map
        const antes = vistas.get(map.id)
        if ((antes?.viva === viva && antes.noTeste === map) || (i > 0 && sceneId === null)) return
        vistas.set(map.id, { viva, noTeste: map })
        const cena = i === 0 ? undefined : (sceneId ?? undefined)
        if (comEsperasDaPonte(map) !== map) {
          destino.aplicar(cena, comEsperasDaPonte)
          ponte()?.notifyMapChanged()
        }
        // O mestre mexeu no mapa de verdade: a ficha que mudou de lugar com isso não andou.
        if (antes !== undefined && antes.viva !== viva) vigia.esquecer(map.id)
        vigia.conferir(cena)
      })
    },
  }
}
