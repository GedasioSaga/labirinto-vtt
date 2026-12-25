import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import { ondeEntraNaMao, postosDaMao } from './arrumarAMaoDoBuraco'
import { CartaFrancesa, nomeDaCartaFrancesa } from './cartaFrancesa'
import type { TravaDoClique } from './travaDoClique'

/**
 * A mão do Buraco: uma fileira que se aperta conforme as cartas chegam (o lixo cheio passa de 30) e vira duas antes de
 * esconder o canto com o número e o naipe. O clique marca e desmarca; o arrasto leva as marcadas (ou só a que se pegou) até um
 * jogo, o lixo ou outro ponto da própria mão. As cartas seguem o ponteiro direto no elemento, e quem redesenha é só o
 * alvo que acende. Setas andam, Enter ou espaço marcam, Esc desmarca.
 *
 * O clique vale para a carta que se vê: o alvo é o corpo dela, que sobe quando marcada, e não a caixa do botão, que
 * fica embaixo, invisível, por cima da vizinha. A que acabou de ser clicada segura o ponteiro parado (`tocada`), para o
 * segundo clique no mesmo lugar desmarcar a mesma carta.
 */

const LIMIAR_DO_ARRASTO_PX = 6
/** A largura de antes da primeira medida (e do jsdom). */
const LARGURA_PADRAO = 1000
/** A mesma largura de `.bu-mesa` (`--un-carta`) no CSS. */
export const LARGURA_DA_CARTA_DO_BURACO = 78
/** Entre as cartas levadas juntas aparece o canto de cada uma. */
const PASSO_DAS_LEVADAS = 24
/** `onde` = o transform em que cada uma parou; `ate` = o tamanho da mão quando todas tiverem saído. */
interface NoAr {
  onde: ReadonlyMap<string, string>
  ate: number
}

/** Quanto a carta largada num jogo espera, no ar, a resposta do host; sem ela, volta para a mão. */
const ESPERA_NO_AR_MS = 1500
const NINGUEM_NO_AR: NoAr = { onde: new Map(), ate: 0 }

/** Onde se pode largar: o `data-alvo` do elemento debaixo do ponteiro. */
export type Alvo = string

interface Arrasto {
  ponteiro: number
  carta: string
  x: number
  y: number
  levadas: readonly string[]
  andou: boolean
}

export interface PropsDaMaoDoBuraco {
  /** Já na ordem da tela. */
  mao: readonly string[]
  marcadas: ReadonlySet<string>
  /** As que acabaram de chegar: um fio de latão até a próxima jogada. */
  novas: ReadonlySet<string>
  minhaVez: boolean
  caixa: RefObject<HTMLDivElement | null>
  cartas: RefObject<Map<string, HTMLElement>>
  trava: TravaDoClique
  onMarcar: (carta: string) => void
  onDesmarcar: () => void
  /** O arrasto passou por cima de outro alvo (ou acabou, `null`). */
  onAlvo: (alvo: Alvo | null, levadas: readonly string[]) => void
  /** Largou: `de` = onde cada carta estava na tela, para o movimento sair dali. */
  onLargar: (alvo: Alvo, levadas: readonly string[], de: ReadonlyMap<string, DOMRect>) => boolean
  /** Largou na própria mão, antes da carta `onde`. */
  onMover: (levadas: readonly string[], onde: number) => void
}

/** As cartas levadas estão debaixo do ponteiro e são da mão: sem pular elas, todo alvo seria a própria mão. */
const alvoEm = (x: number, y: number): Alvo | null =>
  document
    .elementsFromPoint(x, y)
    .filter((el) => el.closest('.un-carta--na-mao') === null)
    .map((el) => el.closest('[data-alvo]')?.getAttribute('data-alvo') ?? null)
    .find((alvo) => alvo !== null) ?? null

