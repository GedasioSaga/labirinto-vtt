/**
 * O DESENHO DO TIRO DE CANHÃO (ideia 18), em canvas 2D por cima do mapa, igual no mestre e na jogadora. Cores e formas
 * do protótipo aprovado (`docs/design/imersao/canhao/mira.js` e `efeitos.js`): latão para a mira, brasa para a recusa
 * e para o aviso do canhão inimigo, creme para o anel que fecha. Puro sobre o contexto: quem chama é
 * `components/canhao/PalcoDoCanhao.tsx`, que dá a câmera (a mesma `data-camera` do canvas do mapa) e o relógio.
 */
import { atrasoDaBala, espalhamento, MODELO_DO_CANHAO, type CanhaoResolvido, type FichaNoChao, type FormaDoTiro, type Ponto, type RecusaDaMira } from '../../regras/canhao'
import type { CanhaoDoObjeto, ModeloDoCanhao } from '../../types/mapa/objetos'
import { ALTURA_DA_PILULA, lugarDaPilula, type Caixa } from './lugarDaPilula'

const LATAO = '#f3ba66'
const BRASA = '#f0796c'
const CONTORNO = 'rgba(12, 12, 14, 0.72)'
/** As nuvens do protótipo (`efeitos.js:29`), em "r, g, b": a fumaça clara da pólvora, a escura e a poeira da queda. */
const FUMACA_CLARA = '206, 200, 190'
const FUMACA_ESCURA = '54, 48, 50'
const POEIRA = '186, 170, 140'
const FOGO = '255, 168, 70'
/** O tamanho do fogo da boca por especialidade (`efeitos.js:62`); o jato não tem clarão. */
const FOGO_DA_BOCA: Partial<Record<ModeloDoCanhao, number>> = { muralha: 1, morteiro: 0.9, orgao: 1.1, antiaereo: 0.45, gigante: 2.1 }
/** O clarão da boca e a nuvem do disparo, em s (no protótipo, de 3,00 a 3,90 s). */
const CLARAO_DA_BOCA_S = 0.16
const NUVEM_DA_BOCA_S = 0.9
/** O rastro da bala: quantas posições de antes e de quanto em quanto tempo, em s. */
const RASTRO = { passos: 5, s: 0.03 } as const
/** A fumaça da queda some até aqui, em s; a cratera fica inteira até `CRATERA_FICA_S` e apaga no resto da queda. */
const FUMACA_DA_QUEDA_S = 1.6
/** A fumaça passa da área isto, e abre em cima da ficha neste tempo, até esta força. */
const FUMACA_ABRE_CASAS = 1.5
const CLAREIRA_ABRE_S = 0.25
const CLAREIRA_FORCA = 0.9
const CRATERA_FICA_S = 1.8
/** O que fica no chão depois da queda: a fumaça (2,4 s) ou o fogo do jato (6 s). */
const FUMACA_NO_CHAO_S = 2.4
const FOGO_DO_JATO_S = 6
/** O clarão da queda e o anel que abre do tamanho da área, em s. */
const CLARAO_DA_QUEDA_S = 0.25
const ANEL_DA_QUEDA_S = 0.6
/** A altura do arco no meio do voo, em casas: sobe com a distância (`contas.js`). */
const alturaDoArco = (casas: number): number => 1.6 + 0.24 * casas
/** A bala que cai fora da vista: no arco, a parte do voo em que ela ainda sobe à vista; e a parte do caminho em que apaga. */
const SOBE_A_VISTA = 0.5
const APAGA_NO_FIM = 0.3
/** O creme da seta e do anel que fecha (`mira.js:178`). */
const MARFIM = '#fff1d2'
/** A firmeza em que a mira conta como fechada: a marca some e o anel claro acende. */
const FECHADA = 0.98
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
  /** A força do som, do aviso e da fumaça (0 = desligado). O que falta vale 1. */
  readonly efeitos?: CanhaoDoObjeto['efeitos']
  /** `performance.now()` de quando a bala saiu (no mestre) ou chegou (na jogadora). */
  readonly inicio: number
}

