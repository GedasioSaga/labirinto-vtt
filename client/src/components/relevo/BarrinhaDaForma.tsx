import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ToqueNoReact, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { caixaDaForma } from '../../regras/relevo/aMao/contorno'
import { giroEmVolta } from '../../regras/relevo/aMao/editar'
import { alturasDoAndar } from '../../regras/relevo/noMapa'
import { estaTrancada, vulcaoDaParte } from '../../regras/relevo/partesDoVulcao'
import { idsEscolhidos, useFerramentaDoRelevo, type NaMao } from '../../stores/ferramentaDoRelevo'
import { apagarEscolhidas, copiarEscolhidas, girarEscolhida, levaAte, moverEscolhidas, trancarEscolhidas } from '../../stores/formaEscolhida'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { noMundo, useCamera, useCanvasDoMapa } from '../sobreOMapa'
import { DESTRANCAR_O_VULCAO } from './MexerNaForma'
import './barrinha.css'

/**
 * A BARRINHA DA FORMA ESCOLHIDA (31/12/2026), ao lado dela no mapa: Mover e Girar se pegam e se arrastam no próprio botão; Copiar, Trancar e Apagar
 * são um clique; Mais escolhas leva ao cartão do painel. Vale com o Relevo e com a Selecionar na mão. É tela por cima do mapa: não entra na
 * imagem exportada nem no que a jogadora recebe.
 */

/** Longe o bastante da forma para não cobrir os cantos dela nem a bolinha do giro. */
const LONGE_PX = 48
const BEIRA_PX = 8
const PASSO_DO_GIRO = Math.PI / 12
const SETAS: Readonly<Record<string, Ponto>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
/** O cartão da forma no painel (`FichaDoRelevo.tsx`). */
export const ID_DO_CARTAO_DA_FORMA = 'lb-relevo-cartao'

export function BarrinhaDaForma() {
  const tem = useFerramentaDoRelevo((s) => s.escolhido !== null)
  const naMao = useMapStore((s) => s.activeTool === 'relevo' || s.activeTool === 'select')
  return tem && naMao ? <Barrinha /> : null
}

const juntas = (caixas: readonly Caixa[]): Caixa => caixas.reduce((a, b): Caixa => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])])