export function MaoDoBuraco({ mao, marcadas, novas, minhaVez, caixa, cartas, trava, onMarcar, onDesmarcar, onAlvo, onLargar, onMover }: PropsDaMaoDoBuraco) {
  const [largura, setLargura] = useState(LARGURA_PADRAO)
  const [focada, setFocada] = useState<string | null>(null)
  const arrasto = useRef<Arrasto | null>(null)
  const [tocada, setTocada] = useState<{ carta: string; x: number; y: number } | null>(null)
  /** As que foram aceitas e ainda não saíram da mão: ficam onde o ponteiro as largou. */
  const [noAr, setNoAr] = useState(NINGUEM_NO_AR)
  const alvoDeAgora = useRef<Alvo | null>(null)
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

  useEffect(() => {
    if (noAr === NINGUEM_NO_AR) return
    const volta = window.setTimeout(() => setNoAr(NINGUEM_NO_AR), ESPERA_NO_AR_MS)
    return () => window.clearTimeout(volta)
  }, [noAr])

  // De duas cartas iguais, sai a que o motor escolher: a outra volta assim que a conta fecha.
  const paradas = mao.length > noAr.ate ? noAr.onde : NINGUEM_NO_AR.onde
  const postos = postosDaMao(mao.length, largura, LARGURA_DA_CARTA_DO_BURACO)
  const noPosto = (i: number): string => {
    const p = postos[i]
    return p === undefined ? '' : `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${p.giro.toFixed(2)}deg)`
  }
  const comTab = focada !== null && mao.includes(focada) ? focada : mao[0]

  const pegar = (ev: PointerEvent<HTMLButtonElement>, carta: string): void => {
    if (ev.button !== 0 || arrasto.current !== null || paradas.has(carta)) return
    acabouDeArrastar.current = false
    // Já no apertar: num puxão rápido, o primeiro movimento cai fora da carta e ela ficaria para trás.
    ev.currentTarget.setPointerCapture(ev.pointerId)
    // Pegou uma das marcadas: vão todas. Pegou outra: vai só ela.
    arrasto.current = { ponteiro: ev.pointerId, carta, x: ev.clientX, y: ev.clientY, levadas: marcadas.has(carta) ? mao.filter((c) => marcadas.has(c)) : [carta], andou: false }
  }

  const mudarOAlvo = (alvo: Alvo | null, levadas: readonly string[]): void => {
    if (alvo === alvoDeAgora.current) return
    alvoDeAgora.current = alvo
    onAlvo(alvo, levadas)
  }

  const mover = (ev: PointerEvent<HTMLButtonElement>): void => {
    if (tocada !== null && Math.hypot(ev.clientX - tocada.x, ev.clientY - tocada.y) >= LIMIAR_DO_ARRASTO_PX) setTocada(null)
    const a = arrasto.current
    if (a === null || a.ponteiro !== ev.pointerId) return
    const [dx, dy] = [ev.clientX - a.x, ev.clientY - a.y]
    if (!a.andou) {
      if (Math.hypot(dx, dy) < LIMIAR_DO_ARRASTO_PX) return
      a.andou = true
    }
    // Do posto e no giro da que foi pega: ela não sai de debaixo do ponteiro quando o arrasto começa.
    const posto = postos[mao.indexOf(a.carta)] ?? { x: 0, y: 0, giro: 0 }
    const daPega = a.levadas.indexOf(a.carta)
    a.levadas.forEach((carta, k) => {
      const el = cartas.current.get(carta)
      if (el === undefined) return
      el.classList.add('un-carta--na-mao')
      el.style.zIndex = `${50 + k}`
      el.style.transform = `translate(${posto.x + dx + (k - daPega) * PASSO_DAS_LEVADAS}px, ${posto.y + dy}px) rotate(${posto.giro}deg)`
    })
    mudarOAlvo(alvoEm(ev.clientX, ev.clientY), a.levadas)
  }

  /** As que não ficaram na mesa deslizam de volta ao posto (a transição de `.un-carta`, que o arrasto desliga). */
  const devolver = (levadas: readonly string[]): void => {
    for (const carta of levadas) {
      const el = cartas.current.get(carta)
      if (el === undefined) continue
      el.classList.remove('un-carta--na-mao')
      el.style.zIndex = ''
      el.style.transform = noPosto(mao.indexOf(carta))
    }
  }

  const largar = (ev: PointerEvent<HTMLButtonElement>, valendo: boolean): void => {
    const a = arrasto.current
    if (a === null || a.ponteiro !== ev.pointerId) return
    arrasto.current = null
    if (!a.andou) return
    acabouDeArrastar.current = true
    const de = new Map(a.levadas.flatMap((c) => {
      const el = cartas.current.get(c)
      return el === undefined ? [] : [[c, el.getBoundingClientRect()] as const]
    }))
    const alvo = valendo ? alvoEm(ev.clientX, ev.clientY) : null
    mudarOAlvo(null, a.levadas)
    if (alvo !== null && alvo !== 'mao' && onLargar(alvo, a.levadas, de)) {
      setNoAr({ onde: new Map(a.levadas.map((c) => [c, cartas.current.get(c)?.style.transform ?? ''])), ate: mao.length - a.levadas.length })
      return
    }
    devolver(a.levadas)
    if (alvo !== 'mao') return
    const daMao = caixa.current?.getBoundingClientRect()
    onMover(a.levadas, ondeEntraNaMao(postos, ev.clientX - (daMao?.left ?? 0), ev.clientY - (daMao?.top ?? 0), LARGURA_DA_CARTA_DO_BURACO))
  }

  const teclar = (ev: KeyboardEvent<HTMLButtonElement>, i: number): void => {
    if (ev.key === 'Escape' && marcadas.size > 0) {
      ev.stopPropagation()
      onDesmarcar()
      return
    }
    const alvo = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? mao.length - 1 : null
    const carta = alvo === null ? undefined : mao[alvo]
    if (carta === undefined) return
    ev.preventDefault()
    setFocada(carta)
    cartas.current.get(carta)?.focus()
  }

  return (
    <div className={classes('un-mao bu-mao', minhaVez && 'un-mao--vez')} data-alvo="mao" ref={caixa} role="group" aria-label={`Sua mão: ${mao.length === 1 ? '1 carta' : `${mao.length} cartas`}`}>
      {mao.map((carta, i) => (
        <button
          key={carta}
          type="button"
          ref={(el) => {
            if (el === null) cartas.current.delete(carta)
            else cartas.current.set(carta, el)
          }}
          className={classes('un-carta', paradas.has(carta) && 'un-carta--na-mao', marcadas.has(carta) && 'bu-carta--marcada', tocada?.carta === carta && 'bu-carta--tocada', novas.has(carta) && 'bu-carta--nova')}
          style={{ transform: paradas.get(carta) ?? noPosto(i), zIndex: paradas.has(carta) ? 50 : undefined }}
          data-carta={carta}
          aria-label={nomeDaCartaFrancesa(carta)}
          aria-pressed={marcadas.has(carta)}
          tabIndex={carta === comTab ? 0 : -1}
          onFocus={() => setFocada(carta)}
          onKeyDown={(ev) => teclar(ev, i)}
          onPointerDown={(ev) => pegar(ev, carta)}
          onPointerMove={mover}
          onPointerLeave={() => setTocada(null)}
          onPointerUp={(ev) => largar(ev, true)}
          onPointerCancel={(ev) => largar(ev, false)}
          onClick={(ev) => {
            if (acabouDeArrastar.current) {
              acabouDeArrastar.current = false
              return
            }
            if (!trava.livre(ev.detail)) return
            // O teclado manda 0: sem ponteiro, nada a segurar.
            setTocada(ev.detail === 0 ? null : { carta, x: ev.clientX, y: ev.clientY })
            onMarcar(carta)
          }}
        >
          <span className="un-carta-corpo">
            <CartaFrancesa carta={carta} />
          </span>
        </button>
      ))}
    </div>
  )
}
