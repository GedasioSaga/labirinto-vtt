import type { FloorPiece, MapData, NoPiso, RegionPoint, Token, Wall } from '../types/map'
import type { Point } from '../pixi/world'
import { PAREDES_POR_FATIA } from './caminhamento/agenda'
import { acharCaminhoNaMalha, type ResultadoDoCaminho } from './caminhamento/busca'
import { criarMalha, type Malha, malhaPronta, type MapaDoCaminho, mesmaEstrutura, paredesAoLongo } from './caminhamento/malha'
import { avancarMalha } from './caminhamento/marcos'
import { distancia, mesmoPedaco, type Perna, rotaPelasPassagens } from './caminhamento/passagens'
import { aguaNoCaminhoDoRecorte } from './agua/regra'
import { findTokenPath, isTokenPathClear } from './collision'
import { isPointExplored, type Exploration } from './exploration'
import { compileFloor, type CompiledFloor } from './floorSdf'
import { chaoQueLimita } from './offFloor'
import { pointInRing } from './floorContour'
import { pisoDe } from './pisoDaEntidade'
import { type BordaDoMapa, bordaDoMapa, dentroDaBorda, noMapaMaisPerto, type TamanhoComGrade, trechoNaBorda, trechosNaBorda } from '../regras/bordaDoMapa'
import { atravessaAAgua, jeitoDe } from '../regras/movimento/jeito'
import { saidaDoComodoSemPorta } from '../regras/movimento/saidaDoComodo'
import { sobrePonteDoRelevo } from '../regras/relevo/altura'
import type { MapaComAlturas } from '../regras/relevo/dePe'
import { ehParedeDoRelevo, passagensDoCaminho } from '../regras/relevo/paredes'

/**
 * ANDAR ATÉ AQUI: o caminho da ficha do jogador até um ponto, dobrando as
 * esquinas, usando SÓ o que a tela dele já tem — a memória explorada e a
 * visão de agora, tirando as zonas ocultas do mestre. Nada vem do host para
 * isto: o que a névoa esconde não entra no cálculo, então nunca vira atalho
 * (se a única rua passa pelo escuro, não há caminho).
 *
 * A busca é a do motor de caminhamento dos NPCs (`caminhamento/busca.ts`, A*
 * com marcos), com MÁSCARA (chão conhecido) e sem fichas como obstáculo: quem
 * decide sobre ficha no caminho é o host. Porta fechada barra (o host não abre
 * porta no passo do jogador); sem caminho, o motivo diz se é porta trancada,
 * porta fechada ou falta de caminho conhecido.
 *
 * O host continua sendo a autoridade: cada trecho devolvido aqui sai como um
 * `token.move` comum, validado sozinho (`validateTokenMove`). Por isso cada
 * trecho é conferido de novo, já arredondado, pela regra do arrasto e pelo
 * chão conhecido amostrado no mesmo passo do host.
 */

export interface KnownArea {
  /** Memória do que o jogador já viu; ausente = só a visão de agora. */
  explored: Exploration | undefined
  /** Anéis da visão de agora. */
  vision: readonly RegionPoint[][]
  /** Zonas ocultas ativas: escuro, mesmo que já exploradas. */
  concealed: readonly RegionPoint[][]
}

export type PathMap = Pick<MapData, 'width' | 'height' | 'grid' | 'walls' | 'floor' | 'offFloor'> & Partial<Pick<MapData, 'aguas' | 'props'>> & MapaComAlturas

/** Quem anda: o lugar e, quando é uma ficha, o que decide a altura e a água dela. */
export type QuemAnda = Point & NoPiso & Partial<Pick<Token, 'movimento' | 'naPonte'>>

export type MotivoSemCaminhoConhecido = 'sem-caminho' | 'porta-trancada' | 'porta-fechada'

export type CaminhoConhecido =
  | { tipo: 'caminho'; trechos: Point[] }
  | { tipo: 'sem-caminho'; motivo: MotivoSemCaminhoConhecido; portas: string[] }

