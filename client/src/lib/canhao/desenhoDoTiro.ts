/**
 * O DESENHO DO TIRO DE CANHÃO (ideia 18), em canvas 2D por cima do mapa, igual no mestre e na jogadora. Aqui mora a ordem
 * de um tiro inteiro e o aviso do canhão inimigo; o fogo, a bala e a queda são de `estouroDoTiro.ts`, e a mira, de
 * `miraDoCanhao.ts` e `alcanceDoCanhao.ts`. Puro sobre o contexto: quem chama é `components/canhao/quadroDoPalco.ts`,
 * que dá a câmera (a mesma `data-camera` do canvas do mapa) e o relógio.
 */
import { atrasoDaBala, MODELO_DO_CANHAO, type FichaNoChao, type FormaDoTiro, type Ponto } from '../../regras/canhao'
import type { CanhaoDoObjeto, ModeloDoCanhao } from '../../types/mapa/objetos'
import { desenharAnelDaQueda, desenharBala, desenharJorro, desenharNoChao, desenharPedacos, desenharRastro, type Ajuste, type Voo } from './estouroDoTiro'
import { MARFIM, naTela, type Camera } from './tintaDoCanhao'

export type { Camera } from './tintaDoCanhao'
export type { MiraNaTela } from './miraDoCanhao'

/** O clarão da queda, em s: só depois dele a fumaça abre em cima da ficha. */
const CLARAO_DA_QUEDA_S = 0.25
/** A fumaça passa da área isto, e abre em cima da ficha neste tempo, até esta força. */
const FUMACA_ABRE_CASAS = 1.5
const CLAREIRA_ABRE_S = 0.25
const CLAREIRA_FORCA = 0.9
/** O que fica no chão depois da queda: a marca queimada ou o fogo do jato. */
const MARCA_NO_CHAO_S = 5
const FOGO_DO_JATO_S = 6
/** O jorro do jato sai do cano por isto, em s: o tamanho do som dele. */
const JORRO_S = 1.35
/** A bala que cai fora da vista: no arco, a parte do voo em que ela ainda sobe à vista. */
const SOBE_A_VISTA = 0.5
/** O vermelho do aviso do canhão inimigo, em "r, g, b" (`efeitos.js:165`), e o raio mínimo do círculo, em casas. */
const VERMELHO_DO_AVISO = '240, 100, 88'
const AVISO_MINIMO_CASAS = 1

/** O tiro que o palco desenha: o do mestre (tudo) ou o que chegou à jogadora (só o que ela vê). */
export interface TiroNaTela {
  readonly id: string
  readonly modelo: ModeloDoCanhao
  readonly forma: FormaDoTiro
  readonly voo: number
  readonly area: number
  readonly quedas: readonly Ponto[]
  /** Até onde a tela acompanha cada bala que cai fora da vista (`TiroDeCanhaoNoFio.saidas`). */
  readonly saidas?: readonly Ponto[]
  readonly origem?: Ponto
  /** A ponta do cano no desenho, quando não é a `origem` (na vista 3/4 o cano sobe): dali saem o clarão e a bala. */
  readonly boca?: Ponto
  /** O tiro do canhão inimigo, na tela da jogadora: o círculo de onde cai e a frase. */
  readonly aviso?: true
  readonly faixa?: ReadonlyArray<readonly [Ponto, Ponto]>
  readonly tremor?: { readonly px: number; readonly s: number }
  /** A força de cada efeito que o mestre mexeu (0 = desligado). O que falta vale 1. */
  readonly efeitos?: CanhaoDoObjeto['efeitos']
  /** `performance.now()` de quando a bala saiu (no mestre) ou chegou (na jogadora). */
  readonly inicio: number
}

