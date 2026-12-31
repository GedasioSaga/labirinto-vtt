// Sessão do jogador (`main.tsx`), tela da mesa: as faixas da batalha, o companion, o canto (rolagens, zoom, som) e o lugar.

import type { SessionProps, EstadoNaMesa } from './tipos'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { calcularTelaDaMesa } from './calcularTelaDaMesa'
import type { usarMenusNotasECaminho } from './usarMenusNotasECaminho'
import type { usarDocumentos } from './usarDocumentos'
import { FaixaDoJogador } from '../../components/batalha/FaixaDoJogador'
import { EscolhaDosCompanions } from '../../components/caracteristicas/EscolhaDosCompanions'
import { FaixaDoJogadorDBT } from '../../components/dbt/batalha/FaixaDoJogadorDBT'
import { PlayerFloorTabs } from '../PlayerFloorTabs'
import { PlayerWhereAmI } from '../PlayerWhereAmI'
import { folhaNaTela } from '../conexao/despachoDoMundo'
import { DataDaCampanha } from './campanha/DataDaCampanha'
import { PERIODO_PADRAO } from '../../lib/periodo'
import { PlayerScreenAwake } from '../PlayerScreenAwake'
import { RolagensDoCanto } from '../RolagensDoCanto'
import { NO_DICE_ROLLS, SEM_ATRIBUTOS } from './constantes'
import { CamadaDeRolagens } from '../../components/dados3d/CamadaDeRolagens'
import { PlayerZoomControls } from '../PlayerZoomControls'
import { ControleDeSom } from '../../components/ControleDeSom'
import { PeekDoorButton } from '../PeekDoorButton'
import { FechaduraDoJogador } from '../fechadura/FechaduraDoJogador'
import { PlayerFerrolho } from '../PlayerFerrolho'
import { PlayerEscada } from '../PlayerEscada'
import { PlayerVeiculo } from '../PlayerVeiculo'
import { VolanteDaJogadora } from '../vista/VolanteDaJogadora'
import { DentroDoMetro, TremDaJogadora } from '../vista/TremDaJogadora'
import { ElevadorDaJogadora } from '../vista/ElevadorDaJogadora'
import { BotaoLerPapel } from '../PlayerDocumentos'
import { AvisoDaPuxada } from '../AvisoDaPuxada'

type EntradaDeFaixasECantos = Pick<SessionProps, 'connection'> & Pick<ReturnType<typeof usarFichasEInventario>, 'servePersonagens' | 'setFicha' | 'where' | 'ownTokens' | 'focusToken' | 'fichaDoToken' | 'acaoFerrolho' | 'espelhoDaCamera'> & Pick<ReturnType<typeof usarEstadoEFerramentas>, 'vistaDBT' | 'enviarNaBatalhaDBT' | 'recusaDaBatalhaDBT' | 'sistemaDoJogador'> & Pick<ReturnType<typeof calcularTelaDaMesa>, 'otherFloor' | 'noCardOnTop'> & Pick<ReturnType<typeof usarMenusNotasECaminho>, 'floorTab' | 'setFloorTab' | 'screenAwake' | 'zoomLimits' | 'requestZoomStep' | 'focusOnPoint'> & Pick<ReturnType<typeof usarDocumentos>, 'papelAoAlcance' | 'lerPapel'> & {
  state: EstadoNaMesa
}

/**
 * Os filhos da mesa entre o painel e os cartões, na mesma ordem de antes.
 */
