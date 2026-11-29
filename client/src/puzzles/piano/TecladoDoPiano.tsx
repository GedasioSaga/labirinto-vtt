/**
 * O TECLADO DO PIANO (29/11): a caixa de laca, o feltro vermelho e as 13
 * teclas, de Dó a Dó agudo. Serve à tela do jogador (pelos controles da
 * combinação), ao quadro do editor (só para ver) e à ficha do mestre, onde
 * ele escreve a melodia tocando.
 *
 * Tocar: a nota sai no toque (no apertar, não no soltar, como num piano), e
 * arrastar por cima das teclas toca cada uma em que o dedo entra. Pelo
 * teclado, as setas andam de tecla em tecla, Espaço e Enter tocam a do foco,
 * e as letras A W S E D F T G Y H U J K tocam direto (o desenho de um teclado
 * de música no computador). A tecla afunda enquanto o dedo segura (o toque
 * rápido ainda fica 90 ms embaixo) e sobe na mola; com movimento reduzido, só
 * escurece.
 *
 * A nota de outra pessoa chega pela vista (`tocadas` muda): soa aqui também e
 * a tecla afunda com um brilho de latão. A nota que este jogador mandou não soa
 * duas vezes. Quando a melodia bate, o mecanismo destrava (o trinco).
 */
import { useEffect, useRef, type CSSProperties, type KeyboardEvent as EventoDeTecla, type PointerEvent as EventoDePonteiro, type RefObject } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import { TECLAS } from './piano'
import { tocarDestrave, tocarTecla } from './somDoPiano'
import './piano.css'

/** A previsão da nota própria cai se o host não a devolver neste tempo. */
const ESPERA_DA_VISTA_MS = 1600
/** O trinco espera a última nota soar um pouco. */
const ATRASO_DO_DESTRAVE_MS = 420
/** A tecla fica baixa pelo menos isto: o toque rápido (e a nota que chega de outro) também se vê. */
const MINIMO_BAIXA_MS = 90
/** O brilho de latão na nota de outra pessoa: o jogador não fez aquilo, então o aviso dura o bastante para ser visto. */
const BRILHO_MS = 600
const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)'
/** As letras de um teclado de música no computador, na ordem das teclas (Dó, Dó♯, Ré...). */
const LETRAS = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k']
/** A tecla branca de cada nota (as pretas ficam na junta depois da branca de antes). */
const BRANCAS = TECLAS.filter((tecla) => !tecla.preta).length

function brancaAntes(indice: number): number {
  return TECLAS.slice(0, indice).filter((tecla) => !tecla.preta).length
}

export interface PropsDoTeclado {
  nomesDasNotas: boolean
  /** Sem tocar (resolvido, ou só para ver). */
  bloqueado: boolean
  /** O piano cedeu: as teclas param e, se cedeu agora, o trinco soa. */
  resolvido?: boolean
  /** Ausente = só para ver (o quadro do editor). */
  onTecla?: (tecla: number) => void
  /** A conta das notas tocadas por todos e a tecla da mais recente (a vista do host). */
  tocadas?: number
  ultima?: number | null
  /** Onde a tela do jogador pendura o teclado do controle. */
  teclado?: RefObject<TecladoDoControle | null>
  /** A ficha do mestre: teclas de tamanho fixo, fora do quadro. */
  naFicha?: boolean
}