/**
 * A rede do passo do jogador tem um ponto a cada MEIA casa (a malha é montada
 * com a casa partida em dois), como a busca antiga: parede e porta desenhadas
 * fora da linha da grade (porta de 275 a 325 numa grade de 50) deixam o vão
 * entre dois centros de casa, e a rede de casa inteira não passava. Mapa
 * gigante engrossa para uma casa inteira (como a busca antiga engrossava o
 * passo): a rede fina dele passaria deste teto, e a consulta, de 5 ms.
 */
const MAX_PONTOS_DA_REDE_FINA = 90_000
/**
 * O raio da ficha na malha: o de uma ficha de meia casa, qualquer que seja o
 * tamanho dela. O host confere só o CENTRO da ficha (`validateTokenMove`), e a
 * folga da ficha grande barraria a porta de uma casa por onde ela passa hoje
 * arrastada.
 */
const RAIO_NA_REDE = 0.5
/** Amostras do trecho por casa: o mesmo passo com que o host confere o chão. */
const AMOSTRAS_POR_CASA = 4
/** Quanto para dentro da borda do mapa a amostra encosta, em px: em cima dela o ponto já é da casa seguinte, que não existe. */
const NA_BEIRA = 0.01

/** Até onde o conhecido é perguntado: o ponto rente à borda pergunta pelo da beira (`noMapaMaisPerto`), aqui e no mestre (`cliqueParaAndar.ts`). */
export function beiraDoMapa(map: TamanhoComGrade): BordaDoMapa {
  const { largura, altura } = bordaDoMapa(map)
  return { largura: largura - NA_BEIRA, altura: altura - NA_BEIRA }
}
/** Quantas frestas a saída do cômodo sem porta experimenta: cada uma custa duas buscas. A sala tem quatro quinas. */
const MAX_FRESTAS_TENTADAS = 4
/** Teto de amostras de um trecho, como no host (`MAX_PATH_SAMPLES`). */
const MAX_AMOSTRAS_DO_TRECHO = 10_000

const SEM_CAMINHO: CaminhoConhecido = { tipo: 'sem-caminho', motivo: 'sem-caminho', portas: [] }

/** Um anel com a caixa dele: a maioria dos pontos sai pela caixa, sem o teste do polígono. */
interface AnelComCaixa {
  pontos: RegionPoint[]
  minX: number
  minY: number
  maxX: number
  maxY: number
}

function comCaixas(aneis: readonly RegionPoint[][]): AnelComCaixa[] {
  return aneis
    .filter((anel) => anel.length >= 3)
    .map((pontos) => ({
      pontos,
      minX: Math.min(...pontos.map((p) => p.x)),
      minY: Math.min(...pontos.map((p) => p.y)),
      maxX: Math.max(...pontos.map((p) => p.x)),
      maxY: Math.max(...pontos.map((p) => p.y)),
    }))
}

function emAlgum(aneis: readonly AnelComCaixa[], p: RegionPoint): boolean {
  return aneis.some((a) => p.x >= a.minX && p.x <= a.maxX && p.y >= a.minY && p.y <= a.maxY && pointInRing(p, a.pontos))
}

function inRings(point: RegionPoint, rings: readonly RegionPoint[][]): boolean {
  return rings.some((ring) => ring.length >= 3 && pointInRing(point, ring))
}

/** O jogador conhece o ponto: está na visão de agora ou na memória, e fora de zona oculta. */
export function isPointKnown(area: KnownArea, point: RegionPoint): boolean {
  if (inRings(point, area.concealed)) return false
  if (inRings(point, area.vision)) return true
  return area.explored !== undefined && isPointExplored(area.explored, point)
}

/** O ponto é de onde a ficha pode pisar (`mascaraConhecida`)? */
type Mascara = (x: number, y: number) => boolean