export interface Camera {
  readonly x: number
  readonly y: number
  readonly escala: number
}

/** A mira do canhão pego, como o mestre a vê agora. */
export interface MiraNaTela {
  readonly canhao: CanhaoResolvido
  readonly origem: Ponto
  /** De onde a linha da mira sai no desenho (`TiroNaTela.boca`). */
  readonly boca: Ponto
  readonly frente: number
  /** Onde ela mira. É o que vai no tiro. */
  readonly ponto: Ponto
  readonly casas: number
  /** Onde a bala vai parar: antes da parede que esta tela conhece. Sem parede no caminho, o MESMO objeto `ponto`. */
  readonly cai: Ponto
  readonly firmeza: number
  readonly recusa: RecusaDaMira | null
  /** 0 a 1: a volta de entrada da mira depois de pegar. */
  readonly entrada: number
  /** Onde a marca do anel está agora, em radianos: roda enquanto a mira fecha e rola quando ela anda (`contas.js:145`). */
  readonly giro: number
  /** Movimento reduzido: a mira já entra no lugar e nada gira; o anel que fecha continua, porque ele é a informação. */
  readonly parada?: boolean
}

/** Quanto dura o que fica no chão depois da queda (fumaça; o jato queima 6 s), em s. */
export function duracaoDaQueda(forma: FormaDoTiro): number {
  return forma === 'jato' ? FOGO_DO_JATO_S : FUMACA_NO_CHAO_S
}
/** O tiro inteiro, do disparo ao fim da fumaça, em s. */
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

/** Quanto do aviso e da fumaça o mestre deixou neste tiro. */
const forcaDoAviso = (tiro: TiroNaTela): number => tiro.efeitos?.aviso ?? 1
const forcaDaFumaca = (tiro: TiroNaTela): number => tiro.efeitos?.fumaca ?? 1

const naTela = (cam: Camera, p: Ponto): Ponto => ({ x: cam.x + p.x * cam.escala, y: cam.y + p.y * cam.escala })
const suave = (u: number) => 1 - Math.pow(1 - Math.min(Math.max(u, 0), 1), 3)

