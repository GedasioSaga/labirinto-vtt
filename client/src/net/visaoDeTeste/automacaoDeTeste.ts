import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import type { Cronometro } from '../../regras/cronometro'
import type { MapData } from '../../types/map'
import type { HostBridgeDeps } from '../hostBridge'
import type { HostWorld } from '../hostSession'
import { criarMotorDaAutomacao, ondeDoToque, type AoRodar, type DonoDoMundo } from '../motorDaAutomacao'
import type { SomDoAviso } from '../ponte/automacaoNaPonte'
import { destinoDaCamada, type CamadaDeTeste } from './camadaDeTeste'

/**
 * VISÃO DE JOGADOR — a lista "Ao acionar" (alavanca, válvula, roda, painel) no TESTE (20/12/2026). O mesmo motor do app
 * (`net/motorDaAutomacao.ts`), com outro dono do mundo: o mapa vem do mundo vivo com a camada por cima e cada mudança
 * da lista (porta, água, enchente, comporta, luz, vapor, gás, versão do objeto, as marcas `puxada`/`antes`/`usado` e
 * cada volta da esteira) entra na camada de teste como uma conta pura (`MapTransform`), reaplicada a cada leitura.
 * Nada vai às stores do editor: o jogo de verdade fica igual, e fechar o teste esquece tudo.
 *
 * O que a ponte de teste já faz sozinha: o Avisar a quem tocou (o `playerNote` dela), o som pelo `tocarSomAoVivo` dela
 * e o "eu aprovo" em "Pedidos do teste" (`avisosDeTeste.ts`). O aviso "mudou na hora" com Desfazer é `info` e fica
 * mudo no teste (LIMITE CONHECIDO: o Desfazer do teste não aparece; decisão do dono).
 *
 * Os relógios (os passos com atraso e as voltas da esteira) são da janela, como a camada: seguem quando a geração troca
 * ("Trocar ficha", recarregar) e param no fechar (`RelogiosDoTeste.pararTodos`).
 */

/** As fontes vivas da mesa que a lista lê; o App liga (`useVisaoDeTesteNoEditor`). Ausentes = nenhuma (a bancada dos testes). */
export interface FontesDaAutomacao {
  /** Os estados da aventura, só lidos. */
  estados?: () => readonly EstadoDoMundo[]
  /** Os cronômetros da mesa, só lidos. */
  cronometros?: () => readonly Cronometro[]
  /** O som do Avisar pelo id da biblioteca do mestre. */
  somDoAviso?: (id: string) => SomDoAviso | undefined
}

/** Os relógios da automação do teste: todos os da janela, para o fechar parar de uma vez. */
export interface RelogiosDoTeste {
  esperar(ms: number, rodar: () => void): () => void
  pararTodos(): void
}

export function criarRelogiosDoTeste(): RelogiosDoTeste {
  const paradas = new Set<() => void>()
  return {
    esperar(ms, rodar) {
      const id = setTimeout(() => {
        paradas.delete(parar)
        rodar()
      }, ms)
      const parar = () => {
        clearTimeout(id)
        paradas.delete(parar)
      }
      paradas.add(parar)
      return parar
    },
    pararTodos() {
      for (const parar of [...paradas]) parar()
    },
  }
}

export interface ContextoDaAutomacaoDeTeste {
  camada: CamadaDeTeste
  /** O mundo vivo do editor, SEM a camada. */
  mundoBase: () => HostWorld
  fontes: FontesDaAutomacao
  relogios: RelogiosDoTeste
  /** A rodada que chega depois de a geração trocar vai à ponte de agora, não à do toque (que já parou). */
  embrulhar: (aoRodar: AoRodar) => AoRodar
}

export type AutomacaoDeTeste = Required<Pick<HostBridgeDeps, 'previaDaAutomacao' | 'rodarAutomacao' | 'getEstadosDoMundo'>>

/** O mapa da cena `sceneId` (ausente = a aberta) no mundo dado; `null` = fora dele. */
function mapaNoMundo(mundo: HostWorld, sceneId: string | undefined): MapData | null {
  if (sceneId === undefined) return mundo.open.map
  return [mundo.open, ...mundo.background].find((cena) => cena.sceneId === sceneId)?.map ?? null
}

export function criarAutomacaoDeTeste(ctx: ContextoDaAutomacaoDeTeste): AutomacaoDeTeste {
  const { camada, mundoBase, fontes, relogios, embrulhar } = ctx
  const destino = destinoDaCamada(camada, mundoBase)
  const estados = () => fontes.estados?.() ?? []
  const dono: DonoDoMundo = {
    mapaDaCena: (sceneId) => mapaNoMundo(camada.aplicarNoMundo(mundoBase()), sceneId),
    // O teste não tem Ctrl+Z: o "Acionar agora" do mestre não roda aqui, e o toque grava igual.
    gravarMapa: (sceneId, transform) => destino.aplicar(sceneId, transform),
    estados,
    // O estado vale só na cena do acionável (o efeito já o pôs no mapa dela); nada mora fora do mapa no teste.
    trocarEstado: () => undefined,
    cronometros: () => fontes.cronometros?.() ?? [],
    // Os relógios da mesa são só lidos: o teste não mexe neles.
    gravarCronometros: () => undefined,
    somDoAviso: (id) => fontes.somDoAviso?.(id),
    agora: () => Date.now(),
    esperar: relogios.esperar,
  }
  const motor = criarMotorDaAutomacao(dono)
  return {
    previaDaAutomacao: (toque) => motor.previa(ondeDoToque(toque)),
    rodarAutomacao: (toque, fixas, aoRodar) => motor.rodar(ondeDoToque(toque), 'jogador', fixas, embrulhar(aoRodar)),
    getEstadosDoMundo: estados,
  }
}
