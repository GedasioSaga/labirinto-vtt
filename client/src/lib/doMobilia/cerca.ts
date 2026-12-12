import { CURVE_EPSILON_PX, curvaForTurnDegrees, stairArcOf, stairArcPoint, type StairArc } from '../stairCurve'
import { ESPESSURA_DA_CERCA_EM_CASAS, pontosDaElipse } from './catalogo'
import { ANGULO_DO_PEDACO_DO_CONTORNO, ANGULO_DO_PEDACO_DO_FIO, LADOS_DO_MOURAO, RAIO_DO_MOURAO, contorno, tamanhoDesenhavel, type TracoDoGlifo } from './tracosDoGlifo'

/*
 * A CERCA desenhada (saiu de `lib/mobilia.ts` na Fase 3 da arrumação): o eixo
 * do trecho, os mourões, o fio, o arco da cerca curva e o contorno de clique.
 */

/** Mourões da cerca (centros, no referencial do objeto), o raio de todos eles e o arco da cerca curva. */
export interface GeometriaDaCerca {
  mouroes: { x: number; y: number }[]
  raio: number
  /** O arco que passa pelos centros dos mourões; `null` na cerca reta. */
  arco: StairArc | null
}

/** O eixo do trecho, no referencial do objeto: a corda de mourão a mourão das pontas. */
interface EixoDaCerca {
  deitada: boolean
  espessura: number
  raio: number
  /** Centro do mourão da primeira ponta, ao longo do comprimento. */
  primeiro: number
  /** Comprimento da corda, do centro do primeiro mourão ao do último. */
  vao: number
  umaCasa: number
}

function eixoDaCerca(largura: number, altura: number): EixoDaCerca | null {
  if (!tamanhoDesenhavel(largura, altura)) return null
  const deitada = largura >= altura
  const comprimento = deitada ? largura : altura
  const espessura = deitada ? altura : largura
  const raio = espessura * RAIO_DO_MOURAO
  return {
    deitada,
    espessura,
    raio,
    primeiro: -comprimento / 2 + raio,
    vao: comprimento - 2 * raio,
    umaCasa: espessura / ESPESSURA_DA_CERCA_EM_CASAS,
  }
}

/**
 * A corda da cerca (de mourão a mourão das pontas, no referencial do objeto) e
 * a normal dela: o lado para onde a volta positiva arqueia — para baixo na
 * deitada, para a esquerda na em pé (a normal da corda da escada, `stairChord`).
 * É o que a alça de curvar lê (`lib/cercaCurva.ts`). Tamanho não desenhável não
 * tem corda.
 */
export function cordaDaCerca(largura: number, altura: number): { comprimento: number; normal: { x: number; y: number } } | null {
  const eixo = eixoDaCerca(largura, altura)
  if (eixo === null) return null
  return { comprimento: eixo.vao, normal: eixo.deitada ? { x: 0, y: 1 } : { x: -1, y: 0 } }
}

/**
 * O arco da cerca de volta `volta` (graus): passa pelos centros dos mourões das
 * pontas, com a flecha da escada (`curvaForTurnDegrees`, até meia volta).
 * `null` na reta — volta zero, inválida ou de flecha pequena demais para se ver
 * (`CURVE_EPSILON_PX`, a régua da escada).
 */
function arcoDaCerca(eixo: EixoDaCerca, volta: number): StairArc | null {
  const flecha = curvaForTurnDegrees(volta, eixo.vao)
  if (Math.abs(flecha) < CURVE_EPSILON_PX) return null
  const { primeiro, vao } = eixo
  const corda = eixo.deitada ? { x1: primeiro, y1: 0, x2: primeiro + vao, y2: 0 } : { x1: 0, y1: primeiro, x2: 0, y2: primeiro + vao }
  return stairArcOf(corda, flecha)
}

/**
 * Cerca vista de cima: mourões redondos no eixo do trecho, um em cada ponta e
 * um a cada ~1 casa, ligados por um fio (`tracosDaCerca`). O comprimento é o
 * lado maior — esticada na altura, a cerca corre na vertical.
 *
 * A geometria não recebe a grade, então a régua é a própria ESPESSURA: no
 * padrão ela é 1/4 de casa, e 1 casa = espessura / ESPESSURA_DA_CERCA_EM_CASAS.
 * O mestre estica a cerca no comprimento e quase nunca na espessura, então o
 * espaçamento continua ~1 casa em qualquer tamanho; se engrossar a cerca,
 * mourões e vãos crescem junto, o que também lê bem. Os mourões das pontas
 * encostam na borda do trecho por dentro e os vãos são iguais; mínimo de 2
 * mourões. Tamanho não desenhável não tem geometria (`null`).
 *
 * CERCA CURVA (`volta` em graus, `Prop.mobiliaCurva`): os mourões das pontas
 * ficam onde estão na reta e os outros se repartem pelo ARCO, ~1 casa de arco
 * entre vizinhos — a cerca curva tem mais mourões que a corda pediria. Sem
 * volta, a conta é a da reta, número por número.
 */
export function geometriaDaCerca(largura: number, altura: number, volta = 0): GeometriaDaCerca | null {
  const eixo = eixoDaCerca(largura, altura)
  if (eixo === null) return null
  const { deitada, raio, primeiro, vao, umaCasa } = eixo
  const arco = arcoDaCerca(eixo, volta)
  if (arco !== null) return { mouroes: mouroesNoArco(arco, eixo), raio, arco }
  const vaos = Math.max(1, Math.round(vao / umaCasa))
  const mouroes: { x: number; y: number }[] = []
  for (let i = 0; i <= vaos; i += 1) {
    const u = primeiro + (vao * i) / vaos
    mouroes.push(deitada ? { x: u, y: 0 } : { x: 0, y: u })
  }
  return { mouroes, raio, arco: null }
}

