import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'

/** Margem que a janela arrastada guarda das bordas da tela. */
const MARGEM_DA_TELA_PX = 8
/** Cada seta na alça; com Shift, o passo grande. */
const PASSO_PX = 16
const PASSO_GRANDE_PX = 64

/** O que responde ao próprio clique: capturar o ponteiro ali levava o clique para a caixa, e a chave ficava morta. */
const CONTROLE = 'button, label, input, select, textarea, a'

const RUMO_DA_SETA: Readonly<Partial<Record<string, Ponto>>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

interface Ponto {
  x: number
  y: number
}

export interface JanelaArrastavelProps {
  className: string
  /** Seletor da parte por onde se pega. Botão, chave e campo dentro dela seguem respondendo ao clique, menos a alça (`data-alca`), que também anda com as setas. */
  pegador: string
  /** Onde a janela abre, dado o tamanho dela. Ausente, vale o lugar do CSS. */
  aoAbrir?: (tamanho: { largura: number; altura: number }) => Ponto
  /** O mestre largou a janela aqui (arrastando ou pelas setas): quem lembra o lugar guarda. */
  aoPousar?: (lugar: Ponto) => void
  children: ReactNode
}

/** O que não muda durante um arrasto: o lugar da caixa sem desvio nenhum e o tamanho dela. */
interface Medida extends Ponto {
  largura: number
  altura: number
}

/** Tela menor que a janela: ficam o alto e a esquerda, onde moram a alça e o título. */
function dentroDaTela(quer: Ponto, caixa: Medida): Ponto {
  const eixo = (valor: number, base: number, tamanho: number, tela: number) => Math.max(MARGEM_DA_TELA_PX - base, Math.min(valor, tela - MARGEM_DA_TELA_PX - tamanho - base))
  return { x: eixo(quer.x, caixa.x, caixa.largura, window.innerWidth), y: eixo(quer.y, caixa.y, caixa.altura, window.innerHeight) }
}

/**
 * A JANELA QUE ANDA (nasceu na partida do mestre, 09/12/2026; aqui desde 24/12/2026, para a do Sol usar a mesma). O
 * arrasto mexe só no `transform` desta caixa, direto no elemento: o que está dentro não re-renderiza durante o gesto.
 * Ela fica sempre inteira na tela: ao abrir, ao crescer (a tabela do pôquer) e quando a tela do programa muda de tamanho.
 */
export function JanelaArrastavel({ className, pegador, aoAbrir, aoPousar, children }: JanelaArrastavelProps) {
  const caixa = useRef<HTMLDivElement>(null)
  const desvio = useRef<Ponto>({ x: 0, y: 0 })
  /** Onde o mestre a quis: a tela que encolheu e voltou a crescer devolve a janela para lá. */
  const querido = useRef<Ponto>({ x: 0, y: 0 })
  const arrasto = useRef<{ id: number; ponteiro: Ponto; inicio: Ponto; medida: Medida } | null>(null)
  const abrir = useRef(aoAbrir)

  const medir = (el: HTMLElement): Medida => {
    const r = el.getBoundingClientRect()
    return { x: r.left - desvio.current.x, y: r.top - desvio.current.y, largura: r.width, altura: r.height }
  }

  const andarPara = (quer: Ponto, medida: Medida) => {
    querido.current = quer
    const antes = desvio.current
    desvio.current = dentroDaTela(quer, medida)
    // A janela que ninguém tirou do lugar do CSS cresce sem ganhar `transform`.
    if (caixa.current === null || (desvio.current.x === antes.x && desvio.current.y === antes.y)) return
    caixa.current.style.transform = `translate(${desvio.current.x}px, ${desvio.current.y}px)`
  }

  useLayoutEffect(() => {
    const el = caixa.current
    if (abrir.current === undefined || el === null) return
    const medida = medir(el)
    andarPara(abrir.current({ largura: medida.largura, altura: medida.altura }), medida)
  }, [])

  useEffect(() => {
    const el = caixa.current
    if (el === null) return
    const segurar = () => {
      if (arrasto.current === null) andarPara(querido.current, medir(el))
    }
    const tamanho = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(segurar)
    tamanho?.observe(el)
    window.addEventListener('resize', segurar)
    return () => {
      tamanho?.disconnect()
      window.removeEventListener('resize', segurar)
    }
  }, [])

  const comecar = (e: PointerEvent<HTMLDivElement>) => {
    const alvo = e.target
    if (e.button !== 0 || arrasto.current !== null || caixa.current === null) return
    if (!(alvo instanceof Element) || alvo.closest(pegador) === null) return
    const controle = alvo.closest(CONTROLE)
    if (controle !== null && !controle.hasAttribute('data-alca')) return
    arrasto.current = { id: e.pointerId, ponteiro: { x: e.clientX, y: e.clientY }, inicio: desvio.current, medida: medir(caixa.current) }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const a = arrasto.current
    if (a === null || a.id !== e.pointerId) return
    andarPara({ x: a.inicio.x + e.clientX - a.ponteiro.x, y: a.inicio.y + e.clientY - a.ponteiro.y }, a.medida)
  }

  const pousar = () => {
    // Largada contra a borda, ela fica onde se vê, e não onde o ponteiro foi parar.
    querido.current = desvio.current
    aoPousar?.(desvio.current)
  }

  const soltar = (e: PointerEvent<HTMLDivElement>) => {
    const a = arrasto.current
    if (a === null || a.id !== e.pointerId) return
    arrasto.current = null
    if (desvio.current.x !== a.inicio.x || desvio.current.y !== a.inicio.y) pousar()
  }

  // Na captura: a janela de dentro para as setas dos próprios controles antes de o mapa as ouvir, e a alça ficava muda.
  const teclar = (e: KeyboardEvent<HTMLDivElement>) => {
    const rumo = RUMO_DA_SETA[e.key]
    if (rumo === undefined || caixa.current === null || !(e.target instanceof HTMLElement) || !('alca' in e.target.dataset)) return
    // O mapa ouve as setas no `window` e empurraria a seleção junto.
    e.preventDefault()
    e.stopPropagation()
    const passo = e.shiftKey ? PASSO_GRANDE_PX : PASSO_PX
    andarPara({ x: desvio.current.x + rumo.x * passo, y: desvio.current.y + rumo.y * passo }, medir(caixa.current))
    pousar()
  }

  return (
    <div ref={caixa} className={className} onPointerDown={comecar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onKeyDownCapture={teclar}>
      {children}
    </div>
  )
}
