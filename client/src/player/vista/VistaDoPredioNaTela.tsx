/**
 * A VISTA DO JOGADOR na tela dela (item 10), em DOM e canvas junto do mapa, sem tocar no Pixi (`montarCena.ts` não
 * cresce): lê a câmera que o mapa publica (`data-camera`, `lib/canhao/cameraDoMapa.ts`).
 * - Retrato do prédio: o botão abre a figura que o mestre montou só com os andares que ela conhece, na escala dele;
 *   a fumaça macia cobre todo o resto até o fim do quadro, e o "Você está aqui" fica ao lado do andar aceso, com as
 *   fichas dela (nada com "Sem número").
 * - Lado de fora: a paisagem desfocada e escura pela altura, POR BAIXO do mapa (o fundo do mapa fica transparente):
 *   aparece até a beira das salas, onde não há chão, e a névoa continua valendo por cima.
 * - Olhar para baixo: desenhado no Pixi, entre o chão e as fichas (`aberturasNaCena.ts`); aqui só a contagem.
 * Tudo já chega cortado (`net/vistaDoPredioNoHost.ts`); aqui só se desenha.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import './vistaDoPredio.css'
import type { ForaNoFio, PedacoNoFio, VistaDoPredioHostMessage } from '../../net/protocoloDaVista'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { paisagemPronta } from '../../lib/vista/arteDaVista'
import { letraECorDaFicha } from '../../lib/vista/coresDaVista'
import { PAISAGENS, type IdDaPaisagem, type Token } from '../../types/map'
import { MAPA_DA_JOGADORA } from './seletorDoMapa'

const PROCURA_DO_MAPA_MS = 400
const ehPaisagem = (v: string): v is IdDaPaisagem => PAISAGENS.some((p) => p === v)
/** Quanto a fumaça entra no andar aceso para a beira sumir macia (fração da figura). */
const BEIRA_DA_FUMACA = 0.06
/** Fresta menor que isto entre dois andares acesos não vira fumaça. */
const FRESTA_MINIMA = 0.005
/** A paisagem cobre o lado maior da tela com esta folga, para a paralaxe e o vento não mostrarem a beira dela. */
const FOLGA_DA_PAISAGEM = 1.4
/** O vento: o seno anda 1 radiano a cada este tanto de ms. */
const VENTO_MS = 2400
/** Quanto o vento leva a paisagem por ponto de `mexe`, em px. */
const VENTO_POR_MEXE = 0.4
/** A paralaxe: quanto a paisagem anda com o mapa (0 = parada, 1 = junto). */
const PARALAXE_DA_PAISAGEM = 0.35

/** Uma ficha dela ao lado do "Você está aqui": a letra e a cor. */
export interface FichaNoRetrato {
  letra: string
  cor: string
}

/** As fichas dela no mapa de agora, para o retrato (a letra do nome e a cor, como as fichas do andar de baixo). */
export function fichasNoRetrato(tokens: readonly Token[], minhas: readonly string[]): FichaNoRetrato[] {
  return tokens.filter((t) => minhas.includes(t.id)).map(letraECorDaFicha)
}

interface Props {
  vista: VistaDoPredioHostMessage | undefined
  /** As fichas dela, que vão ao lado do andar aceso no retrato. */
  fichas?: readonly FichaNoRetrato[]
  seletorDoMapa?: string
}

type Cam = { x: number; y: number; escala: number }

/** A paisagem já desfocada e escurecida, uma vez por efeito. */
function paisagemComEfeito(fora: ForaNoFio): HTMLCanvasElement | null {
  if (!ehPaisagem(fora.paisagem)) return null
  const base = paisagemPronta(fora.paisagem)
  if (base === null) return null
  const c = document.createElement('canvas')
  c.width = base.width
  c.height = base.height
  const ctx = c.getContext('2d')
  if (ctx === null) return null
  ctx.filter = `blur(${fora.desfoque}px)`
  ctx.drawImage(base, 0, 0)
  ctx.filter = 'none'
  ctx.fillStyle = `rgb(6 8 14 / ${fora.escuro / 100})`
  ctx.fillRect(0, 0, c.width, c.height)
  return c
}

