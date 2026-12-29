import { comValorAtual, type EstadoDoMundo } from '../../lib/estadoDoMundo'
import type { Cronometro } from '../../regras/cronometro'
import type { PercebemDoMundo } from '../../regras/mundoQueMuda'
import type { MapData, Token } from '../../types/map'
import type { HostBridgeDeps } from '../hostBridge'
import type { HostWorld } from '../hostSession'
import { criarMotorDaAutomacao, ondeDoToque, type AoRodar, type DonoDoMundo } from '../motorDaAutomacao'
import { criarMotorDoMundoQueMuda, type DonoDoMundoQueMuda } from '../motorDoMundoQueMuda'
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
 * O ESTADO DO MUNDO e o RELÓGIO DA MESA que a lista muda ficam na camada, por cima dos vivos (`registrarEstado`,
 * `registrarCronometro`): a sessão de teste lê os estados de lá (o "só se" e a emperrada do próximo toque), cada cena
 * recebe o estado do teste por baixo das mudanças dela, e a jogadora de teste vê o relógio do teste
 * (`getCronometros`). LIMITES CONHECIDOS: a ação ao zerar do relógio do teste não dispara (quem dispara é o mestre,
 * `doApp/cronometroDoMestre.tsx`, sobre a mesa de verdade) e a rotina de NPC não muda com o estado do teste.
 *
 * O MUNDO QUE MUDA (a alavanca e o objeto com `mudaOMundo`) roda no motor do app também (`net/motorDoMundoQueMuda.ts`),
 * sobre o mesmo estado por cima: o "Deixar" do pedido e o "mudou na hora" trocam o estado só na camada. O Desfazer do
 * aviso "mudou na hora" é `info` e fica mudo no teste (o mesmo LIMITE CONHECIDO da lista); o retorno
 * `desfazerMudancaDoMundo` existe e devolve o mapa do teste.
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
  /** O que os jogadores percebem da mudança do mundo (Livro › Aventura); ausente = o padrão da ponte. */
  percebem?: () => PercebemDoMundo
  /** Quem conta como jogador na placa de pressão, além da ficha de quem testa e das marcadas. */
  ehJogador?: () => (ficha: Token) => boolean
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

/** `getCronometros` só com a fonte dos relógios: sem ela, a ponte de teste manda os da mesa, como antes. */
export type AutomacaoDeTeste = Required<
  Pick<HostBridgeDeps, 'previaDaAutomacao' | 'rodarAutomacao' | 'getEstadosDoMundo' | 'previaDoMundo' | 'mudarOMundo' | 'desfazerMudancaDoMundo'>
> &
  Pick<HostBridgeDeps, 'getCronometros' | 'percebemDoMundo'>

/** O mapa da cena `sceneId` (ausente = a aberta) no mundo dado; `null` = fora dele. */
function mapaNoMundo(mundo: HostWorld, sceneId: string | undefined): MapData | null {
  if (sceneId === undefined) return mundo.open.map
  return [mundo.open, ...mundo.background].find((cena) => cena.sceneId === sceneId)?.map ?? null
}

/** O dono do mundo do teste, o mesmo para a alavanca e para a placa de pressão (`placasDeTeste.ts`): lê o mundo com a camada e grava nela. */
export function criarDonoDoTeste({ camada, mundoBase, fontes, relogios }: Pick<ContextoDaAutomacaoDeTeste, 'camada' | 'mundoBase' | 'fontes' | 'relogios'>): DonoDoMundo {
  const destino = destinoDaCamada(camada, mundoBase)
  return {
    mapaDaCena: (sceneId) => mapaNoMundo(camada.aplicarNoMundo(mundoBase()), sceneId),
    // O teste não tem Ctrl+Z: o "Acionar agora" do mestre não roda aqui, e o toque grava igual.
    gravarMapa: (sceneId, transform) => destino.aplicar(sceneId, transform),
    estados: () => camada.estadosPorCima(fontes.estados?.() ?? []),
    // O estado vai à camada: vale em toda cena do teste, por baixo das mudanças (o mapa do acionável vem depois, por cima).
    trocarEstado: (estadoId, valor) => camada.registrarEstado(estadoId, valor),
    cronometros: () => camada.cronometrosPorCima(fontes.cronometros?.() ?? []),
    gravarCronometros: (antes, depois) => {
      for (const [i, cronometro] of depois.entries()) if (cronometro !== antes[i]) camada.registrarCronometro(cronometro)
    },
    somDoAviso: (id) => fontes.somDoAviso?.(id),
    agora: () => Date.now(),
    esperar: relogios.esperar,
  }
}

export function criarAutomacaoDeTeste(ctx: ContextoDaAutomacaoDeTeste): AutomacaoDeTeste {
  const { camada, mundoBase, fontes, embrulhar } = ctx
  const dono = criarDonoDoTeste(ctx)
  const { estados, cronometros } = dono
  const motor = criarMotorDaAutomacao(dono)
  const donoDoMundoQueMuda: DonoDoMundoQueMuda = {
    mapaDaCena: dono.mapaDaCena,
    estados,
    // A rotina de NPC não anda no teste (LIMITE CONHECIDO): as `fixas` só valem no app.
    trocarEstado: (estadoId, valor) => {
      if (comValorAtual(estados(), estadoId, valor) === null) return false
      camada.registrarEstado(estadoId, valor)
      return true
    },
    gravarMapa: (sceneId, transform) => dono.gravarMapa(sceneId, transform, 'jogador'),
    cenasDaConta: () => {
      const mundo = camada.aplicarNoMundo(mundoBase())
      return [mundo.open, ...mundo.background].map((cena) => ({ nome: cena.name, map: cena.map }))
    },
  }
  return {
    previaDaAutomacao: (toque) => motor.previa(ondeDoToque(toque)),
    rodarAutomacao: (toque, fixas, aoRodar) => motor.rodar(ondeDoToque(toque), 'jogador', fixas, embrulhar(aoRodar)),
    getEstadosDoMundo: estados,
    ...criarMotorDoMundoQueMuda(donoDoMundoQueMuda),
    ...(fontes.cronometros === undefined ? {} : { getCronometros: cronometros }),
    ...(fontes.percebem === undefined ? {} : { percebemDoMundo: fontes.percebem }),
  }
}
