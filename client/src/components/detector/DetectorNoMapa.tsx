import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { desenharLuz, forcaDaLuz } from '../../lib/detector/luzDoDetector'
import { tocarApito } from '../../lib/detector/somDoDetector'
import { detectorEmVigor } from '../../lib/mobilia/detector'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { movimentoReduzido } from '../../lib/movimento'
import { porticosLigados, quemPassou, type FichaNoMapa } from '../../regras/detectorDeMetais'
import type { MapData, Prop } from '../../types/map'
import './detector.css'

/**
 * O PÓRTICO DETECTOR NO MAPA (28/12/2026): quando uma ficha passa entre os postes de um pórtico ligado, ele acende em vermelho e
 * apita. Um canvas ao lado do canvas do mapa, no molde do `components/eco/EcoNoMapa.tsx`: lê a câmera que ele publica
 * (`data-camera`) e só existe e gasta quadro com um pórtico aceso.
 *
 * Quem decide é a tela, com as fichas que ela mostra: a do mestre conta todas, a da jogadora só as que ela recebeu. Nada vai pela
 * rede, e o NPC que ela não vê não apita na tela dela. A exceção é o "Só apita com metal" (29/12/2026): a mochila só o mestre conhece,
 * e a tela da jogadora acende com o `apito` que ele manda.
 *
 * Prova: `data-acesos` diz quantos pórticos estão acesos agora.
 */
export interface DetectorNoMapaProps {
  /** O canvas do mapa (com `data-camera`). */
  readonly seletorDoMapa: string
  /** Trocar de mapa apaga tudo e recomeça a contar. */
  readonly mapId: string
  /** Só os objetos do andar que esta tela mostra. */
  readonly props: readonly Prop[]
  /** Só as fichas do mesmo andar: a regra não compara o piso das duas listas. */
  readonly fichas: readonly FichaNoMapa[]
  readonly grid: number
  readonly vistaDosMoveis: MapData['vistaDosMoveis']
  /** Só a tela do mestre: a ficha leva metal? Lido na hora em que ela passa. */
  readonly levaMetal?: (fichaId: string) => boolean
  /** Só a da jogadora: o último apito que o mestre mandou. `n` cresce a cada um. */
  readonly apito?: { readonly n: number; readonly propId: string }
}

/** Um pórtico aceso, no relógio da página (`performance.now`). */
interface Aceso {
  readonly id: string
  readonly desde: number
  readonly ate: number
}

const NENHUM: readonly Aceso[] = []

/** Quem já estava aceso continua o pulso de onde estava, só que por mais tempo. */
function comNovos(acesos: readonly Aceso[], novos: readonly Aceso[], agora: number): readonly Aceso[] {
  const continuam = acesos.filter(({ ate }) => ate > agora)
  const daVez = novos.map((novo) => ({ ...novo, desde: continuam.find(({ id }) => id === novo.id)?.desde ?? novo.desde }))
  return [...continuam.filter(({ id }) => !novos.some((novo) => novo.id === id)), ...daVez]
}

export function DetectorNoMapa({ seletorDoMapa, mapId, props, fichas, grid, vistaDosMoveis, levaMetal, apito }: DetectorNoMapaProps) {
  const [alvo, setAlvo] = useState<HTMLCanvasElement | null>(null)
  const [acesos, setAcesos] = useState<readonly Aceso[]>(NENHUM)
  const palcoRef = useRef<HTMLCanvasElement | null>(null)
  const foto = useRef<{ mapId: string; fichas: readonly FichaNoMapa[] } | null>(null)
  const porticos = useMemo(() => porticosLigados(props), [props])
  /** O apito que já estava na conexão quando esta tela nasceu não toca de novo. */
  const ultimoApito = useRef(apito?.n ?? 0)
  const levaMetalAgora = useRef(levaMetal)
  levaMetalAgora.current = levaMetal

  const acender = useCallback(
    (passados: readonly string[]) => {
      const agora = performance.now()
      const novos = porticos.filter(({ id }) => passados.includes(id)).map((portico) => {
        const { segundos, som } = detectorEmVigor(portico)
        tocarApito(portico.id, som)
        return { id: portico.id, desde: agora, ate: agora + segundos * 1000 }
      })
      if (novos.length === 0) return
      setAlvo(document.querySelector<HTMLCanvasElement>(seletorDoMapa))
      setAcesos((atuais) => comNovos(atuais, novos, agora))
    },
    [porticos, seletorDoMapa],
  )

  useEffect(() => {
    if (apito === undefined || apito.n <= ultimoApito.current) return
    ultimoApito.current = apito.n
    acender([apito.propId])
  }, [apito, acender])

  // Onde as fichas estavam e onde estão. A 1ª foto de um mapa só guarda: ninguém andou ainda.
  useEffect(() => {
    const antes = foto.current
    foto.current = { mapId, fichas }
    if (antes === null || antes.mapId !== mapId) {
      setAcesos(NENHUM)
      return
    }
    if (porticos.length === 0 || antes.fichas === fichas) return
    const passados = quemPassou(porticos, antes.fichas, fichas, levaMetalAgora.current)
    if (passados.length > 0) acender(passados)
  }, [mapId, fichas, porticos, acender])

  useEffect(() => {
    const palco = palcoRef.current
    const c = palco?.getContext('2d') ?? null
    if (alvo === null || palco === null || c === null || acesos.length === 0) return undefined
    const calmo = movimentoReduzido()
    let quadro = 0
    const desenhar = () => {
      const agora = performance.now()
      if (acesos.every(({ ate }) => ate <= agora)) {
        setAcesos(NENHUM)
        return
      }
      quadro = requestAnimationFrame(desenhar)
      const cam = cameraDoCanvas(alvo)
      const dpr = window.devicePixelRatio || 1
      const [w, h] = [alvo.clientWidth, alvo.clientHeight]
      if (palco.width !== Math.round(w * dpr) || palco.height !== Math.round(h * dpr)) {
        palco.width = Math.round(w * dpr)
        palco.height = Math.round(h * dpr)
      }
      Object.assign(palco.style, { left: `${alvo.offsetLeft}px`, top: `${alvo.offsetTop}px`, width: `${w}px`, height: `${h}px` })
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      c.clearRect(0, 0, w, h)
      if (cam === null) return
      // O pórtico de agora, e não o de quando acendeu: desligado ou apagado do mapa, a luz some com ele.
      const naTela = acesos.flatMap(({ id, desde, ate }) => {
        const portico = porticos.find((p) => p.id === id)
        return portico === undefined || ate <= agora ? [] : [{ portico, desde, ate }]
      })
      for (const { portico, desde, ate } of naTela) {
        const forca = forcaDaLuz((agora - desde) / 1000, (ate - agora) / 1000, calmo) * detectorEmVigor(portico).luz
        desenharLuz(c, cam, portico, grid, forca, tresQuartosAtivo(portico, vistaDosMoveis))
      }
      palco.dataset.acesos = String(naTela.length)
    }
    quadro = requestAnimationFrame(desenhar)
    return () => cancelAnimationFrame(quadro)
  }, [alvo, acesos, porticos, grid, vistaDosMoveis])

  if (alvo === null || alvo.parentElement === null || acesos.length === 0) return null
  return createPortal(<canvas ref={palcoRef} className="lb-detector-no-mapa" aria-hidden="true" data-acesos="0" />, alvo.parentElement)
}
