// Sessão do jogador (`main.tsx`), tela da mesa: o que abre por cima do mapa (revelação, minigames, documento,
// puzzle, transição, abertura da batalha, cutscene) e a reconexão.

import { lazy, Suspense } from 'react'
import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { usarRevelacaoECartoes } from './usarRevelacaoECartoes'
import type { SessionProps, EstadoNaMesa } from './tipos'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { usarDocumentos } from './usarDocumentos'
import type { usarPinoAbertoEPuzzle } from './usarPinoAbertoEPuzzle'
import type { usarMedidaEConversa } from './usarMedidaEConversa'
import { CenarioOverlay } from '../../cenario/CenarioOverlay'
import { chaveDaRevelacao } from '../cenarioNaTela'
import { AvisoDePistasNovas } from '../AvisoDePistasNovas'
import { jogoDeTelaCheia, jogoPorCima } from '../AvisoDeViagem'
import { DancaOverlay } from '../../minigames/danca/tela/DancaOverlay'
import { AlquimiaOverlay } from '../../minigames/alquimia/tela/AlquimiaOverlay'
import { CassinoOverlay } from '../../minigames/cassino/tela/CassinoOverlay'
import { FestaDoCassinoNoMapa } from '../../components/cassino/FestaDoCassinoNoMapa'
import { MAPA_DA_JOGADORA } from '../vista/seletorDoMapa'
import { carriedItemsOf } from '../../lib/items'
import type { AvisoDaLoja } from '../conexao/lojaNaConexao'
import type { Prop } from '../../types/map'
import { PescaOverlay } from '../../minigames/pesca/tela/PescaOverlay'
import { JogoDeMesaNaTela } from '../JogoDeMesaNaTela'
import { FogoOverlay } from '../../minigames/fogo/tela/FogoOverlay'
import { BolhaOverlay } from '../../minigames/bolha/tela/BolhaOverlay'
import { AlavancaOverlay } from '../../minigames/alavanca/tela/AlavancaOverlay'
import { JogoDeAbrirOverlay } from '../../minigames/abrir/tela/JogoDeAbrirOverlay'
import { textoDaRecusaDoObjeto } from '../../net/protocoloDoObjeto'
import { SenhaDoObjeto } from '../fechadura/SenhaDoObjeto'
import { TiroOverlay } from '../../minigames/tiro/tela/TiroOverlay'
import { AquecimentoDoPapel } from '../../documentos/Papel'
import { PorCimaDoPuzzle, PuzzleNaRede } from '../puzzle/PuzzleNaRede'
import { ReconnectingOverlay } from '../ReconnectingOverlay'
import { LeituraDoDocumento } from '../PlayerDocumentos'
import { TransicaoOverlay } from '../../transicoes/TransicaoOverlay'
import { AberturaDeBatalhaOverlay } from '../../transicoes/AberturaDeBatalhaOverlay'
import { CutsceneDeVideoOverlay } from '../../transicoes/CutsceneDeVideoOverlay'

type EntradaDeTelasPorCima = Pick<ReturnType<typeof usarEstadoEFerramentas>, 'revelacao' | 'musicaDaSala'> & Pick<ReturnType<typeof usarRevelacaoECartoes>, 'fecharRevelacao'> & Pick<SessionProps, 'connection' | 'ajustesDaDanca' | 'ajustesDaPesca' | 'ajustesDoTiro'> & Pick<ReturnType<typeof usarFichasEInventario>, 'servePersonagens' | 'map'> & Pick<ReturnType<typeof usarDocumentos>, 'linhasDosDocumentos' | 'documentoAberto' | 'pedidoDeLeitura' | 'nomeDoItemQueLeu' | 'fecharLeituraDoDocumento' | 'lerDaLista'> & Pick<ReturnType<typeof usarPinoAbertoEPuzzle>, 'euNoPuzzle' | 'pvNoPuzzle' | 'agirNoPuzzle' | 'sairDoPuzzle' | 'puzzleFoiFechado'> & Pick<ReturnType<typeof usarMedidaEConversa>, 'abrirChat' | 'chatNaTela'> & {
  state: EstadoNaMesa
}

const SEM_OBJETOS: readonly Prop[] = []
/** A loja e a arte dela só baixam para quem entra numa. */
const LojaNaPagina = lazy(() => import('../loja/LojaNaPagina'))
const LeilaoNaPagina = lazy(() => import('../loja/LeilaoNaPagina'))
const PORQUE_A_LOJA_FECHOU: Readonly<Record<AvisoDaLoja['motivo'], string>> = {
  longe: 'Sua ficha se afastou, e você saiu da loja.',
  fechada: 'A loja fechou.',
  pausa: 'A mesa está em pausa, e a loja também.',
  indisponivel: 'Esta loja não está disponível agora.',
}

/**
 * Os últimos filhos da mesa, na mesma ordem de antes.
 */
