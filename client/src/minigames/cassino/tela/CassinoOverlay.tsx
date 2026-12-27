import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX, type KeyboardEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useMovimentoReduzido } from '../../../fechaduras/useMovimentoReduzido'
import type { ContaNaTela } from '../../../net/protocoloDoCassino'
import { textoDaRecusaDoCassino, type CassinoDoJogador } from '../../../player/estadoDoCassino'
import { valorContado } from '../../../regras/cassino/festa'
import { custoDaAposta, ehMaquina, FRENTE_DA_MAQUINA, GRANDE_VEZES, type Aposta, type MaquinaDoCassino } from '../../../regras/cassino/maquinas'
import { estaCalado, usePreferenciaDoCanal, useSomStore } from '../../../stores/somStore'
import { ganhoDaMesa } from '../../danca/tela/audioDaDanca'
import { MULTIPLOS_DA_APOSTA, nomeDaPeca } from '../tipos'
import { abrirSom, type SomDaMaquina } from './audio'
import { Balcao } from './Balcao'
import { CorpoDoBalcao } from './corpos'
import { Festa } from './Festa'
import { Maquina, type MaoNaMaquina } from './Maquina'
import { usePreferencia } from './preferencias'
import { Premios } from './Premios'
import { forcasDaTela, useFestaEmCena } from './useFestaEmCena'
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
  /** `porque` = o que dizer no mapa, quando não foi ela que saiu. */
  fecharCassino(porque?: string): void
}

interface CassinoOverlayProps {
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
}

const CONTAGEM_MS = 650
/** Na batalha, de quanto em quanto a tela apressa o que falta da puxada, e quanto o resultado fica antes de a máquina sair. */
const PRESSA_MS = 120
const LE_O_RESULTADO_MS = 1400
const CAIU = 'A conexão caiu. Nada se perde: suas fichas estão guardadas.'
const numero = (n: number): string => n.toLocaleString('pt-BR')

/** O saldo na tela: desce na hora, e sobe contando; na festa, junto com o valor do prêmio (`contagemMs`). */
function Saldo({ valor, calmo, contagemMs }: { valor: number; calmo: boolean; contagemMs?: number }): JSX.Element {
  const no = useRef<HTMLElement>(null)
  const visto = useRef(valor)
  useLayoutEffect(() => {
    const de = visto.current
    const mostrar = (n: number) => {
      visto.current = n
      if (no.current !== null) no.current.textContent = numero(n)
    }
    if (valor <= de || calmo) {
      mostrar(valor)
      return
    }
    let comeco = 0
    let quadro = requestAnimationFrame(function passo(agora) {
      if (comeco === 0) comeco = agora
      const s = Math.min(1, (agora - comeco) / (contagemMs ?? CONTAGEM_MS))
      mostrar(contagemMs === undefined ? Math.round(de + (valor - de) * (1 - Math.pow(1 - s, 3))) : de + valorContado(valor - de, s))
      if (s < 1) quadro = requestAnimationFrame(passo)
    })
    return () => cancelAnimationFrame(quadro)
  }, [calmo, contagemMs, valor])
  return <strong ref={no} />
}

export function CassinoOverlay(props: CassinoOverlayProps): JSX.Element {
  return createPortal(<TelaDoCassino key={props.cassino.tela ?? props.cassino.sessao} {...props} />, props.raiz ?? document.body)
}

interface MesaNaTela {
  conta: ContaNaTela
  apostaMinima: number
}

/** A mesa como ela a pode ver: com os rolos no ar, a de antes da puxada. O mestre já pagou, e nada na tela conta isso antes da hora. */
function useMesaNaTela(agora: MesaNaTela, noAr: boolean): MesaNaTela & { apostaMudou: boolean } {
  const [vista, setVista] = useState({ ...agora, apostaMudou: false })
  if (noAr || (vista.conta === agora.conta && vista.apostaMinima === agora.apostaMinima)) return vista
  const nova = { ...agora, apostaMudou: vista.apostaMudou || vista.apostaMinima !== agora.apostaMinima }
  setVista(nova)
  return nova
}

