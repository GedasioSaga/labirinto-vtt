import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { indiceParaCasa } from '../../lib/jogosDeMesa/coordenadas'
import { classes, movimentoReduzido } from '../../lib/primitivosDaTela'
import { ASSENTA_MS, assentar, VOLTA_MS, type Ponto } from './arrastoDaPeca'
import { useArrastoNoTabuleiro, type AcoesDoArrasto, type PecaPousada } from './arrastoNoTabuleiro'
import { animar } from './comum'
import { madeiraDaMoldura, pintarCasas } from './texturas'
import './arrasto.css'

/**
 * Tabuleiro 8x8 de madeira, comum ao xadrez e às damas (porte da `.moldura`
 * do protótipo do estúdio). As 64 casas são botões (teclado: setas andam,
 * Enter escolhe, Esc solta); a madeira é um canvas só atrás delas; as peças
 * ficam numa camada por cima, sem receber clique. Índice de casa = o do motor
 * (0 = a1). `invertido` = visto pelo lugar 1 (a1 no canto de cima à direita).
 * Com o mouse, a peça também se arrasta (`arrastoNoTabuleiro.ts`).
 */

export type DestinoDaCasa = 'alvo' | 'captura' | null

export interface EstadoDaCasa {
  ultimo: boolean
  selecionada: boolean
  xeque: boolean
  destino: DestinoDaCasa
  /** Destino com mais de um caminho, já escolhido (damas). */
  preso: boolean
  /** Peça que tem de jogar (captura obrigatória das damas). */
  movivel: boolean
  interativa: boolean
  rotulo: string
}

export interface PecaNoTabuleiro {
  desenho: ReactNode
  /** Diâmetro em fração da casa. */
  tamanho: number
}

/** Uma peça andando pelo `caminho` (índices de casa) até a última casa. */
export interface MovimentoDaPeca {
  caminho: readonly number[]
  duracao: number
}

interface Props extends AcoesDoArrasto {
  rotulo: string
  invertido: boolean
  /** Semente do veio da madeira (xadrez e damas têm madeiras diferentes). */
  semente: number
  casas: readonly EstadoDaCasa[]
  pecas: readonly (PecaNoTabuleiro | null)[]
  erguida: number | null
  /** Muda a cada lance novo; os movimentos só tocam quando ela muda. */
  chaveDoLance: string
  movimentos: readonly MovimentoDaPeca[]
  onCasa: (indice: number) => void
  onSoltar: () => void
  /** A peça de uma casa desenhada noutra, à espera do lance; a que estava lá some por baixo dela. */
  pousada: PecaPousada | null
  /** Setas, escolha de promoção, cartão de fim. */
  children?: ReactNode
}

const LETRAS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const NUMEROS = ['8', '7', '6', '5', '4', '3', '2', '1']
const PASSO_DA_SETA: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

/** Linha e coluna na tela (0 = em cima/à esquerda) da casa `indice`. */
export function posicaoNaTela(indice: number, invertido: boolean): { linha: number; coluna: number } {
  const linha = 7 - (indice >> 3)
  const coluna = indice & 7
  return invertido ? { linha: 7 - linha, coluna: 7 - coluna } : { linha, coluna }
}

function indiceDaTela(linha: number, coluna: number, invertido: boolean): number {
  return invertido ? linha * 8 + (7 - coluna) : (7 - linha) * 8 + coluna
}

function estiloDaPeca(linha: number, coluna: number, tamanho: number): CSSProperties & { '--jm-t': string } {
  return { left: `${coluna * 12.5}%`, top: `${linha * 12.5}%`, '--jm-t': String(tamanho) }
}

function madeiraDaMolduraComoFundo(): CSSProperties | undefined {
  const madeira = madeiraDaMoldura()
  return madeira === null ? undefined : { backgroundImage: madeira }
}

