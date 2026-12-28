import { useEffect, useRef } from 'react'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { ganhoDaMesa } from '../../minigames/danca/tela/audioDaDanca'
import { abrirSom } from '../../minigames/cassino/tela/audio'
import { porFicha, quadrosDaFicha } from '../../minigames/cassino/tela/desenhoDaFicha'
import { festaNoMapaMs } from '../../regras/cassino/festa'
import { lugarDaFesta } from '../../regras/cassino/noMapa'
import type { TamanhoDaFesta } from '../../regras/cassino/maquinas'
import { usePreferenciaDoCanal, useSomStore } from '../../stores/somStore'
import type { Prop } from '../../types/map'
import { movimentoReduzido } from '../../lib/movimento'

/**
 * A FESTA NO MAPA (26/12/2026): alguém ganhou numa máquina que esta tela vê. A luz estoura em volta do objeto, as fichas voam,
 * caem em volta e ficam no chão até o fim, e quem está perto ouve. Sem nome nem valor. Um canvas por cima do mapa, sem toque,
 * que lê a câmera publicada (`data-camera`), no molde do `components/canhao/PalcoDoCanhao.tsx`. Só roda com festa no ar; com
 * movimento reduzido fica a luz, parada.
 */

export interface FestaDoMapa {
  id: number
  propId: string
  tamanho: TamanhoDaFesta
  /** Quando a festa começa na tela de quem ganhou, contado de quando esta chegou. */
  emMs: number
  /** De 0 a 100. */
  forca: number
  /** O volume dela, de 0 a 100. Ausente = muda. */
  som?: number
}

interface FestaDoCassinoNoMapaProps {
  festas: readonly FestaDoMapa[]
  props: readonly Prop[]
  /** O canvas do mapa desta tela. */
  mapa: string
}

/** `raio` = até onde as fichas caem, em lados do objeto. */
const TAMANHOS: Readonly<Partial<Record<TamanhoDaFesta, { fichas: number; raio: number; raios: number }>>> = {
  bom: { fichas: 14, raio: 1.1, raios: 0 },
  otimo: { fichas: 48, raio: 1.6, raios: 0.5 },
  grande: { fichas: 130, raio: 2.3, raios: 1 },
}
/** Longe, o objeto fica pequeno; a festa, não. */
const LADO_MINIMO = 54
const SOME_MS = 600
const ONDA_MS = 800
/** Quantas das fichas saem no estouro; o resto jorra durante a primeira metade. */
const NO_ESTOURO = 0.4
const QUANTOS_RAIOS = 12
const RAIO_POR_SEGUNDO = 0.32
/** De longe se ouve menos do que na máquina. */
const VOLUME_NO_MAPA = 0.6
const espalha = (i: number, passo: number): number => (i * passo) % 1

function pintarALuz(c: CanvasRenderingContext2D, x: number, y: number, lado: number, raio: number, raios: number, luz: number, t: number, parada: boolean): void {
  const longe = lado * raio * (parada ? 0.9 : 0.6 + 0.5 * (1 - Math.pow(1 - Math.min(1, t / 700), 3)))
  // Uma coroa em volta do objeto: no meio a luz é fraca, para a máquina acesa continuar à vista.
  const coroa = c.createRadialGradient(x, y, 0, x, y, longe)
  coroa.addColorStop(0, `rgba(255, 214, 110, ${0.14 * luz})`)
  coroa.addColorStop(0.24, `rgba(255, 214, 110, ${0.22 * luz})`)
  coroa.addColorStop(0.42, `rgba(255, 214, 110, ${0.62 * luz})`)
  coroa.addColorStop(1, 'rgba(255, 190, 70, 0)')
  c.fillStyle = coroa
  c.beginPath()
  c.arc(x, y, longe, 0, Math.PI * 2)
  c.fill()
  if (raios > 0) {
    const feixe = c.createRadialGradient(x, y, lado * 0.4, x, y, longe * 1.25)
    feixe.addColorStop(0, `rgba(255, 236, 170, ${0.5 * luz * raios})`)
    feixe.addColorStop(1, 'rgba(255, 210, 110, 0)')
    c.fillStyle = feixe
    c.beginPath()
    for (let i = 0; i < QUANTOS_RAIOS; i++) {
      const a = (i * Math.PI * 2) / QUANTOS_RAIOS + (parada ? 0 : (t / 1000) * RAIO_POR_SEGUNDO)
      c.moveTo(x, y)
      c.arc(x, y, longe * 1.25, a, a + 0.17)
    }
    c.fill()
  }
  if (parada || t > ONDA_MS) return
  // O estouro: um anel que abre e some.
  const s = t / ONDA_MS
  c.lineWidth = lado * 0.16 * (1 - s)
  c.strokeStyle = `rgba(255, 246, 210, ${0.9 * (1 - s) * luz})`
  c.beginPath()
  c.arc(x, y, lado * (0.4 + raio * 1.1 * (1 - Math.pow(1 - s, 3))), 0, Math.PI * 2)
  c.stroke()
}

