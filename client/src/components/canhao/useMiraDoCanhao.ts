import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import type { MiraNaTela } from '../../lib/canhao/desenhoDoTiro'
import { FIRMOU } from '../../lib/canhao/miraDoCanhao'
import { andarAMao, chegouEm, maoNova, pontoDaMao, type MaoNoCanhao } from '../../lib/canhao/pesoDoCanhao'
import { FIRMEZA_DEPOIS_DO_TIRO, FOLEGO_DO_CANHAO_S, mirar, paradaDaBala, type CanhaoResolvido, type Ponto, type TrechoDoTiro } from '../../regras/canhao'
import { leituraDaMira } from './rotulosDoCanhao'
import { tocarNaMao } from './useSonsDoCanhao'

/**
 * A MIRA DO CANHÃO PEGO, uma só para o mestre (`doApp/canhaoNoEditor.tsx`) e a jogadora
 * (`player/vista/CanhaoDaJogadora.tsx`): entra girando e segue o mouse com o peso do canhão (`lib/canhao/pesoDoCanhao.ts`);
 * parada, ela firma e espalha menos. O clique no mapa marca o lugar, e o tiro sai quando a peça chega nele; as setas movem a
 * mira (Shift anda mais), Espaço ou Enter atira de onde ela está e Esc larga. No toque, o dedo só leva a mira, e quem atira
 * é o botão da barra. Com a bala no ar ou recarregando, a mira continua à vista, apagada. Enquanto a vista abre, a mira segue o
 * lugar do mouse na tela, e o clique vale para o que está embaixo dele naquela hora; se ali o canhão não alcança, o clique
 * espera o mapa parar e vale para o que ficou embaixo dele. O que o tiro faz é de quem usa (`aoAtirar`).
 */

/** A mira acende de novo isto depois da última queda: a explosão assenta sem o anel aceso por cima. */
const MIRA_VOLTA_DEPOIS_DA_QUEDA_MS = 500
/** O lugar marcado espera a peça chegar até isto; passou, ela atira de onde está. */
const MARCA_ESPERA_MS = 2500
/** O mapa parado há isto já assentou: o clique dado com a vista abrindo vale agora. */
const VISTA_ASSENTA_MS = 90
/** Um quadro atrasado (aba escondida, máquina presa) anda no máximo isto, para a mira não pular. */
const PASSO_MAXIMO_S = 0.1
/** Cada toque na seta leva a mira isto, em casas; com Shift, mais. */
const PASSO_DA_SETA_CASAS = 0.5
const PASSO_DA_SETA_COM_SHIFT_CASAS = 2
/** O leitor de tela ouve a distância depois que as setas param. */
const LEITURA_DEPOIS_MS = 350
/** O dente da roda soa a cada tanto que a mira anda, e nunca mais junto que isto. */
const DENTE_CASAS = 0.5
const DENTE_MINIMO_MS = 70
/** A mira fecha (um estalo e o anel claro) e só volta a fechar depois de abrir um pouco. */
const ABRIU = 0.9
const SETAS: Readonly<Record<string, Ponto>> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } }

export interface PecaNaMao {
  readonly canhao: CanhaoResolvido
  readonly origem: Ponto
  /** A ponta do cano no desenho (`bocaNoDesenho`): a linha da mira e a bala saem dela. */
  readonly boca: Ponto
  readonly frente: number
  /** As paredes que ESTA tela conhece (`regras/paradaDoTiro.ts`): a mira mostra a bala parando nelas. */
  readonly paredes: readonly TrechoDoTiro[]
}

export interface TiroPedido extends PecaNaMao {
  readonly ponto: Ponto
  readonly casas: number
  readonly firmeza: number
}

/** A contagem da recarga só aparece se faltar isto ou mais: o fôlego curto entre dois tiros não pisca um número. */
const CONTAGEM_MINIMA_MS = 600

