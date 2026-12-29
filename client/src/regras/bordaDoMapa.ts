/**
 * A BORDA DO MAPA (29/12/2026): "isto está dentro do mapa?", perguntado num lugar só. O recorte da jogadora
 * (`lib/nevoa/mapaAteABorda.ts`), a tela dela, o passo, o som e a lista "O que ficou fora do mapa" do mestre leem daqui.
 * Em cima da borda é dentro: a parede que fecha o mapa em volta faz parte dele.
 */
import type { RegionPoint } from '../types/map'

/** O retângulo do mapa em px do mundo, do canto (0, 0) até aqui. */
export interface BordaDoMapa {
  readonly largura: number
  readonly altura: number
}

/** O que a borda precisa saber de um mapa: o tamanho em casas e o lado da casa. */
export interface TamanhoComGrade {
  readonly width: number
  readonly height: number
  readonly grid: number
}

export interface Caixa {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

export interface Trecho {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

export type LadoDaBorda = 'dentro' | 'cortada' | 'fora'

/** Folga de conta, em px. */
const EPS = 1e-6

export const bordaDoMapa = ({ width, height, grid }: TamanhoComGrade): BordaDoMapa => ({ largura: width * grid, altura: height * grid })

/** A PERGUNTA. Coordenada que não é número não está em lugar nenhum: fora. */
export const dentroDaBorda = ({ largura, altura }: BordaDoMapa, p: RegionPoint): boolean => p.x >= 0 && p.y >= 0 && p.x <= largura && p.y <= altura

export const dentroDoMapa = (map: TamanhoComGrade, p: RegionPoint): boolean => dentroDaBorda(bordaDoMapa(map), p)

const entre = (n: number, limite: number): number => Math.min(limite, Math.max(0, n))

/** O ponto do mapa mais perto de `p`: ele mesmo, se já está dentro. */
export const noMapaMaisPerto = ({ largura, altura }: BordaDoMapa, p: RegionPoint): RegionPoint => ({ x: entre(p.x, largura), y: entre(p.y, altura) })

function ladoNoEixo(min: number, max: number, limite: number): LadoDaBorda {
  if (min >= -EPS && max <= limite + EPS) return 'dentro'
  return max <= EPS || min >= limite - EPS ? 'fora' : 'cortada'
}

/** Encostar na borda por dentro é dentro, e por fora é fora: da sala colada nela do lado de lá, nada está no mapa. */
export function ladoDaCaixa({ largura, altura }: BordaDoMapa, caixa: Caixa): LadoDaBorda {
  const lados = [ladoNoEixo(caixa.minX, caixa.maxX, largura), ladoNoEixo(caixa.minY, caixa.maxY, altura)]
  if (lados.includes('fora')) return 'fora'
  return lados.includes('cortada') ? 'cortada' : 'dentro'
}

/** O pedaço do trecho que está no mapa; `null` = nenhum. Inteiro dentro: o próprio trecho. */
export function trechoNaBorda(borda: BordaDoMapa, trecho: Trecho): Trecho | null {
  const { x1, y1, x2, y2 } = trecho
  if (dentroDaBorda(borda, { x: x1, y: y1 }) && dentroDaBorda(borda, { x: x2, y: y2 })) return trecho
  const [dx, dy] = [x2 - x1, y2 - y1]
  let de = 0
  let ate = 1
  for (const [anda, falta] of [
    [-dx, x1],
    [dx, borda.largura - x1],
    [-dy, y1],
    [dy, borda.altura - y1],
  ]) {
    if (anda === 0) {
      if (falta < 0) return null
      continue
    }
    const t = falta / anda
    if (anda < 0) de = Math.max(de, t)
    else ate = Math.min(ate, t)
  }
  // Só a quina encosta: não sobrou pedaço. A conta que não é número também não sobra.
  if (!((ate - de) * Math.hypot(dx, dy) > EPS)) return null
  // A ponta que já estava dentro sai exata: é por ela que um pedaço da linha se liga ao seguinte.
  const a = de === 0 ? { x: x1, y: y1 } : noMapaMaisPerto(borda, { x: x1 + dx * de, y: y1 + dy * de })
  const b = ate === 1 ? { x: x2, y: y2 } : noMapaMaisPerto(borda, { x: x1 + dx * ate, y: y1 + dy * ate })
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
}

/** Cada peça que é um trecho, até a borda: é o que segura quem entra no mapa vindo do lado de fora. Nada cortado: a mesma lista. */
export function trechosNaBorda<T extends Trecho>(borda: BordaDoMapa, lista: T[]): T[]
export function trechosNaBorda<T extends Trecho>(borda: BordaDoMapa, lista: readonly T[]): readonly T[]
export function trechosNaBorda<T extends Trecho>(borda: BordaDoMapa, lista: readonly T[]): readonly T[] {
  const saida = lista.flatMap((peca): T[] => {
    const trecho = trechoNaBorda(borda, peca)
    if (trecho === null) return []
    return trecho === peca ? [peca] : [{ ...peca, x1: trecho.x1, y1: trecho.y1, x2: trecho.x2, y2: trecho.y2 }]
  })
  return saida.length === lista.length && saida.every((peca, i) => peca === lista[i]) ? lista : saida
}

/** O que `trechoNaBorda` deixa: os pedaços do trecho que estão do lado de fora. Inteiro fora: ele mesmo. */
export function trechosForaDaBorda(borda: BordaDoMapa, trecho: Trecho): Trecho[] {
  const dentro = trechoNaBorda(borda, trecho)
  if (dentro === null) return [trecho]
  if (dentro === trecho) return []
  const { x1, y1, x2, y2 } = trecho
  return [
    { x1, y1, x2: dentro.x1, y2: dentro.y1 },
    { x1: dentro.x2, y1: dentro.y2, x2, y2 },
  ].filter((pedaco) => Math.hypot(pedaco.x2 - pedaco.x1, pedaco.y2 - pedaco.y1) > EPS)
}

/** O trecho corre em cima de um lado do mapa, a no máximo `folga` px dele. */
export function renteABorda({ largura, altura }: BordaDoMapa, { x1, y1, x2, y2 }: Trecho, folga = 1): boolean {
  const rente = (a: number, b: number, lado: number): boolean => Math.abs(a - lado) <= folga && Math.abs(b - lado) <= folga
  return rente(x1, x2, 0) || rente(x1, x2, largura) || rente(y1, y2, 0) || rente(y1, y2, altura)
}

const mesmoPonto = (a: RegionPoint, b: RegionPoint): boolean => a.x === b.x && a.y === b.y

/** Os pedaços de uma linha aberta que estão no mapa, na ordem dela. Inteira dentro: uma lista com a própria linha. */
export function tracoNaBorda(borda: BordaDoMapa, pontos: RegionPoint[]): RegionPoint[][] {
  if (pontos.every((p) => dentroDaBorda(borda, p))) return pontos.length === 0 ? [] : [pontos]
  const pedacos: RegionPoint[][] = []
  for (let i = 1; i < pontos.length; i += 1) {
    const [a, b] = [pontos[i - 1], pontos[i]]
    const trecho = trechoNaBorda(borda, { x1: a.x, y1: a.y, x2: b.x, y2: b.y })
    if (trecho === null) continue
    const de = { x: trecho.x1, y: trecho.y1 }
    const ate = { x: trecho.x2, y: trecho.y2 }
    const ultimo = pedacos.at(-1)
    const fim = ultimo?.at(-1)
    if (ultimo !== undefined && fim !== undefined && mesmoPonto(fim, de)) ultimo.push(ate)
    else pedacos.push([de, ate])
  }
  return pedacos
}

/** Um lado do retângulo por vez: `dentro` diz de que lado o ponto está, e `cruza` onde a aresta passa por ele. */
function cortarNoLado(anel: readonly RegionPoint[], dentro: (p: RegionPoint) => boolean, cruza: (a: RegionPoint, b: RegionPoint) => RegionPoint): RegionPoint[] {
  const saida: RegionPoint[] = []
  for (let i = 0; i < anel.length; i += 1) {
    const [a, b] = [anel[(i + anel.length - 1) % anel.length], anel[i]]
    const [aDentro, bDentro] = [dentro(a), dentro(b)]
    if (aDentro !== bDentro) saida.push(cruza(a, b))
    if (bDentro) saida.push(b)
  }
  return saida
}

const naColuna =
  (x: number) =>
  (a: RegionPoint, b: RegionPoint): RegionPoint => ({ x, y: a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) })
const naLinha =
  (y: number) =>
  (a: RegionPoint, b: RegionPoint): RegionPoint => ({ x: a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y), y })