/** Quanto dura o que fica no chão depois da queda (a marca; o jato queima 6 s), em s. */
export function duracaoDaQueda(forma: FormaDoTiro): number {
  return forma === 'jato' ? FOGO_DO_JATO_S : MARCA_NO_CHAO_S
}
/** O tiro inteiro, do disparo até a marca sumir, em s. */
export function duracaoDoTiro(t: Pick<TiroNaTela, 'forma' | 'voo' | 'quedas' | 'saidas'>): number {
  const balas = t.quedas.length + (t.saidas?.length ?? 0)
  return t.voo + atrasoDaBala(t.forma, Math.max(balas - 1, 0)) + duracaoDaQueda(t.forma)
}

/** Quanto a bala leva da boca ao fim do que se vê: na velocidade dela ou, no arco e no jato, a primeira parte do voo. */
function duracaoDaSaida(tiro: TiroNaTela, origem: Ponto, ate: Ponto, grid: number): number {
  const { velocidade } = MODELO_DO_CANHAO[tiro.modelo]
  const s = velocidade > 0 ? Math.hypot(ate.x - origem.x, ate.y - origem.y) / grid / velocidade : tiro.voo * SOBE_A_VISTA
  return Math.max(Math.min(s, tiro.voo), 0.1)
}

/** Quanto do aviso o mestre deixou neste tiro. */
const forcaDoAviso = (tiro: TiroNaTela): number => tiro.efeitos?.aviso ?? 1

/** A faixa do aviso: os pedaços do caminho que a tela pode ver, com a linha que corre até a queda. */
function desenharFaixa(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, grid: number, t: number): void {
  if (tiro.faixa === undefined || t > tiro.voo + 0.3) return
  const largura = Math.max(tiro.area, 0.5) * 1.6 * grid * cam.escala
  const corre = Math.min(t / Math.max(tiro.voo, 0.1), 1)
  c.save()
  c.globalAlpha = forcaDoAviso(tiro)
  c.lineCap = 'round'
  for (const [a, b] of tiro.faixa) {
    const pa = naTela(cam, a)
    const pb = naTela(cam, b)
    c.strokeStyle = 'rgba(240, 100, 88, 0.2)'
    c.lineWidth = largura
    c.beginPath()
    c.moveTo(pa.x, pa.y)
    c.lineTo(pb.x, pb.y)
    c.stroke()
    c.strokeStyle = 'rgba(240, 100, 88, 0.95)'
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(pa.x, pa.y)
    c.lineTo(pa.x + (pb.x - pa.x) * corre, pa.y + (pb.y - pa.y) * corre)
    c.stroke()
  }
  c.restore()
}

/** O raio do círculo do aviso, em px: a área do tiro, com piso de 1 casa (`regras.js:244` usa 0,6; pequeno demais longe). */
const raioDoAviso = (tiro: TiroNaTela, k: number) => Math.max(14, Math.max(tiro.area, AVISO_MINIMO_CASAS) * k)

/**
 * A área da queda na tela da jogadora (`efeitos.js:163-180`): o círculo vermelho no chão desde o primeiro quadro, com os
 * cantos de alvo, e o vermelho de dentro que enche do meio até a borda na hora da queda. Só com `aviso` (o canhão
 * inimigo, reto ou em arco) e só nas quedas que vieram: a queda fora da luz dela não viaja (`net/canhaoNoHost.ts`).
 */
