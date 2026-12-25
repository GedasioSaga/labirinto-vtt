import type { FrascoNaTela } from '../../../regras/alquimia/bancadaLivre'
import { urlDoIcone } from '../icones'
import { limitar } from '../sim'
import { DESCANSO_DO_FRASCO } from './fundos'
import { alfa, claro, contexto, corDe, elipse, mix, radial, roda, TAU, type Pincel } from './pincel'

/**
 * O FRASCO NASCENDO (25/12/2026, docs/design/alquimia/DESENHO.md): na mesa Livre, o que cada planta tem de cor escorre para a silhueta
 * que ninguém conhecia, ela enche de baixo para cima e vira o frasco. O desenho é o mesmo ícone do caderno e da mochila; aqui só se
 * decide quanto dele já apareceu. Tudo sai do tempo `t`: o mesmo instante é sempre o mesmo quadro.
 */

export interface FrascoNascendo {
  frasco: FrascoNaTela
  ids: readonly string[]
  frascos: number
  t: number
  /** Prontas assim que o desenho do ícone abre; antes disso a cena mostra só a mesa. */
  formas: { apagada: HTMLCanvasElement; acesa: HTMLCanvasElement; miolo: HTMLCanvasElement } | null
}

/** Quando o frasco acaba de encher (e o nome aparece) e quando a última fumaça some, em segundos. */
export const TEMPOS_DO_NASCIMENTO = {
  novo: { enche: 0.42, pronto: 1.9, fim: 4.4 },
  sabido: { enche: 0, pronto: 0.75, fim: 2.6 },
  calmo: { enche: 0, pronto: 0.25, fim: 0.5 },
} as const

export const temposDe = (nova: boolean, calmo: boolean): { enche: number; pronto: number; fim: number } => TEMPOS_DO_NASCIMENTO[calmo ? 'calmo' : nova ? 'novo' : 'sabido']

/** Onde o frasco fica, em cima do descanso e à esquerda do que está escrito (`.alq-resultado` em `alquimia.css` reserva a coluna). */
const LUGAR = { ...DESCANSO_DO_FRASCO, lado: 272 }
const DEFINICAO = 2
const PARDO = '#241a12'
const FUMOS = 9
const FUMOS_DO_QUE_FALHOU = 15
const BOLHAS = 11
/** Quanto a borda do vidro ocupa, em pontos do desenho guardado. */
const BORDA_DO_VIDRO = 7
const FAGULHAS = 14

const suave = (de: number, ate: number, t: number): number => {
  const k = limitar((t - de) / (ate - de), 0, 1)
  return k * k * (3 - 2 * k)
}
const chega = (de: number, ate: number, t: number): number => 1 - (1 - limitar((t - de) / (ate - de), 0, 1)) ** 3
/** Um número entre 0 e 1 que é sempre o mesmo para o mesmo índice. */
const sorte = (i: number, qual: number): number => (((Math.sin(i * 127.1 + qual * 311.7) * 43758.5453) % 1) + 1) % 1

const folhaDoDesenho = (): HTMLCanvasElement => {
  const tela = document.createElement('canvas')
  tela.width = tela.height = LUGAR.lado * DEFINICAO
  return tela
}

/** O frasco sem a borda de vidro: é só ali que as cores correm. */
function mioloDe(acesa: HTMLCanvasElement): HTMLCanvasElement {
  const miolo = folhaDoDesenho(), c = contexto(miolo)
  // O vidro é meio transparente: pintado por cima de si mesmo, vale como cheio.
  for (let i = 0; i < 7; i += 1) c.drawImage(acesa, 0, 0)
  c.globalCompositeOperation = 'destination-in'
  for (let i = 0; i < 12; i += 1) c.drawImage(miolo, Math.cos((i / 12) * TAU) * BORDA_DO_VIDRO, Math.sin((i / 12) * TAU) * BORDA_DO_VIDRO)
  return miolo
}

