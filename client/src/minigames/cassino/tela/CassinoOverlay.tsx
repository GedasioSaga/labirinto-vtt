import { useCallback, useEffect, useLayoutEffect, useRef, useState, type JSX, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useMovimentoReduzido } from '../../../fechaduras/useMovimentoReduzido'
import { textoDaRecusaDoCassino, type CassinoDoJogador } from '../../../player/estadoDoCassino'
import { custoDaAposta, FRENTE_DA_MAQUINA, GRANDE_VEZES, type Aposta, type MaquinaDoCassino } from '../../../regras/cassino/maquinas'
import { estaCalado, usePreferenciaDoCanal, useSomStore } from '../../../stores/somStore'
import { ganhoDaMesa } from '../../danca/tela/audioDaDanca'
import { MULTIPLOS_DA_APOSTA, NOME_DA_PECA } from '../tipos'
import { abrirSom, type SomDaMaquina } from './audio'
import { Balcao } from './Balcao'
import { CorpoDoBalcao } from './corpos'
import { Maquina, type MaoNaMaquina } from './Maquina'
import { usePreferencia } from './preferencias'
import { Premios } from './Premios'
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
  fecharCassino(): void
}

interface CassinoOverlayProps {
  cassino: CassinoDoJogador
  acoes: AcoesDoCassino
  /** A conexão caiu: a máquina espera, e nada do que estava no ar se perde. */
  reconectando?: boolean
  /** Onde a tela entra. Ausente = a página. */
  raiz?: Element
  /** A demonstração joga sozinha: recebe a mão da máquina. */
  aoMontar?: (mao: MaoNaMaquina | null) => void
}

const CONTAGEM_MS = 650
const numero = (n: number): string => n.toLocaleString('pt-BR')

/** O saldo na tela: desce na hora, e sobe contando. */
function Saldo({ valor, calmo }: { valor: number; calmo: boolean }): JSX.Element {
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
      const s = Math.min(1, (agora - comeco) / CONTAGEM_MS)
      mostrar(Math.round(de + (valor - de) * (1 - Math.pow(1 - s, 3))))
      if (s < 1) quadro = requestAnimationFrame(passo)
    })
    return () => cancelAnimationFrame(quadro)
  }, [calmo, valor])
  return <strong ref={no} />
}

export function CassinoOverlay(props: CassinoOverlayProps): JSX.Element {
  return createPortal(<TelaDoCassino key={props.cassino.sessao} {...props} />, props.raiz ?? document.body)
}

/** Foco num controle: Espaço, Enter e setas são dele. */
const focoEmControle = (alvo: EventTarget | null): boolean => alvo instanceof Element && alvo.closest('button, input') !== null

