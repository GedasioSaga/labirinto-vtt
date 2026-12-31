/**
 * O CORPO DO VEÍCULO (V3 dos veículos, 26/12/2026): a ficha que nasceu de um objeto (bote, carro, carroça) ocupa um retângulo
 * girado, e não o disco das outras. Aqui só a geometria: a frente de cada peça, as medidas, os cantos, o toque, onde cada um
 * senta. Pura e sem importar ninguém do veículo. Quem anda com ela é `passoDoCorpo.ts`; quem converte, `conversao.ts`.
 *
 * A convenção é a de `Token.rotation`: 0 olha para cima e cresce no sentido horário.
 */
import type { CorpoDoVeiculo, Prop, RegionPoint, TipoMobilia, Token } from '../../types/map'

/** O que uma peça que vira veículo precisa: para que lado o desenho dela anda e quantos cabem. */
interface PecaQueAnda {
  /** Para onde a arte olha com o objeto sem giro, em graus; muda com a pegada (o bote esticado de pé olha para baixo). */
  frente: (largura: number, altura: number) => number
  lugares: number
  /** Nasce nadando (a água não segura) e preso à água ("Só anda na água"). */
  nada?: true
  /** Sobe do chão: pousado, baixo e alto (`noAr.ts`). Nasce pousado. */
  voa?: true
  /** Tem peça que gira, fumaça ou janela acesa também andando no chão, como as de quem voa. */
  mexe?: true
}

const DIREITA = 90
const BAIXO = 180
const ESQUERDA = 270

const PECAS: Partial<Record<TipoMobilia, PecaQueAnda>> = {
  bote: { frente: (w, h) => (h > w ? BAIXO : DIREITA), lugares: 4, nada: true },
  carroAntigo: { frente: () => DIREITA, lugares: 4 },
  carroModerno: { frente: () => DIREITA, lugares: 4 },
  carroca: { frente: () => ESQUERDA, lugares: 4 },
  carrinhoDeMina: { frente: () => DIREITA, lugares: 2 },
  treno: { frente: (w, h) => (h > w ? 0 : ESQUERDA), lugares: 2 },
  // O transporte de hoje (28/12/2026, lote M8). O carro batido não anda.
  viaturaDePolicia: { frente: () => DIREITA, lugares: 4 },
  ambulancia: { frente: () => DIREITA, lugares: 4 },
  moto: { frente: () => DIREITA, lugares: 2 },
  bicicleta: { frente: () => DIREITA, lugares: 1 },
  onibus: { frente: () => DIREITA, lugares: 20 },
  furgao: { frente: () => DIREITA, lugares: 8 },
  caminhao: { frente: () => DIREITA, lugares: 3 },
  foodTruck: { frente: () => DIREITA, lugares: 3 },
  // O dieselpunk (31/12/2026). O avião é só objeto: quem voa precisa das versões de quem cai (`lib/mobilia/destrocos.ts`).
  caminhaoAntigo: { frente: () => DIREITA, lugares: 3 },
  meiaLagarta: { frente: () => DIREITA, lugares: 8 },
  tanqueDeGuerra: { frente: () => DIREITA, lugares: 4 },
  // O frostpunk (31/12/2026). O autômato é só objeto.
  trenoAVapor: { frente: () => DIREITA, lugares: 4 },
  // A cidade que anda (31/12/2026). Quem mora nela está no convés, a cena de dentro.
  cidadeQueAnda: { frente: () => DIREITA, lugares: 20, mexe: true },
  // Os que voam (29/12/2026).
  dirigivelDeGomos: { frente: () => DIREITA, lugares: 12, voa: true },
  dirigivelPequeno: { frente: () => DIREITA, lugares: 4, voa: true },
  dirigivelDeCarga: { frente: () => DIREITA, lugares: 8, voa: true },
  dirigivelDeGuerra: { frente: () => DIREITA, lugares: 12, voa: true },
  balaoDeCesto: { frente: () => DIREITA, lugares: 4, voa: true },
  planadorAVapor: { frente: () => DIREITA, lugares: 1, voa: true },
}