export function nascer(frasco: FrascoNaTela, ids: readonly string[], frascos: number): FrascoNascendo {
  const nascendo: FrascoNascendo = { frasco, ids, frascos, t: 0, formas: null }
  const imagem = new Image()
  imagem.onload = () => {
    const acesa = folhaDoDesenho(), apagada = folhaDoDesenho()
    contexto(acesa).drawImage(imagem, 0, 0, acesa.width, acesa.height)
    const c = contexto(apagada)
    c.drawImage(acesa, 0, 0)
    c.globalCompositeOperation = 'source-in'
    c.fillStyle = PARDO
    c.fillRect(0, 0, apagada.width, apagada.height)
    nascendo.formas = { apagada, acesa, miolo: mioloDe(acesa) }
  }
  imagem.src = urlDoIcone(frasco.forma, frasco.cor)
  return nascendo
}

let panela: HTMLCanvasElement | null = null
let cores: HTMLCanvasElement | null = null

/** As faixas de cor de cada planta e as bolhas, soltas: quem chama as prende no miolo do frasco. */
function correrAsCores(c: Pincel, dasPlantas: readonly string[], daMistura: string, t: number, topo: number, junta: number): void {
  const l = LUGAR.lado
  c.setTransform(DEFINICAO, 0, 0, DEFINICAO, 0, 0)
  c.globalCompositeOperation = 'source-over'
  c.clearRect(0, 0, l, l)
  c.lineCap = 'round'
  c.lineWidth = 25
  for (let i = 0; i < 8; i += 1) {
    const y = l * (0.36 + 0.075 * i)
    c.strokeStyle = alfa(mix(dasPlantas[i % dasPlantas.length], daMistura, junta), 0.8 * (1 - junta))
    c.beginPath()
    for (let x = 20; x <= l - 20; x += 16) c.lineTo(x, y + Math.sin(x * 0.03 + t * (i % 2 === 0 ? 5 : -6) + i) * 16)
    c.stroke()
  }
  for (let i = 0; i < BOLHAS; i += 1) {
    const k = (t * (0.5 + sorte(i, 1) * 0.6) + sorte(i, 2)) % 1, y = l - (l - topo) * k
    c.fillStyle = alfa(claro(daMistura, 0.7), 0.7 * (1 - junta))
    roda(c, l * (0.26 + 0.48 * sorte(i, 3)) + Math.sin(t * 6 + i) * 4, y, 3 + sorte(i, 4) * 5)
    c.fill()
  }
}

/** A silhueta com o que já encheu: o ícone aceso embaixo do nível, com as cores das plantas ainda se juntando. */
function encher({ frasco, ids, t, formas }: FrascoNascendo, nivel: number, junta: number, calmo: boolean): HTMLCanvasElement | null {
  if (formas === null) return null
  panela ??= folhaDoDesenho()
  const c = contexto(panela), l = LUGAR.lado
  c.setTransform(DEFINICAO, 0, 0, DEFINICAO, 0, 0)
  c.globalCompositeOperation = 'source-over'
  c.clearRect(0, 0, l, l)
  c.globalAlpha = 0.86
  c.drawImage(formas.apagada, 0, 0, l, l)
  c.globalAlpha = calmo ? nivel : 1
  if (nivel > 0) {
    const topo = calmo ? 0 : l * (0.97 - nivel * 0.97)
    const onda = (x: number): number => topo + (1 - nivel) * 7 * Math.sin(x * 0.045 + t * 9) + (1 - nivel) * 4 * Math.sin(x * 0.09 - t * 13)
    const agua = (): void => {
      c.beginPath()
      c.moveTo(0, l)
      for (let x = 0; x <= l; x += 12) c.lineTo(x, onda(x))
      c.lineTo(l, l)
      c.closePath()
    }
    c.save()
    agua()
    c.clip()
    c.drawImage(formas.acesa, 0, 0, l, l)
    // As cores das plantas correm dentro dele e, ao encher, viram a cor da mistura.
    if (junta < 1 && !calmo) {
      cores ??= folhaDoDesenho()
      correrAsCores(contexto(cores), ids.map(corDe), frasco.cor, t, topo, junta)
      const d = contexto(cores)
      d.globalCompositeOperation = 'destination-in'
      d.drawImage(formas.miolo, 0, 0, l, l)
      c.drawImage(cores, 0, 0, l, l)
    }
    c.restore()
    if (nivel < 1 && !calmo) {
      c.globalCompositeOperation = 'source-atop'
      c.strokeStyle = alfa(claro(frasco.cor, 0.62), 0.9)
      c.lineWidth = 4
      c.beginPath()
      for (let x = 0; x <= l; x += 12) c.lineTo(x, onda(x))
      c.stroke()
    }
  }
  c.globalAlpha = 1
  return panela
}

