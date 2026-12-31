/**
 * OS PRÉDIOS DA BASE: a planta de cada um, os cômodos e onde ele cai. Dois do mesmo tipo nunca saem com a mesma planta. O prédio vira para o pátio,
 * fica longe do vizinho e do muro, e o paiol foge do alojamento. Puro.
 */
import type { ModeloDoTeto } from '../../lib/telhado/paletas'
import type { PredioDaBase } from '../../types/mapa/marinha'
import { dentroDoContorno, type Ponto } from '../cidade/contas'
import { mobiliar, type UsoDoComodo } from './comodos'
import { cantosDoReto, daBeira, longe, type ComodoDaBase, type Obra, type PortaDaBase, type PredioNaPlanta } from './obra'

type Quarto = readonly [uso: UsoDoComodo, nome: string]

interface FichaDoPredio {
  readonly nome: string
  /** Os tamanhos que ele pode ter: a frente (o lado da porta) e o fundo. */
  readonly lados: readonly Ponto[]
  readonly teto: ModeloDoTeto
  readonly principal: Quarto
  /** Os outros cômodos, na ordem em que entram. */
  readonly outros: readonly Quarto[]
  readonly plantas: readonly Planta[]
  readonly porta?: PortaDaBase['tipo']
  readonly vao?: number
  /** Quanto da distância ao pátio agrada: 0 = na beira dele, 1 = encostado no muro. */
  readonly longeDoPatio: number
}
type Planta = 'inteira' | 'fundos' | 'lado' | 'corredor'

export const PREDIOS: Readonly<Record<PredioDaBase, FichaDoPredio>> = {
  comando: { nome: 'Comando', lados: [[13, 10], [12, 11], [15, 9]], teto: 'telhas', principal: ['guerra', 'Sala de guerra'], outros: [['mapas', 'Sala de mapas'], ['gabinete', 'Gabinete']], plantas: ['fundos', 'lado'], longeDoPatio: 0.1 },
  alojamento: { nome: 'Alojamento', lados: [[14, 9], [12, 8], [16, 8], [11, 10]], teto: 'telhas', principal: ['dormitorio', 'Dormitório'], outros: [['banho', 'Banho'], ['dormitorio', 'Dormitório']], plantas: ['lado', 'fundos'], longeDoPatio: 0.5 },
  refeitorio: { nome: 'Refeitório', lados: [[15, 11], [17, 10], [13, 12]], teto: 'telhas', principal: ['refeitorio', 'Refeitório'], outros: [['cozinha', 'Cozinha'], ['despensa', 'Despensa']], plantas: ['lado', 'fundos'], longeDoPatio: 0.3 },
  enfermaria: { nome: 'Enfermaria', lados: [[13, 10], [12, 11], [14, 9]], teto: 'telhas', principal: ['leitos', 'Leitos'], outros: [['cirurgia', 'Cirurgia'], ['remedios', 'Remédios']], plantas: ['lado', 'fundos'], longeDoPatio: 0.4 },
  arsenal: { nome: 'Arsenal', lados: [[11, 8], [10, 9], [12, 8]], teto: 'metal', principal: ['armas', 'Arsenal'], outros: [['municao', 'Munição']], plantas: ['lado', 'fundos'], longeDoPatio: 0.5 },
  prisao: { nome: 'Prisão', lados: [[13, 10], [15, 10], [12, 12]], teto: 'ardosia', principal: ['guarda', 'Guarda'], outros: [['cela', 'Cela'], ['cela', 'Cela'], ['cela', 'Cela'], ['cela', 'Cela']], plantas: ['fundos', 'corredor'], longeDoPatio: 0.9 },
  radio: { nome: 'Rádio', lados: [[9, 8], [10, 7], [8, 8]], teto: 'metal', principal: ['radio', 'Sala de rádio'], outros: [['gerador', 'Gerador']], plantas: ['lado', 'inteira'], longeDoPatio: 0.6 },
  almirante: { nome: 'Casa do comandante', lados: [[11, 9], [10, 10], [12, 8]], teto: 'telhas', principal: ['gabinete', 'Gabinete'], outros: [['quarto', 'Quarto'], ['banho', 'Banho']], plantas: ['lado', 'fundos'], longeDoPatio: 0.35 },
  paiol: { nome: 'Paiol', lados: [[8, 7], [7, 7], [9, 6]], teto: 'ardosia', principal: ['polvora', 'Paiol'], outros: [], plantas: ['inteira'], longeDoPatio: 1 },
  oficina: { nome: 'Oficina', lados: [[13, 9], [12, 10], [15, 8]], teto: 'metal', principal: ['oficina', 'Oficina'], outros: [['deposito', 'Depósito']], plantas: ['lado', 'inteira'], porta: 'double', vao: 2.4, longeDoPatio: 0.7 },
  hangar: { nome: 'Hangar', lados: [[14, 11], [13, 12]], teto: 'metal', principal: ['hangar', 'Hangar'], outros: [], plantas: ['inteira'], porta: 'double', vao: 4, longeDoPatio: 0.6 },
  casa: { nome: 'Casa', lados: [[8, 6], [7, 7], [9, 6], [6, 7]], teto: 'telhas', principal: ['salaDaCasa', 'Sala'], outros: [['quartoDaCasa', 'Quarto']], plantas: ['lado', 'fundos'], longeDoPatio: 0.3 },
}