/** Foco num controle: Espaço, Enter e setas são dele. */
const focoEmControle = (alvo: EventTarget | null): boolean => alvo instanceof Element && alvo.closest('button, input') !== null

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

  const { volume, mudo } = usePreferenciaDoCanal('efeitos')
  const somAtivo = comSom && convite.som > 0 && !estaCalado({ volume, mudo })
  const ganho = somAtivo ? ganhoDaMesa({ volume, mudo }) * (convite.som / 100) : 0
  const somRef = useRef<SomDaMaquina | null>(null)
  const ganhoRef = useRef(ganho)
  const som = useCallback((): SomDaMaquina | null => {
    if (ganhoRef.current === 0) return null
    somRef.current ??= abrirSom(ganhoRef.current)
    somRef.current?.retomar()
    return somRef.current
  }, [])
  useEffect(() => {
    ganhoRef.current = ganho
    somRef.current?.definirGanho(ganho)
  }, [ganho])
  useEffect(
    () => () => {
      somRef.current?.fechar()
      somRef.current = null
    },
    [],
  )
  useEffect(() => {
    if (somAtivo) useSomStore.getState().fazerSoar(['efeitos'])
  }, [somAtivo])

  const forcaDaFesta = comFesta ? convite.festa : 0
  const forcas = useMemo(() => forcasDaTela(forcaDaFesta, convite.partes, calmo), [calmo, convite.partes, forcaDaFesta])
  const [festa, maoDaFesta] = useFestaEmCena(forcas.contagem, som)

  // O foco vem para a tela e volta para onde estava.
  const tela = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (raiz !== undefined) return
    const antes = document.activeElement
    tela.current?.focus({ preventScroll: true })
    return () => {
      if (antes instanceof HTMLElement && antes.isConnected) antes.focus({ preventScroll: true })
    }
  }, [raiz])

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
    if (raiz === undefined && document.activeElement === document.body) tela.current?.focus({ preventScroll: true })
  }, [deNovo, noBalcao, perguntando, raiz])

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
      mudarAposta(MULTIPLOS_DA_APOSTA[MULTIPLOS_DA_APOSTA.findIndex((n) => n === vezes) + (e.key === 'ArrowRight' ? 1 : -1)])
    }
  }
  /** Clicou com o mouse numa ficha ou numa linha: o foco volta para a tela, e a barra de espaço gira. Pelo Tab, ele fica no botão. */
  const devolverOFoco = (e: MouseEvent<HTMLDivElement>): void => {
    if (raiz === undefined && e.detail > 0 && e.target instanceof Element && e.target.closest('.cas-aposta, .cas-teclas, .cas-topo') !== null) tela.current?.focus({ preventScroll: true })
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

  const balcao = (
    <Balcao
      conta={conta} esperando={esperando || reconectando}
      aoPegarPilha={() => { if (acoes.pilhaDoCassino()) som()?.ficha() }}
      aoTrocar={(oQue, moedas) => { if (acoes.trocarNoCassino(oQue, moedas)) som()?.ficha() }}
    />
  )

  const reconectar = reconectando && aoReconectar !== undefined && <button type="button" className="cas-acao forte" onClick={aoReconectar}>Reconectar</button>
  const recadoDoBalcao = (reconectando || recusa !== undefined) && <p className="cas-recado" role="status">{reconectando ? CAIU : recusa !== undefined && textoDaRecusaDoCassino(recusa)}</p>

  return (
    <div className="cassino" ref={tela} role="dialog" aria-modal={raiz === undefined} aria-label={convite.npc} tabIndex={-1} onKeyDown={teclar} onClick={devolverOFoco} data-palco={raiz !== undefined || undefined} data-segura={festa?.fase === 'segura' || undefined}>
      <header className="cas-topo">
        <div className="cas-topo__nome">
          <h1>{convite.npc}</h1>
          {convite.fala !== '' && <p>{convite.fala}</p>}
        </div>
        {maquina !== null && convite.som > 0 && <button type="button" className="cas-pequeno" aria-pressed={comSom} onClick={() => setComSom(!comSom)}>{comSom ? 'Som ligado' : 'Som desligado'}</button>}
        {maquina !== null && convite.festa > 0 && <button type="button" className="cas-pequeno" aria-pressed={comFesta} onClick={() => setComFesta(!comFesta)}>{comFesta ? 'Festa ligada' : 'Festa desligada'}</button>}
        <button type="button" className="cas-pequeno" onClick={() => acoes.fecharCassino()}>Sair</button>
      </header>
      {perguntando ? (
        <div className="cas-convite">
          <div className="cas-convite__peca" data-peca={convite.peca} inert aria-hidden="true">
            {maquina === null ? <CorpoDoBalcao saldo={conta.saldo} /> : <Maquina maquina={maquina} encenar={false} linhas={linhas} grande={GRANDE_VEZES * valor + conta.pote} festa={null} forcas={forcas} calmo som={() => null} aoPuxar={() => false} aoEscolherLinhas={() => undefined} aoMexer={() => undefined} />}
          </div>
          <div className="cas-convite__texto">
            <h2>{maquina === null ? 'O mestre chamou você ao balcão' : 'O mestre chamou você para jogar'}</h2>
            <p>{maquina === null ? '' : `${nomeDaPeca(convite)}. `}{conta.modo === 'mentira' ? 'As fichas são de mentira.' : `1 moeda vale ${numero(conta.cotacao)} fichas.`}</p>
            <div className="cas-convite__botoes">
              <button type="button" className="cas-acao forte" autoFocus onClick={() => acoes.entrarNoCassino()}>{maquina === null ? 'Ir ao balcão' : 'Jogar'}</button>
              <button type="button" className="cas-acao" onClick={() => acoes.fecharCassino()}>Agora não</button>
            </div>
          </div>
        </div>
      ) : maquina === null ? (
        <div className="cas-so-balcao">{balcao}{recadoDoBalcao}{reconectar}</div>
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
            <div className="cas-aposta" role="radiogroup" aria-label="Aposta">
              {MULTIPLOS_DA_APOSTA.map((quantas) => (
                <button key={quantas} type="button" role="radio" aria-checked={quantas === vezes} disabled={noAr} onClick={() => mudarAposta(quantas)}>{numero(quantas * apostaMinima)}</button>
              ))}
              <span>{FRENTE_DA_MAQUINA[maquina].porLinha && linhas > 1 ? `por linha: ${numero(custo)} por giro` : 'por giro'}</span>
            </div>
            <p className="cas-recado" role="status" aria-live="polite">{recado}</p>
            {!noBalcao && reconectar}
            {deNovo && <button type="button" className="cas-acao forte" onClick={() => mao.current?.agir()}>Tentar de novo</button>}
            {convite.balcaoAqui && !reconectando && !deNovo && <button type="button" className={`cas-acao${semFichas ? ' forte' : ''}`} disabled={noAr} onClick={() => setNoBalcao(true)}>{conta.modo === 'moedas' ? 'Trocar fichas' : 'Pegar fichas'}</button>}
          </footer>
          {festa !== null && giro !== undefined && forcaDaFesta > 0 && (
            <Festa
              maquina={maquina} festa={festa} premio={giro.giro.premio} forcas={forcas} calmo={calmo} raiz={tela}
              {...(giro.levouOPremio === true && convite.premio !== undefined ? { item: convite.premio.nome } : {})}
            />
          )}
          {noBalcao && (
            <div className="cas-gaveta" onClick={(e) => { if (e.target === e.currentTarget) setNoBalcao(false) }}>
              <div role="dialog" aria-label="Fichas">
                {balcao}
                {recadoDoBalcao}
                {reconectar}
                <button type="button" className="cas-acao" autoFocus onClick={() => setNoBalcao(false)}>Voltar à máquina</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** O que a última puxada deu, em uma linha: também é o que o leitor de tela ouve. */
function resultado({ giro, convite }: CassinoDoJogador): string {
  if (giro === undefined || convite.peca === 'balcao') return convite.peca === 'antigo' ? 'Puxe a alavanca.' : 'Aperte Girar, ou a barra de espaço.'
  const { premio, grande } = giro.giro
  if (grande !== undefined) return `Prêmio grande: ${numero(premio)} fichas!`
  if (premio === 0) return 'Nada desta vez.'
  return premio <= custoDaAposta(convite.peca, giro.aposta) ? `Voltaram ${numero(premio)}.` : `Ganhou ${numero(premio)} fichas.`
}

/** Tab dá a volta dentro da tela, que cobre o mapa inteiro. */
function prenderOFoco(e: KeyboardEvent<HTMLDivElement>): void {
  const todos = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')]
  if (todos.length === 0) return
  const [primeiro, ultimo] = [todos[0], todos[todos.length - 1]]
  const foco = document.activeElement
  if (e.shiftKey && (foco === primeiro || foco === e.currentTarget)) {
    e.preventDefault()
    ultimo.focus()
  } else if (!e.shiftKey && foco === ultimo) {
    e.preventDefault()
    primeiro.focus()
  }
}