export function Tabuleiro8x8(props: Props) {
  const { rotulo, invertido, semente, casas, pecas, erguida, chaveDoLance, movimentos, onCasa, onSoltar, onPassar, pousada, children } = props
  const tabuleiro = useRef<HTMLDivElement>(null)
  const madeira = useRef<HTMLCanvasElement>(null)
  const camadaDePecas = useRef<HTMLDivElement>(null)
  const botoes = useRef<(HTMLButtonElement | null)[]>([])
  const ultimaChave = useRef(chaveDoLance)
  const [foco, setFoco] = useState(() => indiceDaTela(7, 4, invertido))
  const pousadaAntes = useRef(pousada)

  const pecaNaTela = (casa: number): HTMLElement | null => camadaDePecas.current?.querySelector<HTMLElement>(`[data-casa="${casa}"]`) ?? null
  const entreCasas = (a: number, b: number): Ponto => {
    const lado = (tabuleiro.current?.clientWidth ?? 0) / 8
    const [de, ate] = [posicaoNaTela(b, invertido), posicaoNaTela(a, invertido)]
    return { x: (ate.coluna - de.coluna) * lado, y: (ate.linha - de.linha) * lado }
  }
  const arrasto = useArrastoNoTabuleiro({ tabuleiro, invertido, casaNaTela: (casa) => botoes.current[casa] ?? null, pecaNaTela, entreCasas }, props)

  useLayoutEffect(() => {
    const canvas = madeira.current
    if (canvas === null) return
    pintarCasas(canvas, semente, invertido)
    if (typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(() => pintarCasas(canvas, semente, invertido))
    observador.observe(canvas)
    return () => observador.disconnect()
  }, [semente, invertido])

  // A peça do último lance anda casa a casa até onde já está desenhada (FLIP com WAAPI).
  // Só quando chega lance novo: abrir a janela no meio da partida não reanima o anterior.
  // A que a pessoa soltou na casa já está lá: só acaba de deslizar até o meio.
  useLayoutEffect(() => {
    const antes = pousadaAntes.current
    pousadaAntes.current = pousada
    const solta = arrasto.soltura.current
    if (ultimaChave.current === chaveDoLance) {
      if (pousada !== null && antes === null && solta !== null) assentar(pecaNaTela(pousada.de), solta.desvio, ASSENTA_MS)
      if (pousada === null && antes !== null) {
        arrasto.soltura.current = null
        assentar(pecaNaTela(antes.de), entreCasas(antes.para, antes.de), VOLTA_MS)
      }
      return
    }
    ultimaChave.current = chaveDoLance
    arrasto.soltura.current = null
    arrasto.cancelar()
    for (const { caminho, duracao } of movimentos) {
      const destino = caminho[caminho.length - 1]
      if (destino === undefined) continue
      const alvo = pecaNaTela(destino)
      if (solta !== null && caminho[0] === solta.de && destino === solta.para) {
        assentar(alvo, solta.desvio, ASSENTA_MS, performance.now() - solta.desde)
        continue
      }
      if (movimentoReduzido()) {
        animar(alvo, [{ opacity: 0.35 }, { opacity: 1 }], 140)
        continue
      }
      const fim = posicaoNaTela(destino, invertido)
      const quadros = caminho.map((casa) => {
        const p = posicaoNaTela(casa, invertido)
        return { transform: `translate(${(p.coluna - fim.coluna) * 100}%, ${(p.linha - fim.linha) * 100}%)` }
      })
      // Por cima das vizinhas só enquanto anda.
      const andando = animar(alvo, quadros, duracao)
      if (alvo !== null && andando !== null) {
        alvo.style.zIndex = '2'
        andando.onfinish = () => alvo.style.removeProperty('z-index')
      }
    }
  })

  const teclas = (evento: KeyboardEvent<HTMLDivElement>): void => {
    if (evento.key === 'Escape') {
      // Com a peça no ar, Esc só a devolve: não fecha nada por trás.
      if (arrasto.cancelar()) evento.stopPropagation()
      else onSoltar()
      return
    }
    const passo = PASSO_DA_SETA[evento.key]
    if (passo === undefined) return
    evento.preventDefault()
    const { linha, coluna } = posicaoNaTela(foco, invertido)
    const proxima = indiceDaTela(Math.min(7, Math.max(0, linha + passo[0])), Math.min(7, Math.max(0, coluna + passo[1])), invertido)
    setFoco(proxima)
    botoes.current[proxima]?.focus()
  }

  const ordemNaTela: number[] = []
  for (let linha = 0; linha < 8; linha++) for (let coluna = 0; coluna < 8; coluna++) ordemNaTela.push(indiceDaTela(linha, coluna, invertido))

  return (
    <div className="jm-moldura" style={madeiraDaMolduraComoFundo()}>
      <div className="jm-tabuleiro" ref={tabuleiro} role="group" aria-label={rotulo} onKeyDown={teclas} onPointerLeave={onPassar && (() => onPassar(null))}>
        <canvas className="jm-madeira" ref={madeira} aria-hidden="true" />
        {ordemNaTela.map((indice) => {
          const casa = casas[indice]
          const escura = ((indice >> 3) + (indice & 7)) % 2 === 0
          return (
            <button
              key={indice}
              type="button"
              ref={(el) => {
                botoes.current[indice] = el
              }}
              className={classes(
                'jm-casa',
                escura ? 'jm-casa--escura' : 'jm-casa--clara',
                casa?.ultimo && 'jm-casa--ultimo',
                casa?.selecionada && 'jm-casa--selecionada',
                casa?.xeque && 'jm-casa--xeque',
                casa?.destino === 'alvo' && 'jm-casa--alvo',
                casa?.destino === 'captura' && 'jm-casa--captura',
                casa?.preso && 'jm-casa--preso',
                casa?.movivel && 'jm-casa--movivel',
                casa?.interativa && 'jm-casa--interativa',
                props.pegavel(indice) && 'jm-casa--pegavel',
              )}
              data-casa={indiceParaCasa(indice)}
              tabIndex={indice === foco ? 0 : -1}
              aria-label={casa?.rotulo ?? indiceParaCasa(indice)}
              onPointerDown={(evento) => arrasto.aoApertar(evento, indice)}
              onPointerMove={arrasto.aoMover}
              onPointerUp={arrasto.aoSoltar}
              onPointerCancel={arrasto.cancelar}
              onLostPointerCapture={arrasto.cancelar}
              onClick={(evento) => {
                setFoco(indice)
                if (!arrasto.veioDoArrasto(evento)) onCasa(indice)
              }}
              onPointerEnter={onPassar && ((evento) => evento.pointerType === 'mouse' && onPassar(indice))}
            >
              <span className="jm-marca" />
            </button>
          )
        })}
        <div className="jm-camada-pecas" ref={camadaDePecas} aria-hidden="true">
          {pecas.map((peca, indice) => {
            if (peca === null || (pousada?.para === indice && pousada.de !== indice)) return null
            const { linha, coluna } = posicaoNaTela(pousada?.de === indice ? pousada.para : indice, invertido)
            return (
              <div
                key={indice}
                className={classes('jm-peca', indice === erguida && 'jm-peca--erguida')}
                data-casa={indice}
                style={estiloDaPeca(linha, coluna, peca.tamanho)}
              >
                {peca.desenho}
              </div>
            )
          })}
        </div>
        {children}
      </div>
      <div className="jm-coords jm-coords--colunas" aria-hidden="true">
        {(invertido ? [...LETRAS].reverse() : LETRAS).map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      <div className="jm-coords jm-coords--fileiras" aria-hidden="true">
        {(invertido ? [...NUMEROS].reverse() : NUMEROS).map((f) => (
          <span key={f}>{f}</span>
        ))}
      </div>
    </div>
  )
}