/** Um fio de cor por ingrediente, do alto até a boca do frasco. */
function escorrer(c: Pincel, ids: readonly string[], t: number, ate: number): void {
  const boca = { x: LUGAR.x, y: LUGAR.y - LUGAR.lado * 0.3 }
  ids.forEach((id, i) => {
    const lado = ids.length === 1 ? 0 : (i / (ids.length - 1)) * 2 - 1
    const de = { x: boca.x + lado * 170, y: -30 }, meio = { x: boca.x + lado * 150, y: boca.y - 40 }
    const ponta = suave(0.04 * i, 0.42 + 0.04 * i, t), cauda = suave(ate - 0.45, ate - 0.05, t)
    if (ponta <= cauda) return
    const em = (k: number): readonly [number, number] => {
      const a = (1 - k) ** 2, b = 2 * (1 - k) * k, d = k * k
      return [a * de.x + b * meio.x + d * boca.x + Math.sin(k * 9 + t * 8 + i) * 5 * (1 - k), a * de.y + b * meio.y + d * boca.y]
    }
    c.lineCap = 'round'
    c.lineJoin = 'round'
    for (const [cor, largo] of [[corDe(id), 13], [claro(corDe(id), 0.45), 4.5]] as const) {
      c.strokeStyle = cor
      c.lineWidth = largo
      c.beginPath()
      for (let k = 0; k <= 1.001; k += 0.05) c.lineTo(...em(cauda + (ponta - cauda) * k))
      c.stroke()
    }
  })
}

let bafo: { cor: string; tela: HTMLCanvasElement } | null = null
/** Um sopro redondo e macio, desenhado uma vez por cor. */
function sopro(cor: string): HTMLCanvasElement {
  if (bafo?.cor === cor) return bafo.tela
  const tela = document.createElement('canvas')
  tela.width = tela.height = 128
  const c = contexto(tela)
  c.fillStyle = radial(c, 64, 64, 0, 64, alfa(cor, 0.9), alfa(cor, 0.5), alfa(cor, 0))
  c.fillRect(0, 0, 128, 128)
  bafo = { cor, tela }
  return tela
}

/** A fumaça que sai da boca: rala na cor da mistura ou, no que deu errado, grossa e suja. */
function fumegar(c: Pincel, { frasco }: FrascoNascendo, passou: number, dura: number): void {
  const ruim = frasco.tipo === 'ruim'
  const nuvem = sopro(ruim ? mix(frasco.cor, '#6b6458', 0.55) : claro(frasco.cor, 0.45))
  const quantos = ruim ? FUMOS_DO_QUE_FALHOU : FUMOS
  for (let i = 0; i < quantos; i += 1) {
    const nasce = (i / quantos) * dura * 0.5, vive = dura * 0.5, k = (passou - nasce) / vive
    if (k <= 0 || k >= 1) continue
    const r = (ruim ? 34 : 22) + k * (ruim ? 78 : 52)
    const x = LUGAR.x + (sorte(i, 5) - 0.5) * 26 + Math.sin(k * 3 + i * 2) * (14 + 26 * k), y = LUGAR.y - LUGAR.lado * 0.38 - k * (ruim ? 150 : 190)
    c.globalAlpha = (ruim ? 0.6 : 0.42) * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.08)) * (1 - k * 0.4)
    c.drawImage(nuvem, x - r, y - r, r * 2, r * 2)
  }
  c.globalAlpha = 1
}