function pintarAsFichas(c: CanvasRenderingContext2D, x: number, y: number, lado: number, raio: number, quantas: number, t: number, dura: number, dpr: number): void {
  const tamanho = Math.max(4, Math.min(13, lado * 0.085))
  for (let i = 0; i < quantas; i++) {
    const nasce = i < quantas * NO_ESTOURO ? 90 * espalha(i, 0.37) : (dura * 0.5 * (i - quantas * NO_ESTOURO)) / (quantas * (1 - NO_ESTOURO))
    const voo = 620 + 380 * espalha(i, 0.283)
    const s = (t - nasce) / voo
    if (s < 0) continue
    const [angulo, longe] = [i * 2.39996, lado * (0.55 + (raio - 0.55) * Math.sqrt(espalha(i, 0.618)))]
    const anda = Math.min(1, s)
    const quica = s > 1 && s < 1.35 ? (s - 1) / 0.35 : 0
    const alto = lado * (s < 1 ? (0.9 + 0.9 * espalha(i, 0.377)) * 4 * s * (1 - s) : 0.16 * 4 * quica * (1 - quica))
    const cor = i % 6 === 4 ? 1 : i % 10 === 7 ? 2 : 0
    // No ar ela cresce, porque vem para perto de quem olha de cima; no chão fica deitada.
    porFicha(c, cor, s < 1 ? s * (2 + (i % 3)) : 0, x + Math.cos(angulo) * longe * anda, y + Math.sin(angulo) * longe * anda - alto * 0.55, tamanho * (1 + (0.55 * alto) / lado), s < 1 ? s * 5 + i : i, dpr)
  }
}

/** O som de cada festa nova, na hora em que ela começa para quem ganhou. */
function useSomDasFestas(festas: readonly FestaDoMapa[]): void {
  const { volume, mudo } = usePreferenciaDoCanal('efeitos')
  const ganho = useRef(0)
  useEffect(() => {
    ganho.current = ganhoDaMesa({ volume, mudo })
  }, [mudo, volume])
  const ouvidas = useRef(new Set<number>())
  const relogios = useRef(new Set<ReturnType<typeof setTimeout>>())
  useEffect(() => {
    for (const { id, tamanho, emMs, som = 0 } of festas) {
      if (ouvidas.current.has(id)) continue
      ouvidas.current.add(id)
      if (som === 0) continue
      const relogio = setTimeout(() => {
        relogios.current.delete(relogio)
        const quanto = ganho.current * (som / 100) * VOLUME_NO_MAPA
        const audio = quanto === 0 ? null : abrirSom(quanto)
        if (audio === null) return
        useSomStore.getState().fazerSoar(['efeitos'])
        audio.retomar()
        audio.noMapa(tamanho)
        setTimeout(() => audio.fechar(), festaNoMapaMs(tamanho) + 1000)
      }, emMs)
      relogios.current.add(relogio)
    }
  }, [festas])
  useEffect(() => {
    const marcados = relogios.current
    return () => marcados.forEach((relogio) => clearTimeout(relogio))
  }, [])
}

export function FestaDoCassinoNoMapa({ festas, props, mapa }: FestaDoCassinoNoMapaProps) {
  const palcoRef = useRef<HTMLCanvasElement | null>(null)
  const nascidas = useRef(new Map<number, number>())
  const propsRef = useRef(props)
  useEffect(() => {
    propsRef.current = props
  }, [props])
  useSomDasFestas(festas)
  const temFesta = festas.length > 0

  useEffect(() => {
    const palco = palcoRef.current
    const c = palco?.getContext('2d') ?? null
    if (palco === null || c === null || !temFesta) return undefined
    const parada = movimentoReduzido()
    for (const { id } of festas) if (!nascidas.current.has(id)) nascidas.current.set(id, performance.now())
    for (const id of [...nascidas.current.keys()]) if (!festas.some((festa) => festa.id === id)) nascidas.current.delete(id)
    // Os rolos de quem ganhou ainda correm: as fichas ficam prontas antes da hora.
    if (!parada) quadrosDaFicha()
    let quadro = 0
    const desenhar = (agora: number) => {
      quadro = requestAnimationFrame(desenhar)
      const alvo = document.querySelector<HTMLCanvasElement>(mapa)
      const cam = alvo === null ? null : cameraDoCanvas(alvo)
      const dpr = window.devicePixelRatio || 1
      const [w, h] = [alvo?.clientWidth ?? 0, alvo?.clientHeight ?? 0]
      if (palco.width !== Math.round(w * dpr) || palco.height !== Math.round(h * dpr)) {
        palco.width = Math.round(w * dpr)
        palco.height = Math.round(h * dpr)
        palco.style.width = `${w}px`
        palco.style.height = `${h}px`
      }
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, palco.width, palco.height)
      if (cam === null) return
      for (const { id, propId, tamanho, emMs, forca } of festas) {
        const dura = festaNoMapaMs(tamanho)
        const medida = TAMANHOS[tamanho]
        const prop = propsRef.current.find((um) => um.id === propId)
        const t = agora - (nascidas.current.get(id) ?? agora) - emMs
        if (medida === undefined || prop === undefined || t < 0 || t > dura || forca === 0) continue
        const lugar = lugarDaFesta(prop, cam)
        const lado = Math.max(LADO_MINIMO, lugar.lado)
        const some = Math.min(1, (dura - t) / SOME_MS)
        c.setTransform(dpr, 0, 0, dpr, 0, 0)
        pintarALuz(c, lugar.x, lugar.y, lado, medida.raio, medida.raios, (forca / 100) * Math.min(1, t / 120) * some, t, parada)
        if (parada) continue
        c.globalAlpha = some
        pintarAsFichas(c, lugar.x, lugar.y, lado, medida.raio, Math.round(medida.fichas * (forca / 100)), t, dura, dpr)
        c.globalAlpha = 1
      }
    }
    quadro = requestAnimationFrame(desenhar)
    return () => {
      cancelAnimationFrame(quadro)
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, palco.width, palco.height)
    }
  }, [festas, mapa, temFesta])
  return <canvas ref={palcoRef} data-festa-do-cassino={temFesta || undefined} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
}
