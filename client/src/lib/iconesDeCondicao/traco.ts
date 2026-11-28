import type { ConditionSymbol, ConditionSymbolDot, ConditionSymbolPoint, ConditionSymbolStroke } from '../tokenConditions'

/**
 * O IDIOMA DOS ÍCONES DO CATÁLOGO (pedido de 28/11/2026: "coloque vários ícones que eles possam usar,
 * muitos mesmo"). Cada ícone se escreve como o `d` de um SVG, num quadrado de -10 a 10 com o y para baixo
 * (o centro da pastilha é 0,0), e vira aqui o desenho que a pastilha já sabe pintar (`ConditionSymbol`:
 * polilinhas no traço grosso, polígonos cheios e pontos), no quadrado -1..1. É a mesma fonte que o mapa
 * (`pixi/drawTokenConditions.ts`) e o SVG do painel (`components/PastilhaDeCondicao.tsx`) desenham, como os
 * 24 de antes: curva e arco viram polilinha fina aqui, e nenhum dos dois pintores precisou mudar.
 *
 * O traço sai com a espessura da pastilha (`CONDITION_GLYPH_STROKE_FRACTION`), uns 3,2 deste quadrado. Por
 * isso a regra de quem desenha: traços paralelos a 6 ou mais um do outro, furo de raio 1,4 ou mais, e nada
 * que precise de detalhe fino para ler em 16 px.
 */

/** O desenho de um ícone, sem a cor nem a tinta (essas são da condição). */
export type DesenhoDoIcone = Pick<ConditionSymbol, 'strokes' | 'solids' | 'dots'>

/** Ponto, círculo ou furo: [x, y, raio], no quadrado de -10 a 10. */
export type Circulo = readonly [number, number, number]

/** As partes de um ícone, no quadrado de -10 a 10. */
export interface PartesDoIcone {
  /** Traços: cada subcaminho vira uma polilinha no traço da pastilha; `Z` fecha o contorno. */
  readonly t?: readonly string[]
  /** Formas cheias: cada subcaminho vira um polígono pintado na tinta. Furo só redondo, no `f`. */
  readonly c?: readonly string[]
  /** Pontos cheios na tinta. */
  readonly p?: readonly Circulo[]
  /** Furos na cor da própria pastilha, pintados por último (por cima dos traços também). */
  readonly f?: readonly Circulo[]
}

/** Meia-aresta do quadrado em que os ícones são escritos: 10 aqui é 1 na pastilha. */
const LADO = 10
/** Passo dos arcos (15°) e o pedaço de curva que vira um segmento: polilinha que lê como curva em 48 px. */
const PASSO_DO_ARCO = Math.PI / 12
const SEGMENTO_DA_CURVA = 1.4
const SEGMENTOS_MIN = 3
const SEGMENTOS_MAX = 24

const TOKENS = /[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g
const LETRA = /^[A-Za-z]$/

interface Ponto {
  x: number
  y: number
}

interface Subcaminho {
  pontos: Ponto[]
  fechado: boolean
}

function distancia(a: Ponto, b: Ponto): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

function segmentosPara(comprimento: number): number {
  return Math.min(SEGMENTOS_MAX, Math.max(SEGMENTOS_MIN, Math.ceil(comprimento / SEGMENTO_DA_CURVA)))
}

function cubica(p0: Ponto, p1: Ponto, p2: Ponto, p3: Ponto): Ponto[] {
  const passos = segmentosPara(distancia(p0, p1) + distancia(p1, p2) + distancia(p2, p3))
  return Array.from({ length: passos }, (_, indice) => {
    const t = (indice + 1) / passos
    const u = 1 - t
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    }
  })
}

function quadratica(p0: Ponto, p1: Ponto, p2: Ponto): Ponto[] {
  const passos = segmentosPara(distancia(p0, p1) + distancia(p1, p2))
  return Array.from({ length: passos }, (_, indice) => {
    const t = (indice + 1) / passos
    const u = 1 - t
    return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y }
  })
}

