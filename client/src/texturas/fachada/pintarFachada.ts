/**
 * A PAREDE DA FRENTE de um prédio, pintada em canvas (Cidade viva, A2): reboco, pedra, enxaimel ou madeira, com janelas, porta,
 * rodapé e a sombra do beiral. As paredes, a janela e a porta de hoje são de `deHoje.ts`. As cores saem da paleta do Meio-Termo e o contorno é o do estilo (`contornoDoTom`: o tom da
 * própria parede, nunca preto). O molde é a `fachada` do protótipo aprovado (`docs/design/imersao/populacao/predio.js`). O sorteio das
 * pedras e das manchas é o hash das texturas: a mesma face sai igual nas duas telas e em toda abertura.
 */
import type { MaterialDoPredio } from '../../types/mapa/predios'
import { contornoDoTom } from '../meioTermo/barranco'
import { PALETA_MEIO_TERMO } from '../meioTermo/paleta'
import { hash, luz, misturar, rgb, type Rgb } from '../ruido'
import { concreto, janelaDeHoje, panosDeVidro, portaDeHoje, tijolos } from './deHoje'
import { css, linha, retangulo } from './tracos'
import { FACE_COM_JANELA, vaosDaFace, type FaceComVaos, type Vao } from './vaos'

export interface FachadaParaPintar extends FaceComVaos {
  readonly material: MaterialDoPredio
  /** Janela de alumínio e porta de metal e vidro (`fachadaDeHoje`). Ausente = as de sempre. */
  readonly moderna?: true
  /** `#rrggbb` já resolvida. */
  readonly cor: string
  /** De 0 a 7: varia as pedras e as manchas entre faces iguais, sem repetir a pintura para cada uma. */
  readonly semente: number
}

/** A cor de cada material enquanto o mestre não escolhe outra. */
export const COR_DO_MATERIAL: Readonly<Record<MaterialDoPredio, string>> = {
  reboco: PALETA_MEIO_TERMO.linho.base,
  pedra: PALETA_MEIO_TERMO.granito.base,
  enxaimel: PALETA_MEIO_TERMO.reboco.base,
  madeira: PALETA_MEIO_TERMO.carvalho.base,
  tijolo: PALETA_MEIO_TERMO.telhaTerracota.base,
  concreto: PALETA_MEIO_TERMO.pedra.base,
  vidro: PALETA_MEIO_TERMO.telhaAzulClara.base,
}

const MOLDURA = rgb(PALETA_MEIO_TERMO.reboco.base)
/** Vidro de dia: o azul da telha puxado para o ferro, escuro o bastante para a janela ler de longe. */
const VIDRO = luz(misturar(rgb(PALETA_MEIO_TERMO.telhaAzul.base), rgb(PALETA_MEIO_TERMO.ferro.base), 0.55), -0.38)
const REFLEXO = rgb(PALETA_MEIO_TERMO.telhaAzulClara.base)
const PEITORIL = rgb(PALETA_MEIO_TERMO.granito.base)
const VIGA = luz(rgb(PALETA_MEIO_TERMO.madeiraEscura.base), -0.16)
const FOLHA_DA_PORTA = rgb(PALETA_MEIO_TERMO.madeiraEscura.base)
const FERRAGEM = rgb(PALETA_MEIO_TERMO.ferro.base)
const LATAO = rgb(PALETA_MEIO_TERMO.latao.base)

/** Pedra em fiadas de 0,28 casa, cada pedra com 0,6, meia pedra para o lado na fiada seguinte. */
function pedras(g: CanvasRenderingContext2D, cor: Rgb, l: number, a: number, semente: number): void {
  const junta = 0.025
  for (let fiada = 0; fiada * 0.28 < a; fiada += 1) {
    const y = fiada * 0.28
    for (let i = 0; ; i += 1) {
      const x = i * 0.6 - (fiada % 2) * 0.3
      if (x >= l) break
      const de = Math.max(0, x)
      const ate = Math.min(l, x + 0.6)
      if (ate - de < 0.08) continue
      g.fillStyle = css(luz(cor, (hash(i, fiada, semente) - 0.5) * 0.17))
      retangulo(g, de + junta, y + junta, ate - de - 2 * junta, 0.28 - 2 * junta, 0.05)
    }
  }
}

function tabuas(g: CanvasRenderingContext2D, cor: Rgb, l: number, a: number, semente: number): void {
  for (let i = 0; i * 0.24 < l; i += 1) {
    g.fillStyle = css(luz(cor, (hash(i, 1, semente) - 0.5) * 0.18))
    retangulo(g, i * 0.24 + 0.012, 0, 0.216, a)
  }
}

