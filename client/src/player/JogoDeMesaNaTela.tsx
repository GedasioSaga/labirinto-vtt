import { useEffect, useState } from 'react'
import type { IdDoJogo, OpcoesDaPartida } from '../lib/jogosDeMesa/contrato'
import { CartaoDeConvite } from '../minigames/mesa/CartaoDeConvite'
import { NOME_DO_JOGO, textoDoConfronto } from '../minigames/mesa/comum'
import { EscolhaDoJogo } from '../minigames/mesa/EscolhaDoJogo'
import { JanelaDoJogoDeMesa, type LanceDaJanela } from '../minigames/mesa/JanelaDoJogoDeMesa'
import { jogosDaOferta, type MotivoDaRecusaDeMesa } from '../net/protocoloDoJogoDeMesa'
import { EsperaDoPe } from './EsperaDoPe'
import type { JogoDeMesaDoJogador } from './estadoDoJogoDeMesa'
import { useReacaoNaTela } from './reacaoNaTela'
import { useVerbetesNaTela } from './verbetesNaTela'
import { useFalasNovas, type ConversaNaPartida } from './seloDoChat'

export type { ConversaNaPartida } from './seloDoChat'

/**
 * JOGOS DE MESA na tela do jogador (PLANO.md, F6): a escolha "Jogar nesta
 * mesa" (ou "Assistir", com partida na mesa), os convites e a janela da
 * partida. Tudo vem de `PlayerState.jogoDeMesa`; o que o jogador faz vai pela
 * conexão.
 */

export interface AcoesDoJogoDeMesa {
  assistirMesaDeJogo(propId: string): boolean
  desafiarNaMesa(propId: string, jogo: IdDoJogo, convidados: string[], opcoes?: OpcoesDaPartida, robos?: number): boolean
  cancelarConviteDeMesa(convite: string): boolean
  responderConviteDeMesa(convite: string, aceito: boolean, com?: number[]): boolean
  chamarParaConviteDeMesa(convite: string, ref?: string): boolean
  jogarNaMesa(lance: LanceDaJanela): boolean
  desistirNaMesa(partida: string): boolean
  fecharPartidaDeMesa(): void
  fecharEscolhaDeMesa(): void
}

/** Quanto o aviso quieto (convite fechado, partida encerrada) fica na tela. */
const AVISO_MS = 4000

const TEXTO_DA_RECUSA: Record<MotivoDaRecusaDeMesa, string> = {
  longe: 'Chegue mais perto da mesa para jogar.',
  indisponivel: 'Esta mesa não tem jogo agora.',
  ocupado: 'Já tem uma partida nesta mesa.',
  jogando: 'Você está em outra partida. Acabe ou saia dela para assistir.',
  recarregar: 'Quem você chamou precisa recarregar a página para jogar este jogo.',
  batalha: 'Este jogo tem tempo para jogar e não começa no meio de uma batalha. Chame de novo quando ela acabar.',
}

export function textoDaRecusaDaMesa(motivo: MotivoDaRecusaDeMesa): string {
  return TEXTO_DA_RECUSA[motivo]
}

/** A janela da partida com o selo do chat: guardada numa pílula, ela descobre a aba, e a conversa aberta conta como lida. */
function JanelaNaPagina({ partida, eu, acoes, conversa }: { partida: NonNullable<JogoDeMesaDoJogador['partida']>; eu: string; acoes: AcoesDoJogoDeMesa; conversa?: ConversaNaPartida }) {
  // O golpe tem prazo: enquanto a caixa REAÇÃO está na tela, a partida espera na pílula.
  const reacaoAberta = useReacaoNaTela((estado) => estado.aberta)
  const [minimizada, setMinimizada] = useState(reacaoAberta)
  // O "Ver" do aviso das pistas novas abre a aba Lugares: como no Chat, a partida vai para a pílula.
  const pedidosDasPistas = useVerbetesNaTela((estado) => estado.pedidos)
  const { novas, canal } = useFalasNovas(conversa, eu, minimizada ? (conversa?.naTela ?? null) : null)
  return (
    <div className="pp-jogo-de-mesa">
      <JanelaDoJogoDeMesa
        estado={partida}
        onLance={(lance) => acoes.jogarNaMesa(lance)}
        onDesistir={() => acoes.desistirNaMesa(partida.partida)}
        onFechar={() => acoes.fecharPartidaDeMesa()}
        onMinimizar={setMinimizada}
        guardarNoPedido={pedidosDasPistas}
        guardarEnquanto={reacaoAberta}
        chat={conversa === undefined ? undefined : { novas, onAbrir: () => conversa.aoAbrir(canal) }}
      />
    </div>
  )
}