function anguloEntre(ux: number, uy: number, vx: number, vy: number): number {
  return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
}

/** O arco do SVG (`A`), do ponto inicial ao final, pela conversão do centro (SVG 1.1, apêndice F.6.5). */
function arco(de: Ponto, raioX: number, raioY: number, giroGraus: number, grande: boolean, horario: boolean, ate: Ponto): Ponto[] {
  if (raioX === 0 || raioY === 0 || (de.x === ate.x && de.y === ate.y)) return [ate]
  const giro = (giroGraus * Math.PI) / 180
  const cos = Math.cos(giro)
  const sen = Math.sin(giro)
  const meioX = (de.x - ate.x) / 2
  const meioY = (de.y - ate.y) / 2
  const x1 = cos * meioX + sen * meioY
  const y1 = -sen * meioX + cos * meioY
  let rx = Math.abs(raioX)
  let ry = Math.abs(raioY)
  const excesso = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry)
  if (excesso > 1) {
    rx *= Math.sqrt(excesso)
    ry *= Math.sqrt(excesso)
  }
  const numerador = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1
  const denominador = rx * rx * y1 * y1 + ry * ry * x1 * x1
  const fator = (grande === horario ? -1 : 1) * Math.sqrt(Math.max(0, numerador / denominador))
  const cx1 = (fator * rx * y1) / ry
  const cy1 = (-fator * ry * x1) / rx
  const cx = cos * cx1 - sen * cy1 + (de.x + ate.x) / 2
  const cy = sen * cx1 + cos * cy1 + (de.y + ate.y) / 2
  const inicio = anguloEntre(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry)
  let volta = anguloEntre((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry)
  if (!horario && volta > 0) volta -= 2 * Math.PI
  else if (horario && volta < 0) volta += 2 * Math.PI
  const passos = Math.max(2, Math.ceil(Math.abs(volta) / PASSO_DO_ARCO))
  return Array.from({ length: passos }, (_, indice) => {
    if (indice === passos - 1) return ate
    const angulo = inicio + (volta * (indice + 1)) / passos
    return {
      x: cx + rx * Math.cos(angulo) * cos - ry * Math.sin(angulo) * sen,
      y: cy + rx * Math.cos(angulo) * sen + ry * Math.sin(angulo) * cos,
    }
  })
}

/**
 * Os subcaminhos de um `d` do SVG, já em polilinha: M L H V C S Q T A Z, maiúsculo (absoluto) e minúsculo
 * (relativo), com a repetição implícita do comando. Caminho malformado lança: o teste do catálogo o pega.
 */