export function telasPorCima(ctx: EntradaDeTelasPorCima) {
  const {
    revelacao, fecharRevelacao, state, connection, musicaDaSala, ajustesDaDanca, ajustesDaPesca, ajustesDoTiro, servePersonagens, map,
    linhasDosDocumentos, documentoAberto, pedidoDeLeitura, nomeDoItemQueLeu, fecharLeituraDoDocumento, euNoPuzzle, pvNoPuzzle, agirNoPuzzle,
    sairDoPuzzle, puzzleFoiFechado, lerDaLista, abrirChat, chatNaTela,
  } = ctx
  // MESA DE ALQUIMIA: a mochila é a da ficha que está na bancada, a mesma de onde o mestre gasta.
  const naBancada = state.alquimia === undefined ? undefined : map?.tokens.find((token) => token.id === state.alquimia?.convite.tokenId)
  return (
    <>
      {/* ANIMAÇÃO DO CENÁRIO: por cima do cartão do pino "!", até o "Pular" ou o fim. `key` por leitura: cada uma recomeça com o próprio texto. */}
      {revelacao && (
        <CenarioOverlay
          key={chaveDaRevelacao(revelacao)}
          imagem={revelacao.imagem}
          nome={revelacao.nome}
          descricao={revelacao.descricao}
          lugar={revelacao.lugar}
          curta={revelacao.curta}
          escreve={revelacao.escreve}
          refeita={revelacao.refeita}
          aviso={(fechar) => <AvisoDePistasNovas fecharOCartao={fechar} />}
          onFim={fecharRevelacao}
        />
      )}
      {/* A LOJA: a vitrine por cima do mapa, até o Sair ou o mestre fechar. Recarregou a página no meio, ela volta sozinha. */}
      {state.loja && (
        <Suspense fallback={null}>
          <LojaNaPagina loja={state.loja} nome={state.selfName ?? 'você'} connection={connection} />
        </Suspense>
      )}
      {/* OS LEILÕES: por cima da loja ou do mapa, para todas as que veem cada loja. */}
      {state.leiloes && (
        <Suspense fallback={null}>
          <LeilaoNaPagina leiloes={state.leiloes} connection={connection} />
        </Suspense>
      )}
      {state.avisoDaLoja && <p key={state.avisoDaLoja.n} className="pp-notice" role="status" aria-live="polite">{PORQUE_A_LOJA_FECHOU[state.avisoDaLoja.motivo]}</p>}
      {/* DANÇA: o convite do mestre abre a tela da dança por cima do mapa, até o resultado ou o encerramento. */}
      {state.danca && <DancaOverlay danca={state.danca} playerId={state.playerId} acoes={connection} fontesDaMusica={musicaDaSala} {...ajustesDaDanca} />}
      {/* MESA DE ALQUIMIA: a bancada abre por cima do mapa, até o Fechar. */}
      {state.alquimia && (
        <AlquimiaOverlay
          alquimia={state.alquimia}
          mochila={naBancada === undefined ? [] : carriedItemsOf(naBancada)}
          aoPreparar={(oQue) => connection.prepararAlquimia(oQue)}
          aoTerminar={(notas) => connection.fimAlquimia(notas)}
          aoFechar={() => connection.fecharAlquimia()}
        />
      )}
      {/* CASSINO: a máquina ou o balcão por cima do mapa, até o Sair; e a festa de quem ganhou numa máquina que ela vê. */}
      {state.cassino && <CassinoOverlay cassino={state.cassino} acoes={connection} reconectando={state.reconnecting !== undefined} emBatalha={state.batalha === true} {...(state.reconnecting?.manual === true ? { aoReconectar: () => connection.retryNow() } : {})} />}
      {state.festasDoCassino !== undefined && <FestaDoCassinoNoMapa festas={state.festasDoCassino} props={map?.props ?? SEM_OBJETOS} mapa={MAPA_DA_JOGADORA} />}
      {state.pesca && <PescaOverlay pesca={state.pesca} playerId={state.playerId} acoes={connection} {...ajustesDaPesca} />}
      {/* JOGOS DE MESA (F6): escolha, convites e a janela da partida, por cima do mapa. */}
      {state.jogoDeMesa && (
        <JogoDeMesaNaTela
          jogo={state.jogoDeMesa}
          eu={state.selfName ?? ''}
          acoes={connection}
          conversa={state.chat === undefined ? undefined : { log: state.chat, sussurros: state.sussurros ?? [], naTela: chatNaTela, aoAbrir: abrirChat }}
        />
      )}
      {state.fogo && <FogoOverlay fogo={state.fogo} playerId={state.playerId} acoes={connection} />}
      {/* BOLHA D'ÁGUA: o convite (do mestre ou do pino) abre por cima do mapa, até o resultado ou o encerramento. */}
      {state.bolha && <BolhaOverlay bolha={state.bolha} playerId={state.playerId} acoes={connection} />}
      {/* ALAVANCA DA PONTE: o convite (do mestre ou do pino) abre por cima do mapa, até o resultado ou o encerramento. */}
      {state.alavanca && <AlavancaOverlay alavanca={state.alavanca} playerId={state.playerId} acoes={connection} />}
      {/* TIRO: o convite da barraca abre por cima do mapa, até o jogador sair. */}
      {/* BAÚ, CAIXA E BARRIL: o minigame do objeto que o mestre abriu nesta tela, até o Fechar. */}
      {/* COFRE COM SENHA: até acertar, a tela é a da fechadura; acertou, a do baú abre direto. */}
      {state.objeto?.trancado !== undefined && state.objeto.desfecho === null && (
        <SenhaDoObjeto
          key={`senha-${state.objeto.sessao}`}
          objeto={state.objeto}
          trancado={state.objeto.trancado}
          aoTentar={(senha) => connection.venceuObjeto(senha)}
          aoFechar={() => connection.fecharObjeto()}
        />
      )}
      {state.objeto && (state.objeto.trancado === undefined || state.objeto.desfecho !== null) && (
        <JogoDeAbrirOverlay
          key={state.objeto.sessao}
          jogo={state.objeto.jogo}
          nomeDoObjeto={state.objeto.nome}
          semente={state.objeto.semente}
          dificuldade={state.objeto.dificuldade}
          aoVencer={() => connection.venceuObjeto()}
          aoFechar={() => connection.fecharObjeto()}
          desfecho={state.objeto.desfecho}
          recusa={state.objeto.recusa === null ? null : (state.objeto.recusaTexto ?? textoDaRecusaDoObjeto(state.objeto.recusa))}
          direto={state.objeto.trancado !== undefined}
        />
      )}
      {state.tiro && <TiroOverlay tiro={state.tiro} playerId={state.playerId} acoes={connection} {...ajustesDoTiro} />}
      {/* DOCUMENTOS: com papel no chão ou documento na lista, a 1ª leitura não pode travar; o aquecimento pinta as camadas do papel antes, com a tela parada. */}
      {servePersonagens && ((map?.papeisNoChao?.length ?? 0) > 0 || linhasDosDocumentos.length > 0) && <AquecimentoDoPapel />}
      {/* DOCUMENTOS: o papel aberto, como o host o montou para ELE. Remonta a cada leitura (a página volta para a primeira). */}
      {/* Com a tela do puzzle aberta (o "Ler" da dica), o papel sobe para cima dela. */}
      {documentoAberto && (
        <PorCimaDoPuzzle ativo={state.puzzle !== undefined}>
          <LeituraDoDocumento
            key={documentoAberto.id}
            aberto={documentoAberto}
            de={pedidoDeLeitura?.de ?? null}
            instant={pedidoDeLeitura?.instant ?? false}
            nomeDoItem={nomeDoItemQueLeu}
            onClose={fecharLeituraDoDocumento}
          />
        </PorCimaDoPuzzle>
      )}
      {/* PUZZLE: a vista do host abre a tela do puzzle por cima do mapa, até o "Sair" ou o mestre fechar. */}
      {state.puzzle && (
        <PuzzleNaRede
          key={state.puzzle.desafioId}
          puzzle={state.puzzle}
          eu={euNoPuzzle}
          pv={pvNoPuzzle}
          onAgir={agirNoPuzzle}
          onSair={sairDoPuzzle}
          onFechado={puzzleFoiFechado}
          onLerDica={lerDaLista}
          porBaixo={documentoAberto !== undefined}
        />
      )}
      {/* TRANSIÇÃO ESPECIAL: por cima de tudo, até o "Pular" ou o fim da animação. */}
      {state.transicao && <TransicaoOverlay nonce={state.transicao.nonce} escolha={state.transicao.escolha} antes={state.transicao.mapaNovo} nome={state.transicao.nome} />}
      {/* MODO BATALHA (B5): a abertura que o mestre escolheu ao ligar a batalha, no volume e no movimento deste aparelho. */}
      <AberturaDeBatalhaOverlay
        abertura={state.batalhaIniciada}
        aoFicarPronta={(preparo) => connection.informarCutscenePronta(preparo)}
        aoCarregar={(preparo) => connection.informarCutsceneCarregando(preparo)}
      />
      {/* CUTSCENE EM VÍDEO: o vídeo do mestre, no volume deste aparelho; sem pular. */}
      <CutsceneDeVideoOverlay cutscene={state.cutsceneVideo} aoTerminar={(exibicao) => connection.terminarCutsceneVideo(exibicao)} aoFalhar={(exibicao) => connection.falharCutsceneVideo(exibicao)} />
      {/* Queda com volta automática: por cima do que estiver aberto. O cassino já tem o "Reconectar" dele, menos no convite. */}
      {state.reconnecting && (
        <ReconnectingOverlay
          info={state.reconnecting}
          comJogo={jogoPorCima(state)}
          comVeu={!jogoDeTelaCheia(state)}
          abaixoDoPlacar={state.bolha !== undefined || state.fogo !== undefined}
          onRetry={state.cassino !== undefined && !state.cassino.perguntando ? undefined : () => connection.retryNow()}
        />
      )}
    </>
  )
}