const VAO_DA_PORTA = 1.2
/** O menor lado de um cômodo de fundo. */
const COMODO_MENOR = 2.8

/** A planta com a porta para o sul e o canto em 0,0. */
interface PlantaDoPredio {
  readonly lados: Ponto
  readonly comodos: readonly ComodoDaBase[]
  readonly divisorias: readonly (readonly [Ponto, Ponto])[]
  readonly portas: readonly PortaDaBase[]
}

function desenhar(o: Obra, ficha: FichaDoPredio, planta: Planta, [W, H]: Ponto): PlantaDoPredio {
  const { principal, outros, porta = 'normal', vao = VAO_DA_PORTA } = ficha
  const comodo = ([uso, nome]: Quarto, x0: number, y0: number, x1: number, y1: number): ComodoDaBase => ({ uso, nome, de: [x0, y0], ate: [x1, y1] })
  const daCela = (uso: string): PortaDaBase['tipo'] => (uso === 'cela' ? 'gate' : 'normal')
  const meia = (v: number): number => Math.round(v * 2) / 2
  const rua = (x: number): PortaDaBase => ({ em: [x, H], vao, tipo: porta })
  if (planta === 'inteira' || outros.length === 0) return { lados: [W, H], comodos: [comodo(principal, 0, 0, W, H)], divisorias: [], portas: [rua(meia(W * o.entre(0.42, 0.58)))] }
  if (planta === 'fundos') {
    // A sala da frente toma a largura toda; os outros cômodos ficam lado a lado no fundo.
    const fundo = meia(Math.max(COMODO_MENOR + 0.4, H * o.entre(0.36, 0.42)))
    const quantos = Math.min(outros.length, Math.floor(W / COMODO_MENOR))
    const cortes = [0, ...Array.from({ length: quantos - 1 }, (_, k) => meia((W * (k + 1)) / quantos + (quantos === 2 ? o.torto(0, W * 0.1) : 0))), W]
    return {
      lados: [W, H],
      comodos: [comodo(principal, 0, fundo, W, H), ...cortes.slice(1).map((x, k) => comodo(outros[k], cortes[k], 0, x, fundo))],
      divisorias: [[[0, fundo], [W, fundo]], ...cortes.slice(1, -1).map((x) => [[x, 0], [x, fundo]] as const)], // as const: dois pontos, e não uma lista qualquer
      portas: [rua(meia(W * o.entre(0.35, 0.65))), ...cortes.slice(1).map((x, k): PortaDaBase => ({ em: [(cortes[k] + x) / 2 + (x - cortes[k] > 4 ? o.torto(0, 0.6) : 0), fundo], vao: VAO_DA_PORTA, tipo: daCela(outros[k][0]) }))],
    }
  }
  if (planta === 'lado') {
    const corte = meia(W * o.entre(0.6, 0.68))
    const quantos = Math.min(outros.length, H >= COMODO_MENOR * 2 ? 2 : 1)
    const altos = quantos === 1 ? [0, H] : [0, meia(H * o.entre(0.42, 0.58)), H]
    return {
      lados: [W, H],
      comodos: [comodo(principal, 0, 0, corte, H), ...altos.slice(1).map((y, k) => comodo(outros[k], corte, altos[k], W, y))],
      divisorias: [[[corte, 0], [corte, H]], ...altos.slice(1, -1).map((y) => [[corte, y], [W, y]] as const)], // as const: dois pontos, e não uma lista qualquer
      portas: [rua(meia(corte * o.entre(0.4, 0.6))), ...altos.slice(1).map((y, k): PortaDaBase => ({ em: [corte, (altos[k] + y) / 2 + o.torto(0, 0.4)], vao: VAO_DA_PORTA, tipo: daCela(outros[k][0]) }))],
    }
  }
  // O corredor no meio, com a guarda na frente e as celas dos dois lados.
  const frente = meia(H * 0.4)
  const [x0, x1] = [meia(W / 2 - 1.2), meia(W / 2 + 1.2)]
  const meioDoFundo = meia((H - frente) / 2)
  const celas: readonly (readonly [number, number, number, number, number])[] = [[0, 0, x0, meioDoFundo, x0], [0, meioDoFundo, x0, H - frente, x0], [x1, 0, W, meioDoFundo, x1], [x1, meioDoFundo, W, H - frente, x1]]
  const f = H - frente
  return {
    lados: [W, H],
    comodos: [comodo(principal, 0, f, W, H), ...celas.map(([a, b, c, d]) => comodo(outros[0], a, b, c, d))],
    divisorias: [[[0, f], [x0, f]], [[x1, f], [W, f]], [[x0, 0], [x0, f]], [[x1, 0], [x1, f]], [[0, meioDoFundo], [x0, meioDoFundo]], [[x1, meioDoFundo], [W, meioDoFundo]]],
    portas: [rua(meia(W * 0.5)), ...celas.map(([, b, , d, x]): PortaDaBase => ({ em: [x, (b + d) / 2], vao: VAO_DA_PORTA, tipo: 'gate' }))],
  }
}