/** Mourões da cerca curva: as pontas exatas (as da reta) e os do meio a passos iguais de arco. */
function mouroesNoArco(arco: StairArc, eixo: EixoDaCerca): { x: number; y: number }[] {
  const { deitada, primeiro, vao, umaCasa } = eixo
  const vaos = Math.max(1, Math.round((arco.radius * Math.abs(arco.sweep)) / umaCasa))
  const ponta = (u: number) => (deitada ? { x: u, y: 0 } : { x: 0, y: u })
  const mouroes = [ponta(primeiro)]
  for (let i = 1; i < vaos; i += 1) mouroes.push(stairArcPoint(arco, i / vaos))
  mouroes.push(ponta(primeiro + vao))
  return mouroes
}

/** Ponto do círculo do arco no ângulo `angulo` (radianos de tela), a `raio` do centro. */
function noAngulo(arco: StairArc, angulo: number, raio = arco.radius): { x: number; y: number } {
  return { x: arco.center.x + Math.cos(angulo) * raio, y: arco.center.y + Math.sin(angulo) * raio }
}

/**
 * O fio da cerca curva: entre cada par de mourões vizinhos, o arco de borda a
 * borda (recuado o ângulo cuja corda é o raio do mourão), em pedaços de no
 * máximo `ANGULO_DO_PEDACO_DO_FIO`.
 */
function fioNoArco(arco: StairArc, vaos: number, raio: number): TracoDoGlifo[] {
  const sentido = Math.sign(arco.sweep)
  const recuo = 2 * Math.asin(Math.min(1, raio / (2 * arco.radius)))
  const passo = arco.sweep / vaos
  const fio: TracoDoGlifo[] = []
  for (let i = 0; i < vaos; i += 1) {
    const de = arco.startAngle + passo * i + sentido * recuo
    const ate = arco.startAngle + passo * (i + 1) - sentido * recuo
    if ((ate - de) * sentido <= 0) continue
    const pedacos = Math.max(1, Math.ceil(Math.abs(ate - de) / ANGULO_DO_PEDACO_DO_FIO))
    let anterior = noAngulo(arco, de)
    for (let k = 1; k <= pedacos; k += 1) {
      const proximo = noAngulo(arco, de + ((ate - de) * k) / pedacos)
      fio.push({ x1: anterior.x, y1: anterior.y, x2: proximo.x, y2: proximo.y })
      anterior = proximo
    }
  }
  return fio
}

/**
 * Onde a cerca está, como polígono fechado no referencial do objeto: na reta, o
 * retângulo do objeto (o de sempre); na curva, a mesma faixa DOBRADA no arco —
 * da espessura do objeto, indo um raio de mourão além de cada mourão da ponta,
 * como o retângulo vai. É o que o clique, a borracha, a seleção por área e o
 * destaque de seleção usam na cerca curva (`lib/cercaCurva.ts`). Tamanho não
 * desenhável não tem contorno (lista vazia).
 */
export function contornoDaCerca(largura: number, altura: number, volta: number): { x: number; y: number }[] {
  const eixo = eixoDaCerca(largura, altura)
  if (eixo === null) return []
  const arco = arcoDaCerca(eixo, volta)
  if (arco === null) {
    return [
      { x: -largura / 2, y: -altura / 2 },
      { x: largura / 2, y: -altura / 2 },
      { x: largura / 2, y: altura / 2 },
      { x: -largura / 2, y: altura / 2 },
    ]
  }
  const alem = Math.sign(arco.sweep) * (eixo.raio / arco.radius)
  const inicio = arco.startAngle - alem
  const giro = arco.sweep + 2 * alem
  const pedacos = Math.max(2, Math.ceil(Math.abs(giro) / ANGULO_DO_PEDACO_DO_CONTORNO))
  const fora = arco.radius + eixo.espessura / 2
  const dentro = Math.max(0, arco.radius - eixo.espessura / 2)
  const angulos = Array.from({ length: pedacos + 1 }, (_, k) => inicio + (giro * k) / pedacos)
  return [...angulos.map((a) => noAngulo(arco, a, fora)), ...[...angulos].reverse().map((a) => noAngulo(arco, a, dentro))]
}

/**
 * Glifo da cerca: o contorno de cada mourão e UM fio no eixo, em pedaços de
 * borda a borda entre mourões vizinhos (o fio não risca por dentro do
 * círculo). Sem ripas nem caixa atrás (`ehMovelVazado`): o chão aparece entre
 * os mourões. Na cerca curva o fio segue o arco em pedaços curtos (`fioNoArco`).
 */
export function tracosDaCerca(largura: number, altura: number, volta: number): TracoDoGlifo[] {
  const geometria = geometriaDaCerca(largura, altura, volta)
  if (geometria === null) return []
  const { mouroes, raio, arco } = geometria
  const deitada = largura >= altura
  const circulo = pontosDaElipse(2 * raio, 2 * raio, LADOS_DO_MOURAO)
  const circulos = mouroes.flatMap((m) => contorno(circulo.map((p) => ({ x: m.x + p.x, y: m.y + p.y }))))
  if (arco !== null) return [...circulos, ...fioNoArco(arco, mouroes.length - 1, raio)]
  const fio: TracoDoGlifo[] = []
  for (let i = 1; i < mouroes.length; i += 1) {
    const de = mouroes[i - 1]
    const ate = mouroes[i]
    fio.push(
      deitada
        ? { x1: de.x + raio, y1: 0, x2: ate.x - raio, y2: 0 }
        : { x1: 0, y1: de.y + raio, x2: 0, y2: ate.y - raio },
    )
  }
  return [...circulos, ...fio]
}