export function TecladoDoPiano({ nomesDasNotas, bloqueado, resolvido = false, onTecla, tocadas = 0, ultima = null, teclado, naFicha = false }: PropsDoTeclado) {
  const caixa = useRef<HTMLDivElement>(null)
  const teclas = useRef<(HTMLButtonElement | null)[]>([])
  const foco = useRef(0)
  const mexe = onTecla !== undefined && !bloqueado

  // ------------------------------------------------------------ a tecla baixa e sobe (o CSS anima: desce rápido, sobe na mola, e retoma de onde está)
  const arrasto = useRef<{ id: number; ultima: number } | null>(null)
  const baixouEm = useRef<number[]>([])
  const subidas = useRef<(number | undefined)[]>([])
  useEffect(() => () => subidas.current.forEach((espera) => window.clearTimeout(espera)), [])
  function baixar(tecla: number): void {
    window.clearTimeout(subidas.current[tecla])
    baixouEm.current[tecla] = performance.now()
    teclas.current[tecla]?.setAttribute('data-baixa', '')
  }
  function subir(tecla: number): void {
    window.clearTimeout(subidas.current[tecla])
    // A tecla que o dedo ainda segura não sobe (a nota de outro na mesma tecla, no meio do aperto).
    const levantar = () => void (arrasto.current?.ultima !== tecla && teclas.current[tecla]?.removeAttribute('data-baixa'))
    const falta = MINIMO_BAIXA_MS - (performance.now() - (baixouEm.current[tecla] ?? 0))
    if (falta > 0) subidas.current[tecla] = window.setTimeout(levantar, falta)
    else levantar()
  }
  function brilhar(tecla: number): void {
    teclas.current[tecla]?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: BRILHO_MS, easing: EASE_IN_OUT, pseudoElement: '::after' })
  }

  // ------------------------------------------------------------ a nota própria: soa na hora, e a vista que volta com ela não soa de novo
  const enviadas = useRef<number[]>([])
  /** `segura`: o dedo segura a tecla (ela sobe no soltar); sem isso, a tecla bate e sobe sozinha. */
  function tocar(tecla: number, segura = false): void {
    if (!mexe || onTecla === undefined) return
    baixar(tecla)
    if (!segura) subir(tecla)
    tocarTecla(tecla)
    enviadas.current.push(performance.now())
    onTecla(tecla)
  }
  const tocarAgora = useRef(tocar)
  tocarAgora.current = tocar

  // A nota de outra pessoa: a conta da vista andou sem ser daqui.
  const vistas = useRef(tocadas)
  useEffect(() => {
    const antes = vistas.current
    vistas.current = tocadas
    if (tocadas <= antes || ultima === null) return
    const agora = performance.now()
    enviadas.current = enviadas.current.filter((quando) => agora - quando < ESPERA_DA_VISTA_MS)
    if (enviadas.current.length > 0) {
      enviadas.current.shift()
      return
    }
    tocarTecla(ultima)
    baixar(ultima)
    subir(ultima)
    brilhar(ultima)
    // As funções da tecla só mexem em refs: a nota de fora depende só da vista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tocadas, ultima])

  // Cedeu agora (não ao abrir um piano já resolvido): o trinco, depois da última nota soar.
  const resolvidoVisto = useRef(resolvido)
  useEffect(() => {
    if (resolvido === resolvidoVisto.current) return
    resolvidoVisto.current = resolvido
    if (!resolvido) return
    const espera = window.setTimeout(() => tocarDestrave(), ATRASO_DO_DESTRAVE_MS)
    return () => window.clearTimeout(espera)
  }, [resolvido])

  // ------------------------------------------------------------ o teclado do computador
  const focar = (tecla: number) => {
    foco.current = tecla
    teclas.current.forEach((el, i) => el?.setAttribute('tabindex', i === tecla ? '0' : '-1'))
    teclas.current[tecla]?.focus()
  }
  const tecla = (evento: KeyboardEvent): boolean => {
    if (!mexe || evento.ctrlKey || evento.metaKey || evento.altKey) return false
    const alvo = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-tecla]') : null
    if (alvo === null || caixa.current === null || !caixa.current.contains(alvo)) return false
    const atual = Number(alvo.dataset.tecla)
    const destino: Partial<Record<string, number>> = { ArrowRight: Math.min(TECLAS.length - 1, atual + 1), ArrowLeft: Math.max(0, atual - 1), Home: 0, End: TECLAS.length - 1 }
    const mover = destino[evento.key]
    if (mover !== undefined) {
      evento.preventDefault()
      focar(mover)
      return true
    }
    const porLetra = LETRAS.indexOf(evento.key.toLowerCase())
    if (porLetra === -1) return false
    evento.preventDefault()
    if (!evento.repeat) {
      focar(porLetra)
      tocarAgora.current(porLetra)
    }
    return true
  }
  const teclaAgora = useRef(tecla)
  teclaAgora.current = tecla
  useEffect(() => {
    if (teclado === undefined) return
    teclado.current = (evento) => teclaAgora.current(evento)
    return () => {
      teclado.current = null
    }
  }, [teclado])

  // ------------------------------------------------------------ o dedo: toca no apertar, e arrastar toca cada tecla em que entra
  function teclaSob(evento: EventoDePonteiro): number | null {
    const sob = document.elementFromPoint(evento.clientX, evento.clientY)?.closest<HTMLElement>('[data-tecla]')
    return sob === null || sob === undefined || caixa.current === null || !caixa.current.contains(sob) ? null : Number(sob.dataset.tecla)
  }
  function apertar(evento: EventoDePonteiro<HTMLDivElement>): void {
    if (!mexe || arrasto.current !== null || evento.button !== 0) return
    const qual = teclaSob(evento)
    if (qual === null) return
    arrasto.current = { id: evento.pointerId, ultima: qual }
    caixa.current?.setPointerCapture(evento.pointerId)
    foco.current = qual
    tocar(qual, true)
  }
  function mover(evento: EventoDePonteiro<HTMLDivElement>): void {
    const a = arrasto.current
    if (a === null || a.id !== evento.pointerId) return
    const qual = teclaSob(evento)
    if (qual === null || qual === a.ultima) return
    const antes = a.ultima
    a.ultima = qual
    subir(antes)
    tocar(qual, true)
  }
  function soltar(evento: EventoDePonteiro<HTMLDivElement>): void {
    const a = arrasto.current
    if (a === null || a.id !== evento.pointerId) return
    arrasto.current = null
    subir(a.ultima)
  }

  return (
    <div
      ref={caixa}
      className={classes('qpz-pn', naFicha && 'qpz-pn--ficha', resolvido && 'is-resolvido', !mexe && 'is-parado')}
      role="group"
      aria-label={resolvido ? 'Piano: a melodia bateu' : 'Teclado do piano, de Dó a Dó agudo'}
      style={{ '--pn-destrave': `${ATRASO_DO_DESTRAVE_MS}ms` } as CSSProperties}
      onKeyDown={teclado === undefined ? (evento: EventoDeTecla<HTMLDivElement>) => void tecla(evento.nativeEvent) : undefined}
      onPointerDown={apertar}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={soltar}
    >
      <span className="qpz-pn__feltro" aria-hidden="true" />
      <div className="qpz-pn__teclas" style={{ '--pn-brancas': String(BRANCAS) } as CSSProperties}>
        {TECLAS.map((nota, i) => (
          <button
            key={i}
            ref={(el) => void (teclas.current[i] = el)}
            type="button"
            className={classes('qpz-pn__tecla', nota.preta ? 'is-preta' : 'is-branca')}
            style={nota.preta ? { left: `${(brancaAntes(i) / BRANCAS) * 100}%` } : undefined}
            data-tecla={i}
            tabIndex={!mexe ? -1 : i === foco.current ? 0 : -1}
            aria-label={nota.falado}
            aria-disabled={!mexe || undefined}
            onFocus={() => {
              foco.current = i
            }}
            onClick={(evento) => {
              // O dedo já tocou no apertar; o clique sem ponteiro (Enter, Espaço, o leitor de tela) toca agora.
              if (evento.detail === 0) tocar(i)
            }}
          >
            {nomesDasNotas && <span className="qpz-pn__nome">{nota.curto}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
