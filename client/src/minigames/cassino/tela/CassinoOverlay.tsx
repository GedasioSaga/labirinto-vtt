import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX, type KeyboardEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useMovimentoReduzido } from '../../../fechaduras/useMovimentoReduzido'
import { textoDaRecusaDoCassino, type CassinoDoJogador } from '../../../player/estadoDoCassino'
import type { PremioDoBingo } from '../../../regras/cassino/bingo/cartela'
import type { CartelaDoKeno } from '../../../regras/cassino/keno/cartela'
import type { PedidoDeTrecho } from '../../../net/protocoloDoPachinko'
import { custoDaAposta, ehMaquina, FRENTE_DA_MAQUINA, GRANDE_VEZES, type Aposta, type MaquinaDoCassino } from '../../../regras/cassino/maquinas'
import { MULTIPLOS_DA_APOSTA, nomeDaPeca } from '../tipos'
import { BingoNaMesa } from '../bingo/BingoNaMesa'
import { KenoNaMesa } from '../keno/KenoNaMesa'
import { PachinkoNaMesa } from '../pachinko/PachinkoNaMesa'
import { CorpoDoBalcao, MEDIDAS } from './corpos'
import { Festa } from './Festa'
import { Maquina, type MaoNaMaquina } from './Maquina'
import { apostaVizinha, BotaoDeReconectar, CAIU, Convite, EscolhaDaAposta, FichasDaPeca, focoEmControle, Gaveta, LE_O_RESULTADO_MS, numero, prenderOFoco, Saldo, Topo, useFocoNaTela, useMesaNaTela } from './partesDaTela'
import { usePreferencia } from './preferencias'
import { Premios } from './Premios'
import { forcasDaTela, useFestaEmCena } from './useFestaEmCena'
import { useSomDaPeca } from './useSomDaPeca'
import './cassino.css'

/**
 * UMA PEÇA DO CASSINO na tela do jogador (`docs/planos/cassino-2026-12-26.md`): a máquina, ou o balcão, por cima do mapa. A
 * tela só mostra: quem sorteia, cobra e paga é o mestre, antes de o primeiro rolo parar.
 */

export interface AcoesDoCassino {
  entrarNoCassino(): void
  girarNoCassino(aposta: Aposta): boolean
  trocarNoCassino(oQue: 'comprar' | 'vender', moedas: number): boolean
  pilhaDoCassino(): boolean
  /** Só o painel de keno usa: a cartela na rodada aberta, tirá-la, e "já vi o sorteio inteiro". */
  apostarNoKeno?(cartela: CartelaDoKeno): boolean
  tirarDoKeno?(): boolean
  viOKeno?(rodada: string): void
  /** Só o globo de bingo usa: quantas cartelas ela quer (0 devolve; `trocar` = outras no lugar das de agora), e o grito. */
  cartelasDoBingo?(quantas: number, trocar?: boolean): boolean
  gritarNoBingo?(premio: PremioDoBingo): boolean
  /** Só a máquina de pachinko usa: o próximo trecho, com a força da mão dela, e a foto da mesa de novo. */
  andarNoPachinko?(trecho: PedidoDeTrecho): boolean
  verOPachinko?(): boolean
  /** `porque` = o que dizer no mapa, quando não foi ela que saiu. */
  fecharCassino(porque?: string): void
}

/** Quem joga é o mestre: sem fichas. `cantar` = é ele quem canta as bolas, e só a partir de `cantaDesde` (`performance.now`). */
export interface MestreNaPeca {
  cantar?: () => void
  cantaDesde?: number
}

export interface CassinoOverlayProps {
  cassino: CassinoDoJogador
  acoes: AcoesDoCassino
  /** A conexão caiu: a máquina espera, e nada do que estava no ar se perde. */
  reconectando?: boolean
  /** "Reconectar": só depois de um tempo fora, como no mapa. A tela da volta fica atrás desta, e o botão tem de estar aqui. */
  aoReconectar?: () => void
  /** A cena dela entrou em batalha: o mestre não aceita mais jogada, e a máquina sai da frente. */
  emBatalha?: boolean
  /** Onde a tela entra. Ausente = a página. */
  raiz?: Element
  /** A demonstração joga sozinha: recebe a mão da máquina. */
  aoMontar?: (mao: MaoNaMaquina | null) => void
  /** Só no globo de bingo. */
  mestre?: MestreNaPeca
}