/** O chão compilado da última consulta: a mesma lista de peças não compila de novo. */
let chaoGuardado: { pecas: FloorPiece[]; compilado: CompiledFloor } | null = null

function chaoDe(pecas: FloorPiece[]): CompiledFloor {
  if (chaoGuardado !== null && chaoGuardado.pecas === pecas) return chaoGuardado.compilado
  const compilado = compileFloor(pecas)
  chaoGuardado = { pecas, compilado }
  return compilado
}

/**
 * Onde a ficha do jogador pode pisar: dentro do mapa, no chão (sem peça de
 * chão visível, ou com a cena em "Fora do Chão: livre", o chão não restringe —
 * a regra do host, `chaoQueLimita`) e no que ele conhece
 * (`isPointKnown`, com as caixas dos anéis na frente).
 *
 * O CONHECIDO é conferido nos quatro cantos de um quadrado de meio passo de
 * amostra em volta do ponto: duas amostras vizinhas de um traço (um passo
 * entre elas) cobrem o traço inteiro com os quadrados delas, então o traço não
 * corta a quina do escuro entre uma amostra e outra (o robô achou 2 px assim).
 * O chão fica na regra do host, ponto a ponto.
 */
function mascaraConhecida(map: PathMap, area: KnownArea): Mascara {
  const chao = chaoDe(chaoQueLimita(map))
  const borda = bordaDoMapa(map)
  // Rente à borda, a ponta do quadrado da amostra cairia fora do mapa, onde nada é conhecido: ela encosta na borda.
  const beira = beiraDoMapa(map)
  const ocultas = comCaixas(area.concealed)
  const visao = comCaixas(area.vision)
  const memoria = area.explored
  const meio = passoDaAmostra(map) / 2
  const conhece = (x: number, y: number): boolean => {
    const p = noMapaMaisPerto(beira, { x, y })
    if (emAlgum(ocultas, p)) return false
    if (memoria !== undefined && isPointExplored(memoria, p)) return true
    return emAlgum(visao, p)
  }
  return (x, y) => {
    if (!dentroDaBorda(borda, { x, y })) return false
    if (chao.bounds !== null && chao.sample(x, y) > 0) return false
    return conhece(x - meio, y - meio) && conhece(x + meio, y - meio) && conhece(x - meio, y + meio) && conhece(x + meio, y + meio)
  }
}

/**
 * A malha do passo do jogador, guardada entre consultas: refeita só quando a
 * ESTRUTURA das paredes muda (abrir ou fechar porta não muda, `mesmaEstrutura`).
 * Uma só: o jogador anda numa cena por vez.
 */
let malhaGuardada: { malha: Malha; ultimas: readonly Wall[] } | null = null

/** O mapa como a malha do jogador o vê: a casa partida em dois, salvo no mapa gigante (`MAX_PONTOS_DA_REDE_FINA`). */
function mapaDaRede(map: PathMap): MapaDoCaminho {
  const nosPorCasa = 4 * map.width * map.height <= MAX_PONTOS_DA_REDE_FINA ? 2 : 1
  return { walls: map.walls, grid: map.grid / nosPorCasa, width: map.width * nosPorCasa, height: map.height * nosPorCasa }
}

/**
 * Adianta a montagem da malha do jogador por até `orcamentoMs` (em fatias de
 * `PAREDES_POR_FATIA` paredes, como a agenda dos NPCs), para a primeira
 * consulta não montar tudo de uma vez: num mapa de 300 x 300 casas a malha
 * inteira leva mais que uma tarefa longa. `true` quando está pronta.
 */
export function prepararCaminhoConhecido(map: PathMap, orcamentoMs: number, agora: () => number = () => performance.now()): boolean {
  if (!mapaValido(map)) return true
  const malha = malhaDoJogador(map)
  const inicio = agora()
  while (!malhaPronta(malha)) {
    if (agora() - inicio >= orcamentoMs) return false
    avancarMalha(malha, PAREDES_POR_FATIA)
  }
  return true
}

