// Sessão do jogador (`main.tsx`), tela da mesa: os cartões (nota, pino, item, espiar, ficha alheia, documentos,
// inventário, ficha de personagem, pistas) e os avisos de alavanca, item e loja.

import type { usarMenusNotasECaminho } from './usarMenusNotasECaminho'
import { AvisoDoPino } from '../pinos/PapelDoPino'
import { useDoPinoNovo } from '../pinos/doPinoNovo'
import type { usarRevelacaoECartoes } from './usarRevelacaoECartoes'
import type { usarPinoAbertoEPuzzle } from './usarPinoAbertoEPuzzle'
import type { SessionProps, EstadoNaMesa } from './tipos'
import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { usarDocumentos } from './usarDocumentos'
import type { calcularTelaDaMesa } from './calcularTelaDaMesa'
import type { usarMedidaEConversa } from './usarMedidaEConversa'
import { PersonalNoteDraft } from '../PlayerPersonalNotes'
import { addPersonalNote, newPersonalNoteId } from '../personalNotes'
import { PlayerPinCard } from '../PlayerPinCard'
import { NO_STAIRS, withGive, RECARGA_SEM_A_FICHA, RECARGA_NA_BATALHA, PADRAO_SEM_A_FICHA } from './constantes'
import { PlayerPinChooser } from '../PlayerPinChooser'
import { PlayerItemCard } from '../PlayerItemCard'
import { isPlayerSafePinImage } from '../../lib/pins'
import { carriedItemsOf } from '../../lib/items'
import type { CarriedItem, Token } from '../../types/map'
import { moedasDe } from '../../lib/troca'
import { revelacaoDoPino } from '../../cenario/revelacao/doPino'
import { PlayerPeek } from '../PlayerPeek'
import { PlayerTokenCard } from '../PlayerTokenCard'
import { giveChoiceFor } from '../tokenCard'
import { GavetaDeDocumentos } from '../PlayerDocumentos'
import { PlayerInventory } from '../PlayerInventory'
import { PlayerFicha } from '../PlayerFicha'
import { escolherImagemNoAparelho } from '../imagemDoAparelho'
import { PlayerClueCard } from '../PlayerClues'
import { leverNoticeText } from '../leverNotice'
import { AvisoDoItem } from '../AvisoDoItem'
import { compraNoticeText } from '../compraNotice'

type EntradaDeCartoesDaMesa = Pick<ReturnType<typeof usarMenusNotasECaminho>, 'noteDraft' | 'changePersonalNotes' | 'setNoteDraft' | 'cancelNoteDraft' | 'setOpenTokenId'> & Pick<ReturnType<typeof usarRevelacaoECartoes>, 'shownPin' | 'closeShownPin' | 'pinChoice' | 'choosePin' | 'closePinChoice' | 'closeItemCard' | 'closePinPeloCartao' | 'abrirRevelacao' | 'closePeek' | 'openToken' | 'closeTokenCard' | 'openClue' | 'closeClue' | 'semPinoNaTela' | 'closeShownClue'> & Pick<ReturnType<typeof usarPinoAbertoEPuzzle>, 'openPin' | 'itemAberto' | 'itemAbertoLonge' | 'openPinFar' | 'openPinCongelado' | 'openPinABordo' | 'pinTravelers' | 'alcancaPinoAberto' | 'longeDaBanca' | 'examinarPuzzle'> & Pick<SessionProps, 'connection'> & Pick<ReturnType<typeof usarEstadoEFerramentas>, 'setOpenPinId'> & Pick<ReturnType<typeof usarFichasEInventario>, 'map' | 'ownTokens' | 'servePersonagens' | 'inventory' | 'canOpenInventory' | 'inventoryList' | 'closeInventory' | 'itemTexts' | 'ficha' | 'closeFicha' | 'inventarioDoPersonagem'> & Pick<ReturnType<typeof usarDocumentos>, 'gavetaDeDocumentos' | 'linhasDosDocumentos' | 'lerDaLista' | 'fecharGavetaDeDocumentos'> & Pick<ReturnType<typeof calcularTelaDaMesa>, 'noCardOnTop'> & Pick<ReturnType<typeof usarMedidaEConversa>, 'askCluePeers'> & {
  state: EstadoNaMesa
}