export function faixasECantos(ctx: EntradaDeFaixasECantos) {
  const {
    state, connection, servePersonagens, setFicha, vistaDBT, enviarNaBatalhaDBT, otherFloor, recusaDaBatalhaDBT, floorTab, setFloorTab, where,
    ownTokens, focusToken, screenAwake, zoomLimits, requestZoomStep, fichaDoToken, sistemaDoJogador, noCardOnTop, acaoFerrolho, papelAoAlcance,
    lerPapel, espelhoDaCamera, focusOnPoint,
  } = ctx
  return (
    <>
      {/*
        BATALHA F1: a faixa da ordem dos turnos, no alto e no meio, entre o
        painel e o canto da direita (player.css). Só com a batalha ligada na
        cena dele; o recorte (vez, cartas, registro, regras) é do host.
      */}
      {state.batalhaEstado !== undefined && (
        <FaixaDoJogador
          className="pp-batalha-faixa"
          estado={state.batalhaEstado}
          meus={state.personagens?.personagens}
          aliados={state.aliados}
          fichas={state.map.tokens}
          sistema={state.sistemaDeRpg ?? null}
          onDesfazer={(linhaId) => connection.desfazerNaBatalha(linhaId)}
          onAbrirMinhaFicha={servePersonagens ? () => setFicha({ instant: false }) : undefined}
          onMeDarDano={(tokenId, valor) => connection.darDanoEmMim(tokenId, valor)}
          onZerarMinhaCarga={(personagemId) => connection.zerarCargaNaBatalha(personagemId)}
          onPassiva={(pedido) => connection.passivaNaBatalha(pedido)}
          onAjustar={(pedido) => connection.ajustarNaBatalha(pedido)}
          onCarregar={(tokenId, cartaoId) => connection.ganharContadorNaBatalha(tokenId, cartaoId)}
        />
      )}
      {/* COMPANION: "Quem vai com a Aira?" enquanto o host diz que a escolha espera este jogador. */}
      {state.batalhaEstado?.companions?.[0] !== undefined && (
        <EscolhaDosCompanions
          key={state.batalhaEstado.companions[0].donoPersonagemId}
          donoNome={state.batalhaEstado.companions[0].donoNome}
          grupos={state.batalhaEstado.companions[0].grupos}
          quem="jogador"
          onEntrar={(escolhidos) => {
            const escolha = state.batalhaEstado?.companions?.[0]
            if (escolha !== undefined) connection.escolherCompanionsNaBatalha(escolha.donoPersonagemId, escolhidos)
          }}
        />
      )}
      {/*
        BATALHA DBT: a faixa da ordem Dragon Ball no mesmo lugar, com PV e Ki só dele e dos aliados.
        A recusa do host aparece num lugar só: no menu da batalha quando ele está na tela; olhando
        outro andar (sem o menu), aqui na faixa.
      */}
      {vistaDBT !== undefined && (
        <FaixaDoJogadorDBT
          className="pp-batalha-faixa"
          vista={vistaDBT}
          enviar={enviarNaBatalhaDBT}
          meus={state.personagens?.personagens}
          aliados={state.batalhaDBTAliados}
          fichas={state.map.tokens}
          sistema={state.sistemaDeRpg ?? null}
          recusa={otherFloor === null ? null : recusaDaBatalhaDBT}
        />
      )}
      {/*
        CANTO DA DIREITA: abas de andar, "Onde estou" (a cena e a sala, num
        selo só), o selo de estado e, no pé, as rolagens, numa coluna só
        que desce do alto até logo acima do alto-falante. Antes cada um se
        prendia sozinho e um cobria o outro. Na coluna, quem cede lugar são
        as rolagens (player.css). Depois do painel no DOM: o Tab
        segue a leitura (painel no alto à esquerda, esta coluna à direita,
        zoom embaixo à direita).
      */}
      <div className="pp-canto">
        {state.andares && <PlayerFloorTabs andares={state.andares} selected={floorTab ?? state.andares.atual} onSelect={setFloorTab} />}
        {/* A DATA DA CAMPANHA (22/12/2026, item 44): só quando o mestre a mostra. */}
        {state.campanha?.data !== undefined && <DataDaCampanha data={state.campanha.data} />}
        <PlayerWhereAmI sceneName={state.sceneName} where={folhaNaTela(state) === undefined ? where : null} showTokenName={ownTokens.length > 1} onFocus={focusToken} />
        {/*
          SELO DE ESTADO: "Tela acesa". Só informa. No notebook fica no fim
          desta coluna; no celular, no canto de baixo à esquerda (player.css).
          `data-periodo`: o período da cena dele (Dia/Tarde/Noite, ausente =
          dia), sem texto na tela — a tinta do período é da L4b; o selo da
          hora saiu com o relógio de campanha (Luz L1).
        */}
        <div className="pp-estado" data-periodo={state.luz?.periodo ?? PERIODO_PADRAO}>
          <PlayerScreenAwake active={screenAwake} />
        </div>
        {/* PUXAR A TELA (22/12/2026, item 36): leva a câmera ao ponto do mestre e oferece o Voltar. */}
        <AvisoDaPuxada
          puxada={state.telaPuxada}
          mapId={state.map.id}
          grid={state.map.grid}
          espelho={espelhoDaCamera}
          andarDeMemoria={otherFloor === null ? null : floorTab}
          onAndar={setFloorTab}
          telaMontada={zoomLimits}
          onIr={focusOnPoint}
        />
        {/*
          DADO ROLADO NA SALA: as últimas rolagens da mesa, no pé da coluna,
          logo acima do alto-falante. A caixa em volta ocupa o que sobra da
          coluna e diz à lista quantas rolagens cabem inteiras (player.css).
          Não é controle: fora da ordem do Tab. Cada rolagem sai sozinha
          depois de uns segundos, com o clique ou com o Escape (`RolagensDoCanto`).
        */}
        <RolagensDoCanto rolls={state.diceRolls ?? NO_DICE_ROLLS} />
      </div>
      {/*
        DADOS 3D (E6): a rolagem que chega rola na mesa 3D no pé do mapa, no meio, e sai sozinha. Fora da coluna
        do canto: ela não empurra as rolagens nem o selo. Uma só por tela; a aba Dados (PlayerPanel) só tem a lista.
      */}
      <CamadaDeRolagens rolls={state.diceRolls ?? NO_DICE_ROLLS} tela="jogador" />
      <PlayerZoomControls canZoomIn={zoomLimits.canZoomIn} canZoomOut={zoomLimits.canZoomOut} onZoom={requestZoomStep} />
      {/* SOM DA MESA: volume e mudo dos sons de clima, na pilha do canto (`.pp-som`); logo depois do zoom na ordem do Tab. */}
      <ControleDeSom variante="flutuante" className="pp-som" />
      {/*
        AÇÕES DO LUGAR: o que a ficha pode fazer onde está — espiar e trancar
        a porta em que encosta, subir ou descer a escada. Uma coluna só (no
        notebook e no celular em pé, à esquerda, na altura do som; deitado,
        embaixo da barra), em vez de três botões presos cada um num canto: a
        escada morava no lugar da mão do "Chamar o mestre" e sumia atrás dela.
      */}
      <div className="pp-lugar">
        <PeekDoorButton map={state.map} ownTokens={ownTokens} onPeek={(wallId) => connection.peekDoor(wallId)} />
        {/* FECHADURAS: "Tentar abrir" a porta trancada com fechadura em que a ficha encosta, o convite da porta que chama
            sozinha (nunca com cartão aberto, em pausa, em batalha ou olhando outro andar) e a moldura do minigame. */}
        <FechaduraDoJogador
          map={state.map}
          ownTokens={ownTokens}
          resposta={state.fechaduraResposta}
          onJogar={(wallId, tokenId, jogada) => connection.jogarNaFechadura(wallId, tokenId, jogada)}
          onSair={(wallId) => connection.sairDaFechadura(wallId)}
          fichaDoToken={fichaDoToken}
          atributosDoSistema={sistemaDoJogador?.atributos ?? SEM_ATRIBUTOS}
          podeChamar={noCardOnTop && otherFloor === null && state.paused !== true && state.batalha !== true && state.batalhaDBTEstado === undefined}
          portaDoAviso={state.doorNotice?.reason === 'locked' ? state.doorNotice.wallId : undefined}
        />
        {/* Com cartão aberto por cima, o botão sai: um toque nele não pode fechar o cartão e trancar junto. */}
        {noCardOnTop && (
          <PlayerFerrolho
            acao={acaoFerrolho}
            revisao={`${state.rev}|${state.doorNotice?.id ?? ''}`}
            onAct={(wallId, on) => connection.barDoor(wallId, on)}
          />
        )}
        {/* PISOS NA MESMA CENA: só com a ficha dele encostada numa escada que liga pisos, e fora das travas do passo. */}
        <PlayerEscada
          map={state.map}
          ownTokens={ownTokens}
          paused={state.paused === true}
          onTrocar={(tokenId, stairId) => connection.changeFloor(tokenId, stairId)}
        />
        {/* O ELEVADOR: só o que o mestre deixa usar, com a ficha em cima dele ou encostada nele. */}
        <ElevadorDaJogadora map={state.map} minhasFichas={ownTokens} paused={state.paused === true} connection={connection} />
        {/* O VOLANTE: a bordo ou dentro de um veículo, quem dirige e o que ela pode fazer com isso. */}
        {state.volante !== undefined && <VolanteDaJogadora volante={state.volante} paused={state.paused === true} noCanhao={state.canhao?.naMao !== undefined} connection={connection} />}
        {/* VEÍCULO: "Subir" com a ficha encostada num veículo que ele vê; a bordo, o rótulo e o "Descer". */}
        <PlayerVeiculo
          map={state.map}
          ownTokens={ownTokens}
          paused={state.paused === true}
          aviso={state.moveNotice?.id}
          semRotulo={state.volante !== undefined && state.volante.dela !== null}
          onSubir={(tokenId, vehicleId) => connection.boardVehicle(tokenId, vehicleId)}
          onDescer={(tokenId, cair) => connection.leaveVehicle(tokenId, cair)}
        />
        {/* TREM: "Subir" perto do vagão parado; em cima dele, "No trem" e o "Descer". */}
        {state.trens !== undefined && <TremDaJogadora trens={state.trens} map={state.map} minhasFichas={ownTokens} paused={state.paused === true} emBatalha={state.batalha === true} aviso={state.moveNotice?.id} connection={connection} />}
        {/* O METRÔ POR DENTRO: "No metrô" e, com a porta aberta, "Sair". */}
        {state.noMetro !== undefined && <DentroDoMetro pode={state.noMetro.pode} map={state.map} minhasFichas={ownTokens} paused={state.paused === true} aviso={state.moveNotice?.id} connection={connection} />}
        {/* DOCUMENTOS: "Ler “Título”" com a ficha dele encostada num papel do recorte; com cartão aberto por cima, sai (como o ferrolho). */}
        {noCardOnTop && papelAoAlcance !== null && (
          <BotaoLerPapel
            titulo={papelAoAlcance.papel.titulo}
            onLer={(byKeyboard, de) => lerPapel(papelAoAlcance.papel.id, papelAoAlcance.tokenId, de, byKeyboard)}
          />
        )}
      </div>
    </>
  )
}
