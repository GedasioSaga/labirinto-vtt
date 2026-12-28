import { TABELA_DOS_PADROES } from '../../regras/populacao/zonas'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { LugarDaGente } from '../../types/mapa/vida'
import { bola, contorno, tom, VOLTA } from './tintaDoBoneco'
import { alcasDaMochila, capuzNasCostas, chapeuDeHoje, detalheDeHoje, mochilaNasCostas, trajeDeHoje, type ChapeuDeHoje, type DetalheDeHoje } from './trajeDeHoje'

/**
 * O DESENHO DO BONECO DA GENTE DE FUNDO (R1.3 da rotina de NPC): a arte final, em canvas 2D, com a origem no ponto
 * da ficha e 1 unidade = 1 casa. `bonecoDaGente.ts` carimba cada cara num atlas por lugar.
 *
 * A base é o figurante do protótipo aprovado (`docs/design/imersao/rotina/arte.js`): sombra no chão, ombros e peito
 * na cor da roupa com o brilho de cima, a cabeça na cor da pele e o cabelo por cima, nas mesmas medidas. O que o
 * programa põe a mais, no estilo Meio-Termo (`docs/design/ESTILO-DO-RPG.md`):
 * - contorno no tom escuro da própria cor, nunca preto (regra 1 do estilo);
 * - a luz vem de cima e da esquerda: o peito clareia em cima e escurece embaixo e à direita, a cabeça tem brilho e
 *   faz sombra nos ombros, e a sombra no chão é macia (luz e sombra do próprio boneco; a do mapa vem do mapa de luz);
 * - braços com as mãos, e quatro jeitos de cabelo (curto, comprido, coque, careca);
 * - a ROUPA DO LUGAR: 8 cores de roupa por lugar e uma peça que diz o lugar numa parte da gente (listras e gorro no
 *   porto, avental e boina na oficina, capuz e estola no templo, elmo, correia e ombreira na base militar, gola,
 *   capa e tiara no castelo, chapéu de palha e suspensório no campo). As cores são contidas (regra 5 do estilo):
 *   a gente de fundo não briga com as fichas;
 * - a ROUPA DO PADRÃO (Cidade viva, parte 6, fatia e): a gente de uma zona veste a paleta do padrão dela
 *   (`TABELA_DOS_PADROES`, `regras/populacao/zonas.ts`: rico, médio, pobre) no lugar das 8 cores do lugar. A peça do
 *   lugar, a pele, o cabelo, a silhueta e o passo não mudam. Sem zona, a roupa de antes, traço por traço;
 * - a ROUPA DE HOJE (a cena moderna, 28/12/2026): as peças de `trajeDeHoje.ts` no lugar das do lugar. A cor continua a mesma:
 *   a ficha que nasce do figurante sai na cor vista.
 */

/** As 5 peles e os 6 cabelos do protótipo. */
const PELES = ['#e6bf98', '#c99a6d', '#a8744d', '#7d5236', '#f1d2b3'] as const
const CABELOS = ['#3a2c22', '#5a4330', '#2a2624', '#7d6240', '#8f8578', '#4a3026'] as const

type Chapeu = 'nenhum' | 'gorro' | 'boina' | 'capuz' | 'elmo' | 'palha' | 'tiara' | 'lenco' | ChapeuDeHoje
type Detalhe = 'nenhum' | 'listras' | 'avental' | 'estola' | 'correia' | 'gola' | 'suspensorio' | 'colete' | 'lencoNoPescoco' | DetalheDeHoje
type Cabelo = 'curto' | 'longo' | 'coque' | 'careca'

interface Traje {
  readonly roupa: string
  readonly chapeu: Chapeu
  readonly corDoChapeu: string
  readonly detalhe: Detalhe
  readonly corDoDetalhe: string
  readonly capa: string | null
  readonly ombreiras: boolean
  /** Só na cena moderna: a cor da mochila nas costas. */
  readonly mochila?: string
}

