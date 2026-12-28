import { useLayoutEffect, useRef, type JSX } from 'react'
import type { SorteioDoKeno } from '../../../player/estadoDoKeno'
import { ALTURA, LARGURA } from '../tela/corpos'
import { criarFolha, pintarBandeja, pintarQuadro, type FolhasDoKeno } from './desenhoDaBola'
import { andar, assentadas, assentar, criarGlobo, encenar, prenderJa, PRENDE_MS, RAIO_NA_BANDEJA, recolher, RITMO, semMovimento, sossegou, type Globo as GloboDeBolas } from './encenacao'

/**
 * O GLOBO NA TELA: dois canvas do tamanho da peça. No de cima, o que se mexe, um quadro por vez; no de baixo, as bolas que já
 * pousaram, que só se desenham de novo quando mais uma assenta. Nada se cria a cada quadro. Parado, não gasta nada.
 */

interface GloboProps {
  sorteio?: SorteioDoKeno
  /** O sorteio ainda não acabou nesta tela. */
  correndo: boolean
  /** Há cartela na mesa: o globo gira devagar, à espera. */
  esperando: boolean
  /** Movimento reduzido: nada gira nem treme; cada bola aparece na bandeja na hora dela. */
  calmo: boolean
}

/** Mais que isto custa quadro e não se vê numa bola em movimento. */
const DPR_MAX = 1.5
/** Semente do desenho, e não do jogo: diz só como as bolas começam arrumadas. */
const ARRUMACAO = 0x6b656e6f
const TREMOR = 2.2
const NENHUMA: readonly number[] = []

interface Cena {
  globo: GloboDeBolas
  folha: FolhasDoKeno | null
  rodada: string | null
  k: number
  /** Quantas bolas a camada de baixo já tem. `-1` = desenhar de novo. */
  paradas: number
}

export function Globo({ sorteio, correndo, esperando, calmo }: GloboProps): JSX.Element {
  const mexe = useRef<HTMLCanvasElement>(null)
  const fica = useRef<HTMLCanvasElement>(null)
  const cena = useRef<Cena | null>(null)

  useLayoutEffect(() => {
    const [cMexe, cFica] = [mexe.current?.getContext('2d') ?? null, fica.current?.getContext('2d') ?? null]
    if (cMexe === null || cFica === null) return undefined
    const agora = (cena.current ??= { globo: criarGlobo(ARRUMACAO), folha: null, rodada: null, k: 0, paradas: -1 })
    const { globo } = agora
    if (sorteio !== undefined && sorteio.rodada !== agora.rodada) {
      agora.rodada = sorteio.rodada
      agora.paradas = -1
      recolher(globo)
      if (calmo) assentar(globo)
    }
    const dourada = (sorteio?.dourada ?? 1) > 1
    const minhas = sorteio?.minha?.numeros ?? NENHUMA

    const medir = (): boolean => {
      const largura = Math.round(cMexe.canvas.clientWidth * Math.min(DPR_MAX, window.devicePixelRatio || 1))
      if (largura === 0) return false
      if (largura === cMexe.canvas.width && agora.folha !== null) return true
      for (const { canvas } of [cMexe, cFica]) {
        canvas.width = largura
        canvas.height = Math.round((largura * ALTURA) / LARGURA)
      }
      agora.k = largura / LARGURA
      agora.folha = criarFolha(RAIO_NA_BANDEJA * agora.k)
      agora.paradas = -1
      return true
    }

    const pintar = (ms: number): void => {
      if (!medir() || agora.folha === null) return
      const quadro = { folha: agora.folha, k: agora.k, globo, ms, dourada }
      const presa = globo.presa >= 0 && !calmo
      // Treme cada vez mais, no mesmo lugar: nada pisca.
      const tremor = presa ? Math.sin(ms / 17) * TREMOR * Math.min(1, (ms - PRENDE_MS) / 900) : 0
      pintarQuadro({ c: cMexe, ...quadro }, tremor)
      const paradas = Math.min(globo.saidas.length, assentadas(ms))
      if (agora.paradas === paradas) return
      agora.paradas = paradas
      pintarBandeja({ c: cFica, ...quadro }, minhas)
    }

    let quadro = 0
    let antes = 0
    const passo = (relogio: number): void => {
      const ms = sorteio === undefined ? 0 : correndo ? performance.now() - sorteio.comecouEm : Infinity
      globo.alvo = calmo ? RITMO.parado : correndo ? (ms >= PRENDE_MS ? RITMO.ultima : RITMO.sorteando) : esperando ? RITMO.esperando : RITMO.parado
      if (!calmo && antes !== 0) andar(globo, relogio - antes)
      antes = relogio
      if (sorteio !== undefined) encenar(globo, ms, sorteio.bolas)
      if (calmo) prenderJa(globo)
      pintar(calmo ? semMovimento(ms) : ms)
      if (correndo || (!calmo && !sossegou(globo))) quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    const medida = new ResizeObserver(() => {
      if (agora.folha === null || Math.round(cMexe.canvas.clientWidth * Math.min(DPR_MAX, window.devicePixelRatio || 1)) !== cMexe.canvas.width) {
        cancelAnimationFrame(quadro)
        antes = 0
        quadro = requestAnimationFrame(passo)
      }
    })
    medida.observe(cMexe.canvas)
    return () => {
      medida.disconnect()
      cancelAnimationFrame(quadro)
    }
  }, [calmo, correndo, esperando, sorteio])

  return (
    <>
      <canvas className="kn-bolas" ref={fica} aria-hidden="true" />
      <canvas className="kn-bolas" ref={mexe} aria-hidden="true" />
    </>
  )
}