/** O céu na tela inteira, por baixo do mapa: o chão das salas e a névoa o cobrem; sobra onde não há chão. */
function desenharFora(c: CanvasRenderingContext2D, cam: Cam, fora: ForaNoFio, img: HTMLCanvasElement, w: number, h: number, agora: number): void {
  // A paisagem fica parada como o chão lá embaixo: anda menos que o mapa (paralaxe) e mexe de leve com o vento.
  const tamanho = (fora.tamanho / 100) * Math.max(w, h) * FOLGA_DA_PAISAGEM
  const escalaDaImagem = tamanho / img.width
  const vento = fora.mexe > 0 ? Math.sin(agora / VENTO_MS) * fora.mexe * VENTO_POR_MEXE : 0
  const ox = w / 2 + (cam.x - w / 2) * PARALAXE_DA_PAISAGEM - tamanho / 2 + vento
  const oy = h / 2 + (cam.y - h / 2) * PARALAXE_DA_PAISAGEM - (img.height * escalaDaImagem) / 2
  c.drawImage(img, ox, oy, tamanho, img.height * escalaDaImagem)
}

/** O que não é andar aceso vira fumaça, até o fim do quadro: as faixas de cima a baixo. */
function faixasDeFumaca(acesos: readonly PedacoNoFio[]): [number, number][] {
  const ordem = [...acesos].sort((a, b) => a.d0 - b.d0)
  const faixas: [number, number][] = []
  let y = 0
  for (const a of ordem) {
    if (a.d0 - y > FRESTA_MINIMA) faixas.push([y, a.d0])
    y = Math.max(y, a.d1)
  }
  if (1 - y > FRESTA_MINIMA) faixas.push([y, 1])
  return faixas
}

/** A fumaça entra um pouco no andar aceso e some macia nessa beira; na beira do quadro, vai até o fim. */
function estiloDaFumaca([d0, d1]: [number, number]): CSSProperties {
  const topo = d0 > 0 ? Math.max(0, d0 - BEIRA_DA_FUMACA) : 0
  const pe = d1 < 1 ? Math.min(1, d1 + BEIRA_DA_FUMACA) : 1
  const alto = pe - topo
  const someEmCima = d0 > 0 ? ((2 * BEIRA_DA_FUMACA) / alto) * 100 : 0
  const someEmbaixo = d1 < 1 ? ((2 * BEIRA_DA_FUMACA) / alto) * 100 : 0
  const mascara = `linear-gradient(to bottom, transparent 0%, #000 ${someEmCima}%, #000 ${100 - someEmbaixo}%, transparent 100%)`
  return { top: `${topo * 100}%`, height: `${alto * 100}%`, maskImage: mascara, WebkitMaskImage: mascara }
}

