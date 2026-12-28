/**
 * A ROUPA DE HOJE da gente de fundo (a cena moderna, 28/12/2026): as peças de cada lugar, no mesmo boneco e na mesma escala do
 * `desenhoDoBoneco.ts`. Aqui não se escolhe a cor da roupa: ela continua a de `corDaRoupa`, para a ficha que nasce do figurante
 * sair na cor que o mestre vê. Sem marca, sem letra e sem emblema em peça nenhuma.
 */
import type { LugarDaGente } from '../../types/mapa/vida'
import { bola, contorno, tom, VOLTA } from './tintaDoBoneco'

export type ChapeuDeHoje = 'bone' | 'capacete' | 'quepe'
export type DetalheDeHoje = 'jaqueta' | 'moletom' | 'camiseta' | 'refletivo' | 'coleteDeBolsos' | 'coleteDoPorto' | 'colarinho' | 'terno' | 'xadrez'

/** O que muda no traje; as chaves de fora (a roupa, a capa) são de quem chama. */
export interface PecasDeHoje {
  readonly chapeu: ChapeuDeHoje | 'nenhum'
  readonly corDoChapeu: string
  readonly detalhe: DetalheDeHoje
  readonly corDoDetalhe: string
  readonly mochila?: string
}

const CAMISAS = ['#e4dfd2', '#c9d0d2', '#d8c9a8', '#8f9aa3'] as const
const BONES = ['#4a5560', '#8a4a40', '#5c6b4a', '#c9c0ac'] as const
const MOCHILAS = ['#3f4a54', '#7a4a3a', '#56604a'] as const
const GRAVATAS = ['#7a3a3f', '#3f5470', '#5c5230'] as const
const REFLETIVO = '#d9903f'
const FAIXA_CLARA = '#eceadb'
const CAPACETE = '#e2bd55'
const FARDA = '#3f4a54'

const escolha = <T,>(lista: readonly T[], i: number): T => lista[((i % lista.length) + lista.length) % lista.length] as T

/** As peças de uma cara num lugar: como na roupa de sempre, a mesma cara veste sempre o mesmo, e a peça do lugar é de uma parte da gente. */
export function trajeDeHoje(lugar: LugarDaGente, cara: number): PecasDeHoje {
  const k = cara * 7 + Math.floor(cara / 8) * 3
  const camisa = escolha(CAMISAS, k)
  const bone = escolha(BONES, k)
  const semChapeu = { chapeu: 'nenhum', corDoChapeu: bone } as const
  switch (lugar) {
    case 'oficina':
      return { chapeu: k % 4 === 3 ? 'nenhum' : 'capacete', corDoChapeu: k % 5 === 0 ? FAIXA_CLARA : CAPACETE, detalhe: k % 3 === 2 ? 'camiseta' : 'refletivo', corDoDetalhe: REFLETIVO }
    case 'militar':
      return { chapeu: k % 4 === 3 ? 'nenhum' : 'quepe', corDoChapeu: FARDA, detalhe: 'coleteDeBolsos', corDoDetalhe: FARDA }
    case 'porto':
      return { chapeu: k % 3 === 0 ? 'nenhum' : 'bone', corDoChapeu: bone, detalhe: cara % 2 === 0 ? 'coleteDoPorto' : 'camiseta', corDoDetalhe: REFLETIVO }
    case 'templo':
      return { ...semChapeu, detalhe: k % 3 === 2 ? 'camiseta' : 'colarinho', corDoDetalhe: FAIXA_CLARA }
    case 'castelo':
      return { ...semChapeu, detalhe: 'terno', corDoDetalhe: escolha(GRAVATAS, k) }
    case 'campo':
      return { chapeu: k % 3 === 2 ? 'nenhum' : 'bone', corDoChapeu: bone, detalhe: k % 4 === 3 ? 'camiseta' : 'xadrez', corDoDetalhe: camisa }
    case 'cidade':
    default:
      return {
        chapeu: k % 4 === 1 ? 'bone' : 'nenhum',
        corDoChapeu: bone,
        detalhe: escolha(['jaqueta', 'moletom', 'jaqueta', 'camiseta'] as const, k),
        corDoDetalhe: camisa,
        ...(k % 5 === 2 ? { mochila: escolha(MOCHILAS, k) } : {}),
      }
  }
}

function risco(q: CanvasRenderingContext2D, largura: number, cor: string, pontos: readonly (readonly [number, number])[]): void {
  q.lineWidth = largura
  q.strokeStyle = cor
  q.beginPath()
  pontos.forEach(([x, y], i) => (i === 0 ? q.moveTo(x, y) : q.lineTo(x, y)))
  q.stroke()
}