/** Um número fixo por bala (a fumaça de cada queda é sempre a mesma, nos dois lados). */
function semente(i: number, k: number): number {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** O anel do alcance (a faixa morta perto do pé hachurada) e a linha até a mira: reta tracejada ou a parábola do arco. */
export function desenharAlcance(c: CanvasRenderingContext2D, cam: Camera, mira: MiraNaTela, grid: number): void {
  const o = naTela(cam, mira.origem)
  const k = grid * cam.escala
  const inteira = mira.canhao.abertura >= 360
  const meia = (mira.canhao.abertura * Math.PI) / 360
  const de = inteira ? 0 : mira.frente - meia
  const ate = inteira ? Math.PI * 2 : mira.frente + meia
  c.save()
  c.globalAlpha = Math.min(1, mira.entrada * 1.6)
  const fundo = c.createRadialGradient(o.x, o.y, mira.canhao.min * k, o.x, o.y, mira.canhao.max * k)
  fundo.addColorStop(0, 'rgba(243, 186, 102, 0.03)')
  fundo.addColorStop(1, 'rgba(243, 186, 102, 0.13)')
  c.beginPath()
  c.arc(o.x, o.y, mira.canhao.max * k, de, ate)
  c.arc(o.x, o.y, mira.canhao.min * k, ate, de, true)
  c.closePath()
  c.fillStyle = fundo
  c.fill()
  c.setLineDash([6, 5])
  c.lineWidth = 1.5
  c.strokeStyle = 'rgba(243, 186, 102, 0.55)'
  c.stroke()
  if (mira.canhao.min >= 2) {
    c.beginPath()
    c.arc(o.x, o.y, mira.canhao.min * k, de, ate)
    if (!inteira) c.lineTo(o.x, o.y)
    c.closePath()
    c.fillStyle = 'rgba(240, 121, 108, 0.1)'
    c.fill()
  }
  c.setLineDash([8, 7])
  c.lineWidth = 2
  c.strokeStyle = mira.recusa === null ? 'rgba(236, 234, 228, 0.7)' : BRASA
  const p = naTela(cam, mira.cai)
  const b = naTela(cam, mira.boca)
  c.beginPath()
  c.moveTo(b.x, b.y)
  if (mira.canhao.forma === 'arco') {
    const alto = alturaDoArco(mira.casas) * k * 0.8
    c.quadraticCurveTo((b.x + p.x) / 2, (b.y + p.y) / 2 - alto * 2, p.x, p.y)
  } else c.lineTo(p.x, p.y)
  c.stroke()
  c.restore()
}

/**
 * A mira: o anel do espalho (fecha quando ela firma), as garras que entram girando, a cruz no ponto e a seta que corre em
 * volta do anel enquanto ele fecha (`mira.js:169`). A recusa sai numa pílula, fora das `caixas` que estão por cima do mapa.
 */
export function desenharMira(c: CanvasRenderingContext2D, cam: Camera, mira: MiraNaTela, grid: number, agoraS: number, tela: Pick<Caixa, 'largura' | 'altura'>, caixas: readonly Caixa[]): void {
  const p = naTela(cam, mira.cai)
  const k = grid * cam.escala
  const u = mira.entrada
  const parada = mira.parada === true
  const giro = parada ? 0 : -2 * Math.PI * Math.pow(1 - u, 1.4) * Math.cos(u * Math.PI * 0.58)
  const escala = parada ? 1 : 1.75 - 0.75 * suave(u)
  const ateCair = Math.hypot(mira.cai.x - mira.origem.x, mira.cai.y - mira.origem.y) / grid
  const espalho = mira.canhao.forma === 'leque' ? Math.max(ateCair * Math.tan((espalhamento(mira.canhao, mira.casas, mira.firmeza) * Math.PI) / 360), 0.5) : espalhamento(mira.canhao, mira.casas, mira.firmeza)
  // O anel é o espalho (até onde a bala pode desviar), com meia área de piso: no morteiro, a 7-9 casas, fecha de ~2,6-2,9
  // casas a ~1 casa.
  // Somar a área ao espalho deixava o anel quase do mesmo tamanho aberto e fechado.
  const raio = Math.max(10, Math.max(espalho, mira.canhao.area * 0.5) * k) * escala
  const cor = mira.recusa === null ? LATAO : BRASA
  const garras = mira.canhao.modelo === 'gigante' ? 8 : mira.canhao.modelo === 'morteiro' ? 6 : mira.canhao.modelo === 'jato' ? 5 : mira.canhao.modelo === 'antiaereo' ? 3 : 4
  const girando = mira.canhao.modelo === 'antiaereo' && !parada ? agoraS * 0.7 : 0
  c.save()
  c.translate(p.x, p.y)
  c.rotate(giro + girando)
  for (const [largura, tinta] of [[5.4, CONTORNO], [3, cor]] as const) {
    c.lineWidth = largura
    c.strokeStyle = tinta
    c.beginPath()
    c.arc(0, 0, raio, 0, Math.PI * 2)
    c.stroke()
    for (let i = 0; i < garras; i++) {
      const a = (i / garras) * Math.PI * 2
      c.beginPath()
      c.moveTo(Math.cos(a) * (raio + 4), Math.sin(a) * (raio + 4))
      c.lineTo(Math.cos(a) * (raio + 12), Math.sin(a) * (raio + 12))
      c.stroke()
    }
    c.beginPath()
    c.moveTo(-6, 0)
    c.lineTo(6, 0)
    c.moveTo(0, -6)
    c.lineTo(0, 6)
    c.stroke()
  }
  c.restore()
  // A seta só corre com a mira aberta: chegando a fechar, apaga em 0,08 de firmeza e o anel claro toma o lugar.
  const marca = Math.min(1, Math.max(0, (FECHADA - mira.firmeza) / 0.08))
  if (marca > 0 && mira.recusa === null) seta(c, p.x, p.y, raio, parada ? 0 : giro + mira.giro, marca, cor)
  if (mira.firmeza >= FECHADA && mira.recusa === null) {
    c.save()
    c.strokeStyle = 'rgba(255, 241, 210, 0.85)'
    c.lineWidth = 1.5
    c.beginPath()
    c.arc(p.x, p.y, raio + 3, 0, Math.PI * 2)
    c.stroke()
    c.restore()
  }
  if (mira.recusa !== null) {
    const onde = lugarDaPilula(p, raio, larguraDaPilula(c, mira.recusa), tela, caixas)
    pilula(c, mira.recusa, onde.x, onde.y, BRASA)
  }
}

/** A seta do anel (`mira.js:169-180`): a ponta para o meio, em cima do anel, com o rastro que apaga para trás. */
function seta(c: CanvasRenderingContext2D, x: number, y: number, r: number, ang: number, alfa: number, cor: string): void {
  const rabo = 1.6
  const partes = 12
  c.save()
  c.translate(x, y)
  c.lineCap = 'butt'
  for (let i = 0; i < partes; i++) {
    const de = ang - rabo * (1 - i / partes)
    const ate = ang - rabo * (1 - (i + 1) / partes) + 0.01
    const f = (i + 1) / partes
    for (const [largura, tinta, forca] of [[5 + 4 * f, CONTORNO, 0.5], [1.5 + 3.5 * f, cor, 0.95]] as const) {
      c.globalAlpha = alfa * f * f * forca
      c.strokeStyle = tinta
      c.lineWidth = largura
      c.beginPath()
      c.arc(0, 0, r, de, ate)
      c.stroke()
    }
  }
  c.globalAlpha = alfa
  c.rotate(ang)
  c.translate(r, 0)
  c.beginPath()
  c.moveTo(-9, 0)
  c.lineTo(7, -7.5)
  c.lineTo(7, 7.5)
  c.closePath()
  c.lineJoin = 'round'
  c.strokeStyle = CONTORNO
  c.lineWidth = 3
  c.stroke()
  c.fillStyle = MARFIM
  c.fill()
  c.restore()
}

const LETRA_DA_PILULA = '600 12.5px system-ui, sans-serif'
function larguraDaPilula(c: CanvasRenderingContext2D, texto: string): number {
  c.save()
  c.font = LETRA_DA_PILULA
  const { width } = c.measureText(texto)
  c.restore()
  return width + 20
}

function pilula(c: CanvasRenderingContext2D, texto: string, x: number, y: number, cor: string): void {
  const w = larguraDaPilula(c, texto)
  c.save()
  c.font = LETRA_DA_PILULA
  c.fillStyle = 'rgba(19, 19, 23, 0.9)'
  c.beginPath()
  c.roundRect(x - w / 2, y - ALTURA_DA_PILULA / 2, w, ALTURA_DA_PILULA, ALTURA_DA_PILULA / 2)
  c.fill()
  c.fillStyle = cor
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(texto, x, y + 0.5)
  c.restore()
}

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

/** Uma nuvem macia (o miolo cheio, a beira some), para a fumaça não virar disco chapado. */
function bafo(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alfa: number): void {
  if (alfa <= 0.01 || r <= 0.5) return
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb}, ${alfa})`)
  g.addColorStop(0.55, `rgba(${rgb}, ${alfa * 0.6})`)
  g.addColorStop(1, `rgba(${rgb}, 0)`)
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}

/** O disparo na boca (`efeitos.js:60-71`): o clarão de fogo e a nuvem que sai para a frente, cresce e some. Só com a boca à vista. */
function desenharBoca(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, grid: number, t: number): void {
  const paraOnde = tiro.quedas[0] ?? tiro.saidas?.[0]
  if (tiro.origem === undefined || tiro.forma === 'jato' || t > NUVEM_DA_BOCA_S || paraOnde === undefined) return
  const k = grid * cam.escala
  const m = FOGO_DA_BOCA[tiro.modelo] ?? 1
  const o = naTela(cam, tiro.boca ?? tiro.origem)
  const alvo = naTela(cam, paraOnde)
  const ang = Math.atan2(alvo.y - o.y, alvo.x - o.x)
  const abre = tiro.modelo === 'orgao' ? 1.1 : 0.7
  const u = t / NUVEM_DA_BOCA_S
  c.save()
  for (let j = 0; j < 7; j++) {
    const a = ang + (semente(j, 31) - 0.5) * abre
    const d = (0.25 + 1.3 * semente(j, 33)) * k * m * suave(u)
    const r = (0.28 + 0.75 * u) * k * m * (0.7 + 0.4 * semente(j, 35))
    // Densa de 0,15 a 0,45 s: com 0,6 a nuvem clara sumia no chão bege.
    bafo(c, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, r, j % 3 === 2 ? FUMACA_ESCURA : FUMACA_CLARA, 0.86 * Math.pow(1 - u, 1.05) * forcaDaFumaca(tiro))
  }
  if (t < CLARAO_DA_BOCA_S) {
    const f = 1 - t / CLARAO_DA_BOCA_S
    c.globalCompositeOperation = 'lighter'
    const cx = o.x + Math.cos(ang) * 0.3 * k * m
    const cy = o.y + Math.sin(ang) * 0.3 * k * m
    const r = (0.75 + 0.35 * (1 - f)) * k * m
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `rgba(255, 244, 214, ${0.95 * f})`)
    g.addColorStop(0.35, `rgba(${FOGO}, ${0.8 * f})`)
    g.addColorStop(1, 'rgba(240, 96, 40, 0)')
    c.fillStyle = g
    c.beginPath()
    c.arc(cx, cy, r, 0, Math.PI * 2)
    c.fill()
    for (let j = 0; j < 4; j++) {
      const a = ang + (semente(j, 41) - 0.5) * abre * 0.7
      const d = (0.5 + 0.8 * semente(j, 43)) * k * m * (0.4 + 0.6 * (1 - f))
      bafo(c, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, 0.3 * k * m * (0.6 + 0.6 * f), FOGO, 0.7 * f)
    }
  }
  c.restore()
}

function bala(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#1b1a1c'
  c.strokeStyle = 'rgba(236, 234, 228, 0.35)'
  c.lineWidth = 1
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
  c.stroke()
}

interface BalaNaTela {
  readonly x: number
  readonly y: number
  /** O ponto do chão embaixo dela (onde vai a sombra). */
  readonly chao: Ponto
  readonly r: number
}

/** O que se vê de uma bala: até onde ela vai na tela, em quanto tempo e se ela some ali, ainda no ar (`saidas`). */
interface Voo {
  readonly ate: Ponto
  readonly s: number
  readonly some: boolean
}

/** Onde a bala está em `u` (0 a 1 do voo): na reta corre do cano à queda; no arco sobe e desce; sem a boca, só desce. */
function ondeEstaABala(cam: Camera, tiro: TiroNaTela, { ate: q, some }: Voo, u: number, grid: number): BalaNaTela | null {
  const k = grid * cam.escala
  const pq = naTela(cam, q)
  const raio = Math.max(3, (tiro.modelo === 'gigante' ? 0.32 : tiro.forma === 'leque' || tiro.forma === 'rajada' ? 0.1 : 0.2) * k)
  if (tiro.origem === undefined) {
    // Ela não vê o canhão: a bala aparece só na descida, já em cima da queda.
    if (tiro.forma !== 'arco' || u < 0.65) return null
    const desce = (1 - u) / 0.35
    return { x: pq.x, y: pq.y - desce * 2.2 * k, chao: pq, r: raio * (1 + desce * 0.5) }
  }
  if (u < 0) return null
  const po = naTela(cam, tiro.origem)
  const pb = naTela(cam, tiro.boca ?? tiro.origem)
  const chao = { x: po.x + (pq.x - po.x) * u, y: po.y + (pq.y - po.y) * u }
  const reto = { x: pb.x + (pq.x - pb.x) * u, y: pb.y + (pq.y - pb.y) * u }
  if (tiro.forma !== 'arco') return { ...reto, chao, r: raio }
  const casas = Math.hypot(q.x - tiro.origem.x, q.y - tiro.origem.y) / grid
  // A que some no caminho só sobe: a tela não sabe onde ela desce.
  const alto = alturaDoArco(casas) * k * (some ? u * (2 - u) : 4 * u * (1 - u))
  return { x: reto.x, y: reto.y - alto, chao, r: raio * (1 + (alto / k) * 0.12) }
}

/**
 * Uma bala em voo, com o rastro curto das últimas posições (cada uma mais apagada) e, no arco, a sombra no chão. A que cai
 * fora da vista apaga no fim do que se vê.
 */
function desenharVoo(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, voo: Voo, u: number, grid: number): void {
  c.save()
  if (voo.some) c.globalAlpha = Math.min(1, (1 - u) / APAGA_NO_FIM)
  desenharBalaNoAr(c, cam, tiro, voo, u, grid)
  c.restore()
}

function desenharBalaNoAr(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, voo: Voo, u: number, grid: number): void {
  const k = grid * cam.escala
  const pq = naTela(cam, voo.ate)
  if (tiro.forma === 'jato') {
    if (tiro.origem === undefined) return
    const po = naTela(cam, tiro.boca ?? tiro.origem)
    for (let i = 0; i < 14; i++) {
      const s = (i / 14) * u
      const x = po.x + (pq.x - po.x) * s
      const y = po.y + (pq.y - po.y) * s
      c.fillStyle = i % 2 === 0 ? 'rgba(243, 154, 85, 0.75)' : 'rgba(240, 121, 60, 0.6)'
      c.beginPath()
      c.arc(x + (semente(i, 1) - 0.5) * 6, y + (semente(i, 2) - 0.5) * 6, (0.18 + 0.3 * s) * k, 0, Math.PI * 2)
      c.fill()
    }
    return
  }
  const agora = ondeEstaABala(cam, tiro, voo, u, grid)
  if (agora === null) return
  c.save()
  c.lineCap = 'round'
  let depois: BalaNaTela = agora
  for (let j = 1; j <= RASTRO.passos; j++) {
    const antes = ondeEstaABala(cam, tiro, voo, u - (j * RASTRO.s) / Math.max(voo.s, 0.1), grid)
    if (antes === null) break
    const vida = 1 - j / (RASTRO.passos + 1)
    c.strokeStyle = `rgba(${FUMACA_CLARA}, ${0.42 * vida})`
    c.lineWidth = 2 * antes.r * (0.35 + 0.5 * vida)
    c.beginPath()
    c.moveTo(depois.x, depois.y)
    c.lineTo(antes.x, antes.y)
    c.stroke()
    depois = antes
  }
  c.restore()
  if (tiro.forma === 'arco') {
    const base = agora.r / (1 + Math.max(0, agora.chao.y - agora.y) / k * 0.12)
    c.fillStyle = 'rgba(12, 12, 14, 0.35)'
    c.beginPath()
    c.ellipse(agora.chao.x, agora.chao.y, base * 1.3, base * 0.8, 0, 0, Math.PI * 2)
    c.fill()
  }
  bala(c, agora.x, agora.y, agora.r)
}

/**
 * A cratera: os raios da explosão (8 a 10, sorteados pela semente da bala, nos dois lados iguais), o anel claro da terra
 * jogada e o miolo escuro e torto. Não é uma mancha lisa: a oval marrom lia como poça.
 */
function desenharCratera(c: CanvasRenderingContext2D, p: Ponto, raio: number, i: number, alfa: number): void {
  if (alfa <= 0.01) return
  c.save()
  c.globalAlpha = alfa
  const raios = 8 + Math.floor(semente(i, 51) * 3)
  for (let j = 0; j < raios; j++) {
    const a = ((j + semente(i, 60 + j) * 0.7) / raios) * Math.PI * 2
    const longe = raio * (1.25 + 0.75 * semente(i, 80 + j))
    const meia = 0.09 + 0.07 * semente(i, 100 + j)
    // Cada raio escuro perto do miolo e sumindo até a ponta (cheio até a ponta, lia como estrela recortada).
    const some = c.createLinearGradient(p.x + Math.cos(a) * raio * 0.55, p.y + Math.sin(a) * raio * 0.55, p.x + Math.cos(a) * longe, p.y + Math.sin(a) * longe)
    some.addColorStop(0, 'rgba(30, 24, 20, 0.5)')
    some.addColorStop(1, 'rgba(30, 24, 20, 0)')
    c.fillStyle = some
    c.beginPath()
    c.moveTo(p.x + Math.cos(a - meia) * raio * 0.55, p.y + Math.sin(a - meia) * raio * 0.55)
    c.lineTo(p.x + Math.cos(a) * longe, p.y + Math.sin(a) * longe)
    c.lineTo(p.x + Math.cos(a + meia) * raio * 0.55, p.y + Math.sin(a + meia) * raio * 0.55)
    c.closePath()
    c.fill()
  }
  const torto = (fator: number, k: number) => {
    c.beginPath()
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * Math.PI * 2
      const r = raio * fator * (0.84 + 0.16 * semente(i, k + j))
      if (j === 0) c.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r)
      else c.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r)
    }
    c.closePath()
  }
  torto(1, 120)
  c.fillStyle = 'rgba(150, 132, 108, 0.5)'
  c.fill()
  torto(0.66, 140)
  const miolo = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, raio * 0.66)
  miolo.addColorStop(0, 'rgba(8, 6, 5, 0.88)')
  miolo.addColorStop(1, 'rgba(36, 28, 22, 0.72)')
  c.fillStyle = miolo
  c.fill()
  c.strokeStyle = 'rgba(196, 178, 150, 0.42)'
  c.lineWidth = Math.max(1, raio * 0.07)
  c.stroke()
  c.restore()
}

/** A queda: clarão, anel, fumaça e a marca, cada especialidade do seu jeito (`efeitos.js:74-90` do protótipo). */
function desenharQueda(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, q: Ponto, i: number, s: number, grid: number): void {
  const k = grid * cam.escala
  const p = naTela(cam, q)
  const miuda = tiro.forma === 'leque'
  const area = Math.max(tiro.area, miuda ? 0.25 : 0.4) * k
  const noAr = tiro.modelo === 'antiaereo' ? 0.6 * k * (1 - Math.min(s / 1.5, 1)) : 0
  c.save()
  // A marca no chão (o órgão não marca; o jato deixa fogo).
  if (tiro.forma === 'jato') {
    const vida = 1 - s / duracaoDaQueda('jato')
    for (let j = 0; j < 5; j++) {
      const bruxa = 0.75 + 0.25 * Math.sin(s * 9 + j * 2.1)
      c.fillStyle = `rgba(243, ${120 + j * 12}, 60, ${0.55 * vida * bruxa})`
      c.beginPath()
      c.arc(p.x + (semente(i, j) - 0.5) * area * 1.6, p.y + (semente(i, j + 7) - 0.5) * area * 1.6, area * (0.35 + 0.2 * semente(i, j + 3)), 0, Math.PI * 2)
      c.fill()
    }
  } else if (!miuda && tiro.modelo !== 'antiaereo') {
    const fica = s < CRATERA_FICA_S ? 1 : Math.max(0, 1 - (s - CRATERA_FICA_S) / (duracaoDaQueda(tiro.forma) - CRATERA_FICA_S))
    desenharCratera(c, p, Math.max(0.45 * k, area * 0.55), i, fica)
  }
  // Clarão (0,25 s).
  if (s < CLARAO_DA_QUEDA_S) {
    const forca = (tiro.modelo === 'gigante' ? 0.9 : 0.7) * (1 - s / CLARAO_DA_QUEDA_S)
    const halo = c.createRadialGradient(p.x, p.y - noAr, 0, p.x, p.y - noAr, area * 2.2 + 12)
    halo.addColorStop(0, `rgba(255, 241, 210, ${forca})`)
    halo.addColorStop(1, 'rgba(255, 200, 120, 0)')
    c.fillStyle = halo
    c.beginPath()
    c.arc(p.x, p.y - noAr, area * 2.2 + 12, 0, Math.PI * 2)
    c.fill()
  }
  // Anel que abre (0,6 s), do tamanho da área.
  if (s < ANEL_DA_QUEDA_S && !miuda) {
    const u = suave(s / ANEL_DA_QUEDA_S)
    c.strokeStyle = `rgba(243, 186, 102, ${0.8 * (1 - u)})`
    c.lineWidth = 3
    c.beginPath()
    c.arc(p.x, p.y - noAr, (area * 1.6 + 0.6 * k) * u, 0, Math.PI * 2)
    c.stroke()
  }
  // Fumaça e poeira que sobem, abrem e somem até 1,6 s (a beira macia: nada de disco chapado parado no chão).
  const u = s / FUMACA_DA_QUEDA_S
  if (u < 1) {
    const nuvens = miuda ? 2 : tiro.modelo === 'gigante' ? 9 : 6
    for (let j = 0; j < nuvens; j++) {
      const a = semente(i, j) * Math.PI * 2
      const longe = area * (0.3 + 0.9 * semente(i, j + 11)) * suave(u)
      const r = (0.3 + 0.95 * u) * k * (miuda ? 0.5 : 1) * (0.8 + 0.4 * semente(i, j + 21))
      const cor = tiro.forma === 'jato' ? '60, 40, 30' : j % 3 === 0 ? FUMACA_ESCURA : POEIRA
      bafo(c, p.x + Math.cos(a) * longe, p.y - noAr + Math.sin(a) * longe * 0.7 - u * 0.8 * k, r, cor, 0.7 * Math.pow(1 - u, 1.4) * forcaDaFumaca(tiro))
    }
  }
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
 * Um tiro inteiro no instante `t` (s desde o início). Devolve quantas quedas já aconteceram. `aviso` é a frase que a
 * jogadora lê presa no círculo da queda do canhão inimigo (só sai com `tiro.aviso`, até a queda). A fumaça
 * abre em cima das `fichas`.
 */
export function desenharTiro(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, grid: number, t: number, aviso?: string, fichas: readonly FichaNoChao[] = []): number {
  desenharFaixa(c, cam, tiro, grid, t)
  desenharAreaDaQueda(c, cam, tiro, grid, t)
  desenharBoca(c, cam, tiro, grid, t)
  let caidas = 0
  tiro.quedas.forEach((q, i) => {
    const local = t - atrasoDaBala(tiro.forma, i)
    if (local < tiro.voo) return
    caidas += 1
    if (local - tiro.voo < duracaoDaQueda(tiro.forma)) desenharQueda(c, cam, tiro, q, i, local - tiro.voo, grid)
  })
  if (caidas > 0) abrirEmVoltaDasFichas(c, cam, tiro, fichas, grid, t)
  // As balas no ar depois: a que passa por cima de uma ficha não some nela.
  tiro.quedas.forEach((q, i) => {
    const local = t - atrasoDaBala(tiro.forma, i)
    if (local >= 0 && local < tiro.voo) desenharVoo(c, cam, tiro, { ate: q, s: tiro.voo, some: false }, local / tiro.voo, grid)
  })
  const { origem } = tiro
  if (origem !== undefined) {
    tiro.saidas?.forEach((ate, i) => {
      const local = t - atrasoDaBala(tiro.forma, tiro.quedas.length + i)
      const s = duracaoDaSaida(tiro, origem, ate, grid)
      if (local >= 0 && local < s) desenharVoo(c, cam, tiro, { ate, s, some: true }, local / s, grid)
    })
  }
  // A placa por último: a bala que passa não tapa a frase.
  desenharAvisoDeCorrer(c, cam, tiro, grid, t, aviso)
  return caidas
}