function RetratoAberto({ retrato, fichas, aoFechar }: { retrato: NonNullable<VistaDoPredioHostMessage['retrato']>; fichas: readonly FichaNoRetrato[]; aoFechar: () => void }) {
  const fechar = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    fechar.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar])
  return (
    <div className="pp-retrato" role="dialog" aria-modal="true" aria-labelledby="pp-retrato-titulo">
      <div className="pp-retrato__quadro">
        <header className="pp-retrato__cabeca">
          <h2 id="pp-retrato-titulo" className="pp-retrato__titulo">Retrato do prédio</h2>
          <button ref={fechar} type="button" className="pp-retrato__fechar" onClick={aoFechar}>
            Fechar
          </button>
        </header>
        <div className="pp-retrato__palco">
          <div className="pp-retrato__figura">
            <img src={retrato.imagem} alt="O prédio, com os andares que você conhece" draggable={false} />
            {faixasDeFumaca(retrato.andares).map((f) => (
              <div key={f[0]} className="pp-retrato__fumaca" style={estiloDaFumaca(f)} aria-hidden="true" />
            ))}
          </div>
          {/* Fora da figura (que corta o que passa): o rótulo do andar sobre a beira dela e o "Você está aqui" ao lado. */}
          <ol className="pp-retrato__nomes" aria-label="Andares que você conhece">
            {retrato.andares.map((a, i) => (
              <li key={i} className={a.aqui === true ? 'pp-retrato__nome pp-retrato__nome--aqui' : 'pp-retrato__nome'} style={{ top: `${((a.d0 + a.d1) / 2) * 100}%` }}>
                {a.nome === '' ? null : <span className="pp-retrato__rotulo">{a.nome}</span>}
                {a.aqui === true ? (
                  <span className="pp-retrato__aqui">
                    {fichas.length === 0 ? null : (
                      <span className="pp-retrato__bolas" aria-hidden="true">
                        {fichas.map((f, j) => (
                          <span key={j} className="pp-retrato__bola" style={{ background: f.cor }}>{f.letra}</span>
                        ))}
                      </span>
                    )}
                    Você está aqui
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}

const SEM_FICHAS: readonly FichaNoRetrato[] = []

export function VistaDoPredioNaTela({ vista, fichas = SEM_FICHAS, seletorDoMapa = MAPA_DA_JOGADORA }: Props) {
  const [alvo, setAlvo] = useState<HTMLCanvasElement | null>(null)
  const [aberto, setAberto] = useState(false)
  const palcoRef = useRef<HTMLCanvasElement>(null)
  const fora = vista?.fora
  const baixo = vista?.baixo
  const retrato = vista?.retrato
  const fecharRetrato = useCallback(() => setAberto(false), [])

  useEffect(() => {
    let quadro = 0
    const achar = () => {
      const el = document.querySelector<HTMLCanvasElement>(seletorDoMapa)
      if (el !== null && el.isConnected) setAlvo((antes) => (antes === el ? antes : el))
      quadro = window.setTimeout(achar, PROCURA_DO_MAPA_MS)
    }
    achar()
    return () => window.clearTimeout(quadro)
  }, [seletorDoMapa])

  useEffect(() => {
    const palco = palcoRef.current
    if (alvo === null || palco === null) return
    // A prova lê a contagem no canvas: as aberturas desenhadas no Pixi e as fichas de baixo que chegaram.
    palco.dataset.aberturas = String((baixo ?? []).length)
    palco.dataset.fichasDeBaixo = String((baixo ?? []).reduce((n, b) => n + (b.fichas?.length ?? 0), 0))
    palco.dataset.fora = fora?.paisagem ?? ''
    const c = palco.getContext('2d')
    if (c === null) return
    c.clearRect(0, 0, palco.width, palco.height)
    const img = fora === undefined ? null : paisagemComEfeito(fora)
    if (fora === undefined || img === null) return
    let quadro = 0
    let ultima = ''
    const desenhar = () => {
      quadro = requestAnimationFrame(desenhar)
      const cam = cameraDoCanvas(alvo)
      if (cam === null) return
      const w = alvo.clientWidth
      const h = alvo.clientHeight
      const agora = performance.now()
      // Só redesenha quando a câmera ou o tamanho mudam (o vento, a 10 quadros por segundo).
      const chave = `${alvo.dataset.camera} ${w} ${h} ${fora.mexe > 0 ? Math.floor(agora / 100) : 0}`
      if (chave === ultima) return
      ultima = chave
      const dpr = window.devicePixelRatio || 1
      if (palco.width !== Math.round(w * dpr) || palco.height !== Math.round(h * dpr)) {
        palco.width = Math.round(w * dpr)
        palco.height = Math.round(h * dpr)
      }
      palco.style.left = `${alvo.offsetLeft}px`
      palco.style.top = `${alvo.offsetTop}px`
      palco.style.width = `${w}px`
      palco.style.height = `${h}px`
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      c.clearRect(0, 0, w, h)
      desenharFora(c, cam, fora, img, w, h, agora)
    }
    desenhar()
    return () => cancelAnimationFrame(quadro)
  }, [alvo, fora, baixo])

  useEffect(() => {
    if (retrato === undefined) setAberto(false)
  }, [retrato])

  // O canvas mora no mesmo pai do canvas do mapa (o invólucro fixo dele), com `z-index: -1`: fica POR BAIXO do mapa,
  // que tem o fundo transparente com o lado de fora ligado (`fundoTransparente`, `main.tsx`).
  const temDesenho = fora !== undefined || (baixo ?? []).length > 0
  return (
    <>
      {temDesenho && alvo !== null && alvo.parentElement !== null ? createPortal(<canvas ref={palcoRef} className="pp-vista-predio" aria-hidden="true" />, alvo.parentElement) : null}
      {retrato !== undefined ? (
        <button type="button" className="pp-vista-predio__botao" onClick={() => setAberto(true)} aria-haspopup="dialog">
          Retrato do prédio
        </button>
      ) : null}
      {/* O retrato é modal: vai para o <body>, senão o z-index dele fica preso no invólucro do mapa e o painel dela
          cobre a figura. */}
      {aberto && retrato !== undefined ? createPortal(<RetratoAberto retrato={retrato} fichas={fichas} aoFechar={fecharRetrato} />, document.body) : null}
    </>
  )
}