function desenharAreaDaQueda(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, grid: number, t: number): void {
  if (tiro.aviso !== true) return
  const r = raioDoAviso(tiro, grid * cam.escala)
  c.save()
  c.globalAlpha = forcaDoAviso(tiro)
  tiro.quedas.forEach((q, i) => {
    const voo = tiro.voo + atrasoDaBala(tiro.forma, i)
    if (t >= voo) return
    const { x, y } = naTela(cam, q)
    const enche = Math.min(Math.max(t / Math.max(voo, 0.1), 0), 1)
    c.fillStyle = `rgba(${VERMELHO_DO_AVISO}, 0.2)`
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
    if (enche > 0) {
      c.fillStyle = `rgba(${VERMELHO_DO_AVISO}, 0.42)`
      c.beginPath()
      c.arc(x, y, r * enche, 0, Math.PI * 2)
      c.fill()
    }
    c.lineWidth = 2.5
    c.strokeStyle = 'rgba(12, 12, 14, 0.6)'
    c.beginPath()
    c.arc(x, y, r - 3.75, 0, Math.PI * 2)
    c.stroke()
    c.strokeStyle = `rgba(${VERMELHO_DO_AVISO}, 1)`
    c.beginPath()
    c.arc(x, y, r - 1.25, 0, Math.PI * 2)
    c.stroke()
    // Os cantos de alvo: quatro setas nas diagonais, apontando para fora (o lado de correr).
    if (r <= 18) return
    c.strokeStyle = `rgba(${VERMELHO_DO_AVISO}, 0.95)`
    c.lineWidth = 2.4
    c.lineJoin = 'round'
    for (let j = 0; j < 4; j++) {
      const a = Math.PI / 4 + (j * Math.PI) / 2
      const d = r * 0.66
      const em = (ao: number, lado: number) => [x + Math.cos(a) * ao - Math.sin(a) * lado, y + Math.sin(a) * ao + Math.cos(a) * lado] as const
      c.beginPath()
      c.moveTo(...em(d - 5, -6))
      c.lineTo(...em(d + 2, 0))
      c.lineTo(...em(d - 5, 6))
      c.stroke()
    }
  })
  c.restore()
}

/**
 * A frase da jogadora presa em cima do círculo da queda (embaixo, se em cima não cabe), da primeira imagem até a bala
 * cair. Sem queda na luz dela, vai na ponta da faixa mais perto da queda.
 */
function desenharAvisoDeCorrer(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, grid: number, t: number, aviso: string | undefined): void {
  if (aviso === undefined || tiro.aviso !== true || t >= tiro.voo) return
  const k = grid * cam.escala
  const q = tiro.quedas[0]
  if (q !== undefined) {
    const p = naTela(cam, q)
    const r = raioDoAviso(tiro, k)
    placaDoAviso(c, aviso, p.x, p.y - r - 4, p.y + r + 4, forcaDoAviso(tiro))
    return
  }
  if (tiro.faixa === undefined || tiro.faixa.length === 0) return
  const fim = naTela(cam, tiro.faixa[tiro.faixa.length - 1][1])
  const meia = Math.max(tiro.area, 0.5) * 0.8 * k
  placaDoAviso(c, aviso, fim.x, fim.y - meia - 4, fim.y + meia + 4, forcaDoAviso(tiro))
}

/** A placa vermelha do aviso (`tela.js:257`), com o bico apontando para o círculo: em cima de `cima` ou embaixo de `baixo`. */
function placaDoAviso(c: CanvasRenderingContext2D, texto: string, x: number, cima: number, baixo: number, forca: number): void {
  const altura = 28
  const bico = 7
  c.save()
  c.globalAlpha = forca
  c.font = '600 13.5px system-ui, sans-serif'
  const largura = c.measureText(texto).width + 28
  const embaixo = cima - bico - altura < 4
  const topo = embaixo ? baixo + bico : cima - bico - altura
  const ponta = embaixo ? baixo : cima
  const base = embaixo ? topo : topo + altura
  c.fillStyle = 'rgba(150, 38, 34, 0.96)'
  c.strokeStyle = `rgba(${VERMELHO_DO_AVISO}, 0.9)`
  c.lineWidth = 1.2
  c.beginPath()
  c.roundRect(x - largura / 2, topo, largura, altura, 14)
  c.moveTo(x - bico, base)
  c.lineTo(x, ponta)
  c.lineTo(x + bico, base)
  c.closePath()
  c.fill()
  c.stroke()
  c.fillStyle = MARFIM
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(texto, x, topo + altura / 2 + 0.5)
  c.restore()
}

/**
 * O palco fica por cima do mapa: passado o clarão, a cratera e a fumaça são apagadas em cima de cada ficha, com a beira
 * macia. Quem levou o tiro continua à vista.
 */