export const pecaQueAnda = (mobilia: TipoMobilia | undefined): PecaQueAnda | null => (mobilia === undefined ? null : (PECAS[mobilia] ?? null))

/** O que a geometria lê da ficha: o lugar, o giro, o tamanho (o lado maior, em casas) e o corpo. */
export type FichaComCorpo = Pick<Token, 'x' | 'y' | 'size' | 'rotation'> & { corpo: CorpoDoVeiculo }

export const temCorpo = <T extends Pick<Token, 'corpo'>>(token: T): token is T & { corpo: CorpoDoVeiculo } => token.corpo !== undefined

/** Um ângulo em graus, de 0 a 360, com uma casa: a soma de passos não vira 89,99999. */
export const emGraus = (graus: number): number => {
  const inteiro = Math.round((((graus % 360) + 360) % 360) * 10) / 10
  return inteiro === 360 ? 0 : inteiro
}

/** Para onde a arte do objeto olha sem giro. */
export const frenteDoObjeto = (objeto: Pick<Prop, 'mobilia' | 'width' | 'height'>): number => pecaQueAnda(objeto.mobilia)?.frente(objeto.width, objeto.height) ?? 0

/** O lado maior do objeto, em casas: é o `size` da ficha que nasce dele. */
export const ladoMaiorEmCasas = (objeto: Pick<Prop, 'width' | 'height'>, grid: number): number => Math.max(objeto.width, objeto.height) / grid

/** O objeto como ele está agora no mapa: no lugar, no giro e no tamanho da ficha. Sem mexer em nada, os números de antes. */
export function objetoNoLugar(token: FichaComCorpo, grid: number): Prop {
  const { objeto } = token.corpo
  const maior = Math.max(objeto.width, objeto.height)
  const escala = maior > 0 ? (token.size * grid) / maior : 1
  const medida = (lado: number): number => (Math.abs(escala - 1) < 1e-6 ? lado : lado * escala)
  const giro = emGraus((token.rotation ?? 0) - frenteDoObjeto(objeto))
  const mesmoGiro = giro === emGraus(objeto.rotation ?? 0)
  const { rotation: _antes, ...resto } = objeto
  return { ...resto, x: token.x, y: token.y, width: medida(objeto.width), height: medida(objeto.height), ...(mesmoGiro ? ('rotation' in objeto ? { rotation: objeto.rotation } : {}) : { rotation: giro }) }
}

/** O comprimento (no sentido da frente) e a largura, em px do mapa. */
export function medidasDoCorpo(token: FichaComCorpo, grid: number): { comprimento: number; largura: number } {
  const { width, height } = objetoNoLugar(token, grid)
  return frenteDoObjeto(token.corpo.objeto) % 180 === 90 ? { comprimento: width, largura: height } : { comprimento: height, largura: width }
}

/** Os dois eixos do corpo: para a frente e para o lado direito de quem dirige. */
function eixos(rotation: number): { frente: RegionPoint; lado: RegionPoint } {
  const a = (rotation * Math.PI) / 180
  return { frente: { x: Math.sin(a), y: -Math.cos(a) }, lado: { x: Math.cos(a), y: Math.sin(a) } }
}

/** O ponto a `frente` px à frente e `lado` px à direita do meio do veículo. */
export function pontoDoCorpo(centro: RegionPoint, rotation: number, frente: number, lado: number): RegionPoint {
  const e = eixos(rotation)
  return { x: centro.x + e.frente.x * frente + e.lado.x * lado, y: centro.y + e.frente.y * frente + e.lado.y * lado }
}

/** Os quatro cantos, com a pegada multiplicada por `parte` (1 = inteira). */
export function cantosDoCorpo(token: FichaComCorpo, grid: number, parte = 1): RegionPoint[] {
  const { comprimento, largura } = medidasDoCorpo(token, grid)
  const f = (comprimento / 2) * parte
  const l = (largura / 2) * parte
  const giro = token.rotation ?? 0
  return [pontoDoCorpo(token, giro, f, -l), pontoDoCorpo(token, giro, f, l), pontoDoCorpo(token, giro, -f, l), pontoDoCorpo(token, giro, -f, -l)]
}

