/**
 * O PASSO DO VEÍCULO COM CORPO (V3, 26/12/2026): para que lado ele vira ao andar e onde ele cabe. Pura, a mesma conta no
 * arrasto do mestre, no passo pedido pela jogadora (`net/sessao/movimentoNaSessao.ts`) e na porta de todo passo
 * (`setTokenPosition`): com o mesmo mapa e o mesmo destino, o giro é sempre o mesmo.
 */
import { ehParedeDeAbismo } from '../../lib/abismo'
import { ehParedeDeCarimbo } from '../../lib/carimbosQueBarram'
import { moveCrossesWall, wallBlocksToken } from '../../lib/collision'
import { ehParedeDeObjeto } from '../../lib/obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import type { MapData, RegionPoint, Token, Wall } from '../../types/map'
import { dentroDoMapa } from '../bordaDoMapa'
import { paredesDoChaoParaAFicha, paredesParaAndarDaFicha, type EscondidosDoPasso } from '../movimento/paredes'
import { cantosDoCorpo, emGraus, medidasDoCorpo, pontoDoCorpo, type FichaComCorpo } from './corpo'

type Veiculo = Token & FichaComCorpo

/** A folga entre a pegada e a parede: o para-choque pode encostar, o meio do carro não passa. */
const PARTE_QUE_BATE = 0.92
/** Até aqui, em casas, o passo é curto (o arrasto solto com Alt): ele faz a curva, sem dar meia-volta por um tremor da mão. */
const PASSO_CURTO = 0.5
/** De quanto é a virada que deixa de ser curva e vira meia-volta, em graus. */
const MEIA_VOLTA = 100
/** A que distância do meio dele, no máximo, a frente puxa o veículo na curva, em casas: o comprido vira tão depressa quanto a viatura. */
const MEIO_QUE_PUXA = 1.6
/** A corda que o arrasto do mestre estica atrás do veículo, em casas: menos que isto é só ajeitar a vaga. */
const CORDA = 1.5
/** Quanto ele se ajeita de lado para caber no corredor, em casas: o carro de 1,5 casa no corredor de 2 anda pelo meio. */
const ENCAIXES = [0, 0.25, -0.25, 0.5, -0.5] as const
/** De quanto em quanto, em casas, o trajeto é conferido. */
const AMOSTRA_DO_TRAJETO = 0.25

const diferenca = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180)
const direcao = (dx: number, dy: number): number => emGraus((Math.atan2(dx, -dy) * 180) / Math.PI)
const emOito = (graus: number): number => emGraus(Math.round(graus / 45) * 45)

/**
 * Para onde ele quer olhar depois de ir a `para`. Passo comprido, ou para trás: a direção do passo. Passo curto: a curva de quem
 * segue puxado pela frente, com a traseira no rastro, para o carro ir virando casa a casa em vez de saltar 90 graus.
 */
function rotacaoDesejada(veiculo: Veiculo, para: RegionPoint, grid: number): number {
  const atual = emGraus(veiculo.rotation ?? 0)
  const dx = para.x - veiculo.x
  const dy = para.y - veiculo.y
  const casas = Math.hypot(dx, dy) / grid
  if (casas === 0) return atual
  const meio = Math.min(medidasDoCorpo(veiculo, grid).comprimento / 2, MEIO_QUE_PUXA * grid)
  const reta = direcao(dx, dy)
  if (casas > PASSO_CURTO - 1e-6 && (casas * grid >= meio || diferenca(reta, atual) > MEIA_VOLTA)) return reta
  const traseira = pontoDoCorpo(veiculo, atual, -meio, 0)
  const vao = Math.hypot(para.x - traseira.x, para.y - traseira.y)
  return vao < grid / 8 ? atual : direcao(para.x - traseira.x, para.y - traseira.y)
}

/** O trecho `a`-`b` passa por dentro do retângulo do corpo (já reduzido por `PARTE_QUE_BATE` e por `sobra` px de cada lado)? */
function trechoNoCorpo(corpo: Veiculo, { comprimento, largura }: { comprimento: number; largura: number }, a: RegionPoint, b: RegionPoint, sobra: number): boolean {
  const giro = ((corpo.rotation ?? 0) * Math.PI) / 180
  const local = (p: RegionPoint): readonly [number, number] => {
    const dx = p.x - corpo.x
    const dy = p.y - corpo.y
    return [dx * Math.sin(giro) - dy * Math.cos(giro), dx * Math.cos(giro) + dy * Math.sin(giro)]
  }
  const [a0, a1] = local(a)
  const [b0, b1] = local(b)
  let entra = 0
  let sai = 1
  for (const [de, ate, meio] of [[a0, b0, (comprimento / 2) * PARTE_QUE_BATE - sobra], [a1, b1, (largura / 2) * PARTE_QUE_BATE - sobra]] as const) {
    const d = ate - de
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(de) >= meio) return false
      continue
    }
    const t1 = (-meio - de) / d
    const t2 = (meio - de) / d
    entra = Math.max(entra, Math.min(t1, t2))
    sai = Math.min(sai, Math.max(t1, t2))
    if (entra >= sai) return false
  }
  return true
}