/** Vira a planta em quartos de volta: 0 = porta ao sul, 1 = oeste, 2 = norte, 3 = leste. Devolve o canto em 0,0 de novo. */
function virar({ lados: [W, H], comodos, divisorias, portas }: PlantaDoPredio, quarto: number): PlantaDoPredio {
  if (quarto === 0) return { lados: [W, H], comodos, divisorias, portas }
  const no = ([x, y]: Ponto): Ponto => (quarto === 1 ? [H - y, x] : quarto === 2 ? [W - x, H - y] : [y, W - x])
  const reto = (a: Ponto, b: Ponto): { de: Ponto; ate: Ponto } => {
    const [p, q] = [no(a), no(b)]
    return { de: [Math.min(p[0], q[0]), Math.min(p[1], q[1])], ate: [Math.max(p[0], q[0]), Math.max(p[1], q[1])] }
  }
  return {
    lados: quarto % 2 === 0 ? [W, H] : [H, W],
    comodos: comodos.map((c) => ({ ...c, ...reto(c.de, c.ate) })),
    divisorias: divisorias.map(([a, b]) => [no(a), no(b)] as const), // as const: dois pontos, e não uma lista qualquer
    portas: portas.map((p) => ({ ...p, em: no(p.em) })),
  }
}

const espelhar = ({ lados: [W, H], comodos, divisorias, portas }: PlantaDoPredio): PlantaDoPredio => {
  const no = ([x, y]: Ponto): Ponto => [W - x, y]
  return { lados: [W, H], comodos: comodos.map((c) => ({ ...c, de: [W - c.ate[0], c.de[1]], ate: [W - c.de[0], c.ate[1]] })), divisorias: divisorias.map(([a, b]) => [no(a), no(b)] as const), portas: portas.map((p) => ({ ...p, em: no(p.em) })) } // as const: dois pontos, e não uma lista qualquer
}

