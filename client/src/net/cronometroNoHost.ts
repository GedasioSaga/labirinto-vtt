/**
 * CRONÔMETRO no lado do host (par com `protocoloDoCronometro.ts`; plano das
 * mecânicas novas, seção 5). Puro: recebe a lista do mestre, os jogadores em
 * jogo com a cena de cada um e o relógio, e devolve as mensagens.
 *
 * Cada jogador recebe a lista do que ele vê quando ela muda (o mestre mexeu,
 * ele trocou de cena, entrou agora) e, com algo na tela, de novo a cada
 * `REENVIO_DO_CRONOMETRO_MS` (`protocoloDoCronometro.ts`, junto do prazo em que a
 * página esconde a lista sem notícia): a página conta sozinha, e o reenvio corrige
 * a deriva e cobre quem perdeu uma mensagem.
 *
 * O que sai é LISTA BRANCA (`cronometroParaJogador`): id, rótulo, tempos,
 * estilo, tique, pulso, zerado e, depois do zero, a frase e o tremor que vem com
 * ela (`treme`). Nunca a cena, as ações
 * ao zerar, o estado do mundo nem o "Segurar".
 */
import { comoTremeAoZerar, estaRodando, fraseAoZerar, jogadorVeOCronometro, restanteEm, type Cronometro } from '../regras/cronometro'
import { REENVIO_DO_CRONOMETRO_MS, type CronometroNoFio } from './protocoloDoCronometro'
import type { Outbound } from './sessao/tiposDosPedidos'

export interface JogadorDoCronometro {
  clientId: string
  /** A cena em que ele está; `null` = mapa solto. */
  sceneId: string | null
}

export interface CronometroNoHost {
  /** As mensagens deste instante (vazio = ninguém precisa de nada novo). */
  mensagens(lista: readonly Cronometro[], jogadores: readonly JogadorDoCronometro[], agora: number): Outbound[]
  /** Sala fechada: a próxima manda tudo de novo. */
  esquecer(): void
}

/** O cronômetro como o jogador o vê. Lista branca: campo novo do `Cronometro` não vaza sozinho. */
export function cronometroParaJogador(cronometro: Cronometro, agora: number): CronometroNoFio {
  const noFio: CronometroNoFio = {
    id: cronometro.id,
    rotulo: cronometro.rotulo,
    totalMs: cronometro.totalMs,
    restanteMs: restanteEm(cronometro, agora),
    rodando: estaRodando(cronometro),
    estilo: cronometro.estilo,
  }
  if (cronometro.tique.ligado && cronometro.tique.volume > 0) noFio.tique = cronometro.tique.volume
  if (cronometro.pulso) noFio.pulso = true
  if (cronometro.zerado) noFio.zerado = true
  const frase = fraseAoZerar(cronometro)
  if (frase !== undefined) noFio.frase = frase
  // Só junto da frase: sem ela, o tremor vai pelo abalo do vigia ("Tudo treme!").
  if (frase !== undefined && comoTremeAoZerar(cronometro) === 'com-a-frase') noFio.treme = true
  return noFio
}

/**
 * O que muda o que o jogador vê, sem o tempo que passa: os números-base
 * (`restanteMs`, `rodandoDesde`) só mudam quando o mestre mexe.
 */
function chaveDe(visiveis: readonly Cronometro[]): string {
  return JSON.stringify(visiveis.map((c) => [c.id, c.rotulo, c.totalMs, c.restanteMs, c.rodandoDesde, c.estilo, c.tique.ligado, c.tique.volume, c.pulso, c.zerado, fraseAoZerar(c) ?? null]))
}

export function criarCronometroNoHost(): CronometroNoHost {
  /** Por conexão: a última lista mandada e quando. */
  const enviados = new Map<string, { chave: string; em: number; vazia: boolean }>()

  return {
    mensagens(lista, jogadores, agora) {
      const saida: Outbound[] = []
      const presentes = new Set<string>()
      for (const jogador of jogadores) {
        presentes.add(jogador.clientId)
        const visiveis = lista.filter((cronometro) => jogadorVeOCronometro(cronometro, jogador.sceneId))
        const chave = chaveDe(visiveis)
        const antes = enviados.get(jogador.clientId)
        const mudou = antes === undefined ? visiveis.length > 0 : antes.chave !== chave
        const reenviar = antes !== undefined && visiveis.length > 0 && agora - antes.em >= REENVIO_DO_CRONOMETRO_MS
        if (!mudou && !reenviar) continue
        enviados.set(jogador.clientId, { chave, em: agora, vazia: visiveis.length === 0 })
        saida.push({ clientId: jogador.clientId, msg: { type: 'cronometro', lista: visiveis.map((cronometro) => cronometroParaJogador(cronometro, agora)) } })
      }
      // Quem saiu da lista (caiu, deixou de jogar) recomeça do zero quando voltar.
      for (const clientId of [...enviados.keys()]) if (!presentes.has(clientId)) enviados.delete(clientId)
      return saida
    },
    esquecer() {
      enviados.clear()
    },
  }
}
