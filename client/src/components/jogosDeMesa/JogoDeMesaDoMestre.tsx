import { useMemo, useRef, type PointerEvent, type ReactNode } from 'react'
import type { IdDoJogo } from '../../lib/jogosDeMesa/index'
import { CartaoDeConvite } from '../../minigames/mesa/CartaoDeConvite'
import { EscolhaDoJogo } from '../../minigames/mesa/EscolhaDoJogo'
import { JanelaDoJogoDeMesa, type LanceDaJanela } from '../../minigames/mesa/JanelaDoJogoDeMesa'
import { NOME_DO_MESTRE_NA_MESA, type ConviteNoMestre, type PartidaNoMestre } from '../../net/jogoDeMesaNoHost'
import type { JogoDeMesaEstadoMessage, MotivoDaRecusaDeMesa } from '../../net/protocoloDoJogoDeMesa'
import { ponteDoJogoDeMesa, useJogoDeMesaDoMestreStore, type PonteDoJogoDeMesa } from '../../stores/jogoDeMesaDoMestreStore'
import { useToastStore } from '../../stores/toastStore'
import './jogoDeMesaDoMestre.css'

/**
 * JOGOS DE MESA NA TELA DO MESTRE (fatia F7 de docs/design/jogos-de-mesa/PLANO.md §3 e §5), montado no `App.tsx` ao
 * lado da `FechaduraDoMestre`. Três coisas por cima do mapa, sem véu (o mapa segue usável):
 *  - a escolha do jogo, quando a ficha da mesa pediu "Jogar nesta mesa";
 *  - o cartão de cada convite em que o mestre tem lugar e ainda não respondeu (ou o desafio dele, que espera);
 *  - a janela da partida aberta (uma de cada vez), arrastável pelo topo, com a MESMA visão que a ponte dá ao lugar
 *    dele: no dominó ele não vê a mão dos outros.
 * O mestre joga pela ponte da sala (`stores/jogoDeMesaDoMestreStore.ts`), nunca pela rede.
 */

const TEXTO_SEM_SALA = 'A sala fechou: abra a sala para jogar com os jogadores.'

const TEXTO_DA_RECUSA: Record<MotivoDaRecusaDeMesa, string> = {
  longe: 'Esta mesa não está em nenhuma cena da aventura aberta.',
  indisponivel: 'Não deu para desafiar: alguém saiu da cena, a cena está em pausa ou o jogo não é para esse número de pessoas.',
  ocupado: 'Esta mesa já tem partida ou convite, ou alguém escolhido já está jogando.',
}

function avisar(texto: string): void {
  useToastStore.getState().push('info', texto)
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
    vez: p.vez,
    visao: p.visao,
    ...(p.lances === undefined ? {} : { lances: p.lances }),
    ...(p.resultado === undefined ? {} : { resultado: p.resultado }),
  }
}

/** O convite que pede algo do mestre: o desafio dele (lugar 0, para cancelar) ou um que ele ainda não respondeu. */
function cartoesDoMestre(convites: readonly ConviteNoMestre[]): Array<ConviteNoMestre & { lugar: number }> {
  return convites.flatMap((c) => {
    const lugar = c.lugarDoMestre
    return lugar !== null && (lugar === 0 || !c.aceitos[lugar]) ? [{ ...c, lugar }] : []
  })
}

function desafiar(propId: string, jogo: IdDoJogo, convidados: string[]): void {
  const resultado = ponteDoJogoDeMesa()?.desafiarNaMesa(propId, jogo, convidados) ?? null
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

/** Margem que a janela arrastada guarda das bordas da tela. */
const MARGEM_DA_TELA_PX = 8

/**
 * A janela anda pelo topo dela (fora dos botões). O arrasto mexe só no `transform` desta caixa, direto no elemento:
 * a partida não re-renderiza durante o gesto. Ela não sai da tela.
 */
function JanelaArrastavel({ children }: { children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null)
  const desvio = useRef({ x: 0, y: 0 })
  const arrasto = useRef<{ id: number; x: number; y: number; limites: DOMRect; inicio: { x: number; y: number } } | null>(null)

  const comecar = (e: PointerEvent<HTMLDivElement>) => {
    const alvo = e.target
    if (e.button !== 0 || arrasto.current !== null || caixa.current === null) return
    if (!(alvo instanceof Element) || alvo.closest('.jm-janela-topo') === null || alvo.closest('button') !== null) return
    arrasto.current = { id: e.pointerId, x: e.clientX, y: e.clientY, limites: caixa.current.getBoundingClientRect(), inicio: { ...desvio.current } }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const a = arrasto.current
    const el = caixa.current
    if (a === null || a.id !== e.pointerId || el === null) return
    const { limites } = a
    const dx = Math.min(Math.max(e.clientX - a.x, MARGEM_DA_TELA_PX - limites.left), window.innerWidth - MARGEM_DA_TELA_PX - limites.right)
    const dy = Math.min(Math.max(e.clientY - a.y, MARGEM_DA_TELA_PX - limites.top), window.innerHeight - MARGEM_DA_TELA_PX - limites.bottom)
    desvio.current = { x: a.inicio.x + dx, y: a.inicio.y + dy }
    el.style.transform = `translate(${desvio.current.x}px, ${desvio.current.y}px)`
  }

  const soltar = (e: PointerEvent<HTMLDivElement>) => {
    if (arrasto.current?.id === e.pointerId) arrasto.current = null
  }

  return (
    <div ref={caixa} className="jmm-janela" onPointerDown={comecar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
      {children}
    </div>
  )
}

export function JogoDeMesaDoMestre() {
  const jogos = useJogoDeMesaDoMestreStore((s) => s.jogos)
  const aberta = useJogoDeMesaDoMestreStore((s) => s.aberta)
  const escolha = useJogoDeMesaDoMestreStore((s) => s.escolha)
  const partida = aberta === null ? null : (jogos.partidas.find((p) => p.partida === aberta) ?? null)
  const estado = useMemo(() => (partida === null ? null : estadoDaPartida(partida)), [partida])
  const cartoes = cartoesDoMestre(jogos.convites)

  if (escolha === null && cartoes.length === 0 && estado === null) return null
  return (
    <div className="jmm-camada">
      {estado !== null && (
        <JanelaArrastavel key={estado.partida}>
          <JanelaDoJogoDeMesa
            estado={estado}
            onLance={({ partida: id, versao, indice }: LanceDaJanela) => comPonte((ponte) => ponte.jogarNaMesa(id, versao, indice))}
            onDesistir={() => comPonte((ponte) => ponte.desistirNaMesa(estado.partida))}
            onFechar={() => useJogoDeMesaDoMestreStore.getState().fechar()}
          />
        </JanelaArrastavel>
      )}
      {(escolha !== null || cartoes.length > 0) && (
        <div className="jmm-cartoes">
          {escolha !== null && (
            <EscolhaDoJogo
              key={escolha.propId}
              jogos={escolha.jogos}
              convidaveis={escolha.convidaveis}
              mestre={escolha.mestre}
              eu={NOME_DO_MESTRE_NA_MESA}
              onDesafiar={(jogo, convidados) => desafiar(escolha.propId, jogo, convidados)}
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