/** As 8 roupas de cada lugar. A cidade é a do protótipo (`gente.js`, `ROUPAS`). */
export const ROUPAS_DO_LUGAR: Readonly<Record<LugarDaGente, readonly string[]>> = {
  cidade: ['#9a5b45', '#5f7f55', '#4f6f93', '#a88a46', '#7b5d86', '#8a4c58', '#4e7f7a', '#8e8a7c'],
  porto: ['#3f5a7a', '#5b7d96', '#cfc6b2', '#2f4b5e', '#7a9aa8', '#a55a44', '#4f6f6a', '#b8ab8e'],
  oficina: ['#6e5038', '#8a6a48', '#5c5650', '#7d7466', '#9b6a3c', '#4d4a46', '#8f5a3e', '#a08a62'],
  templo: ['#d2c6aa', '#b9a27a', '#8e3f3a', '#c4b48a', '#6d5a7d', '#ddd5c2', '#9a7b4f', '#5f6b74'],
  militar: ['#5a6648', '#6b7553', '#4c5a6e', '#5d6878', '#7a3d36', '#8a4a40', '#4f5946', '#59626f'],
  castelo: ['#6f3f63', '#8a3a44', '#3e5a7a', '#2f5e5a', '#7a5b2e', '#4a3c6a', '#9a7a3a', '#5c2f3a'],
  campo: ['#7a8a4e', '#9a7a4a', '#8a6a3e', '#5f7a52', '#b0925a', '#6a5a3e', '#8f7f60', '#a86a48'],
}

const escolha = <T,>(lista: readonly T[], i: number): T => lista[((i % lista.length) + lista.length) % lista.length] as T

/**
 * A cor da roupa de uma cara: com o padrão da zona, uma cor da paleta dele; sem, uma das 8 do lugar. A ficha que
 * nasce do figurante ("Falo com aquele ali") pega esta mesma cor.
 */
export function corDaRoupa(lugar: LugarDaGente, cara: number, padrao?: PadraoDaZona): string {
  return padrao === undefined ? escolha(ROUPAS_DO_LUGAR[lugar], cara) : escolha(TABELA_DOS_PADROES[padrao].roupa.paleta, cara)
}

/** O traje de uma cara num lugar: a roupa, o chapéu e a peça do lugar (numa parte da gente, não em todos). */
function trajeDe(lugar: LugarDaGente, cara: number, padrao: PadraoDaZona | undefined, moderno: boolean): Traje {
  const roupa = corDaRoupa(lugar, cara, padrao)
  const base: Traje = { roupa, chapeu: 'nenhum', corDoChapeu: roupa, detalhe: 'nenhum', corDoDetalhe: roupa, capa: null, ombreiras: false }
  if (moderno) return { ...base, ...trajeDeHoje(lugar, cara) }
  const k = cara * 7 + Math.floor(cara / 8) * 3
  switch (lugar) {
    case 'porto':
      return {
        ...base,
        chapeu: k % 4 === 3 ? 'nenhum' : k % 2 === 0 ? 'gorro' : 'lenco',
        corDoChapeu: escolha(['#3c4f6b', '#9c4a3c', '#56696f'], k),
        detalhe: cara % 2 === 0 ? 'listras' : k % 3 === 1 ? 'lencoNoPescoco' : 'nenhum',
        corDoDetalhe: cara % 2 === 0 ? '#e4dccb' : '#a8453c',
      }
    case 'oficina':
      return { ...base, chapeu: k % 3 === 0 ? 'boina' : 'nenhum', corDoChapeu: '#5a4632', detalhe: cara % 2 === 0 ? 'avental' : 'nenhum', corDoDetalhe: k % 4 < 2 ? '#6a4a30' : '#a8977a' }
    case 'templo':
      return { ...base, chapeu: k % 3 !== 2 ? 'capuz' : 'nenhum', corDoChapeu: roupa, detalhe: cara % 2 === 0 ? 'estola' : 'nenhum', corDoDetalhe: k % 2 === 0 ? '#c8a457' : '#8e3f3a' }
    case 'militar':
      return { ...base, chapeu: k % 4 !== 3 ? 'elmo' : 'nenhum', corDoChapeu: '#7d868e', detalhe: 'correia', corDoDetalhe: '#5a3f28', ombreiras: cara % 2 === 0 }
    case 'castelo':
      return { ...base, chapeu: k % 5 === 0 ? 'tiara' : 'nenhum', corDoChapeu: '#d3aa52', detalhe: 'gola', corDoDetalhe: '#d3aa52', capa: k % 3 === 0 ? escolha(['#3a2c4a', '#5a2630', '#24364a'], k) : null }
    case 'campo':
      return {
        ...base,
        chapeu: k % 2 === 0 ? 'palha' : k % 5 === 3 ? 'lenco' : 'nenhum',
        corDoChapeu: k % 2 === 0 ? '#c8a45c' : escolha(['#a8453c', '#4f5f86', '#7a6a3a'], k),
        detalhe: k % 3 === 0 ? 'suspensorio' : k % 3 === 1 ? 'avental' : 'nenhum',
        corDoDetalhe: k % 3 === 0 ? '#4e3b2a' : '#cdbf9e',
      }
    case 'cidade':
    default:
      return {
        ...base,
        chapeu: k % 5 === 0 ? 'boina' : k % 7 === 3 ? 'lenco' : 'nenhum',
        corDoChapeu: escolha(['#4a3c30', '#5b4a6a', '#3f5262', '#8a4c58'], k),
        detalhe: cara % 4 === 1 ? 'colete' : 'nenhum',
        corDoDetalhe: '#d9cfb8',
      }
  }
}

