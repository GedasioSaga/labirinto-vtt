/**
 * O CONSTRUTOR PRESO AO MAPA: ouve o mouse antes do mapa, desenha por cima no mesmo quadro e leva a barrinha e a recusa junto da câmera. Só o
 * botão esquerdo é dele: a roda, o botão do meio e o espaço continuam andando com a vista. Fora do React, para o arrasto não refazer tela.
 */
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { entre, type Caixa, type Ponto } from '../../regras/cidade/contas'
import { useConstrutorStore, type SelecaoDoConstrutor } from '../../stores/construtor/construtorStore'
import type { Olhar } from '../../regras/construtor/olhar'
import { olharDeAgora } from '../../stores/construtor/gestosDaTela'
import { useMaoDoConstrutor } from '../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../stores/mapStore'
import { caixaDaEscolha, desenharPorCima, type VistaDoMapa } from './desenhoPorCima'
import { MaoNoMapa, type PontoDoMouse } from './maoNoMapa'
import { teclar } from './tecladoDoConstrutor'

/** O que o alto da tela ocupa, em pixels: o nome da cena, os botões do mapa e o placar da cidade. */
const ALTO_DA_TELA = 118
/** A barrinha fica embaixo do escolhido; quando não cabe, em cima das alças. */
const [EMBAIXO, EM_CIMA] = [16, 62]
const BORDA = 8

export interface PecasPorCima {
  readonly tela: HTMLCanvasElement
  readonly barrinha: HTMLElement
  readonly recusa: HTMLElement
}