/** O V da gola, do pescoço ao meio do peito. */
function abertura(q: CanvasRenderingContext2D, cor: string, meiaLargura: number, ate: number): void {
  q.fillStyle = cor
  q.beginPath()
  q.moveTo(-meiaLargura, -0.04)
  q.lineTo(meiaLargura, -0.04)
  q.lineTo(0, ate)
  q.closePath()
  q.fill()
}

/** A peça no peito (o peito já está no recorte). */
export function detalheDeHoje(q: CanvasRenderingContext2D, detalhe: DetalheDeHoje, roupa: string, cor: string): void {
  switch (detalhe) {
    case 'jaqueta':
      // Aberta: a camisa no meio, a gola virada e o zíper dos dois lados.
      q.fillStyle = cor
      q.fillRect(-0.06, -0.05, 0.12, 0.4)
      for (const lado of [-1, 1]) {
        risco(q, 0.022, tom(roupa, -0.42), [[lado * 0.062, 0], [lado * 0.066, 0.34]])
        q.fillStyle = tom(roupa, 0.2)
        q.beginPath()
        q.moveTo(lado * 0.05, -0.04)
        q.lineTo(lado * 0.125, -0.02)
        q.lineTo(lado * 0.072, 0.095)
        q.closePath()
        q.fill()
        risco(q, 0.018, tom(roupa, -0.34), [[lado * 0.105, 0.215], [lado * 0.165, 0.2]])
      }
      return
    case 'moletom':
      // O bolso de canguru e os dois cordões.
      q.fillStyle = tom(roupa, -0.2)
      q.beginPath()
      q.moveTo(-0.075, 0.175)
      q.lineTo(0.075, 0.175)
      q.lineTo(0.12, 0.31)
      q.lineTo(-0.12, 0.31)
      q.closePath()
      q.fill()
      for (const lado of [-1, 1]) risco(q, 0.017, '#ded8c8', [[lado * 0.03, 0.03], [lado * 0.036, 0.135]])
      return
    case 'camiseta':
      // Só a gola redonda e a manga curta: é a roupa mais lisa da rua.
      q.lineWidth = 0.026
      q.strokeStyle = tom(roupa, -0.36)
      q.beginPath()
      q.arc(0, -0.035, 0.088, 0.1, Math.PI - 0.1)
      q.stroke()
      return
    case 'refletivo':
    case 'coleteDoPorto': {
      q.fillStyle = cor
      q.fillRect(-0.165, -0.05, 0.33, 0.4)
      abertura(q, roupa, 0.07, 0.11)
      risco(q, 0.016, tom(cor, -0.45), [[0, 0.11], [0, 0.34]])
      if (detalhe === 'refletivo') {
        risco(q, 0.036, FAIXA_CLARA, [[-0.17, 0.225], [0.17, 0.225]])
        for (const lado of [-1, 1]) risco(q, 0.034, FAIXA_CLARA, [[lado * 0.112, -0.05], [lado * 0.112, 0.225]])
        return
      }
      // O salva-vidas: gomos deitados e as duas fivelas.
      for (const y of [0.13, 0.2, 0.27]) risco(q, 0.014, tom(cor, -0.32), [[-0.165, y], [0.165, y]])
      q.fillStyle = tom(cor, -0.55)
      for (const y of [0.15, 0.235]) q.fillRect(-0.03, y, 0.06, 0.03)
      return
    }
    case 'coleteDeBolsos':
      q.fillStyle = cor
      q.fillRect(-0.15, -0.05, 0.3, 0.4)
      abertura(q, tom(roupa, 0.1), 0.055, 0.05)
      q.fillStyle = tom(cor, 0.16)
      for (const x of [-0.12, -0.035, 0.05]) q.fillRect(x, 0.17, 0.07, 0.085)
      risco(q, 0.014, tom(cor, -0.4), [[-0.15, 0.13], [0.15, 0.13]])
      return
    case 'colarinho':
      // A gola fechada com o quadradinho claro no meio.
      risco(q, 0.05, tom(roupa, -0.42), [[-0.09, 0.012], [0, 0.035], [0.09, 0.012]])
      q.fillStyle = cor
      q.fillRect(-0.026, 0.006, 0.052, 0.046)
      risco(q, 0.014, tom(roupa, -0.36), [[0, 0.07], [0, 0.34]])
      return
    case 'terno':
      abertura(q, FAIXA_CLARA, 0.085, 0.19)
      q.fillStyle = cor
      q.beginPath()
      q.moveTo(-0.018, 0.012)
      q.lineTo(0.018, 0.012)
      q.lineTo(0.026, 0.14)
      q.lineTo(0, 0.18)
      q.lineTo(-0.026, 0.14)
      q.closePath()
      q.fill()
      for (const lado of [-1, 1]) {
        q.fillStyle = tom(roupa, -0.3)
        q.beginPath()
        q.moveTo(lado * 0.075, -0.04)
        q.lineTo(lado * 0.14, 0.03)
        q.lineTo(lado * 0.095, 0.07)
        q.lineTo(0, 0.2)
        q.closePath()
        q.fill()
      }
      q.fillStyle = tom(roupa, -0.5)
      bola(q, 0, 0.245, 0.013)
      q.fill()
      return
    case 'xadrez':
      q.globalAlpha = 0.5
      for (const x of [-0.15, -0.05, 0.05, 0.15]) risco(q, 0.03, tom(roupa, -0.36), [[x, -0.05], [x, 0.35]])
      for (const y of [0.05, 0.14, 0.23]) risco(q, 0.03, tom(roupa, -0.36), [[-0.3, y], [0.3, y]])
      q.globalAlpha = 0.42
      for (const x of [-0.1, 0, 0.1]) risco(q, 0.012, cor, [[x, -0.05], [x, 0.35]])
      for (const y of [0.095, 0.185, 0.275]) risco(q, 0.012, cor, [[-0.3, y], [0.3, y]])
      q.globalAlpha = 1
  }
}