/** Onde o ponto fica no veículo: quantos px à frente e à direita do meio dele. O contrário de `pontoDoCorpo`. */
export function lugarNoCorpo(token: Pick<Token, 'x' | 'y' | 'rotation'>, ponto: RegionPoint): { frente: number; lado: number } {
  const e = eixos(token.rotation ?? 0)
  const dx = ponto.x - token.x
  const dy = ponto.y - token.y
  return { frente: dx * e.frente.x + dy * e.frente.y, lado: dx * e.lado.x + dy * e.lado.y }
}

/** Quanto o ponto está fora do corpo em cada eixo, em px (0 = dentro). */
function foraDoCorpo(token: FichaComCorpo, grid: number, ponto: RegionPoint): { frente: number; lado: number } {
  const { comprimento, largura } = medidasDoCorpo(token, grid)
  const { frente, lado } = lugarNoCorpo(token, ponto)
  return { frente: Math.max(0, Math.abs(frente) - comprimento / 2), lado: Math.max(0, Math.abs(lado) - largura / 2) }
}

export function pontoNoCorpo(token: FichaComCorpo, grid: number, ponto: RegionPoint): boolean {
  const fora = foraDoCorpo(token, grid, ponto)
  return fora.frente === 0 && fora.lado === 0
}

/** Distância de xadrez do ponto à borda do corpo, em casas (0 = em cima dele). */
export function casasAteOCorpo(token: FichaComCorpo, grid: number, ponto: RegionPoint): number {
  const fora = foraDoCorpo(token, grid, ponto)
  return Math.max(fora.frente, fora.lado) / grid
}

/** Para dentro da borda: um fio de pixel do para-choque na quina não basta para o veículo aparecer. */
const PARTE_DA_AMOSTRA = 0.9

/** Os pontos do corpo que a névoa testa: a borda inteira, um a cada meia casa no máximo. Ver um basta. */
export function amostrasDoCorpo(token: FichaComCorpo, grid: number): RegionPoint[] {
  const cantos = cantosDoCorpo(token, grid, PARTE_DA_AMOSTRA)
  return cantos.flatMap((a, i) => {
    const b = cantos[(i + 1) % cantos.length] ?? a
    const partes = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (grid / 2)))
    return Array.from({ length: partes }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / partes, y: a.y + ((b.y - a.y) * k) / partes }))
  })
}

/** Quanto o corpo ocupa na tela para cada lado do meio: é por aí que o nome e a barra de vida se ajeitam. */
export function meiaCaixaDoCorpo(token: FichaComCorpo, grid: number): { x: number; y: number } {
  const cantos = cantosDoCorpo(token, grid)
  return { x: Math.max(...cantos.map((p) => Math.abs(p.x - token.x))), y: Math.max(...cantos.map((p) => Math.abs(p.y - token.y))) }
}

/** Metade da largura do número da altura, em casas. */
const FAIXA_DO_NUMERO = 0.5

/** O ponto mais alto da elipse que cabe na pegada, a até `lado` px do meio. */
function altoDaElipseNoMeio(token: FichaComCorpo, grid: number, lado: number): number {
  const { comprimento, largura } = medidasDoCorpo(token, grid)
  const { frente } = eixos(token.rotation ?? 0)
  const [a2, b2] = [(comprimento / 2) ** 2, (largura / 2) ** 2]
  // A elipse girada como x² e y² das duas pontas: `xx` e `yy` são o quanto ela se abre em cada eixo da tela, `xy` o quanto pende.
  const xx = a2 * frente.x ** 2 + b2 * frente.y ** 2
  const yy = a2 * frente.y ** 2 + b2 * frente.x ** 2
  const xy = (a2 - b2) * frente.x * frente.y
  const x = Math.min(lado, Math.max(-lado, -xy / Math.sqrt(yy)))
  return (-xy / xx) * x + Math.sqrt(Math.max(0, (yy - xy ** 2 / xx) * (1 - x ** 2 / xx)))
}