export function ligarAoMapa(alvo: HTMLElement, caixa: HTMLElement, { tela, barrinha, recusa }: PecasPorCima): () => void {
  const ctx = tela.getContext('2d')
  if (ctx === null) return () => undefined
  let vista: VistaDoMapa = { x: 0, y: 0, escala: 1, dpr: 1 }
  /** O pedaço de mapa à vista entre os livros, em pixels. */
  let livre: Caixa = [0, 0, 1, 1]
  let quadro = 0
  let dedo: number | null = null
  let comEspaco = false
  /** Só passando por cima: a conta do que está embaixo corre uma vez por quadro, e não por pixel. */
  let passando: PontoDoMouse | null = null
  const mao = new MaoNoMapa({
    px: () => 1 / vista.escala,
    livre: () => [(livre[0] - vista.x) / vista.escala, (livre[1] - vista.y) / vista.escala, (livre[2] - vista.x) / vista.escala, (livre[3] - vista.y) / vista.escala],
  })

  function lerAVista(): void {
    const camera = cameraDoCanvas(alvo)
    const { map } = useMapStore.getState()
    if (camera !== null) vista = { x: camera.x, y: camera.y, escala: camera.escala * (map.cidade?.grade ?? map.grid), dpr: window.devicePixelRatio }
  }
  function medir(): void {
    const { left, top, width, height } = alvo.getBoundingClientRect()
    const base = document.querySelector('.lb-editor__base')
    const pe = document.querySelector('.lb-ctr-pe')
    const [w, h] = [Math.round(width * window.devicePixelRatio), Math.round(height * window.devicePixelRatio)]
    if (tela.width !== w) tela.width = w
    if (tela.height !== h) tela.height = h
    if (base === null) livre = [0, 0, width, height]
    else {
      const { paddingLeft, paddingRight } = getComputedStyle(base)
      const lados = base.getBoundingClientRect()
      livre = [lados.left + parseFloat(paddingLeft) - left, ALTO_DA_TELA, lados.right - parseFloat(paddingRight) - left, (pe?.getBoundingClientRect().top ?? top + height) - top]
    }
    agendar()
  }

  // -------------------------------------------------------------- o desenho

  function desenhar(): void {
    cancelAnimationFrame(quadro)
    quadro = 0
    lerAVista()
    if (passando !== null && mao.acao?.tipo !== 'caixa') mao.move([passando])
    passando = null
    const olhar = olharDeAgora()
    if (ctx !== null) desenharPorCima(ctx, vista, olhar, mao)
    caixa.style.setProperty('--lb-ctr-cursor', mao.cursor())
    caixa.dataset.construtor = mao.acao === null ? 'livre' : 'ocupado'
    prenderABarrinha(olhar)
    prenderARecusa()
  }
  function agendar(): void {
    if (quadro === 0) quadro = requestAnimationFrame(desenhar)
  }

  let caixaPronta: { readonly olhar: Olhar; readonly selecao: SelecaoDoConstrutor; readonly caixa: Caixa | null } | null = null
  function caixaDoEscolhido(olhar: Olhar): Caixa | null {
    const { selecao } = useConstrutorStore.getState()
    if (caixaPronta?.olhar !== olhar || caixaPronta.selecao !== selecao) caixaPronta = { olhar, selecao, caixa: caixaDaEscolha(olhar) }
    return caixaPronta.caixa
  }
  const medidas = new Map<Element, Ponto>()
  function prenderABarrinha(olhar: Olhar | null): void {
    const c = olhar === null ? null : caixaDoEscolhido(olhar)
    const [x0, y0, x1, y1] = c === null ? [0, 0, 0, 0] : [vista.x + c[0] * vista.escala, vista.y + c[1] * vista.escala, vista.x + c[2] * vista.escala, vista.y + c[3] * vista.escala]
    const fora = c === null || x1 < livre[0] || x0 > livre[2] || y1 < livre[1] || y0 > livre[3]
    barrinha.toggleAttribute('data-fora', fora)
    if (fora) return
    const [w, h] = medidas.get(barrinha) ?? [0, 0]
    const x = entre((Math.max(x0, livre[0]) + Math.min(x1, livre[2])) / 2 - w / 2, livre[0] + BORDA, Math.max(livre[0] + BORDA, livre[2] - w - BORDA))
    // A alça de girar da casa e da planta fica na frente delas: a barrinha desce até deixá-la livre.
    const alca = mao.alcas().find((a) => a.tipo === 'girar' && a.presa)
    const pe = alca === undefined ? y1 : Math.max(y1, vista.y + alca.y * vista.escala)
    const cabeEmbaixo = pe + EMBAIXO + h < livre[3] - BORDA
    const y = cabeEmbaixo ? pe + EMBAIXO : y0 - EM_CIMA - h > livre[1] ? y0 - EM_CIMA - h : livre[3] - h - BORDA
    barrinha.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }
  function prenderARecusa(): void {
    const { clicou } = useMaoDoConstrutor.getState()
    const [w, h] = medidas.get(recusa) ?? [0, 0]
    const [x, y] = clicou === null ? [(livre[0] + livre[2]) / 2, livre[1] + h + 24] : [vista.x + clicou[0] * vista.escala, vista.y + clicou[1] * vista.escala]
    const cabe = (v: number, de: number, ate: number): number => entre(v, de, Math.max(de, ate))
    recusa.style.transform = `translate(${Math.round(cabe(x - w / 2, livre[0] + BORDA, livre[2] - w - BORDA))}px, ${Math.round(cabe(y - h - 18, livre[1] + BORDA, livre[3] - h - BORDA))}px)`
  }

  // -------------------------------------------------------------- o mouse

  const ponto = (e: MouseEvent): PontoDoMouse => {
    const { left, top } = alvo.getBoundingClientRect()
    return { x: (e.clientX - left - vista.x) / vista.escala, y: (e.clientY - top - vista.y) / vista.escala, shift: e.shiftKey, alt: e.altKey }
  }
  function apertou(e: PointerEvent): void {
    if (e.target !== alvo || comEspaco || e.button === 1) return
    e.stopPropagation()
    if (e.button !== 0 || dedo !== null) return
    dedo = e.pointerId
    lerAVista()
    mao.desce(ponto(e))
    agendar()
  }
  function andou(e: PointerEvent): void {
    if (dedo === null) {
      if (e.buttons !== 0) return
      if (e.target === alvo) passando = ponto(e)
      else if (mao.onde === null) return
      else mao.saiu()
      agendar()
      return
    }
    if (e.pointerId !== dedo) return
    e.stopPropagation()
    const todos = e.getCoalescedEvents()
    mao.move((todos.length === 0 ? [e] : todos).map(ponto))
    agendar()
  }
  function soltou(e: PointerEvent): void {
    if (e.pointerId !== dedo) return
    dedo = null
    if (e.type === 'pointercancel') mao.largar()
    else mao.sobe(ponto(e))
    passando = ponto(e)
    agendar()
  }
  function clicouDuas(e: MouseEvent): void {
    if (e.target !== alvo) return
    e.stopPropagation()
    mao.duplo(ponto(e))
    agendar()
  }
  function direito(e: MouseEvent): void {
    if (e.target !== alvo) return
    e.preventDefault()
    e.stopPropagation()
    mao.direito(ponto(e))
    agendar()
  }
  function desceuATecla(e: KeyboardEvent): void {
    if (e.key === ' ') comEspaco = true
    if (!teclar(e, mao)) return
    e.preventDefault()
    e.stopImmediatePropagation()
    agendar()
  }
  const subiuATecla = (e: KeyboardEvent): void => {
    if (e.key === ' ') comEspaco = false
  }
  const perdeuOFoco = (): void => {
    comEspaco = false
  }

  const fim = new AbortController()
  const antes = { capture: true, signal: fim.signal }
  caixa.addEventListener('pointerdown', apertou, antes)
  caixa.addEventListener('dblclick', clicouDuas, antes)
  caixa.addEventListener('contextmenu', direito, antes)
  window.addEventListener('pointermove', andou, antes)
  window.addEventListener('pointerup', soltou, antes)
  window.addEventListener('pointercancel', soltou, antes)
  window.addEventListener('keydown', desceuATecla, antes)
  window.addEventListener('keyup', subiuATecla, antes)
  window.addEventListener('blur', perdeuOFoco, { signal: fim.signal })

  // A câmera muda no quadro do mapa: desenhar já, e não no próximo, é o que impede a alça de arrastar atrás dele.
  const daCamera = new MutationObserver(desenhar)
  daCamera.observe(alvo, { attributes: true, attributeFilter: ['data-camera'] })
  const doTamanho = new ResizeObserver((mudou) => {
    for (const { target } of mudou) if (target === barrinha || target === recusa) medidas.set(target, [target.clientWidth, target.clientHeight])
    medir()
  })
  for (const peca of [alvo, barrinha, recusa, document.querySelector('.lb-editor__base'), document.querySelector('.lb-ctr-pe')]) if (peca !== null) doTamanho.observe(peca)
  const naGaveta = (): void => {
    if (mao.acao === null && mao.onde !== null) passando = mao.onde
    agendar()
  }
  const soltar = [
    useConstrutorStore.subscribe(naGaveta),
    useMaoDoConstrutor.subscribe((agora, antesDela) => {
      if (agora.gaveta !== antesDela.gaveta || agora.pedido !== antesDela.pedido) mao.largar()
      naGaveta()
    }),
    useMapStore.subscribe((agora, antesDele) => {
      if (agora.map.id !== antesDele.map.id) useConstrutorStore.getState().escolher([])
      if (agora.map !== antesDele.map) naGaveta()
    }),
  ]
  medir()
  return () => {
    fim.abort()
    daCamera.disconnect()
    doTamanho.disconnect()
    cancelAnimationFrame(quadro)
    for (const parar of soltar) parar()
    // Ao pegar a Cidade de novo, o primeiro clique é o bairro outra vez: o escolhido de antes não fica esperando.
    // Com a Cidade ainda na mão isto é só a tela se refazendo: largar aqui perdia a peça que a Seta mandou abrir.
    if (useMapStore.getState().activeTool !== 'construtor') useConstrutorStore.getState().escolher([])
    delete caixa.dataset.construtor
    caixa.style.removeProperty('--lb-ctr-cursor')
  }
}