/** A mesa com o frasco nascendo, por cima do fundo já pintado. */
export function cenaDoNascimento(c: Pincel, nascendo: FrascoNascendo, calmo: boolean): void {
  const { frasco, ids, frascos, t } = nascendo, { x, y, lado } = LUGAR
  const { enche, pronto, fim } = temposDe(frasco.nova === true, calmo), passou = t - pronto
  const ruim = frasco.tipo === 'ruim'
  if (passou > 0 && !ruim) {
    const brilho = calmo ? 0.3 : 0.3 + 0.4 * (1 - chega(0, 0.6, passou))
    c.fillStyle = radial(c, x, y + 10, 20, 300, alfa(claro(frasco.cor, 0.35), brilho), alfa(frasco.cor, brilho * 0.35), alfa(frasco.cor, 0))
    c.fillRect(0, 0, x + 300, 600)
  }
  const nivel = calmo ? limitar(t / pronto, 0, 1) : suave(enche, pronto, t)
  const cheio = encher(nascendo, nivel, suave(enche + (pronto - enche) * 0.35, pronto, t), calmo)
  if (cheio === null) return

  c.fillStyle = 'rgba(8,4,2,.4)'
  elipse(c, x + 9, y + lado * 0.16, lado * 0.33, lado * 0.32)
  c.fill()
  // O segundo da obra-prima sai de trás do primeiro.
  if (frascos > 1 && passou > 0) {
    const k = calmo ? 1 : chega(0.2, 0.55, passou), l = lado * 0.6
    c.globalAlpha = k
    c.drawImage(cheio, x + 30 + 44 * k - l * 0.2, y + lado * 0.46 - l, l, l)
    c.globalAlpha = 1
  }
  const pulo = calmo || passou <= 0 ? 0 : Math.sin(Math.PI * limitar(passou / 0.34, 0, 1)) * 0.06
  const treme = ruim && !calmo && passou > 0 ? Math.sin(passou * 58) * 7 * Math.max(0, 1 - passou / 0.45) : 0
  const l = lado * (1 + pulo)
  c.drawImage(cheio, x - l / 2 + treme, y + lado / 2 - l, l, l)
  if (calmo) return
  if (t < pronto && frasco.nova === true) escorrer(c, ids, t, pronto - 0.15)
  if (passou <= 0) return
  fumegar(c, nascendo, passou, fim - pronto)
  if (frasco.nova !== true || ruim) return
  // A primeira vez de todas: um anel e umas fagulhas, na cor do que saiu.
  const anel = chega(0, 0.55, passou)
  if (anel < 1) {
    c.strokeStyle = alfa(claro(frasco.cor, 0.6), 0.7 * (1 - anel))
    c.lineWidth = 9 * (1 - anel) + 1
    roda(c, x, y + 8, 110 + 130 * anel)
    c.stroke()
  }
  for (let i = 0; i < FAGULHAS; i += 1) {
    const vive = 0.7 + sorte(i, 6) * 0.6, k = passou / vive
    if (k >= 1) continue
    const rumo = (i / FAGULHAS) * TAU + sorte(i, 7), longe = 90 + (90 + 110 * sorte(i, 8)) * (1 - (1 - k) ** 3)
    c.fillStyle = alfa(i % 3 === 0 ? '#ffe9b8' : claro(frasco.cor, 0.5), 1 - k)
    roda(c, x + Math.cos(rumo) * longe, y + 8 + Math.sin(rumo) * longe + 60 * k * k, 3.6 * (1 - k * 0.6))
    c.fill()
  }
}