/**
 * Quanto o corpo sobe na tela logo acima do meio dele: o ponto mais alto da borda numa faixa de `faixa` casas para cada lado do meio. É onde o
 * nome, a barra e o número da altura encostam; com o casco girado, a caixa inteira os deixaria longe do desenho. O que voa não enche os cantos da
 * pegada (o casco é um fuso, o balão é redondo): nele a borda é a da elipse, e a faixa é só a do número.
 */
export function altoDoCorpoNoMeio(token: FichaComCorpo, grid: number, faixa = 1): number {
  if (pecaQueAnda(token.corpo.objeto.mobilia)?.voa === true) return altoDaElipseNoMeio(token, grid, grid * FAIXA_DO_NUMERO)
  const cantos = cantosDoCorpo(token, grid).map((p) => ({ x: p.x - token.x, y: p.y - token.y }))
  const lado = faixa * grid
  const alturas = cantos.flatMap((a, i) => {
    const b = cantos[(i + 1) % cantos.length] ?? a
    const naBorda = [a, b].filter((p) => Math.abs(p.x) <= lado).map((p) => -p.y)
    // A borda reta cruza as duas beiras da faixa: ali ela pode estar mais alta que nos cantos de dentro.
    const nasBeiras = [-lado, lado].flatMap((x) => {
      const t = b.x === a.x ? Number.NaN : (x - a.x) / (b.x - a.x)
      return t >= 0 && t <= 1 ? [-(a.y + (b.y - a.y) * t)] : []
    })
    return [...naBorda, ...nasBeiras]
  })
  return alturas.length === 0 ? meiaCaixaDoCorpo(token, grid).y : Math.max(...alturas)
}

/** Os arranjos de bancos, do mais folgado ao mais apertado: fileiras de través e o espaço entre os bancos, em casas. */
const ARRANJOS = [
  { fileiras: 1, passo: 1 },
  { fileiras: 2, passo: 1 },
  { fileiras: 1, passo: 0.5 },
  { fileiras: 2, passo: 0.5 },
  { fileiras: 2, passo: 0.25 },
] as const

function bancosDoArranjo(comprimento: number, largura: number, { fileiras, passo }: (typeof ARRANJOS)[number]): { frente: number; lado: number }[] {
  const lados = fileiras === 1 ? [0] : [-largura / 4, largura / 4]
  const limite = Math.max((comprimento - 1) / 2, 0.25) + 1e-6
  const bancos: { frente: number; lado: number }[] = []
  for (let frente = passo; frente <= limite; frente += passo) for (const sentido of [-1, 1]) for (const lado of lados) bancos.push({ frente: frente * sentido, lado })
  return bancos
}

/**
 * Onde cada um senta, em px do mapa. Quem dirige fica no MEIO do veículo: o giro não o tira do lugar, e o passo que ele pede é
 * o passo do veículo. Os outros vão em fila atrás e à frente dele, e em duas fileiras quando não cabem. `quantos` não conta
 * quem dirige. Sobrou gente: divide o último banco.
 */
export function assentosDoCorpo(token: FichaComCorpo, grid: number, quantos: number): RegionPoint[] {
  if (quantos <= 0) return []
  const { comprimento, largura } = medidasDoCorpo(token, grid)
  const arranjos = ARRANJOS.map((arranjo) => bancosDoArranjo(comprimento / grid, largura / grid, arranjo))
  const bancos = arranjos.find((lista) => lista.length >= quantos) ?? arranjos[arranjos.length - 1] ?? []
  return Array.from({ length: quantos }, (_, i) => {
    const banco = bancos[Math.min(i, bancos.length - 1)] ?? { frente: 0, lado: 0 }
    const p = pontoDoCorpo(token, token.rotation ?? 0, banco.frente * grid, banco.lado * grid)
    return { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }
  })
}