/** De que lado fica a porta para ela olhar para `alvo`. */
function quartoPara([x, y]: Ponto, [ax, ay]: Ponto): number {
  const [dx, dy] = [ax - x, ay - y]
  return Math.abs(dy) >= Math.abs(dx) ? (dy >= 0 ? 0 : 2) : dx < 0 ? 1 : 3
}
const PARA_FORA: readonly Ponto[] = [[0, 1], [-1, 0], [0, -1], [1, 0]]

export interface OndePor {
  /** O contorno em que os prédios têm de ficar inteiros, e a folga até ele. */
  readonly area: readonly Ponto[]
  readonly margem: number
  /** O pátio: as portas olham para ele. */
  readonly patio: Ponto
  /** Até onde o prédio pode ir, a contar do pátio. */
  readonly alcance: number
  readonly entrePredios?: number
  /** O posto pequeno tem prédios pequenos: 1 = o tamanho da tabela. */
  readonly escala?: number
  /** Ajuda a escolher: menor é melhor. */
  readonly nota?: (em: Ponto, tipo: PredioDaBase) => number
}

const TENTATIVAS = 420
/** Quantas folgas entre prédios se tentam: a base cheia aperta um pouco antes de dizer que não coube. */
const APERTOS = [1, 0.7, 0.45]
const MENOR_FRENTE = 5.5
const MENOR_FUNDO = 5
const encolher = ([w, h]: Ponto, k: number): Ponto => [Math.max(Math.min(w, MENOR_FRENTE), Math.round(w * k * 2) / 2), Math.max(Math.min(h, MENOR_FUNDO), Math.round(h * k * 2) / 2)]

/** Quantos de cada tipo já entraram: o seguinte pega outro tamanho e outra planta. */
export type VezDosPredios = Map<PredioDaBase, number>

