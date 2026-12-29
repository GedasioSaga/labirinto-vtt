// Sessão do jogador (`main.tsx`), tela da mesa: o caminho da régua, as recusas do host, as estátuas, a viagem,
// os menus do toque longo e da ficha e os avisos curtos.

import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { calcularTelaDaMesa } from './calcularTelaDaMesa'
import type { usarMedidaEConversa } from './usarMedidaEConversa'
import type { SessionProps, EstadoNaMesa } from './tipos'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { usarMenusNotasECaminho } from './usarMenusNotasECaminho'
import { PlayerSharedRouteNotice, PlayerRouteShare } from '../PlayerRouteShare'
import { portasDoJogador } from '../fechadura/FechaduraDoJogador'
import { usePedidoDeFechadura } from '../fechadura/pedidoDeFechadura'
import { textoDaRecusaDoObjeto } from '../../net/protocoloDoObjeto'
import { EmpurrarEstatua } from '../puzzle/EmpurrarEstatua'
import { textoDaRecusaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { textoDaRecusaDoDocumento } from '../../net/protocoloDoDocumento'
import { textoDaRecusaDaAlquimia } from '../estadoDaAlquimia'
import { textoDaRecusaDaPesca } from '../estadoDaPesca'
import { textoDaRecusaDaMesa } from '../JogoDeMesaNaTela'
import { textoDaRecusaDoTiro } from '../estadoDoTiro'
import { textoDaRecusaDoFogo } from '../estadoDoFogo'
import { textoDaRecusaDaBolha } from '../estadoDaBolha'
import { textoDaRecusaDaAlavanca } from '../estadoDaAlavanca'
import { AvisoDePistasNovas } from '../AvisoDePistasNovas'
import { AvisoDeViagem } from '../AvisoDeViagem'
import { PASSAGE_OPENED_TEXT } from './constantes'
import { PointActionMenu } from '../PointActionMenu'
import { MenuDaFichaDoJogador } from '../MenuDaFichaDoJogador'
import { pointNoticeText } from '../../lib/pointActions'
import { PlayerDoorNotice, doorRequestText } from '../PlayerDoorNotice'
import { tokenActionNoticeText } from '../tokenCard'
import { HIDE_NOTICE_TEXT } from '../hideNotice'
import { mapSharedNoticeText } from '../PlayerMapShare'
import { hazardNoticeText } from '../../lib/hazards'
import { textoDoFimDaEspera } from '../../lib/encontroMarcado'

type EntradaDeAvisosERecusas = Pick<ReturnType<typeof usarEstadoEFerramentas>, 'measureArmed' | 'measuredRoute' | 'puzzleFechado' | 'revelacao'> & Pick<ReturnType<typeof calcularTelaDaMesa>, 'otherFloor' | 'moveNoticeShown' | 'actionReply' | 'actionNotice'> & Pick<ReturnType<typeof usarMedidaEConversa>, 'dismissSharedRoute' | 'askRoutePeers' | 'openPointMenu' | 'menuDaFichaAberto' | 'auraDoMenu' | 'jeitoDoMenu' | 'closeWaitEnded'> & Pick<SessionProps, 'connection'> & Pick<ReturnType<typeof usarFichasEInventario>, 'ownTokens'> & Pick<ReturnType<typeof usarMenusNotasECaminho>, 'setPointMenu' | 'pointMenuLegs' | 'porqueNaoAnda' | 'closePointMenu' | 'setMenuDaFicha' | 'fecharMenuDaFicha'> & {
  state: EstadoNaMesa
}

/** O "Tentar abrir" do aviso "Trancada"; ausente = a porta não tem fechadura, ou nenhuma ficha dele encosta nela. */
function tentarAbrir(map: EstadoNaMesa['map'], ownTokens: readonly string[], wallId: string, fecharAviso: () => void): (() => void) | undefined {
  if (!portasDoJogador(map, ownTokens).some((porta) => porta.wallId === wallId)) return undefined
  return () => {
    usePedidoDeFechadura.getState().pedir(wallId)
    fecharAviso()
  }
}

/**
 * Os avisos e as recusas da mesa, na mesma ordem de antes (depois do cartão do bilhete).
 */
export function avisosERecusas(ctx: EntradaDeAvisosERecusas) {
  const {
    measureArmed, measuredRoute, otherFloor, state, dismissSharedRoute, askRoutePeers, connection, ownTokens, puzzleFechado, openPointMenu,
    setPointMenu, pointMenuLegs, porqueNaoAnda, closePointMenu, menuDaFichaAberto, auraDoMenu, jeitoDoMenu, setMenuDaFicha, fecharMenuDaFicha, moveNoticeShown, actionReply,
    actionNotice, closeWaitEnded, revelacao,
  } = ctx
  return (
    <>
      {/* CAMINHO DA RÉGUA: "Mostrar a…" com uma medida solta, e o aviso do
          caminho que um colega mostrou. Acima dos avisos de baixo, sem cobri-los (`pilhaDoPe.ts`).
          Olhando outro andar, a medida solta é do andar atual: o "Mostrar a…" espera a volta. */}
      {((measureArmed && measuredRoute !== null && otherFloor === null) || state.sharedRoute) && (
        <div className="pp-route-dock">
          {state.sharedRoute && <PlayerSharedRouteNotice key={state.sharedRoute.id} from={state.sharedRoute.from} onDismiss={dismissSharedRoute} />}
          {measureArmed && measuredRoute !== null && otherFloor === null && (
            <PlayerRouteShare
              peers={state.routePeers}
              result={state.routeShow}
              onAskPeers={askRoutePeers}
              onShow={(name) => connection.showRoute(name, measuredRoute)}
            />
          )}
        </div>
      )}
      {/* PESCA no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
      {state.objetoRecusado && (
        <p key={state.objetoRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {state.objetoRecusado.texto ?? textoDaRecusaDoObjeto(state.objetoRecusado.motivo)}
        </p>
      )}
      {/* ESTÁTUAS NO MAPA (01/12): com a ficha encostada numa estátua que anda, Empurrar e Puxar; a resposta do host some sozinha. */}
      {state.map && (
        <EmpurrarEstatua
          props={state.map.props}
          tokens={state.map.tokens}
          minhas={ownTokens}
          grid={state.map.grid}
          {...(state.estatuaAviso === undefined ? {} : { aviso: state.estatuaAviso })}
          empurrar={(propId, tokenId, direcao, puxar) => connection.empurrarEstatua(propId, tokenId, direcao, puxar)}
        />
      )}
      {/* PUZZLE: o host não deixou entrar (o cartão já fechou ao pedir), ou o mestre fechou a tela. Somem sozinhos. */}
      {state.puzzleRecusado && (
        <p key={`recusa-${state.puzzleRecusado.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {textoDaRecusaDoPuzzle(state.puzzleRecusado.motivo)}
        </p>
      )}
      {/* DOCUMENTOS: o host não deixou ler (longe, já pegaram, o mestre apagou). Some sozinho. */}
      {state.documentoRecusado && (
        <p key={`documento-${state.documentoRecusado.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {textoDaRecusaDoDocumento(state.documentoRecusado.motivo)}
        </p>
      )}
      {puzzleFechado && !state.puzzleRecusado && (
        <p key={`fechado-${puzzleFechado.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {puzzleFechado.texto}
        </p>
      )}
      {/* ALQUIMIA no pino: o host não abriu a bancada (o cartão já fechou ao pedir). Some sozinho. */}
      {state.alquimiaRecusada && (
        <p key={`alquimia-${state.alquimiaRecusada.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {textoDaRecusaDaAlquimia(state.alquimiaRecusada.motivo)}
        </p>
      )}
      {/* CASSINO: o host não abriu a peça, ou a batalha a fechou. Some sozinho. */}
      {state.avisoDoCassino && (
        <p key={`cassino-${state.avisoDoCassino.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {state.avisoDoCassino.texto}
        </p>
      )}
      {/* O mestre reabriu a mesa no meio de um minijogo. Some sozinho. */}
      {state.jogoPerdido && (
        <p key={`perdido-${state.jogoPerdido.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {state.jogoPerdido.texto}
        </p>
      )}
      {state.pescaRecusada && (
        <p key={state.pescaRecusada.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {textoDaRecusaDaPesca(state.pescaRecusada.motivo)}
        </p>
      )}
      {/* JOGOS DE MESA: o host não abriu a mesa (longe, sem jogo, ocupada). Some sozinho. */}
      {state.jogoDeMesaRecusada && (
        <p key={state.jogoDeMesaRecusada.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {textoDaRecusaDaMesa(state.jogoDeMesaRecusada.motivo)}
        </p>
      )}
      {/* TIRO no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
      {state.tiroRecusado && (
        <p key={state.tiroRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {textoDaRecusaDoTiro(state.tiroRecusado.motivo)}
        </p>
      )}
      {/* FOGO no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
      {state.fogoRecusado && (
        <p key={state.fogoRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {textoDaRecusaDoFogo(state.fogoRecusado.motivo)}
        </p>
      )}
      {/* BOLHA no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
      {state.bolhaRecusado && (
        <p key={state.bolhaRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {textoDaRecusaDaBolha(state.bolhaRecusado.motivo)}
        </p>
      )}
      {/* ALAVANCA no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
      {state.alavancaRecusado && (
        <p key={state.alavancaRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
          {textoDaRecusaDaAlavanca(state.alavancaRecusado.motivo)}
        </p>
      )}
      {state.travel && <AvisoDeViagem key={state.travel.id} state={state} travel={state.travel} onDesistir={() => connection.cancelTravel()} />}
      {state.passageOpened && (
        // "Me avise quando der": a passagem que ele marcou abriu. Não diz
        // para onde leva — só que agora dá para tentar de novo.
        <p key={state.passageOpened.id} className="pp-notice pp-notice--opened" role="status" aria-live="polite">
          {PASSAGE_OPENED_TEXT}
        </p>
      )}
      {openPointMenu && (
        <PointActionMenu
          screenX={openPointMenu.screenX}
          screenY={openPointMenu.screenY}
          onSignal={() => {
            // O mesmo ponto do gesto: o host estende aos colegas o sinal que só o mestre viu.
            connection.sendSignal(openPointMenu.x, openPointMenu.y)
            setPointMenu(null)
          }}
          onChoose={(action) => {
            connection.sendPointAction(action, openPointMenu.x, openPointMenu.y)
            setPointMenu(null)
          }}
          walk={
            openPointMenu.tokenId === null
              ? undefined
              : {
                  canWalk: pointMenuLegs !== null,
                  porque: porqueNaoAnda ?? undefined,
                  onWalk: () => {
                    // Cada trecho vai ao mestre como um movimento comum, validado lá; a recusa aparece no aviso de baixo.
                    if (pointMenuLegs !== null && openPointMenu.tokenId !== null) connection.requestWalk(openPointMenu.tokenId, pointMenuLegs)
                    setPointMenu(null)
                  },
                }
          }
          onClose={closePointMenu}
        />
      )}
      {menuDaFichaAberto !== null && (auraDoMenu !== null || jeitoDoMenu !== null) && (
        <MenuDaFichaDoJogador
          // Outra ficha (ou a mesma de novo) remonta o menu, e o foco volta ao item.
          key={`${menuDaFichaAberto.tokenId}-${menuDaFichaAberto.screenX}-${menuDaFichaAberto.screenY}`}
          screenX={menuDaFichaAberto.screenX}
          screenY={menuDaFichaAberto.screenY}
          aura={
            auraDoMenu === null
              ? undefined
              : {
                  atual: auraDoMenu,
                  aoTrocar: (ligada) => {
                    connection.setOwnTokenAura(menuDaFichaAberto.tokenId, ligada)
                    setMenuDaFicha(null)
                  },
                }
          }
          jeito={
            jeitoDoMenu === null
              ? undefined
              : {
                  ...jeitoDoMenu,
                  aoTrocar: (novo, altura) => {
                    connection.setOwnTokenJeito(menuDaFichaAberto.tokenId, novo, altura)
                    // Voando, o menu fica: a altura se ajusta clicando, com a ficha à vista.
                    if (novo !== 'voar') setMenuDaFicha(null)
                  },
                }
          }
          onClose={fecharMenuDaFicha}
        />
      )}
      {state.pointNotice && (
        <p key={state.pointNotice.id} className="pp-notice pp-notice--point" role="status" aria-live="polite">
          {pointNoticeText(state.pointNotice)}
        </p>
      )}
      {/* MODO BATALHA (B6): o host parou a ficha antes da prévia; o número é o real. */}
      {state.esbarrou && (
        <p key={state.esbarrou.id} className="pp-notice pp-notice--esbarrou" role="status" aria-live="polite">
          {state.esbarrou.texto}
        </p>
      )}
      {/* MODO BATALHA (B6, decisão 3): só o mestre zera os caminhos; o jogador fica sabendo. */}
      {state.caminhosZerados && !state.esbarrou && (
        <p key={state.caminhosZerados.id} className="pp-notice" role="status" aria-live="polite">
          O mestre zerou os caminhos.
        </p>
      )}
      {/* Porta e movimento avisam no mesmo lugar: vale o mais novo (`latestActionNotice`).
          A porta "Trancada" traz o "Pedir ao mestre" com o "o que você faz?" (e o "Usar <chave>" de quem a tem, e o
          "Tentar abrir" de quem encosta numa porta com fechadura: a moldura é da `FechaduraDoJogador`). */}
      {state.doorNotice && !moveNoticeShown && (
        <PlayerDoorNotice
          key={state.doorNotice.id}
          notice={state.doorNotice}
          onRequest={(wallId, how, texto) => connection.requestDoor(wallId, how, texto)}
          onUseKey={(wallId) => connection.useDoorKey(wallId)}
          onTentarAbrir={tentarAbrir(state.map, ownTokens, state.doorNotice.wallId, () => connection.dismissDoorNotice())}
          onClose={() => connection.dismissDoorNotice()}
        />
      )}
      {state.doorRequest && (
        <p key={state.doorRequest.id} className="pp-notice" role="status" aria-live="polite">
          {doorRequestText(state.doorRequest.phase)}
        </p>
      )}
      {state.tokenAction && actionReply === null && (
        <p key={state.tokenAction.id} className="pp-notice pp-notice--action" role="status" aria-live="polite">
          {tokenActionNoticeText(state.tokenAction)}
        </p>
      )}
      {state.hide?.phase === 'rejected' && (
        <p key={state.hide.id} className="pp-notice" role="status" aria-live="polite">
          {HIDE_NOTICE_TEXT[state.hide.reason]}
        </p>
      )}
      {actionNotice && moveNoticeShown && (
        // `key` no id: o mesmo aviso repetido reinicia a animação de entrada.
        <p key={actionNotice.id} className="pp-notice" role="status" aria-live="polite">
          {actionNotice.text}
        </p>
      )}
      {/* Mesmo lugar do aviso de ação: com uma recusa na tela, ela vale mais (é do gesto de agora). */}
      {state.mapShared && !actionNotice && (
        <p key={state.mapShared.id} className="pp-notice" role="status" aria-live="polite">
          {mapSharedNoticeText(state.mapShared.from)}
        </p>
      )}
      {state.hazardNotice && (
        // ZONA DE PERIGO: "Você entrou no fogo!". `key` no id reanuncia a cada entrada.
        <p key={state.hazardNotice.id} className="pp-notice" role="alert">
          {hazardNoticeText(state.hazardNotice.kind)}
        </p>
      )}
      {/* O PRELÚDIO: as reveladas que não abriram cartão; o aviso diz onde estão e leva até lá. Com um cartão aberto, ele mora no cartão (`telasPorCima`). */}
      {revelacao === null && <AvisoDePistasNovas />}
      {/* ENCONTRO MARCADO: "Bia chegou" / "O prazo acabou". Quem espera costuma olhar a mesa: fica até fechar ou 1 min. */}
      {state.waitEnded && (
        <div key={state.waitEnded.id} className="pp-notice pp-notice--wait" role="status" aria-live="polite">
          <span>{textoDoFimDaEspera(state.waitEnded.end)}</span>
          <button type="button" className="pp-notice__close" onClick={closeWaitEnded}>
            Fechar
          </button>
        </div>
      )}
    </>
  )
}