/** O que o balcão mostra dela: a mochila das fichas dela e a bolsa. Com mais de uma ficha não se sabe quem paga, e a bolsa não aparece. */
function oQueElaLeva(tokens: readonly Token[], ownTokens: readonly string[]): { mochila: CarriedItem[]; moedas: number | undefined } {
  const dela = tokens.filter((token) => ownTokens.includes(token.id))
  return { mochila: dela.flatMap((token) => carriedItemsOf(token)), moedas: dela.length === 1 ? moedasDe(dela[0]) : undefined }
}

/**
 * Os cartões da mesa, na mesma ordem de antes.
 */
export function cartoesDaMesa(ctx: EntradaDeCartoesDaMesa) {
  const {
    noteDraft, changePersonalNotes, setNoteDraft, cancelNoteDraft, shownPin, closeShownPin, openPin, pinChoice, state, choosePin, closePinChoice,
    itemAberto, closeItemCard, itemAbertoLonge, connection, closePinPeloCartao, abrirRevelacao, openPinFar, openPinCongelado, openPinABordo,
    pinTravelers, setOpenPinId, alcancaPinoAberto, longeDaBanca, examinarPuzzle, closePeek, openToken, map, closeTokenCard, ownTokens, setOpenTokenId,
    gavetaDeDocumentos, servePersonagens, linhasDosDocumentos, lerDaLista, fecharGavetaDeDocumentos, inventory, canOpenInventory, inventoryList,
    closeInventory, itemTexts, ficha, closeFicha, inventarioDoPersonagem, openClue, closeClue, noCardOnTop, askCluePeers, semPinoNaTela,
    closeShownClue,
  } = ctx
  return (
    <>
      {noteDraft && (
        <PersonalNoteDraft
          onSave={(text) => {
            const { mapId, x, y } = noteDraft
            changePersonalNotes((notes) => addPersonalNote(notes, { id: newPersonalNoteId(), mapId, x, y, text }))
            setNoteDraft(null)
          }}
          onCancel={cancelNoteDraft}
        />
      )}
      {/* O pino pode sumir do recorte enquanto o cartão está aberto (o token
          andou, o mestre escondeu): sem pino no mapa novo, o cartão fecha
          sozinho em vez de mostrar um texto que o jogador não pode mais ver. */}
      {/* "Mostrar agora a…": o mestre abriu este cartão aqui. Só lê — chega
          sem posição (`PinCard`), então não oferece passar, pegar nem
          comprar; `key` no id remonta a cada envio (e o foco vai de novo ao
          "Fechar"). Fica no lugar do cartão do pino, da escolha e da ficha. */}
      {shownPin && <PlayerPinCard key={`mostrado-${shownPin.id}`} pin={shownPin.pin} stairs={NO_STAIRS} onClose={closeShownPin} jeito={state.pinoAconteceu?.vez === shownPin.id ? state.pinoAconteceu.dados.mostrar : undefined} />}
      {/* DOIS PINOS NO MESMO PONTO: a escolha sai do recorte, a mesma fonte que desenha. */}
      {!shownPin && openPin === null && pinChoice.length > 0 && (
        <PlayerPinChooser pins={pinChoice} stairs={state.map.stairs} onChoose={choosePin} onClose={closePinChoice} />
      )}
      {!shownPin && itemAberto !== null && (
        <PlayerItemCard
          key={itemAberto.id}
          item={itemAberto.item}
          textoDoPino={itemAberto.forma === 'pino' ? itemAberto.pin.description : undefined}
          onClose={closeItemCard}
          longe={itemAbertoLonge}
          takeWaiting={state.item?.phase === 'sent' && !state.item.direct}
          onTake={() => {
            // Mesma regra do "Pegar" do pino: enviado, o cartão sai e a espera fica no aviso.
            if (connection.takePin(itemAberto.id)) closeItemCard()
          }}
        />
      )}
      <AvisoDoPino />
      {!shownPin && openPin && itemAberto === null && (
        <PlayerPinCard
          pin={openPin}
          pinoNovo={
            openPin.estilo === undefined
              ? undefined
              : {
                  jeito: useDoPinoNovo.getState().jeito,
                  anotar: (nota) => void connection.mandarPino({ type: 'pino.notar', pinId: openPin.id, nota }),
                  resolver: (resolvido) => void connection.mandarPino({ type: 'pino.resolver', pinId: openPin.id, resolvido }),
                  chamar: () => {
                    // O chamado aparece no mapa: o cartão sai da frente.
                    if (connection.sendSignal(openPin.x, openPin.y)) setOpenPinId(null)
                  },
                  guardar: () => void connection.mandarPino({ type: 'pino.guardar', pinId: openPin.id }),
                }
          }
          stairs={state.map.stairs}
          onClose={closePinPeloCartao}
          onRead={(pinId) => connection.markPinRead(pinId)}
          onVerAnimacao={
            openPin.kind === 'exclamacao' && openPin.cenario && isPlayerSafePinImage(openPin.image)
              ? () => {
                  // Sem `pinId`: rever a animação não é ler de novo (fechar não avisa o host).
                  const dados = revelacaoDoPino(openPin)
                  if (dados !== null) abrirRevelacao(dados)
                }
              : undefined
          }
          travelWaiting={state.travel?.phase === 'waiting'}
          watching={(state.passageWatch ?? []).includes(openPin.id)}
          onWatch={(on) => connection.watchPassage(openPin.id, on)}
          longe={openPinFar}
          congelado={openPinCongelado}
          aBordo={openPinABordo}
          travelers={pinTravelers}
          onRequestTravel={(exitId, tokenIds) => {
            // Pedido enviado, o cartão sai: a espera fica no aviso de baixo,
            // e o mapa volta inteiro à vista enquanto o mestre decide.
            if (connection.requestTravel(openPin.id, exitId, tokenIds)) setOpenPinId(null)
          }}
          takeWaiting={state.item?.phase === 'sent' && !state.item.direct}
          onTakeItem={() => {
            // Mesma regra do pedido de passagem: enviado, o cartão sai e a espera fica no aviso.
            if (connection.takePin(openPin.id)) setOpenPinId(null)
          }}
          // CABINE DE TRANSPORTE: o cartão fica aberto — ele diz que a cabine foi chamada.
          onChamarCabine={() => connection.callCabine(openPin.id)}
          onPullLever={() => {
            // Puxou, o cartão sai: o mapa volta inteiro à vista para o jogador ver a porta mexer.
            if (connection.pullLever(openPin.id)) setOpenPinId(null)
          }}
          // FECHADURA COM SEGREDO: o cartão fica aberto; a resposta do host aparece nele.
          onTryLock={(tentativa) => connection.answerLock(openPin.id, tentativa)}
          lockPhase={state.lockAnswer?.pinId === openPin.id ? state.lockAnswer.phase : undefined}
          // LOJA COM PREÇOS: o cartão fica aberto — quem compra continua olhando a banca, e o pedido aparece nela.
          onBuy={(itemId) => connection.buy(openPin.id, itemId)}
          compra={state.compra?.pinId === openPin.id ? state.compra : undefined}
          // A LOJA: pedido enviado, o cartão sai; a vitrine volta e abre por cima do mapa.
          onEntrarNaLoja={() => {
            if (connection.entrarNaLoja(openPin.id)) setOpenPinId(null)
          }}
          // O BALCÃO DA LOJA: a conversa com o lojista fica no cartão e acaba quando ele fecha.
          balcao={{
            longe: longeDaBanca,
            ...oQueElaLeva(state.map.tokens, ownTokens),
            conversa: state.balcao?.pinId === openPin.id ? state.balcao : undefined,
            onFalar: () => connection.falarNoBalcao(openPin.id),
            onVender: (vagaId) => connection.venderNoBalcao(openPin.id, vagaId),
            onSair: connection.sairDoBalcao,
          }}
          peekWaiting={state.pinPeek?.phase === 'waiting'}
          onPeek={() => {
            // ESPIAR: o cartão sai para o quadro do outro lado tomar o lugar
            // dele; a recusa, se vier, aparece no aviso de baixo.
            if (connection.peek(openPin.id)) setOpenPinId(null)
          }}
          // O cartão fica aberto: a barra aparece (ou some) nele quando o recorte novo chega.
          onBarrar={alcancaPinoAberto ? (on) => connection.barPin(openPin.id, on) : undefined}
          // ALQUIMIA "Usar a mesa": pedido enviado, o cartão sai; a bancada volta e abre por cima do mapa.
          onUsarAMesa={() => {
            if (connection.pedirAlquimia(openPin.id)) setOpenPinId(null)
          }}
          // CASSINO "Jogar": o mestre confere que ela está encostada, e a máquina abre por cima do mapa.
          onJogarNoCassino={() => {
            if (connection.pedirCassino(openPin.id)) setOpenPinId(null)
          }}
          // PESCA "Jogador toca no pino": pedido enviado, o cartão sai; o convite volta e abre a tela da pesca.
          onPescar={() => {
            if (connection.pedirPesca(openPin.id)) setOpenPinId(null)
          }}
          // TIRO "Jogador toca no pino": o mesmo caminho; o convite volta e abre a barraca.
          onAtirar={() => {
            if (connection.pedirTiro(openPin.id)) setOpenPinId(null)
          }}
          // FOGO "Apagar o fogo": o mesmo caminho; o convite volta (sozinho) e abre a tela do fogo.
          onApagarFogo={() => {
            if (connection.pedirFogo(openPin.id)) setOpenPinId(null)
          }}
          // BOLHA "Apagar com bolhas": o mesmo caminho; o convite volta (sozinho) e abre a tela da bolha.
          onApagarComBolhas={() => {
            if (connection.pedirBolha(openPin.id)) setOpenPinId(null)
          }}
          // ALAVANCA "Girar a alavanca": o mesmo caminho; o convite volta (sozinho) e abre a tela da alavanca.
          onGirarAlavanca={() => {
            if (connection.pedirAlavanca(openPin.id)) setOpenPinId(null)
          }}
          // PUZZLE "Examinar": pedido enviado, o cartão sai; a vista volta e abre a tela do puzzle.
          onExaminar={() => examinarPuzzle(openPin.id)}
        />
      )}
      {/* ESPIAR PELA PASSAGEM: o recorte do outro lado, por alguns segundos. Nunca entra no mapa. */}
      {state.pinPeek?.phase === 'showing' && (
        <PlayerPeek
          key={state.pinPeek.id}
          view={state.pinPeek.view}
          durationMs={state.pinPeek.durationMs}
          onClose={closePeek}
          floorColor={state.map.floorStyle.fillColor}
        />
      )}
      {state.pinPeek?.phase === 'rejected' && (
        <p key={state.pinPeek.id} className="pp-notice" role="status" aria-live="polite">
          {state.pinPeek.reason === 'too_soon'
            ? 'Espere um instante para espiar de novo.'
            : state.pinPeek.reason === 'failed'
              ? 'Não deu para ver o outro lado. Tente de novo.'
              : 'Não dá para espiar daqui. Encoste a ficha na passagem.'}
        </p>
      )}
      {/* AGIR SOBRE UMA FICHA: o cartão da ficha alheia. Enviado, ele sai: a
          espera e a resposta ficam no aviso de baixo, e o mapa volta à vista. */}
      {!shownPin && openToken && map && (
        <PlayerTokenCard
          key={openToken.id}
          token={openToken}
          onClose={closeTokenCard}
          waiting={state.tokenAction?.phase === 'waiting'}
          give={withGive(giveChoiceFor(map, ownTokens, openToken.id), (itemId) => {
            if (connection.giveItem(itemId, openToken.id)) setOpenTokenId(null)
          })}
          onSend={(action, text) => {
            if (connection.requestTokenAction(openToken.id, action, text)) setOpenTokenId(null)
          }}
        />
      )}
      {/* DOCUMENTOS (tecla D): a lista para reler, debaixo do botão da barra. Fica aberta embaixo da leitura. */}
      {gavetaDeDocumentos !== null && servePersonagens && (
        <GavetaDeDocumentos linhas={linhasDosDocumentos} instant={gavetaDeDocumentos.instant} onLer={lerDaLista} onClose={fecharGavetaDeDocumentos} />
      )}
      {/* INVENTÁRIO (tecla I): acima dos cartões e dos avisos, abaixo do alarme e da
          reconexão. "Dar a…" e "Pagar a…" são as mesmas mensagens do "Comigo"; a
          recusa do host (`state.item`) aparece dentro dele, porque o aviso de baixo fica atrás do véu. */}
      {inventory !== null && canOpenInventory && (
        <PlayerInventory
          characters={inventoryList}
          instant={inventory.instant}
          notice={state.item}
          onClose={closeInventory}
          onGive={(itemId, toTokenId) => connection.giveItem(itemId, toTokenId)}
          onPay={(toTokenId, moedas) => connection.giveCoins(toTokenId, moedas)}
          onAcender={(tokenId, itemId, acesa) => connection.acenderItem(tokenId, itemId, acesa)}
          onPedir={(pedido) => connection.pedirNaMochila(pedido)}
          onUsar={(tokenId, vagaId, alvoTokenId) => connection.usarItemFora(tokenId, vagaId, alvoTokenId)}
          itemTexts={itemTexts}
        />
      )}
      {/* FICHA DE PERSONAGEM em tela cheia: no mesmo andar do inventário (abaixo do alarme e da reconexão). */}
      {ficha !== null && state.personagens !== undefined && (
        <PlayerFicha
          quemEditaAMecanica="dono"
          sistema={state.sistemaDeRpg}
          personagens={state.personagens.personagens}
          tokens={state.personagens.tokens}
          envio={state.envioDePersonagem}
          instant={ficha.instant}
          onCriar={(tokenId) => connection.criarPersonagem(tokenId)}
          onSalvar={(base, rascunho) => connection.salvarPersonagem(base, rascunho)}
          ajustesPendentes={state.ajustesPendentes}
          ajusteFalhou={state.ajusteFalhou === true}
          onAjustar={(personagemId, ajuste) => connection.ajustarPersonagem(personagemId, ajuste)}
          // Rodada 2 (rede-1): na ordem da batalha, a forma vai só pelo menu da batalha (o host recusa o "Ativar" da ficha).
          personagensNaBatalha={state.batalhaEstado?.cartas.flatMap((carta) => (carta.personagemId === undefined ? [] : [carta.personagemId]))}
          onClose={closeFicha}
          escolherImagem={escolherImagemNoAparelho}
          resumoDoLivro={state.resumoDoLivro}
          livroDeRegras={state.livroDeRegras}
          onPedirLivro={() => connection.pedirLivro()}
          inventarioDe={inventarioDoPersonagem}
          // A sala LAN não manda a mochila da ficha (`paraOFio`): a do jogador é a do boneco.
          mochilaNoBoneco
          onDarItem={(itemId, toTokenId) => void connection.giveItem(itemId, toTokenId)}
          onAcenderItem={(tokenId, itemId, acesa) => void connection.acenderItem(tokenId, itemId, acesa)}
          onUsarItem={(tokenId, vagaId, alvoTokenId) => connection.usarItemFora(tokenId, vagaId, alvoTokenId)}
          // O Recarregar do cartão da arma equipada: o mesmo pedido do inventário (o host recusa na batalha e confere o resto).
          onRecarregarArma={(tokenId, armaVagaId, balaVagaId) =>
            tokenId === undefined ? Promise.resolve(RECARGA_SEM_A_FICHA) : connection.pedirNaMochila({ type: 'mochila.recarregar', tokenId, armaVagaId, balaVagaId })
          }
          motivoDoRecarregar={state.batalhaEstado !== undefined ? RECARGA_NA_BATALHA : null}
          // Bugs de 28/11/2026: a "Arma padrão" pela tela do dono; o host confere que a arma é dele e está equipada.
          onMarcarArmaPadrao={(tokenId, vagaId, marcar) =>
            tokenId === undefined ? Promise.resolve(PADRAO_SEM_A_FICHA) : connection.pedirNaMochila({ type: 'mochila.padrao', tokenId, vagaId, marcar })
          }
        />
      )}
      {/* MINHAS PISTAS: a pista reaberta do Caderno, com "Mostrar para…".
          Some sozinha se sair do caderno (o `clues.book` da volta não a tem). */}
      {openClue && (
        <PlayerClueCard
          key={openClue.id}
          clue={openClue}
          title={openClue.title}
          onClose={closeClue}
          escapeCloses={noCardOnTop}
          share={{
            peers: state.cluePeers,
            result: state.clueShow,
            onAskPeers: askCluePeers,
            onShow: (name) => connection.showClue(openClue.id, name),
          }}
        />
      )}
      {/* O que um colega mostrou: espera a pista aberta fechar, um cartão por vez no mesmo lugar. */}
      {state.shownClue && !openClue && semPinoNaTela && (
        <PlayerClueCard
          key={state.shownClue.id}
          clue={state.shownClue.clue}
          title={`${state.shownClue.from} mostrou: ${state.shownClue.clue.title}`}
          onClose={closeShownClue}
          escapeCloses={noCardOnTop}
          arrivedUnasked
        />
      )}
      {state.lever && (
        <p key={state.lever.id} className="pp-notice" role="status" aria-live="polite">
          {state.lever.frase ?? leverNoticeText(state.lever.phase, state.lever.objeto)}
        </p>
      )}
      {/* `key` no id: aviso novo remonta a linha (anima e anuncia de novo). */}
      {state.item && <AvisoDoItem key={state.item.id} notice={state.item} />}
      {/* LOJA: com o cartão da banca aberto, o pedido aparece nele; fechado, aqui. */}
      {state.compra && openPin?.id !== state.compra.pinId && (
        <p key={state.compra.id} className="pp-notice" role="status" aria-live="polite">
          {compraNoticeText(state.compra)}
        </p>
      )}
    </>
  )
}