/** Põe um prédio onde ele fica melhor; `null` = não coube. */
export function porPredio(o: Obra, tipo: PredioDaBase, onde: OndePor, vezes: VezDosPredios): PredioNaPlanta | null {
  const ficha = PREDIOS[tipo]
  const vez = vezes.get(tipo) ?? 0
  const { area, margem, patio, alcance, entrePredios = 2.2, escala = 1, nota } = onde
  const [xs, ys] = [area.map((p) => p[0]), area.map((p) => p[1])]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  for (const aperto of APERTOS) {
    let melhor: { readonly em: Ponto; readonly quarto: number; readonly valor: number; readonly lados: Ponto } | null = null
    // Na última folga, a vistoria passa por todo o terreno: se há onde pôr, ela acha.
    const porTudo = aperto === APERTOS[APERTOS.length - 1]
    const colunas = Math.max(1, Math.floor(x1 - x0))
    for (let t = 0; t < (porTudo ? colunas * Math.floor(y1 - y0) : TENTATIVAS); t += 1) {
      const lados = encolher(ficha.lados[(vez + (aperto < 0.8 ? 1 : 0)) % ficha.lados.length], escala * (aperto < 0.6 ? 0.8 : aperto < 0.8 ? 0.9 : 1))
      const em: Ponto = porTudo ? [Math.round(x0) + (t % colunas) + 0.5, Math.round(y0) + Math.floor(t / colunas) + 0.5] : [Math.round(o.entre(x0, x1) * 2) / 2, Math.round(o.entre(y0, y1) * 2) / 2]
      const d = longe(em, patio)
      if (d > alcance) continue
      const quarto = quartoPara(em, patio)
      const [w, h] = quarto % 2 === 0 ? lados : [lados[1], lados[0]]
      const caixa = { de: [em[0] - w / 2, em[1] - h / 2], ate: [em[0] + w / 2, em[1] + h / 2] } as const // as const: são dois pontos
      const valor = Math.abs(d / alcance - (0.35 + ficha.longeDoPatio * 0.6)) * 10 + o.entre(0, 1.6) + (nota?.(em, tipo) ?? 0)
      if (melhor !== null && valor >= melhor.valor) continue
      if (!cantosDoReto(caixa).every((p) => dentroDoContorno(area, p[0], p[1]) && daBeira(area, p) >= margem) || !o.cabeCaixa(em, [w, h], 0, entrePredios * aperto, 0.6)) continue
      // A frente fica livre: quem sai pela porta não dá de cara com outro prédio nem com o muro.
      const [fx, fy] = PARA_FORA[quarto]
      if (!o.cabeCaixa([em[0] + fx * (w / 2 + 1.3), em[1] + fy * (h / 2 + 1.3)], fx === 0 ? [3, 2.2] : [2.2, 3], 0, 0.1, -9)) continue
      melhor = { em, quarto, valor, lados }
    }
    if (melhor === null) continue
    vezes.set(tipo, vez + 1)
    const reta = desenhar(o, ficha, ficha.plantas[vez % ficha.plantas.length], melhor.lados)
    const virada = virar((vez + (o.sorte() < 0.5 ? 0 : 1)) % 2 === 0 ? reta : espelhar(reta), melhor.quarto)
    return levantarPredio(o, tipo, ficha, virada, [Math.round((melhor.em[0] - virada.lados[0] / 2) * 2) / 2, Math.round((melhor.em[1] - virada.lados[1] / 2) * 2) / 2], melhor.quarto)
  }
  o.faltou(ficha.nome)
  return null
}

function levantarPredio(o: Obra, tipo: PredioDaBase, ficha: FichaDoPredio, planta: PlantaDoPredio, [ox, oy]: Ponto, quarto: number): PredioNaPlanta {
  const no = ([x, y]: Ponto): Ponto => [x + ox, y + oy]
  const predio: PredioNaPlanta = {
    tipo, nome: ficha.nome, teto: ficha.teto, de: [ox, oy], ate: no(planta.lados),
    comodos: planta.comodos.map((c) => ({ ...c, de: no(c.de), ate: no(c.ate) })), divisorias: planta.divisorias.map(([a, b]) => [no(a), no(b)] as const), portas: planta.portas.map((p) => ({ ...p, em: no(p.em) })), // as const: dois pontos
  }
  o.predio(predio)
  const [fx, fy] = PARA_FORA[quarto]
  const [rua] = predio.portas
  // Três casas livres na frente da porta da rua, e uma ficha tem de chegar ali e ao meio de cada cômodo.
  o.caminho(Math.max(0.9, rua.vao / 2), null, [[rua.em[0] + fx * 0.4, rua.em[1] + fy * 0.4], [rua.em[0] + fx * 2.6, rua.em[1] + fy * 2.6]])
  o.visita([rua.em[0] + fx * 1.2, rua.em[1] + fy * 1.2])
  for (const { em } of predio.portas) o.visita(em)
  return predio
}

/** Mobilia os prédios já postos. `vazio` = quanto falta da mobília (0 a 1). */
export function mobiliarPredios(o: Obra, predios: readonly PredioNaPlanta[], vazio: number): void {
  for (const { comodos, portas, passagens = [], andar } of predios) for (const c of comodos) mobiliar(o, c.uso as UsoDoComodo, c, [...portas.map((p) => p.em), ...passagens], vazio, andar) // as: quem escreve o uso é a tabela dos prédios
}