function jeitoDoCabelo(cara: number): Cabelo {
  const h = (cara * 7 + Math.floor(cara / 8) * 3) % 10
  return h < 5 ? 'curto' : h < 8 ? 'longo' : h === 8 ? 'coque' : 'careca'
}

function caminhoDoPeito(q: CanvasRenderingContext2D, largura: number): void {
  q.beginPath()
  q.moveTo(-largura, 0.32)
  q.bezierCurveTo(-largura - 0.012, 0.06, -0.16, -0.03, 0, -0.03)
  q.bezierCurveTo(0.16, -0.03, largura + 0.012, 0.06, largura, 0.32)
  q.closePath()
}

function sombraNoChao(q: CanvasRenderingContext2D): void {
  q.save()
  q.translate(0.012, 0.31)
  q.scale(1, 0.3)
  const g = q.createRadialGradient(0, 0, 0, 0, 0, 0.29)
  g.addColorStop(0, 'rgba(0,0,0,.44)')
  g.addColorStop(0.65, 'rgba(0,0,0,.3)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  q.fillStyle = g
  bola(q, 0, 0, 0.29)
  q.fill()
  q.restore()
}

function bracos(q: CanvasRenderingContext2D, roupa: string, pele: string): void {
  q.lineCap = 'round'
  for (const lado of [-1, 1]) {
    q.beginPath()
    q.moveTo(lado * 0.19, 0.04)
    q.lineTo(lado * 0.238, 0.24)
    q.strokeStyle = contorno(roupa)
    q.lineWidth = 0.14
    q.stroke()
    q.strokeStyle = tom(roupa, -0.14)
    q.lineWidth = 0.095
    q.stroke()
    q.fillStyle = pele
    bola(q, lado * 0.242, 0.285, 0.04)
    q.fill()
    q.strokeStyle = contorno(pele)
    q.lineWidth = 0.022
    q.stroke()
  }
}

/** A peça do lugar em cima do peito (o peito já está no recorte). */
function detalheNoPeito(q: CanvasRenderingContext2D, t: Traje): void {
  const cor = t.corDoDetalhe
  q.fillStyle = cor
  q.strokeStyle = cor
  switch (t.detalhe) {
    case 'listras':
      q.globalAlpha = 0.62
      q.fillRect(-0.3, 0.1, 0.6, 0.036)
      q.fillRect(-0.3, 0.2, 0.6, 0.036)
      q.globalAlpha = 1
      return
    case 'avental':
      q.beginPath()
      q.roundRect(-0.11, 0.07, 0.22, 0.27, 0.035)
      q.fill()
      q.lineWidth = 0.026
      q.beginPath()
      q.moveTo(-0.09, 0.08)
      q.lineTo(-0.125, -0.01)
      q.moveTo(0.09, 0.08)
      q.lineTo(0.125, -0.01)
      q.stroke()
      return
    case 'estola':
      q.fillRect(-0.085, -0.03, 0.045, 0.36)
      q.fillRect(0.04, -0.03, 0.045, 0.36)
      return
    case 'correia':
      q.lineWidth = 0.05
      q.beginPath()
      q.moveTo(-0.18, -0.02)
      q.lineTo(0.17, 0.33)
      q.stroke()
      q.fillStyle = '#c9a85a'
      q.fillRect(-0.02, 0.13, 0.04, 0.04)
      return
    case 'gola':
      q.lineWidth = 0.034
      q.beginPath()
      q.moveTo(-0.14, 0.0)
      q.quadraticCurveTo(0, 0.1, 0.14, 0.0)
      q.stroke()
      return
    case 'suspensorio':
      q.lineWidth = 0.03
      q.beginPath()
      q.moveTo(-0.085, -0.02)
      q.lineTo(-0.075, 0.33)
      q.moveTo(0.085, -0.02)
      q.lineTo(0.075, 0.33)
      q.stroke()
      return
    case 'colete':
      q.fillStyle = tom(t.roupa, -0.28)
      q.fillRect(-0.3, -0.05, 0.25, 0.4)
      q.fillRect(0.05, -0.05, 0.25, 0.4)
      q.fillStyle = cor
      q.fillRect(-0.05, -0.05, 0.1, 0.4)
      return
    case 'lencoNoPescoco':
      q.beginPath()
      q.moveTo(-0.085, -0.02)
      q.lineTo(0.085, -0.02)
      q.lineTo(0, 0.09)
      q.closePath()
      q.fill()
      return
    case 'nenhum':
      return
    default:
      detalheDeHoje(q, t.detalhe, t.roupa, cor)
  }
}

function peito(q: CanvasRenderingContext2D, t: Traje): void {
  const largura = 0.205
  caminhoDoPeito(q, largura)
  q.fillStyle = t.roupa
  q.fill()
  q.save()
  q.clip()
  detalheNoPeito(q, t)
  // A luz de cima e da esquerda: clareia em cima, escurece embaixo e à direita.
  const deCima = q.createLinearGradient(0, -0.03, 0, 0.32)
  deCima.addColorStop(0, 'rgba(255,255,255,.22)')
  deCima.addColorStop(1, 'rgba(0,0,0,.2)')
  q.fillStyle = deCima
  q.fillRect(-0.3, -0.05, 0.6, 0.4)
  const doLado = q.createLinearGradient(-largura, 0, largura, 0)
  doLado.addColorStop(0, 'rgba(255,255,255,.07)')
  doLado.addColorStop(1, 'rgba(0,0,0,.13)')
  q.fillStyle = doLado
  q.fillRect(-0.3, -0.05, 0.6, 0.4)
  // A cabeça faz sombra nos ombros.
  q.fillStyle = 'rgba(0,0,0,.24)'
  q.beginPath()
  q.ellipse(0.012, -0.005, 0.11, 0.045, 0, 0, VOLTA)
  q.fill()
  q.restore()
  caminhoDoPeito(q, largura)
  q.strokeStyle = contorno(t.roupa)
  q.lineWidth = 0.045
  q.stroke()
}

function capa(q: CanvasRenderingContext2D, cor: string): void {
  q.beginPath()
  q.moveTo(-0.29, 0.34)
  q.bezierCurveTo(-0.3, 0.05, -0.19, -0.04, 0, -0.04)
  q.bezierCurveTo(0.19, -0.04, 0.3, 0.05, 0.29, 0.34)
  q.closePath()
  q.fillStyle = cor
  q.fill()
  q.strokeStyle = contorno(cor)
  q.lineWidth = 0.04
  q.stroke()
}

function ombreiras(q: CanvasRenderingContext2D): void {
  for (const lado of [-1, 1]) {
    q.beginPath()
    q.ellipse(lado * 0.17, 0.035, 0.075, 0.052, lado * 0.35, 0, VOLTA)
    q.fillStyle = '#8a929a'
    q.fill()
    q.strokeStyle = contorno('#8a929a')
    q.lineWidth = 0.025
    q.stroke()
    q.fillStyle = 'rgba(255,255,255,.4)'
    q.beginPath()
    q.ellipse(lado * 0.17 - 0.02, 0.02, 0.028, 0.016, 0, 0, VOLTA)
    q.fill()
  }
}

function cabecaComBrilho(q: CanvasRenderingContext2D, pele: string, y: number, r: number): void {
  q.fillStyle = pele
  bola(q, 0, y, r)
  q.fill()
  const brilho = q.createRadialGradient(-0.04, y - 0.05, 0, 0, y, r)
  brilho.addColorStop(0, 'rgba(255,255,255,.2)')
  brilho.addColorStop(0.6, 'rgba(255,255,255,0)')
  brilho.addColorStop(1, 'rgba(0,0,0,.14)')
  q.fillStyle = brilho
  bola(q, 0, y, r)
  q.fill()
}

/** O cabelo de cima, o do protótipo (uma touca que desce pelo lado esquerdo). */
function toucaDeCabelo(q: CanvasRenderingContext2D, cor: string): void {
  q.fillStyle = cor
  q.beginPath()
  q.arc(0, -0.18, 0.135, Math.PI * 0.92, Math.PI * 2.08)
  q.quadraticCurveTo(0, -0.22, -0.125, -0.15)
  q.closePath()
  q.fill()
  q.fillStyle = 'rgba(255,255,255,.14)'
  q.beginPath()
  q.ellipse(-0.045, -0.27, 0.045, 0.02, -0.3, 0, VOLTA)
  q.fill()
}

function chapeu(q: CanvasRenderingContext2D, t: Traje): void {
  const cor = t.corDoChapeu
  q.lineWidth = 0.03
  q.strokeStyle = contorno(cor)
  q.fillStyle = cor
  switch (t.chapeu) {
    case 'gorro':
      q.beginPath()
      q.arc(0, -0.19, 0.142, Math.PI, VOLTA)
      q.closePath()
      q.fill()
      q.stroke()
      q.fillStyle = tom(cor, 0.16)
      q.fillRect(-0.142, -0.205, 0.284, 0.04)
      return
    case 'boina':
      q.beginPath()
      q.ellipse(0.012, -0.255, 0.142, 0.082, -0.08, 0, VOLTA)
      q.fill()
      q.stroke()
      q.fillStyle = tom(cor, -0.2)
      q.beginPath()
      q.ellipse(0.02, -0.2, 0.09, 0.03, 0, 0, Math.PI)
      q.fill()
      return
    case 'elmo':
      q.beginPath()
      q.arc(0, -0.19, 0.15, Math.PI, VOLTA)
      q.closePath()
      q.fill()
      q.stroke()
      q.beginPath()
      q.ellipse(0, -0.19, 0.162, 0.036, 0, 0, VOLTA)
      q.fillStyle = tom(cor, -0.18)
      q.fill()
      q.stroke()
      q.fillStyle = 'rgba(255,255,255,.45)'
      q.beginPath()
      q.ellipse(-0.05, -0.275, 0.04, 0.022, -0.4, 0, VOLTA)
      q.fill()
      return
    case 'palha':
      q.beginPath()
      q.ellipse(0, -0.205, 0.215, 0.1, 0, 0, VOLTA)
      q.fill()
      q.stroke()
      q.fillStyle = tom(cor, -0.14)
      q.beginPath()
      q.ellipse(0, -0.24, 0.105, 0.072, 0, 0, VOLTA)
      q.fill()
      q.stroke()
      q.fillStyle = '#7a4a2a'
      q.fillRect(-0.105, -0.232, 0.21, 0.026)
      return
    case 'tiara':
      q.lineWidth = 0.03
      q.strokeStyle = cor
      q.beginPath()
      q.arc(0, -0.19, 0.125, Math.PI * 1.12, Math.PI * 1.88)
      q.stroke()
      q.fillStyle = '#8e3f3a'
      bola(q, 0, -0.316, 0.022)
      q.fill()
      return
    case 'lenco':
      q.beginPath()
      q.arc(0, -0.185, 0.142, Math.PI * 0.95, Math.PI * 2.05)
      q.closePath()
      q.fill()
      q.stroke()
      bola(q, 0.118, -0.12, 0.032)
      q.fill()
      return
    case 'nenhum':
    case 'capuz':
      return
    default:
      chapeuDeHoje(q, t.chapeu, cor)
  }
}

function cabeca(q: CanvasRenderingContext2D, t: Traje, pele: string, cabelo: string, jeito: Cabelo): void {
  if (t.chapeu === 'capuz') {
    q.fillStyle = tom(t.corDoChapeu, -0.08)
    bola(q, 0, -0.185, 0.158)
    q.fill()
    q.strokeStyle = contorno(t.corDoChapeu)
    q.lineWidth = 0.035
    q.stroke()
    q.fillStyle = 'rgba(0,0,0,.35)'
    bola(q, 0, -0.165, 0.112)
    q.fill()
    cabecaComBrilho(q, pele, -0.158, 0.098)
    q.strokeStyle = tom(t.corDoChapeu, -0.3)
    q.lineWidth = 0.03
    q.beginPath()
    q.arc(0, -0.165, 0.112, Math.PI * 1.08, Math.PI * 1.92)
    q.stroke()
    return
  }
  cabecaComBrilho(q, pele, -0.18, 0.13)
  if (jeito !== 'careca' && t.chapeu !== 'elmo') {
    toucaDeCabelo(q, cabelo)
    if (jeito === 'coque') {
      q.fillStyle = cabelo
      bola(q, 0.01, -0.318, 0.05)
      q.fill()
      q.strokeStyle = contorno(cabelo)
      q.lineWidth = 0.022
      q.stroke()
    }
  }
  q.strokeStyle = contorno(pele)
  q.lineWidth = 0.038
  bola(q, 0, -0.18, 0.135)
  q.stroke()
  chapeu(q, t)
}

/** O boneco sentado: o corpo desce um pouco e encolhe, e os joelhos aparecem na frente (Cidade viva, C4). */
const DESCIDA_SENTADO = 0.07
const ESCALA_SENTADO = 0.9

/**
 * A cara `cara` SENTADA (Cidade viva, C4): os joelhos na roupa escurecida, e por cima o mesmo boneco, mais baixo e um
 * pouco menor. Sem a sombra cheia: quem está sentado fica em cima da cadeira, que já tem a dela.
 */
export function desenharBonecoSentado(q: CanvasRenderingContext2D, lugar: LugarDaGente, cara: number, padrao?: PadraoDaZona, moderno = false): void {
  const t = trajeDe(lugar, cara, padrao, moderno)
  q.fillStyle = tom(t.roupa, -0.35)
  q.strokeStyle = contorno(t.roupa)
  q.lineWidth = 0.03
  for (const lado of [-1, 1]) {
    q.beginPath()
    q.ellipse(lado * 0.065, 0.2, 0.055, 0.07, 0, 0, VOLTA)
    q.fill()
    q.stroke()
  }
  q.save()
  q.translate(0, DESCIDA_SENTADO)
  q.scale(ESCALA_SENTADO, ESCALA_SENTADO)
  desenharBoneco(q, lugar, cara, false, padrao, moderno)
  q.restore()
}

/** A dobra do lençol na coberta de quem dorme. */
const LINHO_DO_LENCOL = '#e6dcc6'

/**
 * A cara `cara` DEITADA na cama (o morador, 26/12/2026), com a cabeça para CIMA: quem desenha gira o boneco para o lado do
 * travesseiro. Vista de cima, só a cabeça sem chapéu e o corpo sob a coberta, na cor da roupa dele, com a dobra do lençol.
 */
export function desenharBonecoDeitado(q: CanvasRenderingContext2D, lugar: LugarDaGente, cara: number, padrao?: PadraoDaZona, moderno = false): void {
  const t: Traje = { ...trajeDe(lugar, cara, padrao, moderno), chapeu: 'nenhum' }
  const pele = escolha(PELES, Math.floor(cara / 8))
  const cabelo = escolha(CABELOS, cara * 5 + Math.floor(cara / 8))
  // A sombra do corpo na colcha: sem ela a pessoa lê como estampa da cama.
  q.fillStyle = 'rgba(20, 14, 8, 0.28)'
  q.beginPath()
  q.ellipse(0.015, 0.17, 0.215, 0.27, 0, 0, VOLTA)
  q.fill()
  const coberta = tom(t.roupa, -0.12)
  q.fillStyle = coberta
  q.strokeStyle = contorno(t.roupa)
  q.lineWidth = 0.03
  q.beginPath()
  q.moveTo(-0.185, -0.03)
  q.bezierCurveTo(-0.225, 0.12, -0.2, 0.3, -0.13, 0.41)
  q.quadraticCurveTo(0, 0.445, 0.13, 0.41)
  q.bezierCurveTo(0.2, 0.3, 0.225, 0.12, 0.185, -0.03)
  q.closePath()
  q.fill()
  q.stroke()
  // O vinco do meio, das pernas.
  q.strokeStyle = tom(t.roupa, -0.3)
  q.lineWidth = 0.022
  q.beginPath()
  q.moveTo(0.01, 0.16)
  q.quadraticCurveTo(-0.012, 0.27, 0.004, 0.37)
  q.stroke()
  q.fillStyle = LINHO_DO_LENCOL
  q.strokeStyle = contorno(LINHO_DO_LENCOL)
  q.lineWidth = 0.02
  q.beginPath()
  q.moveTo(-0.2, -0.045)
  q.quadraticCurveTo(0, 0.01, 0.2, -0.045)
  q.lineTo(0.205, 0.035)
  q.quadraticCurveTo(0, 0.09, -0.205, 0.035)
  q.closePath()
  q.fill()
  q.stroke()
  cabeca(q, t, pele, cabelo, jeitoDoCabelo(cara))
}

/**
 * Desenha a cara `cara` (0 a 39) do lugar, com a origem no ponto da ficha e 1 unidade = 1 casa. `padrao`, o da zona
 * (a paleta da roupa); ausente = a roupa do lugar. `moderno` = as peças de hoje.
 */
export function desenharBoneco(q: CanvasRenderingContext2D, lugar: LugarDaGente, cara: number, comSombra = true, padrao?: PadraoDaZona, moderno = false): void {
  const t = trajeDe(lugar, cara, padrao, moderno)
  const pele = escolha(PELES, Math.floor(cara / 8))
  const cabelo = escolha(CABELOS, cara * 5 + Math.floor(cara / 8))
  const jeito = jeitoDoCabelo(cara)
  if (comSombra) sombraNoChao(q)
  if (t.capa !== null) capa(q, t.capa)
  if (t.mochila !== undefined) mochilaNasCostas(q, t.mochila)
  // O cabelo comprido cai nas costas, atrás dos ombros.
  if (jeito === 'longo' && t.chapeu !== 'capuz' && t.chapeu !== 'elmo') {
    q.fillStyle = cabelo
    q.beginPath()
    q.ellipse(0, -0.1, 0.122, 0.135, 0, 0, VOLTA)
    q.fill()
  }
  bracos(q, t.roupa, pele)
  peito(q, t)
  if (t.ombreiras) ombreiras(q)
  if (t.mochila !== undefined) alcasDaMochila(q, t.mochila)
  if (t.detalhe === 'moletom') capuzNasCostas(q, t.roupa)
  cabeca(q, t, pele, cabelo, jeito)
}
