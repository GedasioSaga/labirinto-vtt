import { create } from 'zustand'
import { NOME_DO_JOGO } from '../minigames/mesa/comum'
import type { HostBridge } from '../net/hostBridge'

/**
 * ENVIAR QUEM ESTÁ NO MEIO DE UM JOGO (24/12/2026): a cena muda por baixo do
 * jogo, que continua na tela da jogadora. O mestre lê "Ana está pescando"
 * antes e escolhe: Enviar mesmo assim, ou Esperar. Vale para os quatro
 * lugares que enviam (botão direito, seleção, Ficha e Grupo).
 *
 * Só conta quem está JOGANDO: o convite aberto e o resultado não seguram
 * ninguém. O puzzle e a bancada de alquimia não entram: a ponte não os lê, e
 * o aviso da chegada aparece por cima deles do mesmo jeito.
 */

/** O que se lê da sala para saber quem joga o quê. */
export type JogosDaSala = Pick<HostBridge, 'players' | 'danca' | 'pesca' | 'tiro' | 'fogo' | 'bolha' | 'alavanca' | 'jogosDeMesa'>

interface PartidaLida {
  fase: string
  participantes: readonly { playerId: string; status: string }[]
}

/** O jogo no meio: nem o convite, nem o que já acabou. */
const JOGANDO: ReadonlySet<string> = new Set(['dancando', 'pescando', 'atirando', 'jogando', 'girando'])
const ACABOU: ReadonlySet<string> = new Set(['fim', 'encerrada'])

function estaNela(playerId: string, partidas: readonly (PartidaLida | null)[]): boolean {
  return partidas.some((p) => p !== null && !ACABOU.has(p.fase) && p.participantes.some((x) => x.playerId === playerId && JOGANDO.has(x.status)))
}

/** "está pescando", "está jogando Damas"; `null` = não está em jogo nenhum. */
function oQueJoga(sala: JogosDaSala, playerId: string, nome: string): string | null {
  if (estaNela(playerId, sala.pesca())) return 'está pescando'
  if (estaNela(playerId, sala.tiro())) return 'está na barraca de tiro'
  if (estaNela(playerId, [sala.danca()])) return 'está dançando'
  if (estaNela(playerId, [sala.fogo()])) return 'está apagando o fogo'
  if (estaNela(playerId, [sala.bolha()])) return 'está nas bolhas'
  if (estaNela(playerId, [sala.alavanca()])) return 'está girando a alavanca'
  // A mesa guarda os lugares pelo nome, que é único na sala.
  const partida = sala.jogosDeMesa()?.partidas.find((p) => p.resultado === undefined && p.nomes.includes(nome))
  return partida === undefined ? null : `está jogando ${NOME_DO_JOGO[partida.jogo]}`
}

/** "Ana está pescando e Bia está jogando Damas"; `null` = ninguém de `playerIds` joga agora. */
function quemEstaJogando(sala: JogosDaSala, playerIds: ReadonlySet<string>): string | null {
  const frases = sala.players().flatMap(({ playerId, name }) => {
    const joga = playerIds.has(playerId) ? oQueJoga(sala, playerId, name) : null
    return joga === null ? [] : [`${name} ${joga}`]
  })
  if (frases.length <= 1) return frases[0] ?? null
  return `${frases.slice(0, -1).join(', ')} e ${frases[frases.length - 1]}`
}

interface PerguntaDoEnvio {
  /** "Ana está pescando". */
  quem: string
  enviar: () => void
}

interface PerguntaDoEnvioState {
  pergunta: PerguntaDoEnvio | null
  /** "Enviar mesmo assim" (`true`) ou "Esperar": sem resposta, nada vai. */
  responder: (enviar: boolean) => void
}

export const usePerguntaDoEnvio = create<PerguntaDoEnvioState>((set, get) => ({
  pergunta: null,
  responder: (enviar) => {
    const { pergunta } = get()
    set({ pergunta: null })
    if (enviar) pergunta?.enviar()
  },
}))

/** Alguém no meio de um jogo: a pergunta abre, e só o "Enviar mesmo assim" chama `enviar`. `false` = ninguém joga, siga. */
export function perguntarSeJoga(sala: JogosDaSala | null, playerIds: Iterable<string>, enviar: () => void): boolean {
  const quem = sala === null ? null : quemEstaJogando(sala, new Set(playerIds))
  if (quem === null) return false
  usePerguntaDoEnvio.setState({ pergunta: { quem, enviar } })
  return true
}