function Barrinha() {
  const alvo = useCanvasDoMapa()
  const camera = useCamera(alvo)
  const barra = useRef<HTMLDivElement>(null)
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 })
  /** O mapa que os painéis, o nome da cena e a barra de baixo deixam à vista, em px do mapa. */
  const [vista, setVista] = useState({ x: 0, y: 0, largura: 0, altura: 0 })
  const andar = useMapStore((s) => alturasDoAndar(s.map, s.pisoAtivo))
  const escolhido = useFerramentaDoRelevo((s) => s.escolhido)
  const junto = useFerramentaDoRelevo((s) => s.junto)
  const arrastando = useFerramentaDoRelevo((s) => s.naMao !== null || s.puxando !== null)
  /** Quanto ela já andou no arrasto do próprio botão, em quadrados. `null` = parada, ou girando. */
  const [andou, setAndou] = useState<Ponto | null>(null)
  const [daqui, setDaqui] = useState(false)
  const ids = idsEscolhidos({ escolhido, junto })
  const formas = (andar?.formas ?? []).filter((f) => ids.includes(f.id))
  const varias = formas.length > 1
  useLayoutEffect(() => {
    const dela = barra.current
    const area = dela?.parentElement ?? null
    if (dela === null || area === null) return undefined
    const medir = (): void => {
      setTamanho({ largura: dela.offsetWidth, altura: dela.offsetHeight })
      setVista({ x: area.offsetLeft, y: area.offsetTop, largura: area.clientWidth, altura: area.clientHeight })
    }
    medir()
    if (typeof ResizeObserver === 'undefined') return undefined
    // O painel que abre ou se recolhe muda o que sobra do mapa.
    const vigia = new ResizeObserver(medir)
    vigia.observe(area)
    vigia.observe(dela)
    return () => vigia.disconnect()
  }, [camera !== null, formas.length === 0])
  if (alvo === null || alvo.parentElement === null || camera === null || andar === undefined || formas.length === 0) return null

  const { grade } = andar
  const [x0, y0, x1, y1] = juntas(formas.map(caixaDaForma))
  const meio: Ponto = [(x0 + x1) / 2, (y0 + y1) / 2]
  const trancada = formas.some((f) => estaTrancada(andar, f.id))
  const peloVulcao = formas.some((f) => vulcaoDaParte(andar, f.id)?.trancada === true)
  const [dx, dy] = andou ?? [0, 0]
  const naTela = ([x, y]: Ponto): Ponto => [camera.x + (x + dx) * grade * camera.escala - vista.x, camera.y + (y + dy) * grade * camera.escala - vista.y]
  const { largura: largo, altura: alto } = vista
  const [cx, emCima] = naTela([meio[0], y0])
  const embaixo = naTela([meio[0], y1])[1]
  const cabe = (v: number, lado: number, dela: number): number => (lado === 0 ? v : Math.max(BEIRA_PX, Math.min(v, lado - dela - BEIRA_PX)))
  // Em cima dela; sem lugar, embaixo; e quando a forma cobre a tela inteira, na beira de cima.
  const y = emCima - LONGE_PX - tamanho.altura >= BEIRA_PX || alto === 0 ? emCima - LONGE_PX - tamanho.altura : embaixo + LONGE_PX
  const lugar = { x: cabe(cx - tamanho.largura / 2, largo, tamanho.largura), y: cabe(y, alto, tamanho.altura) }

  const emQuadrados = (evento: { readonly clientX: number; readonly clientY: number }): Ponto | null => {
    const p = noMundo(alvo, evento)
    return p === null ? null : [p.x / grade, p.y / grade]
  }
  const comum = { onde: emQuadrados, parado: trancada, aoPegar: setDaqui }
  return createPortal(
    <div className="lb-forma" data-some={(arrastando && !daqui) || undefined}>
      <div ref={barra} className="lb-forma__barra" role="toolbar" aria-label={varias ? `${formas.length} formas escolhidas` : 'Forma escolhida'} style={{ transform: `translate(${lugar.x}px, ${lugar.y}px)` }}>
        <Puxador
          {...comum}
          nome="Mover"
          dica="Pegue e arraste. As setas andam um quadrado."
          traco="M12 3v18M3 12h18M12 3 9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"
          levar={(de, ate) => {
            const passo: Ponto = [ate[0] - de[0], ate[1] - de[1]]
            setAndou(passo)
            return { naMao: { tipo: 'leva', leva: levaAte(...passo) }, gravar: () => moverEscolhidas(...passo) }
          }}
          largar={() => setAndou(null)}
          pelaSeta={([sx, sy]) => moverEscolhidas(sx, sy)}
        />
        {!varias && (
          <Puxador
            {...comum}
            nome="Girar"
            dica="Pegue e arraste em volta da forma. Com Shift, de 15 em 15 graus."
            traco="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M17.5 2.5v4.3h-4.3"
            levar={(de, ate, igual) => {
              const livre = Math.atan2(ate[1] - meio[1], ate[0] - meio[0]) - Math.atan2(de[1] - meio[1], de[0] - meio[0])
              const angulo = igual ? Math.round(livre / PASSO_DO_GIRO) * PASSO_DO_GIRO : livre
              return { naMao: { tipo: 'leva', leva: giroEmVolta(meio, angulo) }, gravar: () => girarEscolhida(angulo) }
            }}
            pelaSeta={([sx, sy]) => girarEscolhida((sx + sy) * PASSO_DO_GIRO)}
          />
        )}
        <Botao nome="Copiar" dica="Ctrl+D" traco="M9 9h11v11H9zM5 15H4V4h11v1" aoClicar={copiarEscolhidas} />
        <Botao nome={peloVulcao ? DESTRANCAR_O_VULCAO : trancada ? 'Destrancar' : 'Trancar'} dica={trancada ? 'Volta a deixar mexer' : 'Nada muda esta forma até destrancar'} traco={trancada ? 'M5 10.5h14v10H5zM8 10.5V7.5a4 4 0 0 1 8 0v3' : 'M5 10.5h14v10H5zM8 10.5V7.5a4 4 0 0 1 7.6-1.7'} ligado={trancada} aoClicar={() => trancarEscolhidas(!trancada)} />
        <Botao nome="Apagar" dica="Delete" traco="M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" aoClicar={apagarEscolhidas} />
        {!varias && <Botao nome="Mais escolhas" dica="Abre o cartão desta forma no painel" traco="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" aoClicar={irParaOCartao} />}
      </div>
    </div>,
    alvo.parentElement,
  )
}