export function subcaminhosDe(caminho: string): Subcaminho[] {
  const tokens = caminho.match(TOKENS) ?? []
  const saida: Subcaminho[] = []
  let atual: Ponto[] = []
  let ponto: Ponto = { x: 0, y: 0 }
  let inicio: Ponto = { x: 0, y: 0 }
  let controle: Ponto = { x: 0, y: 0 }
  let anterior = ''
  let comando = ''
  let indice = 0

  const numero = (): number => {
    const token = tokens[indice]
    indice += 1
    const valor = Number(token)
    if (token === undefined || LETRA.test(token) || !Number.isFinite(valor)) throw new Error(`Caminho de ícone malformado: "${caminho}"`)
    return valor
  }
  const absoluto = (relativo: boolean): Ponto => {
    const x = numero()
    const y = numero()
    return relativo ? { x: ponto.x + x, y: ponto.y + y } : { x, y }
  }
  const encerrar = (fechado: boolean): void => {
    if (atual.length > 1) saida.push({ pontos: atual, fechado })
    atual = []
  }
  const ir = (pontos: readonly Ponto[], ultimoControle: Ponto): void => {
    if (atual.length === 0) atual.push(ponto)
    atual.push(...pontos)
    controle = ultimoControle
    ponto = pontos[pontos.length - 1] ?? ponto
  }

  while (indice < tokens.length) {
    const token = tokens[indice] ?? ''
    if (LETRA.test(token)) {
      comando = token
      indice += 1
    } else if (comando === '' || comando === 'Z' || comando === 'z') {
      throw new Error(`Caminho de ícone malformado: "${caminho}"`)
    }
    const relativo = comando === comando.toLowerCase()
    const letra = comando.toUpperCase()
    if (letra === 'M') {
      encerrar(false)
      ponto = absoluto(relativo)
      inicio = ponto
      controle = ponto
      atual = [ponto]
      comando = relativo ? 'l' : 'L'
    } else if (letra === 'L') {
      const alvo = absoluto(relativo)
      ir([alvo], alvo)
    } else if (letra === 'H') {
      const x = numero()
      const alvo = { x: relativo ? ponto.x + x : x, y: ponto.y }
      ir([alvo], alvo)
    } else if (letra === 'V') {
      const y = numero()
      const alvo = { x: ponto.x, y: relativo ? ponto.y + y : y }
      ir([alvo], alvo)
    } else if (letra === 'C' || letra === 'S') {
      const espelhado = /[CS]/i.test(anterior) ? { x: 2 * ponto.x - controle.x, y: 2 * ponto.y - controle.y } : ponto
      const primeiro = letra === 'C' ? absoluto(relativo) : espelhado
      const segundo = absoluto(relativo)
      const alvo = absoluto(relativo)
      ir(cubica(ponto, primeiro, segundo, alvo), segundo)
    } else if (letra === 'Q' || letra === 'T') {
      const espelhado = /[QT]/i.test(anterior) ? { x: 2 * ponto.x - controle.x, y: 2 * ponto.y - controle.y } : ponto
      const meio = letra === 'Q' ? absoluto(relativo) : espelhado
      const alvo = absoluto(relativo)
      ir(quadratica(ponto, meio, alvo), meio)
    } else if (letra === 'A') {
      const raioX = numero()
      const raioY = numero()
      const giro = numero()
      const grande = numero() !== 0
      const horario = numero() !== 0
      const alvo = absoluto(relativo)
      ir(arco(ponto, raioX, raioY, giro, grande, horario, alvo), alvo)
    } else if (letra === 'Z') {
      encerrar(true)
      ponto = inicio
      controle = inicio
    } else {
      throw new Error(`Comando "${comando}" fora do idioma dos ícones: "${caminho}"`)
    }
    anterior = letra
  }
  encerrar(false)
  return saida
}

function normalizado(valor: number): number {
  return Number((valor / LADO).toFixed(3))
}

/** Os pontos no quadrado -1..1, sem ponto repetido em seguida (nem o fim que volta ao começo do contorno). */
function pontosDaPastilha(pontos: readonly Ponto[], fechado: boolean): ConditionSymbolPoint[] {
  const saida: ConditionSymbolPoint[] = []
  for (const ponto of pontos) {
    const novo = { x: normalizado(ponto.x), y: normalizado(ponto.y) }
    const ultimo = saida[saida.length - 1]
    if (ultimo === undefined || ultimo.x !== novo.x || ultimo.y !== novo.y) saida.push(novo)
  }
  const primeiro = saida[0]
  const ultimo = saida[saida.length - 1]
  if (fechado && saida.length > 2 && primeiro !== undefined && ultimo !== undefined && primeiro.x === ultimo.x && primeiro.y === ultimo.y) saida.pop()
  return saida
}

function pontoDaPastilha([x, y, raio]: Circulo, furo: boolean): ConditionSymbolDot {
  const ponto = { x: normalizado(x), y: normalizado(y), r: normalizado(raio) }
  return furo ? { ...ponto, hole: true } : ponto
}

