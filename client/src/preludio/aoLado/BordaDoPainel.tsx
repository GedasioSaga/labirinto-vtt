import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { CHAVE_DA_LARGURA, LARGURA_MAXIMA, LARGURA_MINIMA, lerLargura, PASSO, PASSO_LONGO, prenderLargura } from './medidas'

/** No `:root`: a largura do painel entra na conta do que fica à direita do mapa (`aoLado.css`). */
const VARIAVEL = '--pr-lado-escolhida'

function guardada(): number | null {
  try {
    return lerLargura(window.localStorage.getItem(CHAVE_DA_LARGURA))
  } catch {
    return null
  }
}

function guardar(largura: number | null): void {
  try {
    if (largura === null) window.localStorage.removeItem(CHAVE_DA_LARGURA)
    else window.localStorage.setItem(CHAVE_DA_LARGURA, String(largura))
  } catch {
    // Sem armazenamento, a largura vale até fechar o programa.
  }
}

function aplicar(largura: number | null): void {
  const raiz = document.documentElement.style
  if (largura === null) raiz.removeProperty(VARIAVEL)
  else raiz.setProperty(VARIAVEL, `${largura}px`)
}

/**
 * A BORDA ENTRE O MAPA E O PAINEL: arrastar muda a largura (as setas também,
 * com ela em foco; a esquerda alarga, como a borda anda), o duplo clique volta
 * ao padrão. Fica guardada neste computador. O teto de verdade é o CSS, que
 * nunca deixa o painel comer o mapa; o valor guardado é o que ele alcançou.
 */
export function BordaDoPainel() {
  const [largura, setLargura] = useState<number | null>(guardada)
  const [puxando, setPuxando] = useState(false)
  const borda = useRef<HTMLDivElement>(null)
  const arrasto = useRef<{ readonly x: number; readonly comecou: number; nova: number; quadro: number } | null>(null)

  useLayoutEffect(() => {
    aplicar(largura)
    borda.current?.setAttribute('aria-valuenow', String(naTela()))
  }, [largura])
  // A largura é do painel: fora do editor ninguém a lê.
  useLayoutEffect(() => () => aplicar(null), [])

  const naTela = () => Math.round(borda.current?.parentElement?.offsetWidth ?? LARGURA_MINIMA)

  const mudar = (nova: number) => {
    const presa = prenderLargura(nova)
    aplicar(presa)
    // O CSS pode ter segurado antes (o mapa tem um mínimo): vale o que ficou na tela, senão a volta teria um trecho morto.
    const ficou = prenderLargura(naTela())
    setLargura(ficou)
    guardar(ficou)
  }

  const aoPressionar = (evento: PointerEvent<HTMLDivElement>) => {
    if (evento.button !== 0 || arrasto.current !== null) return
    evento.preventDefault()
    evento.currentTarget.setPointerCapture(evento.pointerId)
    evento.currentTarget.focus({ preventScroll: true })
    const comecou = naTela()
    arrasto.current = { x: evento.clientX, comecou, nova: comecou, quadro: 0 }
    setPuxando(true)
  }

  const aoMover = (evento: PointerEvent<HTMLDivElement>) => {
    const atual = arrasto.current
    if (atual === null) return
    atual.nova = prenderLargura(atual.comecou + atual.x - evento.clientX)
    if (atual.quadro !== 0) return
    atual.quadro = requestAnimationFrame(() => {
      atual.quadro = 0
      aplicar(atual.nova)
    })
  }

  const aoSoltar = (evento: PointerEvent<HTMLDivElement>) => {
    const atual = arrasto.current
    if (atual === null) return
    if (atual.quadro !== 0) cancelAnimationFrame(atual.quadro)
    if (evento.currentTarget.hasPointerCapture(evento.pointerId)) evento.currentTarget.releasePointerCapture(evento.pointerId)
    arrasto.current = null
    setPuxando(false)
    if (atual.nova !== atual.comecou) mudar(atual.nova)
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const passo = evento.shiftKey ? PASSO_LONGO : PASSO
    const nova =
      evento.key === 'ArrowLeft' ? naTela() + passo : evento.key === 'ArrowRight' ? naTela() - passo : evento.key === 'Home' ? LARGURA_MINIMA : evento.key === 'End' ? LARGURA_MAXIMA : null
    if (nova === null) return
    evento.preventDefault()
    mudar(nova)
  }

  return (
    <div
      ref={borda}
      className={`gr-borda-da-pagina${puxando ? ' gr-e-puxando' : ''}`}
      role="separator"
      aria-orientation="vertical"
      aria-label="Largura do Prelúdio ao lado do mapa"
      aria-valuemin={LARGURA_MINIMA}
      aria-valuemax={LARGURA_MAXIMA}
      title="Arraste para mudar a largura (setas também; duplo clique volta ao padrão)"
      tabIndex={0}
      onPointerDown={aoPressionar}
      onPointerMove={aoMover}
      onPointerUp={aoSoltar}
      onPointerCancel={aoSoltar}
      onKeyDown={aoTeclar}
      onDoubleClick={() => {
        setLargura(null)
        guardar(null)
      }}
    />
  )
}
