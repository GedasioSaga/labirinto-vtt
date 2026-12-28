import { useMemo } from 'react'
import type { IdDoJogo, OpcoesDaPartida } from '../../lib/jogosDeMesa/index'
import { CartaoDeConvite } from '../../minigames/mesa/CartaoDeConvite'
import { EscolhaDoJogo } from '../../minigames/mesa/EscolhaDoJogo'
import { JanelaDoJogoDeMesa, PilulaDaPartida, type LanceDaJanela } from '../../minigames/mesa/JanelaDoJogoDeMesa'
import { jogosDaOferta, NOME_DO_MESTRE_NA_MESA } from '../../servicos/minijogos'
import type { ConviteNoMestre, PartidaNoMestre, JogoDeMesaEstadoMessage, MotivoDaRecusaDeMesa } from '../../tipos/rede'
import { ponteDoJogoDeMesa, useJogoDeMesaDoMestreStore, type PonteDoJogoDeMesa } from '../../stores/jogoDeMesaDoMestreStore'
import { useToastStore } from '../../stores/toastStore'
import { JanelaArrastavel } from '../janela/JanelaArrastavel'
import './jogoDeMesaDoMestre.css'

/**
 * JOGOS DE MESA NA TELA DO MESTRE (fatia F7 de docs/design/jogos-de-mesa/PLANO.md §3 e §5), montado no `App.tsx` ao
 * lado da `FechaduraDoMestre`. Três coisas por cima do mapa, sem véu (o mapa segue usável):
 *  - a escolha do jogo, quando a ficha da mesa pediu "Jogar nesta mesa";
 *  - o cartão de cada convite em que o mestre tem lugar e ainda não respondeu (ou o desafio dele, que espera);
 *  - a janela da partida aberta (uma de cada vez), arrastável pelo topo, com a MESMA visão que a ponte dá ao lugar
 *    dele: no dominó e nas cartas ele não vê a mão dos outros. Assistindo a um jogo de cartas ele tem a chave "Ver as
 *    mãos", desligada por padrão, que avisa a mesa inteira quando liga. Em duas partidas ao mesmo tempo, a que não está
 *    na janela fica numa pílula que diz de quem é a vez; o clique troca de janela.
 * O mestre joga pela ponte da sala (`stores/jogoDeMesaDoMestreStore.ts`), nunca pela rede.
 */

const TEXTO_SEM_SALA = 'A sala fechou: abra a sala para jogar com os jogadores.'

const TEXTO_DA_RECUSA: Record<MotivoDaRecusaDeMesa, string> = {
  longe: 'Esta mesa não está em nenhuma cena da aventura aberta.',
  indisponivel: 'Não deu para desafiar: alguém saiu da cena, a cena está em pausa ou o jogo não é para esse número de pessoas.',
  ocupado: 'Esta mesa já tem partida ou convite, ou alguém escolhido já está jogando.',
  // Só quem assiste ouve este motivo, e o mestre assiste pela ficha da mesa, sem pedir.
  jogando: 'Você está em outra partida.',
  recarregar: 'Quem você chamou precisa recarregar a página para jogar este jogo.',
  batalha: 'Este jogo tem tempo para jogar e não começa com a cena em batalha. Desafie de novo quando ela acabar.',
}

function avisar(texto: string): void {
  useToastStore.getState().push('info', texto)
}

/** Quanto falta para a vez acabar: a ponte dá a hora do fim (que não muda a cada olhada) ou, com a mesa parada, o que sobrou. */
function restaDaVez(p: PartidaNoMestre): { restaMs?: number } {
  if (p.restaMs !== undefined) return { restaMs: p.restaMs }
  return p.prazo === undefined ? {} : { restaMs: Math.max(0, p.prazo - Date.now()) }
}

/** A partida como a ponte a dá ao mestre vira a mensagem de estado que a janela (a mesma do jogador) lê. */
function estadoDaPartida(p: PartidaNoMestre): JogoDeMesaEstadoMessage {
  return {
    type: 'jogoDeMesa.estado',
    partida: p.partida,
    jogo: p.jogo,
    versao: p.versao,
    lugar: p.lugarDoMestre,
    nomes: p.nomes,
    conectados: p.conectados,
    ...(p.robos === undefined ? {} : { robos: p.robos }),
    vez: p.vez,
    visao: p.visao,
    ...(p.lances === undefined ? {} : { lances: p.lances }),
    ...(p.resultado === undefined ? {} : { resultado: p.resultado }),
    ...(p.verAsMaos === true ? { mestreVe: true as const } : {}),
    ...restaDaVez(p),
    ...(p.parada === true ? { parada: true as const } : {}),
  }
}

/** O convite que pede algo do mestre: o desafio dele (lugar 0, para cancelar) ou um que ele ainda não respondeu. */
function cartoesDoMestre(convites: readonly ConviteNoMestre[]): Array<ConviteNoMestre & { lugar: number }> {
  return convites.flatMap((c) => {
    const lugar = c.lugarDoMestre
    return lugar !== null && (lugar === 0 || !c.aceitos[lugar]) ? [{ ...c, lugar }] : []
  })
}