/** O desenho que a pastilha pinta, a partir das partes escritas no quadrado de -10 a 10. */
export function desenhoDasPartes(partes: PartesDoIcone): DesenhoDoIcone {
  const strokes: ConditionSymbolStroke[] = (partes.t ?? []).flatMap((caminho) =>
    subcaminhosDe(caminho).map((sub) => (sub.fechado ? { points: pontosDaPastilha(sub.pontos, true), closed: true } : { points: pontosDaPastilha(sub.pontos, false) })),
  )
  const solids = (partes.c ?? []).flatMap((caminho) => subcaminhosDe(caminho).map((sub) => pontosDaPastilha(sub.pontos, true)))
  const dots = [...(partes.p ?? []).map((ponto) => pontoDaPastilha(ponto, false)), ...(partes.f ?? []).map((furo) => pontoDaPastilha(furo, true))]
  return { strokes, ...(solids.length > 0 ? { solids } : {}), ...(dots.length > 0 ? { dots } : {}) }
}

// ─────────────────────────────────────────────────────────────────────────────
// Formas prontas para quem escreve os ícones (devolvem um `d`)
// ─────────────────────────────────────────────────────────────────────────────

/** Duas casas bastam no quadrado de -10 a 10 (a pastilha guarda três de -1..1). */
function n(valor: number): string {
  return String(Number(valor.toFixed(2)))
}

/** Ponto a `raio` do centro, no ângulo em graus (0 = leste, 90 = para baixo, como o y da tela). */
export function polar(cx: number, cy: number, raio: number, graus: number): [number, number] {
  const angulo = (graus * Math.PI) / 180
  return [cx + raio * Math.cos(angulo), cy + raio * Math.sin(angulo)]
}

/** Círculo inteiro, como contorno fechado (traço) ou disco (cheio). */
export function circulo(cx: number, cy: number, raio: number): string {
  return elipse(cx, cy, raio, raio)
}

export function elipse(cx: number, cy: number, rx: number, ry: number): string {
  return `M${n(cx - rx)} ${n(cy)} A${n(rx)} ${n(ry)} 0 1 0 ${n(cx + rx)} ${n(cy)} A${n(rx)} ${n(ry)} 0 1 0 ${n(cx - rx)} ${n(cy)} Z`
}

/** Arco aberto de círculo, de `de` a `ate` graus no sentido horário da tela. */
export function arcoDe(cx: number, cy: number, raio: number, de: number, ate: number): string {
  const [x1, y1] = polar(cx, cy, raio, de)
  const [x2, y2] = polar(cx, cy, raio, ate)
  const grande = Math.abs(ate - de) > 180 ? 1 : 0
  return `M${n(x1)} ${n(y1)} A${n(raio)} ${n(raio)} 0 ${grande} 1 ${n(x2)} ${n(y2)}`
}

/** Polígono regular de `lados`, a partir do ângulo `inicio` (−90 = a ponta no alto). */
export function poligono(lados: number, raio: number, inicio = -90, cx = 0, cy = 0): string {
  return estrelaDe(lados, raio, raio, inicio, cx, cy)
}