/** O reboco velho: manchas curtas e bem fracas, para a parede não parecer papel. */
function manchas(g: CanvasRenderingContext2D, cor: Rgb, l: number, a: number, semente: number): void {
  const quantas = Math.min(400, Math.round(l * a * 6))
  const escura = luz(cor, -0.45)
  for (let i = 0; i < quantas; i += 1) {
    g.fillStyle = css(escura, 0.05 + hash(i, 2, semente) * 0.07)
    retangulo(g, hash(i, 3, semente) * l, hash(i, 4, semente) * a, 0.08 + hash(i, 5, semente) * 0.2, 0.035)
  }
}

/** As vigas do enxaimel: uma deitada por andar, uma em pé a cada 1,25 casa e a escora num quadro sim, no outro não. */
function vigas(g: CanvasRenderingContext2D, l: number, a: number, porAndar: number): void {
  g.strokeStyle = css(VIGA)
  g.lineWidth = 0.09
  const quadros = Math.max(1, Math.round(l / 1.25))
  const passo = (l - 0.09) / quadros
  for (let y = a; y > 0.01; y -= porAndar) linha(g, 0, y - 0.045, l, y - 0.045)
  for (let i = 0; i <= quadros; i += 1) linha(g, 0.045 + i * passo, 0, 0.045 + i * passo, a)
  g.lineWidth = 0.075
  for (let andar = 0; andar * porAndar < a - 0.01; andar += 1) {
    const pe = a - andar * porAndar - 0.045
    for (let i = 0; i < quadros; i += 2) {
      const x = 0.045 + i * passo
      if (andar % 2 === 0) linha(g, x, pe, x + passo, pe - porAndar)
      else linha(g, x + passo, pe, x, pe - porAndar)
    }
  }
}

function janela(g: CanvasRenderingContext2D, v: Vao): void {
  g.fillStyle = css(contornoDoTom(MOLDURA))
  retangulo(g, v.x - 0.065, v.y - 0.065, v.largura + 0.13, v.altura + 0.13, 0.04)
  g.fillStyle = css(MOLDURA)
  retangulo(g, v.x - 0.045, v.y - 0.045, v.largura + 0.09, v.altura + 0.09, 0.03)
  g.fillStyle = css(VIDRO)
  retangulo(g, v.x, v.y, v.largura, v.altura)
  g.fillStyle = css(REFLEXO, 0.42)
  retangulo(g, v.x + 0.03, v.y + 0.03, v.largura * 0.36, v.altura * 0.42)
  g.strokeStyle = css(MOLDURA, 0.92)
  g.lineWidth = 0.04
  linha(g, v.x + v.largura / 2, v.y, v.x + v.largura / 2, v.y + v.altura)
  linha(g, v.x, v.y + v.altura / 2, v.x + v.largura, v.y + v.altura / 2)
  g.fillStyle = css(PEITORIL)
  retangulo(g, v.x - 0.085, v.y + v.altura + 0.035, v.largura + 0.17, 0.065, 0.02)
}

function porta(g: CanvasRenderingContext2D, v: Vao & { readonly cor: string | null }): void {
  const folha = v.cor === null ? FOLHA_DA_PORTA : rgb(v.cor)
  g.fillStyle = css(contornoDoTom(folha))
  retangulo(g, v.x - 0.065, v.y - 0.065, v.largura + 0.13, v.altura + 0.065, 0.05)
  g.fillStyle = css(folha)
  retangulo(g, v.x, v.y, v.largura, v.altura)
  g.strokeStyle = css(contornoDoTom(folha), 0.75)
  g.lineWidth = 0.03
  const tabuasDaPorta = Math.max(3, Math.round(v.largura / 0.2))
  for (let i = 1; i < tabuasDaPorta; i += 1) linha(g, v.x + (v.largura * i) / tabuasDaPorta, v.y, v.x + (v.largura * i) / tabuasDaPorta, v.y + v.altura)
  // Duas folhas quando ela é larga: o portão da oficina não abre inteiro para um lado.
  if (v.largura > 1) {
    g.lineWidth = 0.05
    linha(g, v.x + v.largura / 2, v.y, v.x + v.largura / 2, v.y + v.altura)
  }
  g.fillStyle = css(FERRAGEM)
  for (const alto of [0.22, 0.7]) retangulo(g, v.x, v.y + v.altura * alto, Math.min(0.2, v.largura * 0.24), 0.05)
  g.fillStyle = css(LATAO)
  g.beginPath()
  g.arc(v.x + v.largura * (v.largura > 1 ? 0.42 : 0.82), v.y + v.altura * 0.55, 0.045, 0, Math.PI * 2)
  g.fill()
}