function TelaDoCassino({ cassino, acoes, reconectando = false, raiz, aoMontar }: CassinoOverlayProps): JSX.Element {
  const { convite, conta, giro, recusa, esperando, perguntando } = cassino
  const calmo = useMovimentoReduzido()
  const maquina: MaquinaDoCassino | null = convite.peca === 'balcao' ? null : convite.peca
  const opcoes = maquina === null ? [1] : FRENTE_DA_MAQUINA[maquina].opcoesDeLinhas
  const [valor, setValor] = useState(giro?.aposta.valor ?? convite.apostaMinima)
  const [linhas, setLinhas] = useState(giro?.aposta.linhas ?? opcoes[opcoes.length - 1])
  const [correndo, setCorrendo] = useState(false)
  const [falta, setFalta] = useState(false)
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
  const puxar = (): boolean => {
    if (conta.saldo < custo) {
      setFalta(true)
      return false
    }
    setFalta(false)
    return acoes.girarNoCassino({ valor, linhas })
  }
  const podeApostar = MULTIPLOS_DA_APOSTA.map((vezes) => vezes * convite.apostaMinima)
  const mudarAposta = (para: number): void => {
    if (correndo || !podeApostar.includes(para)) return
    setFalta(false)
    setValor(para)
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
      mudarAposta(podeApostar[podeApostar.indexOf(valor) + (e.key === 'ArrowRight' ? 1 : -1)])
    }
  }

  // Com os rolos correndo, o prêmio ainda não entrou na conta da tela: o mestre já o pagou, mas ela ainda não o viu.
  const respondeu = giro?.vez === cassino.vez
  const saldo = !correndo ? conta.saldo : respondeu ? conta.saldo - (giro?.giro.premio ?? 0) : conta.saldo - custo
  const semFichas = !correndo && !esperando && conta.saldo < (maquina === null ? 0 : custoDaAposta(maquina, { valor: convite.apostaMinima, linhas: opcoes[0] }))
  const recado = reconectando
    ? 'A conexão caiu. Nada se perde: a máquina espera você.'
    : recusa !== undefined && !correndo
      ? textoDaRecusaDoCassino(recusa.motivo)
      : falta && !semFichas
        ? 'Faltam fichas para esta aposta. Baixe a aposta ou as linhas.'
        : semFichas && !convite.balcaoAqui
          ? 'Suas fichas acabaram. O balcão de fichas fica nesta sala.'
          : resultado(cassino, correndo)
  const balcao = (
    <Balcao
      conta={conta} esperando={esperando || reconectando}
      aoPegarPilha={() => { if (acoes.pilhaDoCassino()) som()?.ficha() }}
      aoTrocar={(oQue, moedas) => { if (acoes.trocarNoCassino(oQue, moedas)) som()?.ficha() }}
    />
  )

  return (
    <div className="cassino" ref={tela} role="dialog" aria-modal={raiz === undefined} aria-label={convite.npc} tabIndex={-1} onKeyDown={teclar} data-palco={raiz !== undefined || undefined}>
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
            {maquina === null ? <CorpoDoBalcao saldo={conta.saldo} /> : <Maquina maquina={maquina} encenar={false} linhas={linhas} grande={GRANDE_VEZES * valor + conta.pote} festa={0} calmo som={() => null} aoPuxar={() => false} aoEscolherLinhas={() => undefined} aoMexer={() => undefined} />}
          </div>
          <div className="cas-convite__texto">
            <h2>{maquina === null ? 'O mestre chamou você ao balcão' : 'O mestre chamou você para jogar'}</h2>
            <p>{maquina === null ? '' : `${NOME_DA_PECA[convite.peca]}. `}{conta.modo === 'mentira' ? 'As fichas são de mentira.' : `1 moeda vale ${numero(conta.cotacao)} fichas.`}</p>
            <div className="cas-convite__botoes">
              <button type="button" className="cas-acao forte" autoFocus onClick={() => acoes.entrarNoCassino()}>{maquina === null ? 'Ir ao balcão' : 'Jogar'}</button>
              <button type="button" className="cas-acao" onClick={() => acoes.fecharCassino()}>Agora não</button>
            </div>
          </div>
        </div>
      ) : maquina === null ? (
        <div className="cas-so-balcao">{balcao}{recusa !== undefined && <p className="cas-recado" role="status">{textoDaRecusaDoCassino(recusa.motivo)}</p>}</div>
      ) : (
        <div className="cas-sala">
          <div className="cas-palco">
            <Maquina
              ref={guardarMao} maquina={maquina} encenar={cassino.encenar} linhas={linhas} calmo={calmo} som={som}
              grande={GRANDE_VEZES * valor + conta.pote} festa={comFesta ? convite.festa / 100 : 0}
              aoPuxar={puxar} aoEscolherLinhas={(quantas) => { setFalta(false); setLinhas(quantas) }} aoMexer={setCorrendo}
              {...(giro === undefined ? {} : { giro })}
              {...(recusa === undefined ? {} : { recusa: recusa.id })}
              {...(convite.premio === undefined ? {} : { premio: convite.premio.nome })}
            />
          </div>
          <Premios maquina={maquina} aposta={valor} linhas={linhas} pote={conta.pote} {...(convite.premio === undefined ? {} : { premio: convite.premio.nome })} />
          <footer className="cas-mesa">
            <p className="cas-saldo"><Saldo valor={saldo} calmo={calmo} /> {saldo === 1 ? 'ficha' : 'fichas'}</p>
            <div className="cas-aposta" role="radiogroup" aria-label="Aposta">
              {podeApostar.map((quanto) => (
                <button key={quanto} type="button" role="radio" aria-checked={quanto === valor} disabled={correndo} onClick={() => mudarAposta(quanto)}>{numero(quanto)}</button>
              ))}
              <span>{FRENTE_DA_MAQUINA[maquina].porLinha && linhas > 1 ? `por linha: ${numero(custo)} por giro` : 'por giro'}</span>
            </div>
            <p className="cas-recado" role="status" aria-live="polite">{recado}</p>
            {convite.balcaoAqui && <button type="button" className={`cas-acao${semFichas ? ' forte' : ''}`} disabled={correndo} onClick={() => setNoBalcao(true)}>{conta.modo === 'moedas' ? 'Trocar fichas' : 'Pegar fichas'}</button>}
          </footer>
          {noBalcao && (
            <div className="cas-gaveta" onClick={(e) => { if (e.target === e.currentTarget) setNoBalcao(false) }}>
              <div role="dialog" aria-label="Fichas">
                {balcao}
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
function resultado({ giro, convite }: CassinoDoJogador, correndo: boolean): string {
  if (correndo) return ''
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
