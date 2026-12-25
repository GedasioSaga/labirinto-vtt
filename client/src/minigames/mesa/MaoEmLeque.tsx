import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import { postosDoLeque } from './leque'
import type { TravaDoClique } from './travaDoClique'

/**
 * A mão desta tela, em leque na borda de baixo, a mesma em todo jogo de cartas:
 * quem chama dá as cartas já na ordem e desenhadas. As que servem ficam
 * levantadas. Joga-se com um clique ou arrastando para a mesa; a carta segue o
 * ponteiro direto no elemento, sem redesenhar o resto. Com o teclado, as setas
 * andam pela mão e Enter joga.
 */

/** Até aqui é clique; daqui em diante, arrasto. */
const LIMIAR_DO_ARRASTO_PX = 6
/** A largura de antes da primeira medida (e do jsdom). */
const LARGURA_PADRAO = 760
/** A mesma largura de `.un-carta`, no CSS. */
export const LARGURA_DA_CARTA = 88

interface Arrasto {
  ponteiro: number
  carta: string
  x: number
  y: number
  andou: boolean
}

export interface CartaNaMao {
  /** Única na mão. */
  chave: string
  nome: string
  desenho: ReactNode
  destaque?: boolean
}

export interface PropsDaMao {
  mao: readonly CartaNaMao[]
  /** As que dá para jogar agora. */
  servem: ReadonlySet<string>
  /** É a vez desta tela: as que não servem escurecem. */
  minhaVez: boolean
  caixa: RefObject<HTMLDivElement | null>
  cartas: RefObject<Map<string, HTMLElement>>
  /** A mesma dos botões da mesa: um clique duplo joga uma vez só. */
  trava: TravaDoClique
  /** `de` = onde a carta estava na tela, para o movimento sair dali. */
  onJogar: (chave: string, de: DOMRect) => void
}

/** Vale acima da mão e dentro da janela do jogo. Solta fora dela, a carta volta. */
function soltouNaMesa(mao: HTMLElement | null, x: number, y: number): boolean {
  const janela = (mao?.closest('.jm-janela') ?? mao?.closest('.un-mesa'))?.getBoundingClientRect()
  if (mao === null || janela === undefined) return false
  return x >= janela.left && x <= janela.right && y >= Math.max(0, janela.top) && y < mao.getBoundingClientRect().top
}

export function MaoEmLeque({ mao, servem, minhaVez, caixa, cartas, trava, onJogar }: PropsDaMao) {
  const [largura, setLargura] = useState(LARGURA_PADRAO)
  const [focada, setFocada] = useState<string | null>(null)
  const arrasto = useRef<Arrasto | null>(null)
  const acabouDeArrastar = useRef(false)

  useLayoutEffect(() => {
    const el = caixa.current
    if (el === null || typeof ResizeObserver === 'undefined') return
    const medir = () => setLargura(el.clientWidth || LARGURA_PADRAO)
    medir()
    const olho = new ResizeObserver(medir)
    olho.observe(el)
    return () => olho.disconnect()
  }, [caixa])

  const ordem = mao.map((c) => c.chave)
  const postos = postosDoLeque(ordem.length, largura, LARGURA_DA_CARTA)
  const noPosto = (i: number): string => {
    const p = postos[i]
    return p === undefined ? '' : `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${p.giro.toFixed(2)}deg)`
  }
  const comTab = focada !== null && ordem.includes(focada) ? focada : ordem[0]

  const jogar = (carta: string, de: DOMRect, cliques: number) => {
    if (!trava.livre(cliques)) return
    // A que não serve só mostra o aviso: não gasta a vez de clicar na certa.
    if (servem.has(carta)) trava.jogou()
    onJogar(carta, de)
  }
  const pegar = (ev: PointerEvent<HTMLButtonElement>, carta: string) => {
    if (ev.button !== 0 || arrasto.current !== null) return
    acabouDeArrastar.current = false
    // Já no apertar: num puxão rápido, o primeiro movimento cai fora da carta e ela ficaria para trás.
    ev.currentTarget.setPointerCapture(ev.pointerId)
    arrasto.current = { ponteiro: ev.pointerId, carta, x: ev.clientX, y: ev.clientY, andou: false }
  }
  const mover = (ev: PointerEvent<HTMLButtonElement>, i: number) => {
    const a = arrasto.current
    if (a === null || a.ponteiro !== ev.pointerId) return
    const [dx, dy] = [ev.clientX - a.x, ev.clientY - a.y]
    if (!a.andou) {
      if (Math.hypot(dx, dy) < LIMIAR_DO_ARRASTO_PX) return
      a.andou = true
      ev.currentTarget.classList.add('un-carta--na-mao')
    }
    ev.currentTarget.style.transform = `translate(${dx}px, ${dy}px) ${noPosto(i)}`
  }
  const largar = (ev: PointerEvent<HTMLButtonElement>, i: number, valendo: boolean) => {
    const a = arrasto.current
    if (a === null || a.ponteiro !== ev.pointerId) return
    arrasto.current = null
    if (!a.andou) return
    acabouDeArrastar.current = true
    const el = ev.currentTarget
    const de = el.getBoundingClientRect()
    // Volta ao posto: se a jogada valer, a carta sai da mão; se não, ela desliza de volta.
    el.classList.remove('un-carta--na-mao')
    el.style.transform = noPosto(i)
    if (valendo && soltouNaMesa(caixa.current, ev.clientX, ev.clientY)) jogar(a.carta, de, 1)
  }
  const andar = (ev: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const alvo = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? ordem.length - 1 : null
    const carta = alvo === null ? undefined : ordem[alvo]
    if (carta === undefined) return
    ev.preventDefault()
    setFocada(carta)
    cartas.current.get(carta)?.focus()
  }

  return (
    <div className={classes('un-mao un-leque', minhaVez && 'un-mao--vez')} ref={caixa} role="group" aria-label={`Sua mão: ${ordem.length === 1 ? '1 carta' : `${ordem.length} cartas`}`}>
      {mao.map(({ chave: carta, nome, desenho, destaque }, i) => {
        const serve = servem.has(carta)
        return (
          <button
            key={carta}
            type="button"
            ref={(el) => {
              if (el === null) cartas.current.delete(carta)
              else cartas.current.set(carta, el)
            }}
            className={classes('un-carta', serve && 'un-carta--serve', minhaVez && !serve && 'un-carta--fora', destaque === true && 'un-carta--destaque')}
            style={{ transform: noPosto(i) }}
            data-carta={carta}
            aria-label={nome}
            aria-disabled={!serve}
            tabIndex={carta === comTab ? 0 : -1}
            onFocus={() => setFocada(carta)}
            onKeyDown={(ev) => andar(ev, i)}
            onPointerDown={(ev) => pegar(ev, carta)}
            onPointerMove={(ev) => mover(ev, i)}
            onPointerUp={(ev) => largar(ev, i, true)}
            onPointerCancel={(ev) => largar(ev, i, false)}
            onClick={(ev) => {
              if (acabouDeArrastar.current) acabouDeArrastar.current = false
              else jogar(carta, ev.currentTarget.getBoundingClientRect(), ev.detail)
            }}
          >
            <span className="un-carta-corpo">
              {desenho}
            </span>
          </button>
        )
      })}
    </div>
  )
}
