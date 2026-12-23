import { useEffect, useRef, type PointerEvent as PonteiroNaBarra, type RefObject } from 'react'

/** Teclas que a barra de volume trata sozinha: passo, passo grande e as pontas. */
export const TECLAS_DA_BARRA: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'])

/** Quanto o dedo anda, em px, até se saber se ele arrasta a alça ou rola o painel. */
const LIMIAR_DO_DEDO_PX = 8

/** O dedo na barra, do encostar ao soltar. O mouse e o teclado não passam por aqui. */
interface GestoDoDedo {
  readonly id: number
  readonly x: number
  readonly y: number
  /** `espera`: ainda não andou o bastante; `arrasta`: de lado, é a alça; `rola`: para cima ou para baixo, é o painel. */
  rumo: 'espera' | 'arrasta' | 'rola'
  /** Aonde o navegador quis levar a alça enquanto o rumo não se sabia; `null` = a lugar nenhum. */
  guardado: number | null
}

export interface BarraDeVolumeProps {
  /** O `id` da barra: o rótulo de quem monta aponta para ele. */
  id: string
  /** De 0 a 100. */
  percentual: number
  /** O valor para o leitor de tela; ausente = "35%". */
  valorFalado?: string
  aoMudar: (percentual: number) => void
  /** O fim do gesto: soltou a alça, ou deu um passo no teclado. Quem monta toca a amostra. */
  aoSoltar: () => void
  /** Para quem põe o foco na barra ao abrir. */
  barraRef?: RefObject<HTMLInputElement | null>
}

/** A barra de volume do "Som da mesa": a geral e a de cada canal do jogador são a mesma peça. */
export function BarraDeVolume({ id, percentual, valorFalado = `${percentual}%`, aoMudar, aoSoltar, barraRef }: BarraDeVolumeProps) {
  const propria = useRef<HTMLInputElement>(null)
  const ref = barraRef ?? propria
  // A função muda a cada desenho; os ouvintes ficam, senão a seta segurada perderia a conta no meio.
  const aoSoltarRef = useRef(aoSoltar)
  aoSoltarRef.current = aoSoltar

  /*
   * O DEDO QUE ROLA O PAINEL NÃO MUDA O VOLUME. O navegador leva a alça ao dedo já ao encostar, antes de saber se ele
   * vai arrastar ou rolar, e no toque a barra pega também quem encosta rente a ela. Então o valor do encostar fica
   * guardado: vale se o dedo for de lado ou soltar parado, e se perde se a página ficar com o gesto (`pointercancel`).
   */
  const gesto = useRef<GestoDoDedo | null>(null)

  const aoEncostar = (evento: PonteiroNaBarra<HTMLInputElement>): void => {
    if (evento.pointerType !== 'mouse' && !evento.isPrimary) return
    gesto.current = evento.pointerType === 'mouse' ? null : { id: evento.pointerId, x: evento.clientX, y: evento.clientY, rumo: 'espera', guardado: null }
  }

  /** O dedo decidiu pela alça: ela vai aonde ele encostou, e daí em diante o segue. */
  const soltarOGuardado = (atual: GestoDoDedo): void => {
    if (atual.guardado !== null) aoMudar(atual.guardado)
    atual.guardado = null
  }

  const aoMoverODedo = (evento: PonteiroNaBarra<HTMLInputElement>): void => {
    const atual = gesto.current
    if (atual === null || atual.id !== evento.pointerId || atual.rumo !== 'espera') return
    const deLado = Math.abs(evento.clientX - atual.x)
    const emPe = Math.abs(evento.clientY - atual.y)
    if (Math.max(deLado, emPe) < LIMIAR_DO_DEDO_PX) return
    atual.rumo = deLado > emPe ? 'arrasta' : 'rola'
    if (atual.rumo === 'arrasta') soltarOGuardado(atual)
  }

  const aoErguerODedo = (evento: PonteiroNaBarra<HTMLInputElement>): void => {
    const atual = gesto.current
    // O que rolou espera o `change` que ainda vem depois do soltar, para ele não tocar a amostra.
    if (atual === null || atual.id !== evento.pointerId || atual.rumo === 'rola') return
    soltarOGuardado(atual)
    gesto.current = null
  }

  const aoPerderODedo = (evento: PonteiroNaBarra<HTMLInputElement>): void => {
    if (gesto.current?.id === evento.pointerId) gesto.current.rumo = 'rola'
  }

  const aoAndarAAlca = (valor: number): void => {
    const atual = gesto.current
    if (atual === null || atual.rumo === 'arrasta') aoMudar(valor)
    else if (atual.rumo === 'espera') atual.guardado = valor
  }

  // Soltar a alça toca a amostra. É o `change` nativo: o `onChange` do React
  // é o `input`, que dispara a cada passo do arrasto e tocaria em rajada. Pelo
  // teclado cada passo também é um `change`, e cada toque na seta toca. A seta
  // SEGURADA é o arrasto do teclado: a repetição (uns 30 passos por segundo,
  // cada sino soando 1 s) não toca a cada passo; toca ao soltar a tecla, no
  // volume final.
  useEffect(() => {
    const barra = ref.current
    if (barra === null) return
    let segurando = false
    let devendo = false
    const aoApertarTecla = (evento: HTMLElementEventMap['keydown']): void => {
      gesto.current = null
      if (TECLAS_DA_BARRA.has(evento.key)) segurando = evento.repeat
    }
    const aoFimDoGesto = (): void => {
      if (gesto.current?.rumo === 'rola') gesto.current = null
      else if (segurando) devendo = true
      else aoSoltarRef.current()
    }
    const aoSoltarTecla = (evento: HTMLElementEventMap['keyup']): void => {
      if (!TECLAS_DA_BARRA.has(evento.key)) return
      segurando = false
      if (!devendo) return
      devendo = false
      aoSoltarRef.current()
    }
    barra.addEventListener('keydown', aoApertarTecla)
    barra.addEventListener('change', aoFimDoGesto)
    barra.addEventListener('keyup', aoSoltarTecla)
    return () => {
      barra.removeEventListener('keydown', aoApertarTecla)
      barra.removeEventListener('change', aoFimDoGesto)
      barra.removeEventListener('keyup', aoSoltarTecla)
    }
  }, [ref])

  return (
    <input
      ref={ref}
      id={id}
      className="lb-som__barra"
      type="range"
      min={0}
      max={100}
      step={1}
      value={percentual}
      aria-valuetext={valorFalado}
      // A parte cheia do trilho vai até a alça (o primeiro fundo do `.lb-som__barra`).
      style={{ backgroundSize: `${percentual}% 4px, 100% 4px` }}
      onChange={(evento) => aoAndarAAlca(Number(evento.currentTarget.value))}
      onPointerDown={aoEncostar}
      onPointerMove={aoMoverODedo}
      onPointerUp={aoErguerODedo}
      onPointerCancel={aoPerderODedo}
    />
  )
}