function mapaValido(map: PathMap): boolean {
  return [map.grid, map.width, map.height].every(Number.isFinite) && map.grid > 0 && map.width > 0 && map.height > 0
}

/**
 * A malha guardada já é a deste mapa e está pronta? Só confere, não monta
 * nada: quem agenda a montagem (`preparoDoCaminho.ts`) decide se espera.
 * `true` também para mapa inválido (não há o que montar).
 */
export function caminhoConhecidoPronto(map: PathMap): boolean {
  if (!mapaValido(map)) return true
  const g = malhaGuardada
  return g !== null && malhaServe(g, mapaDaRede(map)) && malhaPronta(g.malha)
}

/** Já existe malha guardada (de qualquer mapa)? A primeira montagem não espera. */
export function temMalhaDoJogador(): boolean {
  return malhaGuardada !== null
}

function malhaServe(g: { malha: Malha; ultimas: readonly Wall[] }, mapa: MapaDoCaminho): boolean {
  return (
    g.malha.grid === mapa.grid &&
    g.malha.raio === mapa.grid * RAIO_NA_REDE &&
    g.malha.largura === Math.max(1, Math.ceil(mapa.width)) &&
    g.malha.altura === Math.max(1, Math.ceil(mapa.height)) &&
    (g.ultimas === mapa.walls || mesmaEstrutura(g.malha.paredes, mapa.walls))
  )
}

function malhaDoJogador(map: PathMap): Malha {
  const mapa = mapaDaRede(map)
  const raio = mapa.grid * RAIO_NA_REDE
  const g = malhaGuardada
  if (g !== null && malhaServe(g, mapa)) {
    g.ultimas = mapa.walls
    return g.malha
  }
  const malha = criarMalha(mapa, raio)
  malhaGuardada = { malha, ultimas: mapa.walls }
  return malha
}

/** A porta trancada no caminho dá `porta-trancada`; só porta fechada (que o jogador abre), `porta-fechada`. */
function motivoDoJogador(r: Extract<ResultadoDoCaminho, { tipo: 'sem-caminho' }>, paredes: readonly Wall[]): MotivoSemCaminhoConhecido {
  if (r.motivo !== 'porta-trancada') return 'sem-caminho'
  const trancada = r.portas.some((id) => paredes.find((w) => w.id === id)?.door?.locked === true)
  return trancada ? 'porta-trancada' : 'porta-fechada'
}

/**
 * Os trechos que vão ao host, já arredondados, passam: pela regra do arrasto
 * do host (`isTokenPathClear` com a casa do mapa, só com as paredes de perto
 * do traço, pelos baldes da malha) e com toda amostra (no passo e nas posições
 * em que o host confere o chão; a origem, onde a ficha já está, não conta) na
 * máscara.
 */
function trechosPassam(malha: Malha, map: PathMap, de: Point, trechos: readonly Point[], mascara: Mascara): boolean {
  let a = de
  for (const b of trechos) {
    const perto: Wall[] = []
    for (const k of paredesAoLongo(malha, a, b)) {
      const w = map.walls[k]
      if (w !== undefined) perto.push(w)
    }
    if (!isTokenPathClear(a, b, perto, map.grid) || !trechoNaMascara(map, a, b, mascara)) return false
    a = b
  }
  return true
}

