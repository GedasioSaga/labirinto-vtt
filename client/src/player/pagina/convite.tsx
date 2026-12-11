// ENTRAR PELO LOBBY (`main.tsx`, B5b): o convite no fragmento da URL e as telas de "entrando".

import type { Notice } from './tipos'
import { NAME_MAX_LENGTH, JOIN_CODE_LENGTH } from '../../net/protocol'
import { lerBilheteSemConferir } from '../../lib/nuvem/bilhete'
import { normalizeJoinCode } from './memoriaDaEntrada'
import type { PlayerConnection, PlayerState } from '../playerConnection'
import { type ReactNode, useSyncExternalStore, useEffect, useRef } from 'react'
import { HANDSHAKE_DEADLINE_MS } from './constantes'
import { Screen } from './telasDeEntrada'

/**
 * ENTRAR PELO LOBBY ("Entrar na mesa agora", 06/11/2026): o bilhete que o site
 * assinou chega no fragmento `#entrar=`, e dele saem o código da sala e o nome
 * para a tela. Quem decide se entra é o mestre; aqui é só leitura.
 */
export interface Convite {
  bilhete: string
  code: string
  nome: string
}

/** `nenhum` = página aberta sem `#entrar=`; `torto` = veio, mas não tem a forma de um bilhete v1. */
export type ConviteNaUrl = { tipo: 'nenhum' } | { tipo: 'torto' } | { tipo: 'convite'; convite: Convite }

export const CONVITE_VENCEU: Notice = { text: 'O convite venceu: volte ao Lobby e clique de novo.', tone: 'error' }

/** Antes do `welcome` a queda não é recusa: o convite pode valer ainda, mas só o Lobby dá outro. */
export const CONVITE_SEM_CONEXAO: Notice = { text: 'A conexão com o mestre caiu: volte ao Lobby e clique de novo.', tone: 'error' }

/** O motivo que `EntradaPeloConvite` dá quando o mestre não responde no prazo do "Conectando…" da sessão. */
export const CONVITE_SEM_RESPOSTA = 'sem_resposta'

/** O mesmo aviso da sessão ("A sala … não respondeu."), com o caminho de volta do convite. */
export function conviteSemResposta(code: string): Notice {
  return {
    text: `A mesa online ${code} não respondeu. O Labirinto precisa estar aberto no computador do mestre, com a mesa online no ar: volte ao Lobby e clique de novo.`,
    tone: 'error',
  }
}

/** O nome do bilhete conta letras (até 32); o `join` conta unidades UTF-16. Corta sem partir emoji ao meio. */
function nomeQueCabeNoJoin(nome: string): string {
  let cabe = ''
  for (const letra of Array.from(nome.trim())) {
    if (cabe.length + letra.length > NAME_MAX_LENGTH) break
    cabe += letra
  }
  return cabe
}

/** Puro: lê o `#entrar=<bilhete>` do fragmento, sem conferir assinatura (o jogador não tem a chave). */
export function conviteDoFragmento(fragmento: string): ConviteNaUrl {
  const bilhete = new URLSearchParams(fragmento.replace(/^#/, '')).get('entrar')
  if (bilhete === null) return { tipo: 'nenhum' }
  const dados = lerBilheteSemConferir(bilhete)
  if (dados === null) return { tipo: 'torto' }
  const code = normalizeJoinCode(dados.sala)
  const nome = nomeQueCabeNoJoin(dados.nome)
  if (code.length !== JOIN_CODE_LENGTH || nome.length === 0) return { tipo: 'torto' }
  return { tipo: 'convite', convite: { bilhete, code, nome } }
}

/**
 * O bilhete sai do endereço assim que é lido: não fica no histórico, no
 * "copiar link" nem no Voltar. `replaceState` não recarrega a página. Nunca vai
 * para storage — vale uma vez e por 2 minutos, e quem o guarda é a conexão.
 */
export function apagarConviteDaUrl(): void {
  try {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`)
  } catch {
    // Navegador que recusa `replaceState` (página em sandbox): o bilhete, de uso único, vence em 2 min.
  }
}

/**
 * ENTRAR PELO LOBBY: enquanto o mestre não aceita o bilhete, a tela só diz
 * quem está entrando. Recusado antes do `welcome`, avisa `onRecusa` — o
 * formulário volta sem passar pela tela de erro da sessão. Depois do `welcome`
 * é a sessão de sempre (quedas e erros incluídos).
 */
export function EntradaPeloConvite({ connection, nome, onRecusa, onCancel, children }: { connection: PlayerConnection; nome: string; onRecusa: (reason: string) => void; onCancel: () => void; children: ReactNode }) {
  const state: PlayerState = useSyncExternalStore(connection.subscribe, connection.getState)
  const entrou = state.playerId !== undefined
  const recusa = !entrou && state.status === 'error' ? (state.error ?? 'unknown') : null
  const esperando = !entrou && state.status === 'connecting'
  useEffect(() => {
    if (recusa !== null) onRecusa(recusa)
  }, [recusa, onRecusa])
  // O `onRecusa` de agora, sem reiniciar o prazo a cada render de quem o passa.
  const recusarAgora = useRef(onRecusa)
  useEffect(() => {
    recusarAgora.current = onRecusa
  })
  // O mesmo prazo do "Conectando…" da sessão: sem resposta do mestre, "Entrando como…" não fica parado na tela.
  useEffect(() => {
    if (!esperando) return
    const relogio = setTimeout(() => recusarAgora.current(CONVITE_SEM_RESPOSTA), HANDSHAKE_DEADLINE_MS)
    return () => clearTimeout(relogio)
  }, [esperando])
  if (entrou || (state.status !== 'connecting' && recusa === null)) return <>{children}</>
  return <EntrandoComo nome={nome} onCancel={onCancel} />
}

/** "Entrando como Fulano…". Sem `onCancel` (o primeiro quadro, antes de a conexão existir), sem botão. */
export function EntrandoComo({ nome, onCancel }: { nome: string; onCancel?: () => void }) {
  return (
    <Screen>
      <p role="status" aria-live="polite" className="pe-notice">
        Entrando como {nome}…
      </p>
      {onCancel !== undefined && (
        <div className="pe-actions">
          <button type="button" className="pe-btn pe-btn--quieto" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      )}
    </Screen>
  )
}