/** Abre o painel no cartão da forma. Com a Selecionar na mão, a ferramenta passa a ser o Relevo: é lá que estão os pontos e as escolhas. */
function irParaOCartao(): void {
  useMapStore.getState().setActiveTool('relevo')
  useLivroDoMestreStore.getState().abrirPagina('ficha')
  // A página abre no quadro seguinte: só então o cartão existe.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const cartao = document.getElementById(ID_DO_CARTAO_DA_FORMA)
    cartao?.scrollIntoView({ block: 'start' })
    cartao?.focus({ preventScroll: true })
  }))
}

const Desenho = ({ traco }: { readonly traco: string }): ReactNode => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={traco} />
  </svg>
)

function Botao({ nome, dica, traco, ligado, aoClicar }: { readonly nome: string; readonly dica: string; readonly traco: string; readonly ligado?: boolean; readonly aoClicar: () => void }) {
  return (
    <button type="button" className="lb-forma__botao" title={dica} aria-pressed={ligado} onClick={aoClicar}>
      <Desenho traco={traco} />
      {nome}
    </button>
  )
}

interface Levada {
  readonly naMao: NaMao
  readonly gravar: () => void
}

/** O botão que se pega e se arrasta. O mapa só muda ao soltar; Esc no meio devolve a forma. */
function Puxador({ nome, dica, traco, onde, parado, aoPegar, levar, largar, pelaSeta }: {
  readonly nome: string
  readonly dica: string
  readonly traco: string
  readonly onde: (evento: { readonly clientX: number; readonly clientY: number }) => Ponto | null
  /** Trancada: o botão continua ali e diz por quê. */
  readonly parado: boolean
  readonly aoPegar: (pegou: boolean) => void
  readonly levar: (de: Ponto, ate: Ponto, igual: boolean) => Levada
  readonly largar?: () => void
  readonly pelaSeta: (seta: Ponto) => void
}) {
  const arrasto = useRef<{ readonly dedo: number; readonly de: Ponto; ultima: Levada | null } | null>(null)
  const acabar = (): void => {
    arrasto.current = null
    useFerramentaDoRelevo.getState().setNaMao(null)
    largar?.()
    aoPegar(false)
  }
  const apertar = (evento: ToqueNoReact<HTMLButtonElement>): void => {
    if (evento.button !== 0 || arrasto.current !== null || parado) return
    const de = onde(evento)
    if (de === null) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    arrasto.current = { dedo: evento.pointerId, de, ultima: null }
    aoPegar(true)
  }
  const mover = (evento: ToqueNoReact<HTMLButtonElement>): void => {
    const { current: a } = arrasto
    const ate = a === null || a.dedo !== evento.pointerId ? null : onde(evento)
    if (a === null || ate === null) return
    a.ultima = levar(a.de, ate, evento.shiftKey)
    useFerramentaDoRelevo.getState().setNaMao(a.ultima.naMao)
  }
  const soltar = (evento: ToqueNoReact<HTMLButtonElement>): void => {
    const { current: a } = arrasto
    if (a === null || a.dedo !== evento.pointerId) return
    acabar()
    a.ultima?.gravar()
  }
  const teclar = (evento: KeyboardEvent<HTMLButtonElement>): void => {
    if (evento.key === 'Escape' && arrasto.current !== null) {
      evento.stopPropagation()
      acabar()
      return
    }
    const seta = SETAS[evento.key]
    if (seta === undefined || arrasto.current !== null) return
    // A seta no mapa anda com a ficha escolhida: aqui ela é do botão.
    evento.preventDefault()
    evento.stopPropagation()
    pelaSeta(seta)
  }
  return (
    <button type="button" className="lb-forma__botao lb-forma__botao--puxa" aria-disabled={parado || undefined} title={parado ? 'Trancada: destranque para mudar' : dica} onPointerDown={apertar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={acabar} onKeyDown={teclar}>
      <Desenho traco={traco} />
      {nome}
    </button>
  )
}
