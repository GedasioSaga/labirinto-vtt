import { PASSO_DO_FLUXO, TAMANHO_DA_CAIXA } from './arrumarFluxo'
import type { Ponto } from './posicoesDaTeia'

/**
 * O DESENHO DE UMA SETA DO FLUXO, só pelo lugar das duas caixas: sai de baixo de
 * uma e chega em cima da outra. A que pula fileiras desvia das caixas que estão
 * no caminho; a que volta para cima dá a volta por fora.
 */

const { w: L, h: A } = TAMANHO_DA_CAIXA
/** A ponta para um pouco antes da borda. */
const RESPIRO = 5
const TAMANHO_DA_PONTA = 9
const ABERTURA_DA_PONTA = 0.5

export interface SetaDesenhada {
  readonly d: string
  /** Onde fica o que está escrito nela. */
  readonly rotulo: Ponto
  /** Na seta que desvia, o que está escrito se abre para fora (1 = direita, -1 = esquerda); 0 = no meio dela. */
  readonly abre: -1 | 0 | 1
  readonly curva: readonly [Ponto, Ponto, Ponto, Ponto]
}

export function pontoDaCurva([p0, p1, p2, p3]: SetaDesenhada['curva'], t: number): Ponto {
  const s = 1 - t
  const em = (a: number, b: number, c: number, d: number) => s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d
  return { x: em(p0.x, p1.x, p2.x, p3.x), y: em(p0.y, p1.y, p2.y, p3.y) }
}

/** Os desvios que a seta tenta, do mais reto ao mais aberto, até não passar por trás de ninguém. */
const DESVIOS = [0, 0.86, -0.86, 1.5, -1.5, 2.2, -2.2].map((quanto) => quanto * L)
const PASSOS_DO_DESVIO = [0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85]
const FOLGA_DO_DESVIO = 8

/** O vão entre duas caixas da mesma fileira em que cabe o que está escrito; num menor, ele sobe para cima delas. */
const VAO_DO_ROTULO = 200
const ACIMA_DAS_CAIXAS = 16

/** `sobe`: a altura do que está escrito, quando não cabe na própria seta. */
type Tracado = Pick<SetaDesenhada, 'curva' | 'abre'> & { readonly sobe?: number }

function tracoEntre(a: Ponto, b: Ponto, outras: Iterable<Ponto>): Tracado {
  const altura = b.y - a.y - A
  if (altura >= 20) {
    const puxa = Math.max(26, Math.min(altura * 0.5, 130))
    const desviada = (fora: number): SetaDesenhada['curva'] => [
      { x: a.x, y: a.y + A / 2 },
      { x: a.x + fora, y: a.y + A / 2 + puxa },
      { x: b.x + fora, y: b.y - A / 2 - puxa },
      { x: b.x, y: b.y - A / 2 - RESPIRO },
    ]
    // Só a que pula fileiras tem quem passe no meio.
    const noMeio = altura > PASSO_DO_FLUXO.y ? [...outras].filter((outra) => outra.y > a.y + A && outra.y < b.y - A) : []
    if (noMeio.length === 0) return { curva: desviada(0), abre: 0 }
    const livre = (curva: SetaDesenhada['curva']) =>
      PASSOS_DO_DESVIO.every((t) => {
        const { x, y } = pontoDaCurva(curva, t)
        return !noMeio.some((outra) => Math.abs(outra.x - x) < L / 2 + FOLGA_DO_DESVIO && Math.abs(outra.y - y) < A / 2 + FOLGA_DO_DESVIO)
      })
    // Entre dois desvios iguais, o do lado de onde ela sai.
    const lado = a.x < b.x ? -1 : 1
    const fora = DESVIOS.map((quanto) => quanto * lado).find((quanto) => livre(desviada(quanto))) ?? 0
    return { curva: desviada(fora), abre: fora === 0 ? 0 : fora > 0 ? 1 : -1 }
  }
  if (Math.abs(b.y - a.y) < A && Math.abs(b.x - a.x) > L) {
    const lado = b.x > a.x ? 1 : -1
    const puxa = Math.max(20, (Math.abs(b.x - a.x) - L) * 0.45)
    const curva: SetaDesenhada['curva'] = [
      { x: a.x + (lado * L) / 2, y: a.y },
      { x: a.x + lado * (L / 2 + puxa), y: a.y },
      { x: b.x - lado * (L / 2 + puxa), y: b.y },
      { x: b.x - lado * (L / 2 + RESPIRO), y: b.y },
    ]
    const cabe = Math.abs(b.x - a.x) - L >= VAO_DO_ROTULO
    return { curva, abre: 0, ...(cabe ? {} : { sobe: Math.min(a.y, b.y) - A / 2 - ACIMA_DAS_CAIXAS }) }
  }
  const porFora = Math.max(a.x, b.x) + L / 2 + 84
  const curva: SetaDesenhada['curva'] = [
    { x: a.x + L / 2, y: a.y },
    { x: porFora, y: a.y },
    { x: porFora, y: b.y },
    { x: b.x + L / 2 + RESPIRO, y: b.y },
  ]
  return { curva, abre: 1 }
}

const n = (valor: number) => valor.toFixed(1)

/**
 * `saidas` e `entradas`: quantas setas saem de `a` e chegam em `b`; o que está escrito fica do lado em que não encosta no
 * da vizinha. `outras`: as caixas da folha, para a seta comprida não passar por trás delas.
 */
export function desenharSeta(a: Ponto, b: Ponto, saidas = 1, entradas = 1, outras: Iterable<Ponto> = []): SetaDesenhada {
  const { curva, abre, sobe } = tracoEntre(a, b, outras)
  const [p0, p1, p2, p3] = curva
  const rumo = Math.atan2(p3.y - p2.y, p3.x - p2.x)
  const asa = (abre: number) => `${n(p3.x - Math.cos(rumo + abre) * TAMANHO_DA_PONTA)} ${n(p3.y - Math.sin(rumo + abre) * TAMANHO_DA_PONTA)}`
  return {
    d: `M${n(p0.x)} ${n(p0.y)}C${n(p1.x)} ${n(p1.y)} ${n(p2.x)} ${n(p2.y)} ${n(p3.x)} ${n(p3.y)}M${asa(ABERTURA_DA_PONTA)}L${n(p3.x)} ${n(p3.y)}L${asa(-ABERTURA_DA_PONTA)}`,
    rotulo: sobe === undefined ? pontoDaCurva(curva, saidas > 1 ? 0.62 : entradas > 1 ? 0.38 : 0.5) : { x: (a.x + b.x) / 2, y: sobe },
    abre,
    curva,
  }
}