export function JogoDeMesaNaTela({ jogo: j, eu, acoes, conversa }: { jogo: JogoDeMesaDoJogador; eu: string; acoes: AcoesDoJogoDeMesa; conversa?: ConversaNaPartida }) {
  // Respondeu (aceitar ou recusar): o cartão some já, sem esperar a volta do host.
  const [respondidos, setRespondidos] = useState<ReadonlySet<string>>(new Set())
  const [avisoApagado, setAvisoApagado] = useState<string | undefined>(undefined)
  useEffect(() => {
    const aviso = j.aviso
    if (aviso === undefined) {
      setAvisoApagado(undefined)
      return
    }
    const timer = setTimeout(() => setAvisoApagado(aviso), AVISO_MS)
    return () => clearTimeout(timer)
  }, [j.aviso])

  // O convite fechado sai da lista: quem recusou e é chamado de novo para ele vê o cartão outra vez.
  useEffect(() => {
    setRespondidos((atual) => {
      const abertos = [...atual].filter((id) => j.convites.some((c) => c.convite === id))
      return abertos.length === atual.size ? atual : new Set(abertos)
    })
  }, [j.convites])

  const responder = (convite: string, aceito: boolean) => {
    if (acoes.responderConviteDeMesa(convite, aceito)) setRespondidos((atual) => new Set(atual).add(convite))
  }
  const { mesa, partida } = j
  const convites = j.convites.filter((c) => !respondidos.has(c.convite))
  const aviso = j.aviso !== undefined && j.aviso !== avisoApagado ? j.aviso : undefined

  return (
    <>
      {partida !== undefined && <JanelaNaPagina key={`${partida.partida}-${j.aberturas}`} partida={partida} eu={eu} acoes={acoes} conversa={conversa} />}
      {(mesa !== undefined || convites.length > 0 || aviso !== undefined) && (
        <div className="pp-jogo-de-mesa-cartoes">
          {(mesa !== undefined || convites.length > 0) && <EsperaDoPe>{convites.length > 0 ? 'O convite para jogar espera você reagir.' : 'Jogar nesta mesa: espera você reagir.'}</EsperaDoPe>}
          {aviso !== undefined && (
            <p key={aviso} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
              {aviso}
            </p>
          )}
          {convites.map((c) => (
            <CartaoDeConvite
              key={c.convite}
              jogo={c.jogo}
              de={c.de}
              nomes={c.nomes}
              lugar={c.lugar}
              opcoes={c.opcoes}
              robos={c.robos}
              respostas={c.respostas}
              cairam={c.cairam}
              onComecar={c.podeComecar === true ? () => acoes.responderConviteDeMesa(c.convite, true) : undefined}
              soCom={c.soCom}
              onJogarCom={(lugar) => acoes.responderConviteDeMesa(c.convite, true, [lugar])}
              onChamar={c.podeChamar === true ? (ref) => acoes.chamarParaConviteDeMesa(c.convite, ref) : undefined}
              livres={c.livres}
              onAceitar={() => responder(c.convite, true)}
              onRecusar={() => responder(c.convite, false)}
              onCancelar={() => acoes.cancelarConviteDeMesa(c.convite)}
            />
          ))}
          {mesa !== undefined && mesa.emAndamento !== undefined && (
            <div className="jm-raiz jm-cartao" role="dialog" aria-label="Partida nesta mesa">
              <h2 className="jm-janela-titulo">{NOME_DO_JOGO[mesa.emAndamento.jogo]}</h2>
              <p className="jm-cartao-texto">{textoDoConfronto(mesa.emAndamento.jogo, mesa.emAndamento.nomes)}</p>
              <div className="jm-acoes">
                <button type="button" className="jm-btn jm-btn--primario" onClick={() => acoes.assistirMesaDeJogo(mesa.propId)}>
                  Assistir
                </button>
                <button type="button" className="jm-btn" onClick={() => acoes.fecharEscolhaDeMesa()}>
                  Agora não
                </button>
              </div>
            </div>
          )}
          {mesa !== undefined && mesa.emAndamento === undefined && (
            <EscolhaDoJogo
              jogos={jogosDaOferta(mesa)}
              convidaveis={mesa.convidaveis}
              mestre={mesa.mestre}
              eu={eu}
              onDesafiar={(jogo, convidados, opcoes, robos) => acoes.desafiarNaMesa(mesa.propId, jogo, convidados, opcoes, robos)}
              onCancelar={() => acoes.fecharEscolhaDeMesa()}
            />
          )}
        </div>
      )}
    </>
  )
}