function abrirEmVoltaDasFichas(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, fichas: readonly FichaNoChao[], grid: number, t: number): void {
  const perto = (Math.max(tiro.area, 1) * 1.2 + FUMACA_ABRE_CASAS) * grid
  const caidas = tiro.quedas.flatMap((q, i) => {
    const s = t - atrasoDaBala(tiro.forma, i) - tiro.voo
    return s > CLARAO_DA_QUEDA_S && s < duracaoDaQueda(tiro.forma) ? [{ q, forca: Math.min((s - CLARAO_DA_QUEDA_S) / CLAREIRA_ABRE_S, 1) * CLAREIRA_FORCA }] : []
  })
  if (caidas.length === 0) return
  c.save()
  c.globalCompositeOperation = 'destination-out'
  for (const f of fichas) {
    const meia = ((f.size ?? 1) * grid) / 2
    const forca = Math.max(0, ...caidas.map(({ q, forca }) => (Math.hypot(f.x - q.x, f.y - q.y) <= perto + meia ? forca : 0)))
    if (forca === 0) continue
    const p = naTela(cam, f)
    const r = meia * cam.escala * 1.25
    const furo = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
    furo.addColorStop(0, `rgba(0, 0, 0, ${forca})`)
    furo.addColorStop(0.75, `rgba(0, 0, 0, ${forca})`)
    furo.addColorStop(1, 'rgba(0, 0, 0, 0)')
    c.fillStyle = furo
    c.beginPath()
    c.arc(p.x, p.y, r, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}

/**
 * Um tiro inteiro no instante `t` (s desde o disparo), menos o clarão, que o palco acende por último. Devolve quantas quedas
 * já aconteceram. `aviso` é a frase que a jogadora lê presa no círculo da queda do canhão inimigo (só sai com
 * `tiro.aviso`, até a queda). A fumaça e a marca abrem em cima das `fichas`.
 */
export function desenharTiro(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, grid: number, t: number, aviso?: string, fichas: readonly FichaNoChao[] = [], ajuste: Ajuste = {}): number {
  desenharFaixa(c, cam, tiro, grid, t)
  desenharAreaDaQueda(c, cam, tiro, grid, t)
  const { origem, forma } = tiro
  const dura = duracaoDaQueda(forma)
  const caidas = tiro.quedas.flatMap((q, i) => {
    const s = t - atrasoDaBala(forma, i) - tiro.voo
    return s >= 0 ? [{ q, i, s }] : []
  })
  for (const { q, i, s } of caidas) if (s < dura) desenharNoChao(c, cam, tiro, q, i, s, dura, grid, ajuste)
  for (const { q, s } of caidas) desenharAnelDaQueda(c, cam, tiro, q, s, grid, ajuste)
  const balas: { readonly voo: Voo; readonly t: number }[] = tiro.quedas.map((ate, i) => ({ voo: { ate, s: tiro.voo, some: false }, t: t - atrasoDaBala(forma, i) }))
  if (origem !== undefined) tiro.saidas?.forEach((ate, i) => balas.push({ voo: { ate, s: duracaoDaSaida(tiro, origem, ate, grid), some: true }, t: t - atrasoDaBala(forma, tiro.quedas.length + i) }))
  for (const b of balas) desenharRastro(c, cam, tiro, b.voo, b.t, grid, ajuste)
  desenharPedacos(c, cam, tiro, grid, t, ajuste)
  if (caidas.length > 0) abrirEmVoltaDasFichas(c, cam, tiro, fichas, grid, t)
  // As balas no ar depois: a que passa por cima de uma ficha não some nela.
  for (const b of balas) {
    if (forma === 'jato') desenharJorro(c, cam, tiro, b.voo.ate, b.t, JORRO_S, grid, ajuste)
    else if (b.t >= 0 && b.t < b.voo.s) desenharBala(c, cam, tiro, b.voo, b.t / b.voo.s, grid, ajuste)
  }
  // A placa por último: a bala que passa não tapa a frase.
  desenharAvisoDeCorrer(c, cam, tiro, grid, t, aviso)
  return caidas.length
}
