// Sessão do jogador (`main.tsx`): a tela fora da mesa (esperando o mestre, conectando, removido, encerrada, erro).

import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { usarMedidaEConversa } from './usarMedidaEConversa'
import type { SessionProps, Notice, ScreenAction } from './tipos'
import type { usarMenusNotasECaminho } from './usarMenusNotasECaminho'
import { WaitingScreen, NO_SEAT_OPTIONS, Screen } from './telasDeEntrada'
import { PlayerScreenAwake } from '../PlayerScreenAwake'
import { CutsceneDeVideoOverlay } from '../../transicoes/CutsceneDeVideoOverlay'
import type { ReactNode } from 'react'
import { HANDSHAKE_DEADLINE_MS } from './constantes'
import { REASON_TEXT } from './memoriaDaEntrada'

type EntradaDeTelaForaDaMesa = Pick<ReturnType<typeof usarEstadoEFerramentas>, 'state'> & Pick<ReturnType<typeof usarMedidaEConversa>, 'reconnecting'> & Pick<SessionProps, 'code' | 'typedName' | 'hostName' | 'connection' | 'onLeave' | 'onQuit'> & Pick<ReturnType<typeof usarMenusNotasECaminho>, 'screenAwake' | 'handshakeOverdue' | 'setAttempt'>

/**
 * O fim do `Session`: a espera e as telas de texto, com os mesmos textos e botões de antes.
 */
export function telaForaDaMesa(ctx: EntradaDeTelaForaDaMesa) {
  const { state, reconnecting, code, typedName, hostName, connection, onLeave, onQuit, screenAwake, handshakeOverdue, setAttempt } = ctx
  // `playing` sem mapa é o intervalo entre o resume e o primeiro snapshot: mesma espera.
  if (state.status === 'waiting' || state.status === 'playing') {
    return (
      <>
        {reconnecting}
        <WaitingScreen
          code={code}
          typedName={typedName}
          hostName={hostName}
          semMapa={state.semMapa === true}
          seatOptions={state.seatOptions ?? NO_SEAT_OPTIONS}
          seatClaim={state.seatClaim}
          onClaimSeat={(tokenId) => connection.claimSeat(tokenId)}
          // Trocar de nome NÃO esquece o resume: o mestre reaproveita o mesmo
          // registro e só troca o nome, sem virar um segundo jogador na lista.
          onRename={() => onLeave({ text: 'Escolha outro nome e entre de novo.', tone: 'info' })}
          onLeave={onQuit}
        />
        <PlayerScreenAwake active={screenAwake} />
        {/* CUTSCENE EM VÍDEO: quem ainda espera um personagem também está na conta da mesa (baixa e avisa "pronta"); tem de ver o vídeo. */}
        <CutsceneDeVideoOverlay cutscene={state.cutsceneVideo} aoTerminar={(exibicao) => connection.terminarCutsceneVideo(exibicao)} aoFalhar={(exibicao) => connection.falharCutsceneVideo(exibicao)} />
      </>
    )
  }

  let message: string
  let tone: Notice['tone'] = 'info'
  /** O que a frase não cabe: explicação, prova de vida, lista do que conferir. */
  let detail: ReactNode = null
  const actions: ScreenAction[] = []
  switch (state.status) {
    case 'connecting':
      if (handshakeOverdue) {
        // Sem `bad_code` nem `close`: o mestre simplesmente não respondeu. A
        // tela não tem como saber QUAL das causas é, então lista as três e
        // deixa o jogador conferir — chutar uma delas seria mentir.
        tone = 'error'
        message = `A mesa online ${code} não respondeu.`
        detail = (
          <div className="pe-explain">
            <p className="pe-hint">
              A conexão com o computador do mestre abriu, mas ninguém respondeu em{' '}
              {Math.round(HANDSHAKE_DEADLINE_MS / 1000)} segundos.
            </p>
            <ul className="pe-checklist">
              <li>O Labirinto precisa estar aberto no computador do mestre, com a mesa online no ar.</li>
              <li>Você e ele precisam estar na mesma rede — o mesmo Wi-Fi da casa.</li>
              <li>Confira o código com ele: você entrou com {code}.</li>
            </ul>
          </div>
        )
        actions.push({
          label: 'Reconectar',
          primary: true,
          // Reinicia o prazo: sem isto a tela voltaria a "Conectando…" e ficaria
          // lá para sempre, porque o estado já era `connecting` antes do clique.
          run: () => {
            setAttempt((n) => n + 1)
            connection.reconnect()
          },
        })
        actions.push({ label: 'Entrar em outra mesa online', run: () => onQuit() })
      } else {
        message = 'Conectando…'
        detail = (
          <p className="pe-live">
            <span className="pe-dot" aria-hidden="true" />
            <span>Procurando a mesa online {code} na rede.</span>
          </p>
        )
        // Desistir no meio da espera é direito dele, e volta ao formulário com
        // código e nome preenchidos. Discreto de propósito: a ação esperada é esperar.
        actions.push({ label: 'Cancelar', run: () => onLeave() })
      }
      break
    case 'kicked':
      message = 'Você foi removido da mesa online pelo mestre.'
      actions.push({ label: 'Voltar', primary: true, run: () => onLeave() })
      break
    case 'closed':
      // Sem Reconectar: a sala não existe mais.
      message = 'O mestre encerrou a mesa online.'
      actions.push({ label: 'Voltar', primary: true, run: () => onLeave() })
      break
    case 'replaced':
      // A mesma pessoa, noutra aba: a mesa segue lá. "Usar aqui" traz a
      // sessão para esta aba (e a outra recebe este mesmo aviso). Sair não
      // esquece o resume: ele é o da outra aba também.
      message = 'Você abriu a mesa online em outra aba ou aparelho.'
      detail = <p className="pe-hint">Sua ficha e o que você já explorou continuam lá. Para jogar por esta tela, toque em Usar aqui.</p>
      actions.push({ label: 'Usar aqui', primary: true, run: () => connection.reconnect() })
      actions.push({ label: 'Sair', run: () => onLeave() })
      break
    case 'error': {
      const reason = state.error ?? 'unknown'
      tone = 'error'
      message = REASON_TEXT[reason] ?? `Erro: ${reason}`
      if (reason === 'connection_lost') {
        actions.push({ label: 'Reconectar', primary: true, run: () => connection.reconnect() })
        // Beco sem saída até aqui: o único botão tentava a MESMA sala, e quando
        // ela não existe mais (o mestre fechou o app, o Wi-Fi do celular mudou)
        // o jogador ficava preso na mensagem, sem caminho de volta. Esquece o
        // resume: retomar aquela sessão é justamente o que não funciona mais.
        actions.push({ label: 'Entrar em outra mesa online', run: () => onQuit() })
      } else {
        // Código errado volta ao formulário COM o que ele digitou: o nome estava certo.
        actions.push({
          label: 'Corrigir e entrar de novo',
          primary: true,
          run: () => onLeave({ text: message, tone: 'error', reason }),
        })
      }
      break
    }
  }

  return (
    <Screen>
      <p role="status" aria-live="polite" className={tone === 'error' ? 'pe-notice pe-notice--error' : 'pe-notice'}>
        {message}
      </p>
      {detail}
      {actions.length > 0 && (
        <div className="pe-actions">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={action.primary === true ? 'pe-btn pe-btn--primary' : 'pe-btn'}
              onClick={action.run}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </Screen>
  )
}