/** Toda amostra do trecho, no passo do host, cai na máscara; a origem, onde a ficha já está, não conta. */
function trechoNaMascara(map: PathMap, a: Point, b: Point, mascara: Mascara): boolean {
  const querido = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / passoDaAmostra(map))
  const amostras = Math.min(MAX_AMOSTRAS_DO_TRECHO, Math.max(1, querido))
  for (let k = 1; k <= amostras; k += 1) {
    const t = k / amostras
    if (!mascara(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false
  }
  return true
}

/** O caminho de `from` a `to` (inteiro) pela malha, arredondado e conferido. */
function pelaMalha(malha: Malha, map: PathMap, from: Point, to: Point, mascara: Mascara): CaminhoConhecido {
  const r = acharCaminhoNaMalha(malha, map.walls, { de: from, para: to, fichas: [], casa: map.grid, mascara, passoDaMascara: passoDaAmostra(map), portaFechadaBarra: true })
  if (r.tipo === 'sem-caminho') {
    const motivo = motivoDoJogador(r, map.walls)
    return { tipo: 'sem-caminho', motivo, portas: motivo === 'sem-caminho' ? [] : r.portas }
  }
  const pontos = r.pontos.slice(1).map(roundPoint)
  const trechos = pontos.length > 0 ? pontos : [to]
  // Arredondar mexe o ponto até meio px: o que a busca aprovou é conferido de novo, como o host vai conferir.
  return trechosPassam(malha, map, from, trechos, mascara) ? { tipo: 'caminho', trechos } : SEM_CAMINHO
}

/**
 * A saída de quem está num cômodo sem porta (`regras/movimento/saidaDoComodo.ts`): a malha tem as frestas fechadas, e o
 * host abre a dela. Direto até `to`, ou até a fresta, por ela e dali em diante, da volta mais curta para a mais longa.
 */
function pelaFresta(malha: Malha, map: PathMap, from: Point & NoPiso, to: Point, mascara: Mascara): CaminhoConhecido | null {
  const saida = saidaDoComodoSemPorta(map, pisoDe(from), from)
  const atravessa = (a: Point, b: Point): boolean => findTokenPath(a, b, map.walls, map.grid, 'abertas')?.length === 2 && trechoNaMascara(map, a, b, mascara)
  if (atravessa(from, to) && saida.levaAte(to)) return { tipo: 'caminho', trechos: [to] }
  const frestas = saida
    .frestasPara(to)
    .map(({ dentro, fora }) => ({ dentro: roundPoint(dentro), fora: roundPoint(fora), volta: Math.hypot(dentro.x - from.x, dentro.y - from.y) + Math.hypot(to.x - fora.x, to.y - fora.y) }))
    .sort((a, b) => a.volta - b.volta)
  for (const { dentro, fora } of frestas.slice(0, MAX_FRESTAS_TENTADAS)) {
    if (!atravessa(dentro, fora)) continue
    const ate = pelaMalha(malha, map, from, dentro, mascara)
    const depois = ate.tipo === 'caminho' ? pelaMalha(malha, map, fora, to, mascara) : SEM_CAMINHO
    if (ate.tipo === 'caminho' && depois.tipo === 'caminho') return { tipo: 'caminho', trechos: [...ate.trechos, fora, ...depois.trechos] }
  }
  return null
}

/** Quantas pernas a rota pelas pontes experimenta: cada uma é uma busca. */
const MAX_PERNAS_PELAS_PONTES = 8
/** A ponte só disputa com o caminho que já existe quando corta ao menos este tanto dele: quase igual, ela segue pelo chão. */
const PONTE_VALE_A_PENA = 0.8

/** Onde a água que barra não a deixa pisar, menos em cima da ponte que ela pode pisar. `null` = nada que a segure. */
function aguaQueASegura(map: PathMap, from: QuemAnda): ((p: Point) => boolean) | null {
  if (map.aguas === undefined) return null
  const agua = aguaNoCaminhoDoRecorte({ ...map, aguas: map.aguas, props: map.props ?? [] }, pisoDe(from), from, (a) => atravessaAAgua(from, a))
  if (agua === null) return null
  const naPonte = sobrePonteDoRelevo(map, from)
  return (p) => naPonte?.(p) !== true && agua(p)
}

const comprimento = (from: Point, trechos: readonly Point[]): number => trechos.reduce((soma, p, i) => soma + distancia(i === 0 ? from : trechos[i - 1], p), 0)

/**
 * O caminho por cima das pontes do relevo que ela conhece: do vale, sobe a escada, atravessa e segue. A malha é a de onde ela está, com
 * as pontes de outra altura fechadas, e por isso cada uma entra como um salto reto. `melhorQue`: só serve se for mais curto que isto.
 */
function pelasPontes(malha: Malha, map: PathMap, from: QuemAnda, to: Point, chao: Mascara, seco: Mascara, melhorQue: number): Point[] | null {
  const jeito = jeitoDe(from)
  if (jeito === 'voar' || jeito === 'escalar') return null
  const reta = ({ a, b }: { a: Point; b: Point }): number => distancia(a, b) + Math.min(distancia(from, a) + distancia(b, to), distancia(from, b) + distancia(a, to))
  const candidatas = passagensDoCaminho(map, pisoDe(from)).filter((p) => reta(p) < melhorQue)
  // Sem ponte que valha a pena (quase toda cena), o caminho não paga a volta por todas as paredes do mapa.
  if (candidatas.length === 0) return null
  // No piso da ponte só a parede de verdade segura: a pedra e a água ficam embaixo dela.
  const paredes = map.walls.filter((w) => !ehParedeDoRelevo(w.id))
  const passagens = candidatas.filter((p) => isTokenPathClear(p.a, p.b, paredes, map.grid) && trechoNaMascara(map, p.a, p.b, chao))
  if (passagens.length === 0) return null
  const perna = (de: Point, para: Point): Perna<Point[]> | null => {
    if (!mesmoPedaco(malha, map.walls, de, para)) return null
    const r = pelaMalha(malha, map, de, para, seco)
    return r.tipo === 'caminho' ? { custo: comprimento(de, r.trechos), trecho: r.trechos } : null
  }
  const rota = rotaPelasPassagens(passagens, from, to, perna, MAX_PERNAS_PELAS_PONTES)
  if (rota === null || rota.custo >= melhorQue) return null
  return rota.pernas.flatMap(({ trecho, atravessa }) => (atravessa === null ? trecho : [...trecho, atravessa.sai]))
}

/** O caminho de quem está no mapa: por fora da água que barra e, se for o caso, por cima das pontes; sem nenhum, o de sempre. */
function noMapa(malha: Malha, map: PathMap, from: QuemAnda, to: Point, mascara: Mascara): CaminhoConhecido {
  const agua = aguaQueASegura(map, from)
  const seco: Mascara = agua === null ? mascara : (x, y) => !agua({ x, y }) && mascara(x, y)
  const direto = seco(to.x, to.y) ? pelaMalha(malha, map, from, to, seco) : SEM_CAMINHO
  const quanto = direto.tipo === 'caminho' ? comprimento(from, direto.trechos) * PONTE_VALE_A_PENA : Number.POSITIVE_INFINITY
  const porCima = seco(to.x, to.y) ? pelasPontes(malha, map, from, to, mascara, seco, quanto) : null
  if (porCima !== null) return { tipo: 'caminho', trechos: porCima }
  if (direto.tipo === 'caminho') return direto
  const r = agua === null ? direto : pelaMalha(malha, map, from, to, mascara)
  return r.tipo === 'caminho' ? r : (pelaFresta(malha, map, from, to, mascara) ?? r)
}

/**
 * O caminho de `from` até `target` pelo que o jogador conhece, ou por que não
 * há: `sem-caminho` (destino no escuro, fora do chão, ou nenhum caminho
 * conhecido chega lá), `porta-trancada` ou `porta-fechada` (há caminho
 * conhecido, mas passa por ela). Cada trecho termina num ponto inteiro (o
 * último é o destino arredondado).
 */
export function caminhoConhecido(map: PathMap, from: QuemAnda, target: Point, area: KnownArea): CaminhoConhecido {
  if (![from.x, from.y, target.x, target.y].every(Number.isFinite) || !mapaValido(map)) return SEM_CAMINHO
  // O pedido ao host sai em px inteiros (como o arrasto): o caminho é conferido já arredondado.
  const to = roundPoint(target)
  const mascara = mascaraConhecida(map, area)
  if (!mascara(to.x, to.y)) return SEM_CAMINHO
  const malha = malhaDoJogador(map)
  return dentroDaBorda(bordaDoMapa(map), from) ? noMapa(malha, map, from, to, mascara) : deForaDoMapa(malha, map, from, to, mascara)
}

/**
 * De quem ficou além da borda do mapa: lá não há o que conhecer nem o que segure, e a malha acaba nela. Direto até `to`; senão entra
 * pela beira, no rumo de `to` ou no ponto mais perto dela, e dali em diante é o caminho de sempre.
 */
function deForaDoMapa(malha: Malha, map: PathMap, from: Point, to: Point, mascara: Mascara): CaminhoConhecido {
  const borda = bordaDoMapa(map)
  const paredes = trechosNaBorda(borda, map.walls)
  const chega = (p: Point): boolean => isTokenPathClear(from, p, paredes, map.grid) && trechoNaMascara(map, from, p, (x, y) => !dentroDaBorda(borda, { x, y }) || mascara(x, y))
  if (chega(to)) return { tipo: 'caminho', trechos: [to] }
  const rumo = trechoNaBorda(borda, { x1: from.x, y1: from.y, x2: to.x, y2: to.y })
  const meiaCasa = map.grid / 2
  const paraDentro = (p: Point): Point => {
    const { x, y } = noMapaMaisPerto({ largura: borda.largura - map.grid, altura: borda.altura - map.grid }, { x: p.x - meiaCasa, y: p.y - meiaCasa })
    return roundPoint({ x: x + meiaCasa, y: y + meiaCasa })
  }
  let falta: CaminhoConhecido = SEM_CAMINHO
  for (const entrada of [...(rumo === null ? [] : [{ x: rumo.x1, y: rumo.y1 }]), from].map(paraDentro)) {
    if (!chega(entrada)) continue
    const r = pelaMalha(malha, map, entrada, to, mascara)
    if (r.tipo === 'caminho') return { tipo: 'caminho', trechos: [entrada, ...r.trechos] }
    falta = r
  }
  return falta
}

/** O passo com que o host amostra o chão de um trecho (`moveValidation`): as amostras daqui caem nas mesmas posições. */
function passoDaAmostra(map: PathMap): number {
  return Math.max(map.grid / AMOSTRAS_POR_CASA, 1)
}

/**
 * Trechos de `from` até `to` pelo que o jogador conhece: cada ponto devolvido
 * é o fim de um trecho reto (o último é `to`). `null` quando não há caminho
 * conhecido (o motivo está em `caminhoConhecido`).
 */
export function findKnownPath(map: PathMap, from: QuemAnda, target: Point, area: KnownArea): Point[] | null {
  const r = caminhoConhecido(map, from, target, area)
  return r.tipo === 'caminho' ? r.trechos : null
}

/**
 * O destino é um ponto que o jogador CONHECE, mas fica fora do Chão que limita
 * a cena (`chaoQueLimita`)? É o que separa o aviso "Fora do chão" do "Você não
 * conhece o caminho" no clique que não saiu.
 *
 * Só responde sim no conhecido: no escuro e em zona oculta a resposta é não, e
 * o aviso continua o de antes. Senão o texto contaria ao jogador onde o Chão
 * acaba debaixo da névoa.
 */
export function destinoConhecidoForaDoChao(map: PathMap, target: Point, area: KnownArea): boolean {
  if (![target.x, target.y].every(Number.isFinite) || !mapaValido(map)) return false
  const to = roundPoint(target)
  const chao = chaoDe(chaoQueLimita(map))
  if (chao.bounds === null || chao.sample(to.x, to.y) <= 0) return false
  return isPointKnown(area, to)
}

function roundPoint(p: Point): Point {
  return { x: Math.round(p.x), y: Math.round(p.y) }
}