/** O corpo inteiro está no mapa. */
export function corpoNoMapa(corpo: Veiculo, map: Pick<MapData, 'width' | 'height' | 'grid'>): boolean {
  return cantosDoCorpo(corpo, map.grid, PARTE_QUE_BATE).every((p) => dentroDoMapa(map, p))
}

/** O corpo cabe ali: nenhuma parede passa por dentro dele e ele não sai do mapa. `sobra`: quantos px de parede ele pode ter para dentro (negativo: precisa ficar longe dela). */
export function corpoCabe(corpo: Veiculo, map: Pick<MapData, 'width' | 'height' | 'grid'>, paredes: readonly Wall[], sobra = 0): boolean {
  return corpoNoMapa(corpo, map) && semParedeNoCorpo(corpo, map, paredes, sobra)
}

/** Nenhuma parede passa por dentro do corpo, esteja ele no mapa ou atravessando a borda. */
export function semParedeNoCorpo(corpo: Veiculo, map: Pick<MapData, 'grid'>, paredes: readonly Wall[], sobra = 0): boolean {
  const medidas = medidasDoCorpo(corpo, map.grid)
  const raio = Math.hypot(medidas.comprimento, medidas.largura) / 2
  // A parede fora do círculo do veículo nem entra na conta: um mapa grande tem milhares, e o arrasto passa aqui a cada casa.
  const perto = (w: Wall): boolean =>
    Math.max(w.x1, w.x2) >= corpo.x - raio && Math.min(w.x1, w.x2) <= corpo.x + raio && Math.max(w.y1, w.y2) >= corpo.y - raio && Math.min(w.y1, w.y2) <= corpo.y + raio
  return !paredes.some((w) => perto(w) && trechoNoCorpo(corpo, medidas, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }, sobra))
}

/** As paredes que seguram o veículo: as do chão (parede, porta, barranco) e, para quem joga, os objetos no caminho também. */
function paredesDoVeiculo(map: MapData, veiculo: Veiculo, soOChao: boolean, escondidos: EscondidosDoPasso): Wall[] {
  const andar = mapaDoPiso(map, pisoDe(veiculo))
  return (soOChao ? paredesDoChaoParaAFicha(andar.walls, andar, veiculo) : paredesParaAndarDaFicha(andar.walls, andar, veiculo, escondidos)).filter(wallBlocksToken)
}

/** Ele cabe parado onde está, com as paredes do chão: a pergunta de quem vai pousar (`pouso.ts`). */
export const cabeNoChao = (map: MapData, veiculo: Veiculo, soOChao: boolean, escondidos: EscondidosDoPasso = {}): boolean => corpoCabe(veiculo, map, paredesDoVeiculo(map, veiculo, soOChao, escondidos))

/** Os giros a tentar, do que ele quer ao que ele já tem: sem espaço para virar, ele vai de ré ou de lado, como numa manobra. */
function girosPossiveis(veiculo: Veiculo, para: RegionPoint, grid: number): number[] {
  const quer = rotacaoDesejada(veiculo, para, grid)
  const reta = direcao(para.x - veiculo.x, para.y - veiculo.y)
  return [...new Set([quer, emOito(quer), reta, emOito(reta), emGraus(veiculo.rotation ?? 0)])]
}

function giroQueCabe(map: MapData, veiculo: Veiculo, para: RegionPoint, paredes: readonly Wall[]): number | null {
  return girosPossiveis(veiculo, para, map.grid).find((rotation) => corpoCabe({ ...veiculo, x: para.x, y: para.y, rotation }, map, paredes)) ?? null
}

/** O giro dele ao chegar em `para`. Onde nada cabe (o Ctrl do mestre atravessa a parede), o que ele queria. `escondidos`: o de `OpcoesDoPasso`. */
export function rotacaoNoDestino(map: MapData, veiculo: Veiculo, para: RegionPoint, escondidos: EscondidosDoPasso = {}): number {
  if (para.x === veiculo.x && para.y === veiculo.y) return veiculo.rotation ?? 0
  return (
    giroQueCabe(map, veiculo, para, paredesDoVeiculo(map, veiculo, false, escondidos)) ??
    giroQueCabe(map, veiculo, para, paredesDoVeiculo(map, veiculo, true, escondidos)) ??
    rotacaoDesejada(veiculo, para, map.grid)
  )
}