/** O vão do sino, no alto da torre do templo: um arco escuro com o sino dentro. */
function sino(g: CanvasRenderingContext2D, v: Vao): void {
  const raio = v.largura / 2
  const arco = (folga: number): void => {
    g.beginPath()
    g.moveTo(v.x - folga, v.y + v.altura)
    g.lineTo(v.x - folga, v.y + raio)
    g.arc(v.x + raio, v.y + raio, raio + folga, Math.PI, 0)
    g.lineTo(v.x + v.largura + folga, v.y + v.altura)
    g.closePath()
    g.fill()
  }
  g.fillStyle = css(MOLDURA)
  arco(0.06)
  g.fillStyle = css(contornoDoTom(rgb(PALETA_MEIO_TERMO.nogueira.base)))
  arco(0)
  const cx = v.x + raio
  const topo = v.y + v.altura * 0.34
  const alto = v.altura * 0.36
  g.fillStyle = css(LATAO)
  g.beginPath()
  g.moveTo(cx, topo)
  g.quadraticCurveTo(cx + 0.13, topo, cx + 0.14, topo + alto * 0.75)
  g.lineTo(cx + 0.2, topo + alto)
  g.lineTo(cx - 0.2, topo + alto)
  g.lineTo(cx - 0.14, topo + alto * 0.75)
  g.quadraticCurveTo(cx - 0.13, topo, cx, topo)
  g.fill()
}

/** Pinta a face em CASAS a partir de (0, 0): quem chama já escalou o contexto para os pixels da textura. */
export function pintarFachada(g: CanvasRenderingContext2D, f: FachadaParaPintar): void {
  const { largura: l, altura: a, porAndar, material, semente } = f
  const cor = rgb(f.cor)
  const comAndares = porAndar > 0
  g.fillStyle = css(material === 'pedra' || material === 'madeira' ? luz(cor, -0.16) : cor)
  retangulo(g, 0, 0, l, a)
  if (material === 'pedra') pedras(g, cor, l, a, semente)
  else if (material === 'madeira') tabuas(g, cor, l, a, semente)
  else if (material === 'tijolo') tijolos(g, cor, l, a, semente)
  else if (material === 'concreto') concreto(g, cor, l, a, porAndar, semente)
  else if (material === 'vidro') panosDeVidro(g, cor, l, a, porAndar, semente)
  else manchas(g, cor, l, a, semente)
  if (material === 'enxaimel' && comAndares) vigas(g, l, a, porAndar)
  if ((material === 'reboco' || material === 'pedra' || material === 'tijolo') && comAndares) {
    // O friso entre os andares: é ele que deixa contar os andares de longe.
    g.fillStyle = css(luz(cor, -0.17))
    for (let y = a - porAndar; y > 0.05; y -= porAndar) retangulo(g, 0, y - 0.04, l, 0.08)
  }
  const vaos = vaosDaFace(f)
  // A parede de vidro já é janela de cima a baixo.
  if (material !== 'vidro') for (const v of vaos.janelas) (f.moderna ? janelaDeHoje : janela)(g, v)
  for (const v of vaos.portas) (f.moderna ? portaDeHoje : porta)(g, v)
  if (vaos.sino !== null) sino(g, vaos.sino)
  // O rodapé não corta a porta: a soleira fica no lugar dele.
  g.fillStyle = css(luz(cor, -0.27))
  let x = 0
  for (const v of [...vaos.portas].sort((p, q) => p.x - q.x)) {
    if (v.x > x) retangulo(g, x, a - 0.1, v.x - x, 0.1)
    x = v.x + v.largura
  }
  if (x < l) retangulo(g, x, a - 0.1, l - x, 0.1)
  const contorno = contornoDoTom(cor)
  const beiral = g.createLinearGradient(0, 0, 0, 0.32)
  beiral.addColorStop(0, css(luz(contorno, -0.4), 0.5))
  beiral.addColorStop(1, css(luz(contorno, -0.4), 0))
  g.fillStyle = beiral
  retangulo(g, 0, 0, l, Math.min(a, 0.32))
  g.strokeStyle = css(contorno)
  g.lineWidth = 0.06
  // A parede redonda são muitas faces estreitas: com o traço de lado, ela viraria uma cerca.
  if (l >= FACE_COM_JANELA) g.strokeRect(0.03, 0.03, l - 0.06, Math.max(0, a - 0.06))
  else for (const y of [0.03, a - 0.03]) linha(g, 0, y, l, y)
}
