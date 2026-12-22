import { useEffect, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { CartaDoTiro } from '../components/canhao/CartaDoTiro'
import { PalcoDoCanhao } from '../components/canhao/PalcoDoCanhao'
import * as R from '../components/canhao/rotulosDoCanhao'
import { cameraDoCanvas } from '../lib/canhao/cameraDoMapa'
import { atrasoDaBala, type MiraNaTela } from '../lib/canhao/desenhoDoTiro'
import { atingidos, canhaoLigado, firmezaDepois, frenteDaPeca, mirar, quedasDoTiro, resolverCanhao, tempoDeVoo, tremorDaQueda, type Ponto } from '../regras/canhao'
import { useCanhaoStore, type CartaDoTiro as Carta } from '../stores/canhaoStore'
import { useMapStore } from '../stores/mapStore'
import type { HostBridge } from '../net/hostBridge'

/**
 * O CANHÃO NA MÃO DO MESTRE (ideia 18; protótipo `docs/design/imersao/canhao/`). Com um canhão pego (o "Pegar o canhão"
 * da ficha do objeto), a mira entra girando e segue o mouse com o peso do canhão; parada, ela firma e espalha menos. O
 * clique no mapa atira (Espaço ou Enter também); Esc larga. A bala vai à mesa pela ponte, cortada pela luz de cada
 * jogadora (`hostSession.tiroDeCanhao`), e o mestre recebe a carta do tiro: o dano só sai no "Aplicar".
 */
const SELETOR_DO_MAPA = '.lb-editor__canvas canvas[data-camera]'
/** Depois do tiro, a mira solta (`regras.js:232`). */
const FIRMEZA_DEPOIS_DO_TIRO = 0.15
/** O mesmo canhão não atira de novo antes disto (o protótipo tem recarga; aqui, só o fôlego do disparo). */
const FOLEGO_MS = 400
/** A mira volta isto depois da última queda: a explosão assenta sem o anel por cima. */
const MIRA_VOLTA_DEPOIS_DA_QUEDA_MS = 800
/**
 * A seta do anel corre em volta dele enquanto a mira fecha: 1,25 volta/s aberta (~67° a cada 150 ms), 0,35 quase
 * fechada; e rola 0,9 rad a cada casa que a mira anda, como roda (`contas.js:145`).
 */
const GIRO_DA_SETA_RAD_S = 2 * Math.PI
const GIRO_FECHADA_VOLTAS = 0.35
const GIRO_A_MAIS_ABERTA_VOLTAS = 0.9
const ROLA_POR_CASA_RAD = 0.9
/** A boca do canhão fica a esta fração da meia largura da peça, a partir do meio (a ponta da arte). */
const BOCA_NA_MEIA_LARGURA = 0.95
/** Um quadro atrasado (aba escondida, máquina presa) anda no máximo isto, para a mira não pular. */
const PASSO_MAXIMO_S = 0.1

interface PecaNaMao {
  readonly nome: string
  readonly canhao: ReturnType<typeof resolverCanhao>
  readonly origem: Ponto
  readonly frente: number
}

function pecaNaMao(id: string): PecaNaMao | null {
  const p = useMapStore.getState().map.props.find((x) => x.id === id)
  if (p === undefined || !canhaoLigado(p)) return null
  const canhao = resolverCanhao(p.canhao)
  const frente = frenteDaPeca(p)
  // A arte do canhão tem a boca à direita no giro 0: a boca é a ponta do comprimento.
  const meio = (p.width / 2) * BOCA_NA_MEIA_LARGURA
  return { nome: canhao.nome, canhao, frente, origem: { x: p.x + Math.cos(frente) * meio, y: p.y + Math.sin(frente) * meio } }
}

function pontoNoMundo(e: { clientX: number; clientY: number }): Ponto | null {
  const alvo = document.elementFromPoint(e.clientX, e.clientY)
  if (!(alvo instanceof HTMLCanvasElement) || alvo.closest('.lb-editor__canvas') === null) return null
  const cam = cameraDoCanvas(alvo)
  if (cam === null) return null
  const caixa = alvo.getBoundingClientRect()
  return { x: (e.clientX - caixa.left - cam.x) / cam.escala, y: (e.clientY - caixa.top - cam.y) / cam.escala }
}

const novoId = () => `canhao-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function CanhaoNoEditor({ hostBridgeRef }: { hostBridgeRef: RefObject<Pick<HostBridge, 'tiroDeCanhao'> | null> }) {
  const pegado = useCanhaoStore((s) => s.pegado)
  const tiros = useCanhaoStore((s) => s.tiros)
  const cartas = useCanhaoStore((s) => s.cartas)
  const grid = useMapStore((s) => s.map.grid)
  const nome = useMapStore((s) => {
    const p = pegado === null ? undefined : s.map.props.find((x) => x.id === pegado)
    return p?.canhao === undefined ? '' : resolverCanhao(p.canhao).nome
  })
  const forma = useMapStore((s) => {
    const p = pegado === null ? undefined : s.map.props.find((x) => x.id === pegado)
    return p?.canhao === undefined ? null : resolverCanhao(p.canhao).forma
  })
  const miraRef = useRef<MiraNaTela | null>(null)

  useEffect(() => {
    if (pegado === null) {
      miraRef.current = null
      return
    }
    // `escondeMiraAte`: depois do tiro, a mira some até a explosão assentar (o anel não fica por cima da queda).
    const estado = { pedido: null as Ponto | null, ponto: null as Ponto | null, firmeza: 0, giro: 0, ultimo: performance.now(), proximo: 0, escondeMiraAte: 0 }
    let quadro = 0
    const passo = () => {
      quadro = requestAnimationFrame(passo)
      const peca = pecaNaMao(pegado)
      if (peca === null) {
        useCanhaoStore.getState().largar()
        return
      }
      const { canhao, origem, frente } = peca
      const agora = performance.now()
      const dt = Math.min((agora - estado.ultimo) / 1000, PASSO_MAXIMO_S)
      estado.ultimo = agora
      const meioDoAlcance = ((canhao.min + canhao.max) / 2) * grid
      const pedido = estado.pedido ?? { x: origem.x + Math.cos(frente) * meioDoAlcance, y: origem.y + Math.sin(frente) * meioDoAlcance }
      const quer = mirar(canhao, origem, frente, pedido, grid)
      const atual = estado.ponto ?? quer.ponto
      const falta = Math.hypot(quer.ponto.x - atual.x, quer.ponto.y - atual.y)
      const anda = Math.min(falta, canhao.vDist * grid * dt)
      estado.ponto = falta === 0 ? atual : { x: atual.x + ((quer.ponto.x - atual.x) / falta) * anda, y: atual.y + ((quer.ponto.y - atual.y) / falta) * anda }
      estado.firmeza = firmezaDepois(estado.firmeza, dt, dt > 0 ? anda / grid / dt : 0, canhao)
      estado.giro += dt * GIRO_DA_SETA_RAD_S * (GIRO_FECHADA_VOLTAS + GIRO_A_MAIS_ABERTA_VOLTAS * (1 - estado.firmeza)) + (anda / grid) * ROLA_POR_CASA_RAD
      const m = mirar(canhao, origem, frente, estado.ponto, grid)
      const entrada = Math.min(1, (agora - useCanhaoStore.getState().pegadoEm) / 1000 / canhao.entrada)
      miraRef.current = agora < estado.escondeMiraAte ? null : { canhao, origem, frente, ponto: m.ponto, casas: m.casas, firmeza: estado.firmeza, recusa: quer.recusa, entrada, giro: estado.giro }
    }
    quadro = requestAnimationFrame(passo)

    const atirar = () => {
      const mira = miraRef.current
      const agora = performance.now()
      if (mira === null || mira.recusa !== null || mira.entrada < 1 || agora < estado.proximo) return
      const { canhao, origem } = mira
      const map = useMapStore.getState().map
      const quedas = quedasDoTiro(canhao, origem, { ponto: mira.ponto, casas: mira.casas, recusa: null }, mira.firmeza, Math.random, grid)
      const voo = tempoDeVoo(canhao, mira.casas)
      const id = novoId()
      const tremor = tremorDaQueda(canhao.tremor, 0)
      useCanhaoStore.getState().lancar({ id, modelo: canhao.modelo, forma: canhao.forma, voo, area: canhao.area, quedas, origem, inicio: agora, ...(tremor.px > 0 ? { tremor } : {}) })
      hostBridgeRef.current?.tiroDeCanhao({ id, peca: pegado, mapId: map.id, modelo: canhao.modelo, forma: canhao.forma, voo, area: canhao.area, tremor: canhao.tremor, origem, quedas })
      estado.firmeza = FIRMEZA_DEPOIS_DO_TIRO
      const ultimaQueda = (voo + atrasoDaBala(canhao.forma, quedas.length - 1)) * 1000
      estado.proximo = agora + Math.max(FOLEGO_MS, ultimaQueda)
      estado.escondeMiraAte = agora + ultimaQueda + MIRA_VOLTA_DEPOIS_DA_QUEDA_MS
      window.setTimeout(() => {
        const agoraNoMapa = useMapStore.getState().map
        const pegos = atingidos(canhao, origem, quedas, agoraNoMapa.tokens.map((t) => ({ id: t.id, x: t.x, y: t.y, size: t.size })), grid)
        useCanhaoStore.getState().abrirCarta({
          id,
          titulo: R.TIRO_DO_MESTRE,
          estado: 'pendente',
          atingidos: pegos.map((a) => {
            const t = agoraNoMapa.tokens.find((x) => x.id === a.id)
            return { id: a.id, nome: t?.name ?? '?', dano: a.dano, semBarra: t?.health == null }
          }),
        })
      }, ultimaQueda)
    }

    const aoMover = (e: PointerEvent) => {
      const p = pontoNoMundo(e)
      if (p !== null) estado.pedido = p
    }
    const aoApertar = (e: PointerEvent) => {
      if (e.button !== 0 || pontoNoMundo(e) === null) return
      e.preventDefault()
      e.stopImmediatePropagation()
      estado.pedido = pontoNoMundo(e)
      atirar()
    }
    const engolir = (e: Event) => {
      if (e instanceof MouseEvent && e.button === 0 && pontoNoMundo(e) !== null) e.stopImmediatePropagation()
    }
    const aoTeclar = (e: KeyboardEvent) => {
      const emCampo = e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]') !== null
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        useCanhaoStore.getState().largar()
      } else if (!emCampo && (e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        atirar()
      }
    }
    window.addEventListener('pointermove', aoMover, true)
    window.addEventListener('pointerdown', aoApertar, true)
    window.addEventListener('pointerup', engolir, true)
    window.addEventListener('click', engolir, true)
    window.addEventListener('keydown', aoTeclar, true)
    return () => {
      cancelAnimationFrame(quadro)
      miraRef.current = null
      window.removeEventListener('pointermove', aoMover, true)
      window.removeEventListener('pointerdown', aoApertar, true)
      window.removeEventListener('pointerup', engolir, true)
      window.removeEventListener('click', engolir, true)
      window.removeEventListener('keydown', aoTeclar, true)
    }
  }, [pegado, grid, hostBridgeRef])

  const aplicar = (carta: Carta, sinal: 1 | -1) =>
    useMapStore.getState().aplicarDanoDoCanhao(carta.atingidos.filter((a) => !a.semBarra).map((a) => ({ id: a.id, dano: a.dano * sinal })))
  const casca = document.querySelector<HTMLElement>('.lb-editor__canvas')
  return (
    <>
      <PalcoDoCanhao seletorDoMapa={SELETOR_DO_MAPA} tiros={tiros} grid={grid} miraRef={miraRef} />
      {casca !== null &&
        (pegado !== null || cartas.length > 0) &&
        createPortal(
          <div className="lb-canhao-topo">
            {pegado !== null && (
              <div className="lb-canhao-barra" role="status">
                <strong className="lb-canhao-barra__nome">{nome}</strong>
                <span className="lb-canhao-barra__guia">{forma === 'jato' ? R.GUIA_DO_JATO : R.GUIA_DA_MIRA}</span>
                <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => useCanhaoStore.getState().largar()}>
                  {R.LARGAR} <kbd className="lb-canhao-ficha__tecla">{R.TECLA_LARGAR}</kbd>
                </button>
              </div>
            )}
            {cartas.map((carta) => (
              <CartaDoTiro
                key={carta.id}
                carta={carta}
                onAplicar={() => {
                  aplicar(carta, 1)
                  useCanhaoStore.getState().marcarCarta(carta.id, 'aplicado')
                }}
                onNaoVale={() => useCanhaoStore.getState().marcarCarta(carta.id, 'nao-vale')}
                onDesfazer={() => {
                  aplicar(carta, -1)
                  useCanhaoStore.getState().fecharCarta(carta.id)
                }}
                onFechar={() => useCanhaoStore.getState().fecharCarta(carta.id)}
              />
            ))}
          </div>,
          casca,
        )}
    </>
  )
}
