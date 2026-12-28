import { useCallback, useEffect, useLayoutEffect, useRef, useState, type JSX, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import type { ContaNaTela } from '../../../net/protocoloDoCassino'
import { textoDaRecusaDoCassino, type CassinoDoJogador } from '../../../player/estadoDoCassino'
import { valorContado } from '../../../regras/cassino/festa'
import { MULTIPLOS_DA_APOSTA } from '../tipos'
import type { SomDaMaquina } from './audio'
import { Balcao } from './Balcao'
import type { AcoesDoCassino } from './CassinoOverlay'

/** O que toda peça do cassino tem na tela: o topo, o convite, as fichas, a aposta e a gaveta do balcão (`CassinoOverlay`, `KenoNaMesa`, `BingoNaMesa`). */

export const CAIU = 'A conexão caiu. Nada se perde: suas fichas estão guardadas.'
/** Na batalha, quanto o resultado fica na tela antes de a peça sair da frente. */
export const LE_O_RESULTADO_MS = 1400
const CONTAGEM_MS = 650
export const numero = (n: number): string => n.toLocaleString('pt-BR')

/** O saldo na tela: desce na hora, e sobe contando; na festa, junto com o valor do prêmio (`contagemMs`). */
export function Saldo({ valor, calmo, contagemMs }: { valor: number; calmo: boolean; contagemMs?: number }): JSX.Element {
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

interface MesaNaTela {
  conta: ContaNaTela
  apostaMinima: number
}

/** A mesa como ela a pode ver: com os rolos no ar, a de antes da puxada. O mestre já pagou, e nada na tela conta isso antes da hora. */
export function useMesaNaTela(agora: MesaNaTela, noAr: boolean): MesaNaTela & { apostaMudou: boolean } {
  const [vista, setVista] = useState({ ...agora, apostaMudou: false })
  if (noAr || (vista.conta === agora.conta && vista.apostaMinima === agora.apostaMinima)) return vista
  const nova = { ...agora, apostaMudou: vista.apostaMudou || vista.apostaMinima !== agora.apostaMinima }
  setVista(nova)
  return nova
}

/** Foco num controle: Espaço, Enter e setas são dele. */
export const focoEmControle = (alvo: EventTarget | null): boolean => alvo instanceof Element && alvo.closest('button, input') !== null

/** Tab dá a volta dentro da tela, que cobre o mapa inteiro. */
export function prenderOFoco(e: KeyboardEvent<HTMLDivElement>): void {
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

/**
 * O foco vem para a tela e volta para onde estava. Dentro de uma caixa do mestre (`raiz`), ele não sai de onde está.
 * O navegador larga na página o foco do botão que saiu da tela ou se desligou (o "Confirmar" com o pedido no caminho), e
 * dali o Esc e a barra de espaço não chegam aqui: a cada mudança da tela ele é trazido de volta.
 */
export function useFocoNaTela(raiz: Element | undefined): { tela: RefObject<HTMLDivElement | null>; trazerOFoco: () => void } {
  const tela = useRef<HTMLDivElement>(null)
  const trazerOFoco = useCallback(() => {
    if (raiz === undefined) tela.current?.focus({ preventScroll: true })
  }, [raiz])
  useEffect(() => {
    if (raiz !== undefined) return
    const antes = document.activeElement
    trazerOFoco()
    return () => {
      if (antes instanceof HTMLElement && antes.isConnected) antes.focus({ preventScroll: true })
    }
  }, [raiz, trazerOFoco])
  // Sem lista: qualquer mudança pode ser a que desligou ou tirou o botão. Ainda desligado nele, o foco cai no próximo quadro.
  useEffect(() => {
    const foco = document.activeElement
    if (foco === document.body || (foco instanceof HTMLButtonElement && foco.disabled && tela.current?.contains(foco) === true)) trazerOFoco()
  })
  return { tela, trazerOFoco }
}

interface TopoProps {
  convite: CassinoDoJogador['convite']
  /** Ausente = a peça não tem som nem festa: o balcão. */
  preferencias?: { comSom: boolean; setComSom: (ligado: boolean) => void; comFesta: boolean; setComFesta: (ligada: boolean) => void }
  aoSair: () => void
}

export function Topo({ convite, preferencias, aoSair }: TopoProps): JSX.Element {
  return (
    <header className="cas-topo">
      <div className="cas-topo__nome">
        <h1>{convite.npc}</h1>
        {convite.fala !== '' && <p>{convite.fala}</p>}
        {convite.deGraca === true && <p className="cas-topo__graca">De graça</p>}
      </div>
      {preferencias !== undefined && convite.som > 0 && <button type="button" className="cas-pequeno" aria-pressed={preferencias.comSom} onClick={() => preferencias.setComSom(!preferencias.comSom)}>{preferencias.comSom ? 'Som ligado' : 'Som desligado'}</button>}
      {preferencias !== undefined && convite.festa > 0 && <button type="button" className="cas-pequeno" aria-pressed={preferencias.comFesta} onClick={() => preferencias.setComFesta(!preferencias.comFesta)}>{preferencias.comFesta ? 'Festa ligada' : 'Festa desligada'}</button>}
      <button type="button" className="cas-pequeno" onClick={aoSair}>Sair</button>
    </header>
  )
}

interface ConviteProps {
  convite: CassinoDoJogador['convite']
  conta: ContaNaTela
  titulo: string
  /** O nome da peça, antes de dizer quanto vale a ficha. */
  nome: string
  entrar: string
  acoes: AcoesDoCassino
  /** A peça parada, de enfeite. */
  children: ReactNode
}

/** O mestre chamou: a peça parada e a pergunta ao lado. */
export function Convite({ convite, conta, titulo, nome, entrar, acoes, children }: ConviteProps): JSX.Element {
  return (
    <div className="cas-convite">
      <div className="cas-convite__peca" data-peca={convite.peca} inert aria-hidden="true">{children}</div>
      <div className="cas-convite__texto">
        <h2>{titulo}</h2>
        <p>{nome === '' ? '' : `${nome}. `}{convite.deGraca === true ? 'É de graça: não vale ficha.' : conta.modo === 'mentira' ? 'As fichas são de mentira.' : `1 moeda vale ${numero(conta.cotacao)} fichas.`}</p>
        <div className="cas-convite__botoes">
          <button type="button" className="cas-acao forte" autoFocus onClick={() => acoes.entrarNoCassino()}>{entrar}</button>
          <button type="button" className="cas-acao" onClick={() => acoes.fecharCassino()}>Agora não</button>
        </div>
      </div>
    </div>
  )
}

interface EscolhaDaApostaProps {
  /** Em vezes a mínima. */
  vezes: number
  apostaMinima: number
  travada: boolean
  aoMudar: (vezes: number) => void
  children: ReactNode
}

export function EscolhaDaAposta({ vezes, apostaMinima, travada, aoMudar, children }: EscolhaDaApostaProps): JSX.Element {
  return (
    <div className="cas-aposta" role="radiogroup" aria-label="Aposta">
      {MULTIPLOS_DA_APOSTA.map((quantas) => (
        <button key={quantas} type="button" role="radio" aria-checked={quantas === vezes} disabled={travada} onClick={() => aoMudar(quantas)}>{numero(quantas * apostaMinima)}</button>
      ))}
      <span>{children}</span>
    </div>
  )
}

/** A ficha ao lado, para as setas do teclado. */
export const apostaVizinha = (vezes: number, passo: 1 | -1): number | undefined => MULTIPLOS_DA_APOSTA[MULTIPLOS_DA_APOSTA.findIndex((n) => n === vezes) + passo]

export const BotaoDeReconectar = ({ aoReconectar }: { aoReconectar: () => void }): JSX.Element => <button type="button" className="cas-acao forte" onClick={aoReconectar}>Reconectar</button>

interface FichasDaPecaProps {
  cassino: CassinoDoJogador
  conta: ContaNaTela
  acoes: AcoesDoCassino
  reconectando: boolean
  aoReconectar: (() => void) | undefined
  som: () => SomDaMaquina | null
}

/** O balcão com o que ele diz: a troca, por que não valeu, e o "Reconectar". */
export function FichasDaPeca({ cassino: { recusa, esperando }, conta, acoes, reconectando, aoReconectar, som }: FichasDaPecaProps): JSX.Element {
  return (
    <>
      <Balcao
        conta={conta} esperando={esperando || reconectando}
        aoPegarPilha={() => { if (acoes.pilhaDoCassino()) som()?.ficha() }}
        aoTrocar={(oQue, moedas) => { if (acoes.trocarNoCassino(oQue, moedas)) som()?.ficha() }}
      />
      {(reconectando || recusa !== undefined) && <p className="cas-recado" role="status">{reconectando ? CAIU : recusa !== undefined && textoDaRecusaDoCassino(recusa)}</p>}
      {reconectando && aoReconectar !== undefined && <BotaoDeReconectar aoReconectar={aoReconectar} />}
    </>
  )
}

/** O balcão por cima da peça, quando ele fica na mesma sala. */
export function Gaveta({ voltar, aoFechar, children }: { voltar: string; aoFechar: () => void; children: ReactNode }): JSX.Element {
  return (
    <div className="cas-gaveta" onClick={(e) => { if (e.target === e.currentTarget) aoFechar() }}>
      <div role="dialog" aria-label="Fichas">
        {children}
        <button type="button" className="cas-acao" autoFocus onClick={aoFechar}>{voltar}</button>
      </div>
    </div>
  )
}