export interface OpcoesDaMira {
  /** O id da peça na mão; `null` = nenhuma. */
  readonly peca: string | null
  readonly seletorDoMapa: string
  readonly grid: number
  /** `performance.now()` de quando pegou (a volta de entrada da mira). */
  readonly pegadoEm: number
  /** Lida a cada quadro; `null` = o canhão sumiu, e a mira larga. */
  readonly lerPeca: (id: string) => PecaNaMao | null
  /** O tiro saiu: em s, quando a última bala cai. `null` = é um pedido, e quem responde é o `quedaEm`. */
  readonly aoAtirar: (tiro: TiroPedido) => { readonly ultimaQueda: number } | null
  readonly aoLargar: () => void
  /** Antes disto (`performance.now()`) o canhão não atira: a recarga é da peça, e quem pega depois espera o que falta. */
  readonly prontoEm: number
  /** Na jogadora, quando a última bala do tiro que o mestre aceitou cai. */
  readonly quedaEm?: number
}

/** Um lugar da tela, em px da janela. */
interface NaTela {
  readonly clientX: number
  readonly clientY: number
}

function pontoNoMapa(e: NaTela, seletorDoMapa: string): Ponto | null {
  const alvo = document.elementFromPoint(e.clientX, e.clientY)
  if (!(alvo instanceof HTMLCanvasElement) || !alvo.matches(seletorDoMapa)) return null
  const cam = cameraDoCanvas(alvo)
  if (cam === null) return null
  const caixa = alvo.getBoundingClientRect()
  return { x: (e.clientX - caixa.left - cam.x) / cam.escala, y: (e.clientY - caixa.top - cam.y) / cam.escala }
}

/** O que a mira guarda entre um quadro e outro. `pedido` é onde o mouse está; `mao`, para onde a peça já olha. */
interface EstadoDaMira {
  pedido: Ponto | null
  /** Onde o mouse está na tela; `null` = quem leva a mira são as setas ou o dedo. */
  mouse: NaTela | null
  /** O clique dado com a vista abrindo, à espera de ela parar. */
  clique: NaTela | null
  /** A câmera do último quadro e quando ela mudou. */
  camera: string
  cameraMexeuEm: number
  mao: MaoNoCanhao | null
  /** O lugar do clique, à espera da peça. */
  marcado: Ponto | null
  marcadoEm: number
  ultimo: number
  /** Quando a mira fechou; `null` = aberta. */
  fechouEm: number | null
  /** Trava desta tela: o fôlego do tiro, ou o pedido que ainda não teve resposta. */
  trava: number
  quedaEm: number
  /** O tiro no ar: a marca fica onde ela mirou até a última queda. */
  alvo: Ponto | null
  alvoAte: number
  /** Quando a espera de agora começou, para o arco da recarga. */
  esperaDesde: number
  quedaLida: number
}

/** O que a mira já tocou na mão de quem pegou. */
interface SomDaMira {
  assentou: boolean
  andou: number
  ultimoDente: number
  fechada: boolean
  esperando: boolean
}

const ehGrosso = (c: CanhaoResolvido): boolean => c.modelo === 'morteiro' || c.modelo === 'gigante'
const menosMovimento = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/** O canhão assenta ao pegar, a roda estala enquanto a mira anda, um clique diz que ela fechou e o "pronto", que já atira. */
function ouvirAMira(som: SomDaMira, canhao: CanhaoResolvido, andou: number, firmeza: number, agora: number, proximo: number): void {
  if (!som.assentou) tocarNaMao('assenta', canhao)
  som.assentou = true
  som.andou += andou
  if (som.andou >= DENTE_CASAS && agora - som.ultimoDente >= DENTE_MINIMO_MS) {
    som.andou = 0
    som.ultimoDente = agora
    if (!menosMovimento()) tocarNaMao(ehGrosso(canhao) ? 'denteGrosso' : 'dente', canhao)
  }
  const fechada = firmeza >= (som.fechada ? ABRIU : FIRMOU)
  if (fechada && !som.fechada) tocarNaMao('fechou', canhao)
  som.fechada = fechada
  const esperando = agora < proximo
  if (som.esperando && !esperando) tocarNaMao('pronto', canhao)
  som.esperando = esperando
}