/** Na batalha, de quanto em quanto a tela apressa o que falta da puxada. */
const PRESSA_MS = 120

export function CassinoOverlay(props: CassinoOverlayProps): JSX.Element {
  const { peca } = props.cassino.convite
  const Peca = peca === 'keno' ? KenoNaMesa : peca === 'bingo' ? BingoNaMesa : peca === 'pachinko' ? PachinkoNaMesa : TelaDoCassino
  return createPortal(<Peca key={props.cassino.tela ?? props.cassino.sessao} {...props} />, props.raiz ?? document.body)
}

function TelaDoCassino({ cassino, acoes, reconectando = false, aoReconectar, emBatalha = false, raiz, aoMontar }: CassinoOverlayProps): JSX.Element {
  const { convite, giro, recusa, esperando, perguntando } = cassino
  const calmo = useMovimentoReduzido()
  const maquina: MaquinaDoCassino | null = ehMaquina(convite.peca) ? convite.peca : null
  const opcoes = maquina === null ? [1] : FRENTE_DA_MAQUINA[maquina].opcoesDeLinhas
  /** A aposta em vezes a mínima: se o mestre mudar a mínima, a ficha escolhida continua a mesma. */
  const [vezes, setVezes] = useState<number>(() => MULTIPLOS_DA_APOSTA.find((n) => n * convite.apostaMinima === giro?.aposta.valor) ?? 1)
  const [linhas, setLinhas] = useState(giro?.aposta.linhas ?? opcoes[opcoes.length - 1])
  const [correndo, setCorrendo] = useState(false)
  const [falta, setFalta] = useState(false)
  /** A puxada mais nova que os rolos já mostraram até o fim. */
  const [vezVista, setVezVista] = useState(cassino.encenar ? 0 : (giro?.vez ?? 0))
  const vezDoGiro = giro?.vez ?? 0
  const noAr = correndo || vezDoGiro !== vezVista
  const aoMexer = useCallback(
    (indo: boolean) => {
      setCorrendo(indo)
      if (!indo) setVezVista(vezDoGiro)
    },
    [vezDoGiro],
  )
  const { conta, apostaMinima, apostaMudou } = useMesaNaTela({ conta: cassino.conta, apostaMinima: convite.apostaMinima }, noAr)
  /** A aposta que mudou já foi dita: some quando ela mexe na máquina. */
  const [leuAAposta, setLeuAAposta] = useState(0)
  const valor = vezes * apostaMinima
  const [noBalcao, setNoBalcao] = useState(false)
  const [comSom, setComSom] = usePreferencia('som')
  const [comFesta, setComFesta] = usePreferencia('festa')
  const custo = maquina === null ? 0 : custoDaAposta(maquina, { valor, linhas })

  const som = useSomDaPeca(convite.som, comSom)
  const forcaDaFesta = comFesta ? convite.festa : 0
  const forcas = useMemo(() => forcasDaTela(forcaDaFesta, convite.partes, calmo), [calmo, convite.partes, forcaDaFesta])
  const [festa, maoDaFesta] = useFestaEmCena(forcas.contagem, som)

  const { tela, trazerOFoco } = useFocoNaTela(raiz)
  const mao = useRef<MaoNaMaquina>(null)
  const guardarMao = useCallback(
    (nova: MaoNaMaquina | null) => {
      mao.current = nova
      aoMontar?.(nova)
    },
    [aoMontar],
  )
  /** O mestre não respondeu ao giro: o botão que resolve fica ao lado do aviso. */
  const deNovo = !noAr && !reconectando && recusa?.motivo === 'semResposta' && cassino.pedido === 'giro'
  // O botão que tinha o foco saiu da tela (aceitou o convite, fechou as fichas): sem isto a barra de espaço não chega aqui.
  useEffect(() => {
    if (document.activeElement === document.body) trazerOFoco()
  }, [deNovo, noBalcao, perguntando, trazerOFoco])

  const puxar = (): boolean => {
    if (emBatalha) return false
    if (conta.saldo < custo) {
      setFalta(true)
      return false
    }
    setFalta(false)
    setLeuAAposta(apostaMinima)
    return acoes.girarNoCassino({ valor, linhas })
  }
  const mudarAposta = (para: number | undefined): void => {
    if (noAr || para === undefined) return
    setFalta(false)
    setLeuAAposta(apostaMinima)
    setVezes(para)
    som()?.ficha()
  }
  const teclar = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      if (noBalcao) setNoBalcao(false)
      else acoes.fecharCassino()
      return
    }
    if (e.key === 'Tab') {
      prenderOFoco(e)
      return
    }
    if (perguntando || noBalcao || maquina === null || focoEmControle(e.target)) return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (!e.repeat) mao.current?.agir()
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      mudarAposta(apostaVizinha(vezes, e.key === 'ArrowRight' ? 1 : -1))
    }
  }
  /** Clicou com o mouse numa ficha ou numa linha: o foco volta para a tela, e a barra de espaço gira. Pelo Tab, ele fica no botão. */
  const devolverOFoco = (e: MouseEvent<HTMLDivElement>): void => {
    if (e.detail > 0 && e.target instanceof Element && e.target.closest('.cas-aposta, .cas-teclas, .cas-topo') !== null) trazerOFoco()
  }

  // A aposta sai do saldo no gesto; o prêmio, só quando os rolos param.
  const saldo = noAr ? conta.saldo - custo : conta.saldo
  const semFichas = !noAr && !esperando && conta.saldo < (maquina === null ? 0 : custoDaAposta(maquina, { valor: apostaMinima, linhas: opcoes[0] }))
  const recado = reconectando
    ? CAIU
    : recusa !== undefined && !noAr
      ? textoDaRecusaDoCassino(recusa)
      : apostaMudou && !noAr && leuAAposta !== apostaMinima
        ? `O mestre mudou a aposta desta máquina: agora começa em ${numero(apostaMinima)}.`
        : falta && !semFichas
          ? 'Faltam fichas para esta aposta. Baixe a aposta ou as linhas.'
          : semFichas && !convite.balcaoAqui
            ? 'Suas fichas acabaram. O balcão de fichas fica nesta sala.'
            : noAr || festa?.fase === 'contando' ? '' : resultado(cassino)

  // A batalha começou: o que falta da puxada corre, ela lê o que deu, e a máquina sai da frente. Fora da máquina ela lê de novo.
  const parada = !noAr && !esperando
  const viuParar = useRef(false)
  const sair = useRef<() => void>(() => undefined)
  useLayoutEffect(() => {
    sair.current = () => {
      // Sem a resposta do mestre não dá para dizer que o giro não valeu.
      const semSaber = recusa?.motivo === 'semResposta' || recusa?.motivo === 'reaberta' || recusa?.reaberta === true
      const daPuxada = !viuParar.current || semSaber ? 'Suas fichas estão guardadas.' : recusa === undefined ? `No último giro: ${resultado(cassino)}` : 'O último giro não valeu, e nada foi gasto.'
      acoes.fecharCassino(perguntando ? 'A batalha começou. O convite do mestre fica para depois.' : `A batalha começou, e você saiu ${maquina === null ? 'do balcão' : 'da máquina'}. ${daPuxada}`)
    }
  })
  useEffect(() => {
    if (!emBatalha) return
    if (parada) {
      maoDaFesta.pular()
      const saida = setTimeout(() => sair.current(), viuParar.current ? LE_O_RESULTADO_MS : 0)
      return () => clearTimeout(saida)
    }
    if (noAr) viuParar.current = true
    const pressa = setInterval(() => mao.current?.apressar(), PRESSA_MS)
    return () => clearInterval(pressa)
  }, [emBatalha, maoDaFesta, noAr, parada])

  const fichas = <FichasDaPeca cassino={cassino} conta={conta} acoes={acoes} reconectando={reconectando} aoReconectar={aoReconectar} som={som} />

  return (
    <div className="cassino" ref={tela} role="dialog" aria-modal={raiz === undefined} aria-label={convite.npc} tabIndex={-1} onKeyDown={teclar} onClick={devolverOFoco} data-palco={raiz !== undefined || undefined} data-segura={festa?.fase === 'segura' || undefined}>
      <Topo convite={convite} aoSair={() => acoes.fecharCassino()} {...(maquina === null ? {} : { preferencias: { comSom, setComSom, comFesta, setComFesta } })} />
      {perguntando ? (
        <Convite convite={convite} conta={conta} acoes={acoes} titulo={maquina === null ? 'O mestre chamou você ao balcão' : 'O mestre chamou você para jogar'} nome={maquina === null ? '' : nomeDaPeca(convite)} entrar={maquina === null ? 'Ir ao balcão' : 'Jogar'}>
          {maquina === null ? <CorpoDoBalcao saldo={conta.saldo} /> : <Maquina maquina={maquina} encenar={false} linhas={linhas} grande={GRANDE_VEZES * valor + conta.pote} festa={null} forcas={forcas} calmo som={() => null} aoPuxar={() => false} aoEscolherLinhas={() => undefined} aoMexer={() => undefined} />}
        </Convite>
      ) : maquina === null ? (
        <div className="cas-so-balcao">{fichas}</div>
      ) : (
        <div className="cas-sala">
          <div className="cas-palco">
            <Maquina
              ref={guardarMao} maquina={maquina} encenar={cassino.encenar} linhas={linhas} calmo={calmo} som={som}
              grande={GRANDE_VEZES * valor + conta.pote} festa={festa} maoDaFesta={maoDaFesta} forcas={forcas}
              aoPuxar={puxar} aoEscolherLinhas={(quantas) => { setFalta(false); setLinhas(quantas) }} aoMexer={aoMexer}
              {...(giro === undefined ? {} : { giro })}
              {...(recusa === undefined ? {} : { recusa: recusa.id })}
            />
            {emBatalha && <p className="cas-aviso" role="alert">A batalha começou. A máquina sai da frente assim que os rolos pararem.</p>}
          </div>
          <Premios maquina={maquina} aposta={valor} linhas={linhas} pote={conta.pote} {...(convite.premio === undefined ? {} : { premio: convite.premio.nome })} />
          <footer className="cas-mesa">
            <p className="cas-saldo"><Saldo valor={saldo} calmo={calmo} {...(festa?.fase === 'contando' ? { contagemMs: festa.contagemMs } : {})} /> {saldo === 1 ? 'ficha' : 'fichas'}</p>
            <EscolhaDaAposta vezes={vezes} apostaMinima={apostaMinima} travada={noAr} aoMudar={mudarAposta}>{FRENTE_DA_MAQUINA[maquina].porLinha && linhas > 1 ? `por linha: ${numero(custo)} por giro` : 'por giro'}</EscolhaDaAposta>
            <p className="cas-recado" role="status" aria-live="polite">{recado}</p>
            {!noBalcao && reconectando && aoReconectar !== undefined && <BotaoDeReconectar aoReconectar={aoReconectar} />}
            {deNovo && <button type="button" className="cas-acao forte" onClick={() => mao.current?.agir()}>Tentar de novo</button>}
            {convite.balcaoAqui && !reconectando && !deNovo && <button type="button" className={`cas-acao${semFichas ? ' forte' : ''}`} disabled={noAr} onClick={() => setNoBalcao(true)}>{conta.modo === 'moedas' ? 'Trocar fichas' : 'Pegar fichas'}</button>}
          </footer>
          {festa !== null && giro !== undefined && forcaDaFesta > 0 && (
            <Festa
              medidas={MEDIDAS[maquina]} festa={festa} premio={giro.giro.premio} forcas={forcas} calmo={calmo} raiz={tela}
              {...(giro.levouOPremio === true && convite.premio !== undefined ? { item: convite.premio.nome } : {})}
            />
          )}
          {noBalcao && <Gaveta voltar="Voltar à máquina" aoFechar={() => setNoBalcao(false)}>{fichas}</Gaveta>}
        </div>
      )}
    </div>
  )
}

/** O que a última puxada deu, em uma linha: também é o que o leitor de tela ouve. */
function resultado({ giro, convite }: CassinoDoJogador): string {
  if (giro === undefined || !ehMaquina(convite.peca)) return convite.peca === 'antigo' ? 'Puxe a alavanca.' : 'Aperte Girar, ou a barra de espaço.'
  const { premio, grande } = giro.giro
  if (grande !== undefined) return `Prêmio grande: ${numero(premio)} fichas!`
  if (premio === 0) return 'Nada desta vez.'
  return premio <= custoDaAposta(convite.peca, giro.aposta) ? `Voltaram ${numero(premio)}.` : `Ganhou ${numero(premio)} fichas.`
}
