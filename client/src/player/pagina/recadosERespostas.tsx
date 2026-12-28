// Sessão do jogador (`main.tsx`), tela da mesa: o alarme, o cronômetro, a chegada e os recados, as respostas do mestre, a troca,
// a pausa, o congelado, o chamado, o teste secreto e o ruído.

import type { usarMedidaEConversa } from './usarMedidaEConversa'
import type { calcularTelaDaMesa } from './calcularTelaDaMesa'
import type { usarRevelacaoECartoes } from './usarRevelacaoECartoes'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { SessionProps, EstadoNaMesa } from './tipos'
import type { usarPinoAbertoEPuzzle } from './usarPinoAbertoEPuzzle'
import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import { PlayerAlarmBanner } from '../PlayerAlarmBanner'
import { CronometrosDaMesa } from './Cronometro'
import { SonsPelaPorta } from './SonsPelaPorta'
import { tremer } from '../../components/batalha/EfeitosDaBatalha'
import { PlayerNoteCard, ARRIVAL_CARD_TITLE } from '../PlayerNoteCard'
import { formatNoteTime } from '../PlayerNotebook'
import { letterTitle } from '../../lib/correio'
import { tokenActionNoticeText, actedOnTitle } from '../tokenCard'
import { doorRequestText } from '../PlayerDoorNotice'
import { PlayerTradeCard } from '../PlayerTradeCard'
import { PlayerCallButton } from '../PlayerCallButton'
import { PlayerSecretCheckCard, SECRET_CHECK_NOTICE_TEXT } from '../PlayerSecretCheckCard'
import { PlayerNoiseCue } from '../PlayerNoiseCue'

type EntradaDeRecadosERespostas = Pick<ReturnType<typeof usarMedidaEConversa>, 'closeArrival'> & Pick<ReturnType<typeof calcularTelaDaMesa>, 'noCardOnTop' | 'clueCardOpen' | 'actionReply'> & Pick<ReturnType<typeof usarRevelacaoECartoes>, 'awayNotes' | 'closeAwayNotes' | 'closeNote' | 'closeActionReply' | 'closeDoorReply' | 'closeActedOn' | 'closeRoomText'> & Pick<ReturnType<typeof usarFichasEInventario>, 'tradeStock'> & Pick<SessionProps, 'connection'> & Pick<ReturnType<typeof usarPinoAbertoEPuzzle>, 'avisoCongelado'> & Pick<ReturnType<typeof usarEstadoEFerramentas>, 'mapaQueTreme'> & {
  state: EstadoNaMesa
}

/** O tremor do zero do cronômetro: o do meio da batalha (o mesmo invólucro do mapa, 220 ms). */
const TREMOR_DO_ZERO_PX = 7

/**
 * Os recados e as respostas da mesa, na mesma ordem de antes (antes do cartão do bilhete, que fica no `main.tsx`).
 */