/** `falta`: os segundos inteiros até o canhão atirar de novo, contados depois que a bala cai (0 = pronto). */
export function useMiraDoCanhao(opcoes: OpcoesDaMira): { miraRef: MutableRefObject<MiraNaTela | null>; atirar: () => void; leitura: string; falta: number } {
  const { peca, grid, seletorDoMapa } = opcoes
  const miraRef = useRef<MiraNaTela | null>(null)
  const atirarRef = useRef<() => void>(() => undefined)
  const opcoesRef = useRef(opcoes)
  opcoesRef.current = opcoes
  const [leitura, setLeitura] = useState('')
  const [falta, setFalta] = useState(0)

  useEffect(() => {
    if (peca === null) {
      miraRef.current = null
      return undefined
    }
    const estado: EstadoDaMira = { pedido: null, mouse: null, clique: null, camera: '', cameraMexeuEm: 0, mao: null, marcado: null, marcadoEm: 0, ultimo: performance.now(), fechouEm: null, trava: 0, quedaEm: 0, alvo: null, alvoAte: 0, esperaDesde: performance.now(), quedaLida: opcoesRef.current.quedaEm ?? 0 }
    const som: SomDaMira = { assentou: false, andou: 0, ultimoDente: 0, fechada: false, esperando: false }
    let quadro = 0
    let relogioDaLeitura = 0
    let contagem = 0
    const pronto = () => Math.max(estado.trava, opcoesRef.current.prontoEm)
    const contar = (agora: number) => {
      const resta = agora < estado.quedaEm ? 0 : pronto() - agora
      const s = contagem === 0 && resta < CONTAGEM_MINIMA_MS ? 0 : Math.max(0, Math.ceil(resta / 1000))
      if (s !== contagem) setFalta(s)
      contagem = s
    }

    const passo = () => {
      quadro = requestAnimationFrame(passo)
      const { lerPeca, aoLargar, pegadoEm, quedaEm } = opcoesRef.current
      const naMao = lerPeca(peca)
      if (naMao === null) {
        aoLargar()
        return
      }
      const { canhao, origem, boca, frente, paredes } = naMao
      const agora = performance.now()
      const dt = Math.min((agora - estado.ultimo) / 1000, PASSO_MAXIMO_S)
      estado.ultimo = agora
      if (quedaEm !== undefined && quedaEm !== estado.quedaLida) {
        // O mestre aceitou o tiro: a mira solta e se recolhe até a queda, como no canhão dele.
        estado.quedaLida = quedaEm
        estado.quedaEm = quedaEm
        estado.alvoAte = quedaEm
        if (estado.mao !== null) estado.mao.firmeza = FIRMEZA_DEPOIS_DO_TIRO
      }
      contar(agora)
      seguirAVista(agora)
      const meioDoAlcance = ((canhao.min + canhao.max) / 2) * grid
      const pedido = estado.marcado ?? estado.pedido ?? { x: origem.x + Math.cos(frente) * meioDoAlcance, y: origem.y + Math.sin(frente) * meioDoAlcance }
      const quer = mirar(canhao, origem, frente, pedido, grid)
      const mao = (estado.mao ??= maoNova(quer, origem, frente))
      const andou = andarAMao(mao, canhao, origem, frente, quer, dt, grid)
      const recolhida = agora < Math.max(estado.quedaEm + MIRA_VOLTA_DEPOIS_DA_QUEDA_MS, pronto())
      const firme = quer.recusa !== null || recolhida ? 0 : mao.firmeza
      ouvirAMira(som, canhao, andou, firme, agora, pronto())
      if (firme >= FIRMOU) estado.fechouEm ??= agora
      else if (firme < ABRIU) estado.fechouEm = null
      const m = mirar(canhao, origem, frente, pontoDaMao(mao, origem, frente, grid), grid)
      const entrada = Math.min(1, (agora - pegadoEm) / 1000 / canhao.entrada)
      const marcado = estado.marcado ?? (agora < estado.alvoAte ? estado.alvo : null)
      miraRef.current = {
        canhao, origem, boca, frente, paredes, ponto: m.ponto, casas: m.casas, cai: paradaDaBala(canhao, origem, m.ponto, paredes, grid),
        firmeza: mao.firmeza, recusa: quer.recusa, entrada, giro: mao.rolou, parada: menosMovimento(),
        ...(estado.pedido === null ? {} : { pedido }),
        ...(marcado === null ? {} : { marcado, marcadoCai: paradaDaBala(canhao, origem, marcado, paredes, grid) }),
        ...(recolhida ? { recolhida: recargaDe(agora) } : {}),
        ...(estado.fechouEm === null ? {} : { fechouHa: (agora - estado.fechouEm) / 1000 }),
      }
      soltarSeChegou(agora)
    }
    /** O mapa andou embaixo do mouse parado: a mira vai com ele. O clique que esperava a vista vale quando ela para. */
    const seguirAVista = (agora: number) => {
      const camera = document.querySelector<HTMLCanvasElement>(seletorDoMapa)?.dataset.camera ?? ''
      if (camera !== estado.camera) {
        const primeira = estado.camera === ''
        estado.camera = camera
        if (primeira) return
        estado.cameraMexeuEm = agora
        const p = estado.mouse === null ? null : pontoNoMapa(estado.mouse, seletorDoMapa)
        if (p !== null) estado.pedido = p
        return
      }
      if (estado.clique === null || agora - estado.cameraMexeuEm < VISTA_ASSENTA_MS) return
      const p = pontoNoMapa(estado.clique, seletorDoMapa)
      estado.clique = null
      if (p !== null) marcar(p)
    }
    /** Quanto da recarga já foi. O fôlego curto entre dois tiros não vira arco. */
    const recargaDe = (agora: number): { readonly u?: number } => {
      const desde = Math.max(estado.quedaEm, estado.esperaDesde)
      const total = pronto() - desde
      return agora < desde || total < CONTAGEM_MINIMA_MS ? {} : { u: Math.min((agora - desde) / total, 1) }
    }
    quadro = requestAnimationFrame(passo)

    const disparar = (mira: MiraNaTela, agora: number) => {
      const { canhao, origem, boca, frente, ponto, casas, firmeza } = mira
      const naMao = opcoesRef.current.lerPeca(peca)
      if (naMao === null) return
      estado.alvo = estado.marcado ?? ponto
      estado.marcado = null
      estado.esperaDesde = agora
      const solto = opcoesRef.current.aoAtirar({ canhao, origem, boca, frente, paredes: naMao.paredes, ponto, casas, firmeza })
      if (solto === null) {
        // O pedido foi ao mestre: dois cliques não viram dois pedidos.
        estado.trava = agora + FOLEGO_DO_CANHAO_S * 1000
        estado.alvoAte = estado.trava
        return
      }
      if (estado.mao !== null) estado.mao.firmeza = FIRMEZA_DEPOIS_DO_TIRO
      estado.trava = agora + Math.max(FOLEGO_DO_CANHAO_S, solto.ultimaQueda) * 1000
      estado.quedaEm = agora + solto.ultimaQueda * 1000
      estado.alvoAte = estado.quedaEm
    }
    /** O clique marcou um lugar: o tiro sai quando a peça chega nele. */
    const soltarSeChegou = (agora: number) => {
      const mira = miraRef.current
      const { marcado, mao } = estado
      if (mira === null || marcado === null || mao === null || mira.entrada < 1 || agora < pronto()) return
      if (chegouEm(mao, mira.canhao, mira.origem, mira.frente, marcado, grid) || agora - estado.marcadoEm > MARCA_ESPERA_MS) disparar(mira, agora)
    }
    const marcar = (p: Ponto) => {
      const mira = miraRef.current
      if (mira === null) return
      const agora = performance.now()
      if (agora < pronto() || mirar(mira.canhao, mira.origem, mira.frente, p, grid).recusa !== null) {
        tocarNaMao('recusa', mira.canhao)
        return
      }
      estado.marcado = p
      estado.marcadoEm = agora
      tocarNaMao('gatilho', mira.canhao)
      soltarSeChegou(agora)
    }
    const atirar = () => {
      const mira = miraRef.current
      const agora = performance.now()
      if (mira === null || mira.entrada < 1) return
      if (mira.recusa !== null || agora < pronto()) {
        tocarNaMao('recusa', mira.canhao)
        return
      }
      disparar(mira, agora)
    }
    atirarRef.current = atirar

    const pontoDe = (e: { clientX: number; clientY: number }) => pontoNoMapa(e, seletorDoMapa)
    const aoMover = (e: PointerEvent) => {
      const p = pontoDe(e)
      if (p === null) return
      estado.pedido = p
      estado.mouse = e.pointerType === 'touch' ? null : { clientX: e.clientX, clientY: e.clientY }
    }
    const aoApertar = (e: PointerEvent) => {
      const p = e.button === 0 ? pontoDe(e) : null
      if (p === null) return
      e.preventDefault()
      e.stopImmediatePropagation()
      estado.pedido = p
      if (e.pointerType === 'touch') return
      const mira = miraRef.current
      const abrindo = performance.now() - estado.cameraMexeuEm < VISTA_ASSENTA_MS
      const espera = abrindo && mira !== null && mirar(mira.canhao, mira.origem, mira.frente, p, grid).recusa !== null
      estado.clique = espera ? { clientX: e.clientX, clientY: e.clientY } : null
      if (!espera) marcar(p)
    }
    const engolir = (e: Event) => {
      if (e instanceof MouseEvent && e.button === 0 && pontoDe(e) !== null) e.stopImmediatePropagation()
    }
    const aoTeclar = (e: KeyboardEvent) => {
      // No campo de texto toda tecla é do texto: o Esc do chat fecha o que o chat quiser, e o canhão segue na mão.
      const emCampo = e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]') !== null
      if (emCampo) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        opcoesRef.current.aoLargar()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const seta = SETAS[e.key]
      const mira = miraRef.current
      if (seta !== undefined) {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (mira === null) return
        estado.marcado = null
        estado.mouse = null
        estado.clique = null
        const casasAndadas = (e.shiftKey ? PASSO_DA_SETA_COM_SHIFT_CASAS : PASSO_DA_SETA_CASAS) * grid
        // Sai de onde a mira pode ir, não de um pedido fora do alcance: a seta de volta responde na hora.
        const de = mirar(mira.canhao, mira.origem, mira.frente, estado.pedido ?? mira.ponto, grid).ponto
        estado.pedido = { x: de.x + seta.x * casasAndadas, y: de.y + seta.y * casasAndadas }
        window.clearTimeout(relogioDaLeitura)
        relogioDaLeitura = window.setTimeout(() => {
          const lida = miraRef.current
          if (lida !== null) setLeitura(leituraDaMira(lida, grid))
        }, LEITURA_DEPOIS_MS)
      } else if ((e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLButtonElement)) {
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
      window.clearTimeout(relogioDaLeitura)
      miraRef.current = null
      atirarRef.current = () => undefined
      setLeitura('')
      setFalta(0)
      window.removeEventListener('pointermove', aoMover, true)
      window.removeEventListener('pointerdown', aoApertar, true)
      window.removeEventListener('pointerup', engolir, true)
      window.removeEventListener('click', engolir, true)
      window.removeEventListener('keydown', aoTeclar, true)
    }
  }, [peca, grid, seletorDoMapa])

  return { miraRef, atirar: () => atirarRef.current(), leitura, falta }
}