/** O anel sem área: o que só encosta na borda pelo lado de fora vira um risco em cima dela. */
function semArea(anel: readonly RegionPoint[]): boolean {
  let dobro = 0
  for (let i = 0; i < anel.length; i += 1) {
    const [a, b] = [anel[i], anel[(i + 1) % anel.length]]
    dobro += a.x * b.y - b.x * a.y
  }
  return !(Math.abs(dobro) > EPS)
}

/**
 * O pedaço do anel que está no mapa (Sutherland-Hodgman); vazio = nenhum. O que já cabe volta o MESMO anel: quem guarda
 * conta por ele não refaz nada. `folga`: quantos px além da borda ainda valem, para a névoa não riscar a beira.
 */
export function anelNaBorda(borda: BordaDoMapa, anel: RegionPoint[], folga?: number): RegionPoint[]
export function anelNaBorda(borda: BordaDoMapa, anel: readonly RegionPoint[], folga?: number): readonly RegionPoint[]
export function anelNaBorda({ largura, altura }: BordaDoMapa, anel: readonly RegionPoint[], folga = 0): readonly RegionPoint[] {
  const [minimo, maxX, maxY] = [-folga, largura + folga, altura + folga]
  if (anel.every((p) => p.x >= minimo && p.y >= minimo && p.x <= maxX && p.y <= maxY)) return anel
  let corte: readonly RegionPoint[] = anel
  corte = cortarNoLado(corte, (p) => p.x >= minimo, naColuna(minimo))
  corte = cortarNoLado(corte, (p) => p.x <= maxX, naColuna(maxX))
  corte = cortarNoLado(corte, (p) => p.y >= minimo, naLinha(minimo))
  corte = cortarNoLado(corte, (p) => p.y <= maxY, naLinha(maxY))
  return corte.length < 3 || semArea(corte) ? [] : corte
}