/** O chapéu. A tinta e o traço já estão na cor dele. */
export function chapeuDeHoje(q: CanvasRenderingContext2D, chapeu: ChapeuDeHoje, cor: string): void {
  switch (chapeu) {
    case 'bone':
      q.beginPath()
      q.arc(0, -0.195, 0.14, Math.PI, VOLTA)
      q.closePath()
      q.fill()
      q.stroke()
      // A aba, para a frente e um pouco de lado.
      q.fillStyle = tom(cor, -0.18)
      q.beginPath()
      q.ellipse(0.03, -0.185, 0.125, 0.042, 0.1, 0, VOLTA)
      q.fill()
      q.stroke()
      q.fillStyle = tom(cor, 0.2)
      bola(q, 0, -0.325, 0.016)
      q.fill()
      return
    case 'capacete':
      q.beginPath()
      q.arc(0, -0.195, 0.15, Math.PI, VOLTA)
      q.closePath()
      q.fill()
      q.stroke()
      q.beginPath()
      q.ellipse(0, -0.19, 0.172, 0.04, 0, 0, VOLTA)
      q.fill()
      q.stroke()
      // A nervura do meio e o brilho do plástico.
      q.fillStyle = tom(cor, -0.16)
      q.fillRect(-0.022, -0.34, 0.044, 0.125)
      q.fillStyle = 'rgba(255,255,255,.42)'
      q.beginPath()
      q.ellipse(-0.075, -0.275, 0.03, 0.018, -0.7, 0, VOLTA)
      q.fill()
      return
    case 'quepe':
      q.beginPath()
      q.ellipse(0, -0.275, 0.165, 0.07, 0, 0, VOLTA)
      q.fill()
      q.stroke()
      q.fillStyle = tom(cor, -0.34)
      q.fillRect(-0.125, -0.25, 0.25, 0.045)
      q.beginPath()
      q.ellipse(0, -0.195, 0.115, 0.036, 0, 0, Math.PI)
      q.fill()
      q.stroke()
  }
}

/** O capuz do moletom caído atrás do pescoço: aparece dos dois lados da cabeça. */
export function capuzNasCostas(q: CanvasRenderingContext2D, roupa: string): void {
  q.fillStyle = tom(roupa, -0.1)
  q.strokeStyle = contorno(roupa)
  q.lineWidth = 0.028
  q.beginPath()
  q.ellipse(0, -0.062, 0.152, 0.082, 0, 0, VOLTA)
  q.fill()
  q.stroke()
  q.fillStyle = tom(roupa, -0.42)
  q.beginPath()
  q.ellipse(0, -0.072, 0.108, 0.052, 0, 0, VOLTA)
  q.fill()
}

/** O volume da mochila, atrás dos ombros. */
export function mochilaNasCostas(q: CanvasRenderingContext2D, cor: string): void {
  q.fillStyle = cor
  q.strokeStyle = contorno(cor)
  q.lineWidth = 0.035
  q.beginPath()
  q.roundRect(-0.225, -0.1, 0.45, 0.3, 0.09)
  q.fill()
  q.stroke()
}

export function alcasDaMochila(q: CanvasRenderingContext2D, cor: string): void {
  q.lineCap = 'round'
  for (const lado of [-1, 1]) {
    risco(q, 0.058, contorno(cor), [[lado * 0.125, 0], [lado * 0.14, 0.2]])
    risco(q, 0.036, tom(cor, 0.12), [[lado * 0.125, 0], [lado * 0.14, 0.2]])
  }
}