function desafiar(propId: string, jogo: IdDoJogo, convidados: string[], opcoes?: OpcoesDaPartida, robos?: number): void {
  const resultado = ponteDoJogoDeMesa()?.desafiarNaMesa(propId, jogo, convidados, opcoes, robos) ?? null
  // Recusa ou sala fechada: o cartão fecha, e o "Jogar nesta mesa" de novo traz quem está na cena agora.
  useJogoDeMesaDoMestreStore.getState().escolher(null)
  if (resultado === null) avisar(TEXTO_SEM_SALA)
  else if (!resultado.ok) avisar(TEXTO_DA_RECUSA[resultado.motivo])
}

function encerrar(id: string): void {
  if (ponteDoJogoDeMesa()?.encerrarPartidaDeMesa(id) !== true) avisar(TEXTO_SEM_SALA)
}

function comPonte(fazer: (ponte: PonteDoJogoDeMesa) => void): void {
  const ponte = ponteDoJogoDeMesa()
  if (ponte === null) avisar(TEXTO_SEM_SALA)
  else fazer(ponte)
}

export function JogoDeMesaDoMestre() {
  const jogos = useJogoDeMesaDoMestreStore((s) => s.jogos)
  const aberta = useJogoDeMesaDoMestreStore((s) => s.aberta)
  const escolha = useJogoDeMesaDoMestreStore((s) => s.escolha)
  const partida = aberta === null ? null : (jogos.partidas.find((p) => p.partida === aberta) ?? null)
  const estado = useMemo(() => (partida === null ? null : estadoDaPartida(partida)), [partida])
  const cartoes = cartoesDoMestre(jogos.convites)
  const verAsMaos =
    partida?.verAsMaos === undefined
      ? undefined
      : { ligado: partida.verAsMaos, maos: partida.maosAbertas, onMudar: (ligado: boolean) => comPonte((ponte) => ponte.verAsMaosNaMesa(partida.partida, ligado)) }

  const guardadas = jogos.partidas.filter((p) => p.lugarDoMestre !== null && !p.acabou && p.partida !== aberta)

  if (escolha === null && cartoes.length === 0 && estado === null && guardadas.length === 0) return null
  return (
    <div className="jmm-camada">
      {estado !== null && (
        <JanelaArrastavel key={estado.partida} className="jmm-janela" pegador=".jm-janela-topo">
          <JanelaDoJogoDeMesa
            estado={estado}
            onLance={({ partida: id, versao, indice }: LanceDaJanela) => comPonte((ponte) => ponte.jogarNaMesa(id, versao, indice))}
            onDesistir={() => comPonte((ponte) => ponte.desistirNaMesa(estado.partida))}
            onFechar={() => useJogoDeMesaDoMestreStore.getState().fechar()}
            verAsMaos={verAsMaos}
            onTirar={partida?.podeTirar === true ? (lugar) => comPonte((ponte) => ponte.tirarDaPartidaDeMesa(estado.partida, lugar)) : undefined}
          />
        </JanelaArrastavel>
      )}
      {guardadas.length > 0 && (
        <div className="jm-raiz jmm-guardadas">
          {guardadas.map((p) => (
            <PilulaDaPartida key={p.partida} estado={estadoDaPartida(p)} onReabrir={() => useJogoDeMesaDoMestreStore.getState().abrir(p.partida)} />
          ))}
        </div>
      )}
      {(escolha !== null || cartoes.length > 0) && (
        <div className="jmm-cartoes">
          {escolha !== null && (
            <EscolhaDoJogo
              key={escolha.propId}
              jogos={jogosDaOferta(escolha)}
              convidaveis={escolha.convidaveis}
              mestre={escolha.mestre}
              eu={NOME_DO_MESTRE_NA_MESA}
              souMestre
              onDesafiar={(jogo, convidados, opcoes, robos) => desafiar(escolha.propId, jogo, convidados, opcoes, robos)}
              onCancelar={() => useJogoDeMesaDoMestreStore.getState().escolher(null)}
            />
          )}
          {cartoes.map((c) => (
            <CartaoDeConvite
              key={c.convite}
              jogo={c.jogo}
              de={c.nomes[0]}
              nomes={c.nomes}
              lugar={c.lugar}
              opcoes={c.opcoes}
              robos={c.robos}
              respostas={c.decide ? c.respostas : undefined}
              cairam={c.cairam}
              onComecar={c.decide && c.podeComecar ? () => comPonte((ponte) => ponte.responderConviteDeMesa(c.convite, true)) : undefined}
              soCom={c.soCom}
              onJogarCom={(lugar) => comPonte((ponte) => ponte.responderConviteDeMesa(c.convite, true, [lugar]))}
              onChamar={c.podeChamar === true ? (ref) => comPonte((ponte) => ponte.chamarParaConviteDeMesa(c.convite, ref)) : undefined}
              livres={c.livres}
              onAceitar={() => comPonte((ponte) => ponte.responderConviteDeMesa(c.convite, true))}
              onRecusar={() => comPonte((ponte) => ponte.responderConviteDeMesa(c.convite, false))}
              onCancelar={() => encerrar(c.convite)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