/** A ponta solta da corda depois de o veículo ir a `ate`: ela só anda quando ele a estica. */
export function puxarACorda(ponta: RegionPoint, ate: RegionPoint, grid: number): RegionPoint {
  const longe = Math.hypot(ate.x - ponta.x, ate.y - ponta.y)
  if (longe <= CORDA * grid) return ponta
  const parte = (CORDA * grid) / longe
  return { x: ate.x + (ponta.x - ate.x) * parte, y: ate.y + (ponta.y - ate.y) * parte }
}

/**
 * O mestre soltou o veículo: casa a casa ele só vira um pouco por passo, e aqui acaba a curva, para o lado em que a corda o puxa. `null` =
 * a corda está frouxa, ele já olha para lá, ou não cabe virado.
 */
export function viradaNoLugar(map: MapData, veiculo: Veiculo, corda: RegionPoint): number | null {
  const [dx, dy] = [veiculo.x - corda.x, veiculo.y - corda.y]
  if (Math.hypot(dx, dy) < CORDA * map.grid - 1e-6) return null
  const paredes = paredesDoVeiculo(map, veiculo, true, {})
  const rumo = direcao(dx, dy)
  const cabe = [rumo, emOito(rumo)].find((rotation) => corpoCabe({ ...veiculo, rotation }, map, paredes))
  return cabe === undefined || cabe === veiculo.rotation ? null : cabe
}

export interface OpcoesDoPasso {
  /** O arrasto do mestre: só parede, porta e barranco seguram, como nas outras fichas dele. */
  soOChao?: boolean
  /** `false` = o ponto pedido ou nada (na batalha, a casa é a casa). */
  encaixa?: boolean
  /** O que o recorte nunca entrega a quem joga (objeto, carimbo e abismo) não segura nem muda o giro: contaria que existe. */
  escondidos?: EscondidosDoPasso
  /** O lado de um objeto, de um carimbo ou de um abismo, pelo id da parede que ele vira, que desta vez não segura: para saber se foi ele. */
  ignora?: (paredeId: string) => boolean
}

/**
 * O veículo indo a `para` com o corpo inteiro: onde ele para (ajeitado até meia casa de lado, para caber no corredor) e para que
 * lado olha. `null` = não cabe, ou alguma parede corta o trajeto. Vale também para quem já está com um canto na parede: o
 * primeiro meio comprimento do caminho não segura, senão ele nunca sairia dali.
 */
export function passoDoCorpo(map: MapData, veiculo: Veiculo, para: RegionPoint, { soOChao = false, encaixa = true, escondidos = {}, ignora }: OpcoesDoPasso = {}): { x: number; y: number; rotation: number } | null {
  const todas = paredesDoVeiculo(map, veiculo, soOChao, escondidos)
  const paredes = ignora === undefined ? todas : todas.filter(({ id }) => !((ehParedeDeObjeto(id) || ehParedeDeCarimbo(id) || ehParedeDeAbismo(id)) && ignora(id)))
  const reta = (direcao(para.x - veiculo.x, para.y - veiculo.y) * Math.PI) / 180
  const meio = medidasDoCorpo(veiculo, map.grid).comprimento / 2
  for (const encaixe of encaixa ? ENCAIXES : ENCAIXES.slice(0, 1)) {
    const x = para.x + Math.cos(reta) * encaixe * map.grid
    const y = para.y + Math.sin(reta) * encaixe * map.grid
    if (x === veiculo.x && y === veiculo.y) continue
    const chegada: Veiculo = { ...veiculo, x, y, rotation: rotacaoNoDestino(map, veiculo, { x, y }, escondidos) }
    if (!corpoCabe(chegada, map, paredes) || paredes.some((w) => moveCrossesWall(veiculo, chegada, w))) continue
    const distancia = Math.hypot(x - veiculo.x, y - veiculo.y)
    const paradas = Math.floor((distancia - meio) / (AMOSTRA_DO_TRAJETO * map.grid))
    const livre = Array.from({ length: Math.max(0, paradas) }, (_, i) => (distancia - (i + 1) * AMOSTRA_DO_TRAJETO * map.grid) / distancia).every((t) =>
      corpoCabe({ ...chegada, x: veiculo.x + (x - veiculo.x) * t, y: veiculo.y + (y - veiculo.y) * t }, map, paredes),
    )
    if (livre) return { x, y, rotation: chegada.rotation ?? 0 }
  }
  return null
}