/** Estrela de `pontas`, alternando o raio de fora e o de dentro. */
export function estrelaDe(pontas: number, fora: number, dentro: number, inicio = -90, cx = 0, cy = 0): string {
  const vertices = fora === dentro ? pontas : pontas * 2
  const passo = 360 / vertices
  const pontos = Array.from({ length: vertices }, (_, indice) => polar(cx, cy, indice % 2 === 0 || fora === dentro ? fora : dentro, inicio + indice * passo))
  return `${pontos.map(([x, y], indice) => `${indice === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`).join(' ')} Z`
}

/** Raios soltos em volta do centro, de `de` a `ate` de distância. */
export function raios(quantos: number, de: number, ate: number, inicio = -90, cx = 0, cy = 0): string {
  return Array.from({ length: quantos }, (_, indice) => {
    const angulo = inicio + (indice * 360) / quantos
    const [x1, y1] = polar(cx, cy, de, angulo)
    const [x2, y2] = polar(cx, cy, ate, angulo)
    return `M${n(x1)} ${n(y1)} L${n(x2)} ${n(y2)}`
  }).join(' ')
}

/** Retângulo de cantos redondos (raio `r`), pelo canto de cima à esquerda. */
export function retangulo(x: number, y: number, largura: number, altura: number, r = 0): string {
  if (r <= 0) return `M${n(x)} ${n(y)} H${n(x + largura)} V${n(y + altura)} H${n(x)} Z`
  return [
    `M${n(x + r)} ${n(y)} H${n(x + largura - r)}`,
    `A${n(r)} ${n(r)} 0 0 1 ${n(x + largura)} ${n(y + r)} V${n(y + altura - r)}`,
    `A${n(r)} ${n(r)} 0 0 1 ${n(x + largura - r)} ${n(y + altura)} H${n(x + r)}`,
    `A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + altura - r)} V${n(y + r)}`,
    `A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)} Z`,
  ].join(' ')
}

/** Gota com a ponta para cima em (`cx`, `topo`) e a barriga de raio `r` embaixo (altura total ~2,9 r). */
export function gota(cx: number, topo: number, r: number): string {
  const centro = topo + 1.9 * r
  return [
    `M${n(cx)} ${n(topo)}`,
    `C${n(cx + 0.3 * r)} ${n(topo + 0.6 * r)} ${n(cx + r)} ${n(centro - 0.9 * r)} ${n(cx + r)} ${n(centro)}`,
    `A${n(r)} ${n(r)} 0 0 1 ${n(cx - r)} ${n(centro)}`,
    `C${n(cx - r)} ${n(centro - 0.9 * r)} ${n(cx - 0.3 * r)} ${n(topo + 0.6 * r)} ${n(cx)} ${n(topo)} Z`,
  ].join(' ')
}

/** Espiral que abre do raio `de` ao `ate` em `voltas` voltas, a partir do ângulo `inicio` (a concha do caracol). */
export function espiral(cx: number, cy: number, de: number, ate: number, voltas: number, inicio = 0): string {
  const passos = Math.max(8, Math.ceil(voltas * 24))
  return Array.from({ length: passos + 1 }, (_, indice) => {
    const parte = indice / passos
    const [x, y] = polar(cx, cy, de + (ate - de) * parte, inicio + parte * voltas * 360)
    return `${indice === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`
  }).join(' ')
}

/** O desenho de uma pastilha de fábrica sem a cor (o Caído, o Sono e o Atordoado entram no catálogo iguais). */
export function desenhoDaFabrica(simbolo: ConditionSymbol): DesenhoDoIcone {
  return { strokes: simbolo.strokes, ...(simbolo.solids === undefined ? {} : { solids: simbolo.solids }), ...(simbolo.dots === undefined ? {} : { dots: simbolo.dots }) }
}

/** Cápsula (o elo da corrente, o curativo): segmento de `de` a `ate` com as pontas redondas de raio `r`. */
export function capsula(de: readonly [number, number], ate: readonly [number, number], r: number): string {
  const [x1, y1] = de
  const [x2, y2] = ate
  const comprimento = Math.hypot(x2 - x1, y2 - y1)
  const nx = (-(y2 - y1) / comprimento) * r
  const ny = ((x2 - x1) / comprimento) * r
  return [
    `M${n(x1 + nx)} ${n(y1 + ny)} L${n(x2 + nx)} ${n(y2 + ny)}`,
    `A${n(r)} ${n(r)} 0 0 0 ${n(x2 - nx)} ${n(y2 - ny)} L${n(x1 - nx)} ${n(y1 - ny)}`,
    `A${n(r)} ${n(r)} 0 0 0 ${n(x1 + nx)} ${n(y1 + ny)} Z`,
  ].join(' ')
}