export function recadosERespostas(ctx: EntradaDeRecadosERespostas) {
  const {
    state, closeArrival, noCardOnTop, clueCardOpen, awayNotes, closeAwayNotes, closeNote, actionReply, closeActionReply, closeDoorReply, closeActedOn,
    closeRoomText, tradeStock, connection, avisoCongelado, mapaQueTreme,
  } = ctx
  return (
    <>
      {state.alarm && (
        // `key` no id: alarme novo remonta a faixa (anima, anuncia e vibra de novo).
        <PlayerAlarmBanner key={state.alarm.id} id={state.alarm.id} text={state.alarm.text} vibrationTarget={typeof navigator === 'undefined' ? undefined : navigator} />
      )}
      {/* CRONÔMETRO do mestre: no alto, abaixo do alarme; conta sozinho a partir da chegada. No zero
          com a frase e o tremor, o mapa treme junto da frase, sem o recado "Tudo treme!". */}
      <CronometrosDaMesa cronometros={state.cronometros} onTremor={() => tremer(mapaQueTreme.current, TREMOR_DO_ZERO_PX)} />
      {/* SOM PELA PORTA: a frase do que as fichas dela ouvem do som das salas, embaixo do mapa. */}
      <SonsPelaPorta lista={state.somPelaPorta} />
      {state.arrival ? (
        // TEXTO DE CHEGADA: o mesmo cartão, no mesmo lugar do recado. Os
        // outros esperam, guardados, até este fechar.
        <PlayerNoteCard
          key={`chegada-${state.arrival.id}`}
          title={ARRIVAL_CARD_TITLE}
          text={state.arrival.text}
          onClose={closeArrival}
          escapeCloses={noCardOnTop && !clueCardOpen}
        />
      ) : awayNotes.length > 0 ? (
        // ENQUANTO VOCÊ ESTEVE FORA: os recados que chegaram com ele fora do
        // ar, em ordem. O recado e o texto da Sala esperam ele fechar, um
        // cartão de cada vez no mesmo lugar.
        <PlayerNoteCard
          title={`Enquanto você esteve fora (${awayNotes.length})`}
          onClose={closeAwayNotes}
          escapeCloses={noCardOnTop && !clueCardOpen}
        >
          <ol className="pp-notebook">
            {awayNotes.map((note) => (
              <li key={note.id} className="pp-notebook__item">
                <span className="pp-notebook__meta">{formatNoteTime(note.at)} · Mestre:</span> {note.text}
              </li>
            ))}
          </ol>
        </PlayerNoteCard>
      ) : (
        state.note && (
          // `key` no id: recado novo com outro aberto remonta o cartão (e a entrada anima de novo).
          // ABALO: o mesmo cartão, com a seta e a vibração de quem está na cena da origem.
          // CORREIO: o bilhete de um colega diz de quem é e por onde veio, no lugar de "Recado do mestre".
          <PlayerNoteCard
            key={state.note.id}
            title={state.note.from !== undefined && state.note.via !== undefined ? letterTitle(state.note.from, state.note.via) : undefined}
            text={state.note.text}
            onClose={closeNote}
            escapeCloses={noCardOnTop && !clueCardOpen}
            onlyYou={state.note.onlyYou === true}
            seta={state.note.seta}
            forte={state.note.forte === true}
          />
        )
      )}
      {/* AGIR SOBRE UMA FICHA: a resposta do mestre em TEXTO (o que o NPC
          responde), só a quem pediu. O mesmo cartão do recado, e a mesma
          fila: espera a chegada, os recados de fora e o recado fecharem, e o
          texto da sala espera por ela. */}
      {actionReply !== null && state.tokenAction && !state.note && !state.arrival && awayNotes.length === 0 && (
        <PlayerNoteCard
          key={state.tokenAction.id}
          title={tokenActionNoticeText(state.tokenAction)}
          text={actionReply}
          onClose={closeActionReply}
          escapeCloses={noCardOnTop && !clueCardOpen}
        />
      )}
      {/* PORTA TRANCADA (caça J3): a "Resposta só para <jogador>" do mestre
          ao pedido da porta. O mesmo cartão da resposta da ação de ficha, com
          o veredito no alto ("O mestre abriu", "A porta não abre"), na mesma
          fila, logo depois dela. */}
      {state.doorReply && actionReply === null && !state.note && !state.arrival && awayNotes.length === 0 && (
        <PlayerNoteCard
          key={state.doorReply.id}
          title={doorRequestText(state.doorReply.answer)}
          text={state.doorReply.reply}
          onClose={closeDoorReply}
          escapeCloses={noCardOnTop && !clueCardOpen}
        />
      )}
      {/* AGIR SOBRE UMA FICHA, do outro lado: o mestre deixou um colega
          fazer algo com a ficha DELE. Mesma fila do cartão da resposta,
          logo depois dela (e da resposta da porta). */}
      {state.actedOn && actionReply === null && !state.doorReply && !state.note && !state.arrival && awayNotes.length === 0 && (
        <PlayerNoteCard
          key={state.actedOn.id}
          title={actedOnTitle(state.actedOn)}
          text={state.actedOn.text}
          onClose={closeActedOn}
          escapeCloses={noCardOnTop && !clueCardOpen}
        />
      )}
      {/* TEXTO DA SALA: o mesmo cartão, com o nome da Sala no alto. Um
          cartão de cada vez no mesmo lugar: com recado aberto, o texto da
          sala espera o recado fechar em vez de ficar por baixo dele. */}
      {state.roomText && !state.note && !state.arrival && awayNotes.length === 0 && actionReply === null && !state.doorReply && !state.actedOn && (
        <PlayerNoteCard
          key={state.roomText.id}
          title={state.roomText.title || 'Ao entrar'}
          text={state.roomText.text}
          onClose={closeRoomText}
          escapeCloses={noCardOnTop && !clueCardOpen}
        />
      )}
      {state.troca && (
        // MOEDAS E TROCA: a oferta do mestre, embaixo, sem brigar com o recado no alto.
        // `key` no offerId: oferta nova remonta o cartão (a contraproposta aberta não sobra).
        <PlayerTradeCard
          key={state.troca.offerId}
          troca={state.troca}
          mochila={tradeStock.items}
          moedas={tradeStock.moedas}
          onAnswer={(accept) => void connection.answerTrade(accept)}
          onCounter={(itemIds, moedas) => void connection.counterTrade(itemIds, moedas)}
          onDismiss={() => connection.dismissTrade()}
        />
      )}
      {state.paused && (
        // Fixo enquanto durar a pausa: é o que explica por que a ficha volta ao lugar.
        <p className="pp-notice pp-notice--pause" role="status" aria-live="polite">
          {state.pausaDoCronometro ? 'Cena parada' : 'O mestre está com o outro grupo'}
        </p>
      )}
      {!state.paused && avisoCongelado !== null && (
        // CONGELAR FICHA: fixo enquanto o mestre segura a ficha dele, no lugar
        // da pausa — com a cena pausada, o aviso dela já diz que nada anda.
        <p className="pp-notice pp-notice--congelado" role="status" aria-live="polite">
          {avisoCongelado}
        </p>
      )}
      <PlayerCallButton call={state.call} onRaise={(reason, text) => connection.raiseHand(reason, text)} onLower={() => connection.lowerHand()} />
      {state.secretCheck && (
        // `key` no id: pedido novo com outro aberto começa com o campo vazio.
        <PlayerSecretCheckCard key={state.secretCheck.id} label={state.secretCheck.label} onAnswer={(result) => connection.answerSecretCheck(result)} />
      )}
      {state.secretCheckNotice && !state.secretCheck && (
        // No lugar do cartão que acabou de fechar; um pedido novo toma o lugar do aviso.
        <p key={state.secretCheckNotice.id} className="pp-notice pp-notice--secret" role="status" aria-live="polite">
          {SECRET_CHECK_NOTICE_TEXT[state.secretCheckNotice.kind]}
        </p>
      )}
      {state.noise && (
        // `key` no id: ruído novo remonta o aviso, e a entrada e o prazo da saída recomeçam.
        <PlayerNoiseCue key={state.noise.id} dir={state.noise.dir} oQue={state.noise.oQue} som={state.noise.som} />
      )}
    </>
  )
}
