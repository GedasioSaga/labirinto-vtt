/**
 * O VÃO DA PORTA VALE PARA TODAS AS PAREDES DAQUELE TRECHO (24/12/2026). Duas salas coladas têm cada uma a sua parede
 * na mesma linha, e a ferramenta Porta parte só a clicada: a outra seguia inteira por baixo, e a porta aberta não
 * deixava passar, ver nem ouvir. Aqui a porta abre o trecho dela em toda parede que corre por cima.
 *
 * É CONTA, e não dado: o mapa guarda as duas paredes como o mestre as desenhou. Por isso o mapa já feito se conserta
 * sozinho ao ser lido, sem ser regravado, e mover, apagar ou desfazer a porta fecha a outra parede sem mais nada.
 * A porta fechada ou trancada continua segurando: quem segura é ela, que ocupa o vão. A SECRETA não abre nada: é parede
 * até o mestre revelar, e a outra parede partida no lugar dela contaria que ali há uma passagem.
 *
 * Quem PERGUNTA ao mapa (passo, visão, luz, som, desenho) passa por aqui. Quem EDITA o mapa lê `map.walls` de sempre.
 */
import { idOpaco } from '../lib/nevoa/idOpaco'
import { pisoDe } from '../lib/pisos'
import type { MapData, Wall } from '../types/map'

/** Até quantos px a porta pode estar fora da reta da outra parede: a sala redimensionada à mão deixa a divisa a quase 1 px. */
const MESMA_LINHA_PX = 2
/** Trecho comum menor que isto é a ponta de uma parede que encosta no batente, e não outra parede por cima da porta. */
const TRECHO_MINIMO_PX = 4
/** Sobra menor que isto não vira pedaço de parede: seria um fiapo de arredondamento. */
const SOBRA_MINIMA_PX = 0.5

/** O que só alguns leitores sabem. O recorte do jogador deixa de pé a parede da sala secreta: é ela que segura o segredo. */
export interface FiltroDoVao {
  /** Esta porta abre as outras paredes? */
  portaAbre: (porta: Wall) => boolean
  /** Esta parede cede o vão a uma porta de outra? */
  paredeCede: (parede: Wall) => boolean
}

/** O trecho [de, ate] da parede, em px a partir da ponta 1 dela, que a porta ocupa. */
interface Vao {
  porta: Wall
  de: number
  ate: number
}

interface ParedeTapando {
  parede: Wall
  vaos: Vao[]
}

function portaQueAbre(w: Wall): boolean {
  return w.door !== null && w.door.secret !== true && w.hidden !== true
}

/** Só a parede inteira cede: a invisível e a passagem foram postas ali de propósito, e a outra porta abre por si. */
function paredeQueTapa(w: Wall): boolean {
  return w.door === null && w.blocksMove && w.blocksLight && w.hidden !== true
}

function vaoNaParede(parede: Wall, porta: Wall): Vao | null {
  const dx = parede.x2 - parede.x1
  const dy = parede.y2 - parede.y1
  const comprimento = Math.hypot(dx, dy)
  if (comprimento === 0) return null
  const ux = dx / comprimento
  const uy = dy / comprimento
  const aoLongo = (x: number, y: number): number => (x - parede.x1) * ux + (y - parede.y1) * uy
  const fora = (x: number, y: number): number => (x - parede.x1) * uy - (y - parede.y1) * ux
  const a = aoLongo(porta.x1, porta.y1)
  const b = aoLongo(porta.x2, porta.y2)
  const de = Math.max(0, Math.min(a, b))
  const ate = Math.min(comprimento, Math.max(a, b))
  if (ate - de < TRECHO_MINIMO_PX) return null
  const foraA = fora(porta.x1, porta.y1)
  const foraB = fora(porta.x2, porta.y2)
  const foraEm = (s: number): number => Math.abs(foraA + ((foraB - foraA) * (s - a)) / (b - a))
  return foraEm(de) <= MESMA_LINHA_PX && foraEm(ate) <= MESMA_LINHA_PX ? { porta, de, ate } : null
}

/** As portas em ordem de `x`, para cada parede só olhar as que caem na caixa dela: o mapa grande tem milhares de paredes. */
function portasPorX(walls: readonly Wall[]): { portas: { porta: Wall; x: number }[]; largura: number } {
  const portas = walls.filter(portaQueAbre).map((porta) => ({ porta, x: Math.min(porta.x1, porta.x2) }))
  portas.sort((p, q) => p.x - q.x)
  return { portas, largura: portas.reduce((maior, { porta }) => Math.max(maior, Math.abs(porta.x2 - porta.x1)), 0) }
}

function primeiraAPartirDe(portas: readonly { x: number }[], x: number): number {
  let de = 0
  let ate = portas.length
  while (de < ate) {
    const meio = (de + ate) >>> 1
    if ((portas[meio]?.x ?? Infinity) < x) de = meio + 1
    else ate = meio
  }
  return de
}

const guardadas = new WeakMap<readonly Wall[], ParedeTapando[]>()

/** As paredes que correm por cima de alguma porta, com os vãos de cada uma. Quase todo mapa: nenhuma. */
function paredesTapando(walls: readonly Wall[]): ParedeTapando[] {
  const guardada = guardadas.get(walls)
  if (guardada !== undefined) return guardada
  const { portas, largura } = portasPorX(walls)
  const tapando: ParedeTapando[] = []
  for (const parede of portas.length === 0 ? [] : walls) {
    if (!paredeQueTapa(parede)) continue
    const x1 = Math.min(parede.x1, parede.x2) - largura - MESMA_LINHA_PX
    const x2 = Math.max(parede.x1, parede.x2) + MESMA_LINHA_PX
    const y1 = Math.min(parede.y1, parede.y2) - MESMA_LINHA_PX
    const y2 = Math.max(parede.y1, parede.y2) + MESMA_LINHA_PX
    const vaos: Vao[] = []
    for (let i = primeiraAPartirDe(portas, x1); i < portas.length; i += 1) {
      const candidata = portas[i]
      if (candidata === undefined || candidata.x > x2) break
      const { porta } = candidata
      if (Math.min(porta.y1, porta.y2) > y2 || Math.max(porta.y1, porta.y2) < y1 || pisoDe(porta) !== pisoDe(parede)) continue
      const vao = vaoNaParede(parede, porta)
      if (vao !== null) vaos.push(vao)
    }
    if (vaos.length > 0) tapando.push({ parede, vaos })
  }
  guardadas.set(walls, tapando)
  return tapando
}

const pedacosPorParede = new WeakMap<Wall, Map<string, Wall[]>>()

/**
 * O que sobra da parede sem os vãos. O 1º pedaço fica com o id dela (é a mesma parede, mais curta, para a memória da
 * planta e para a rede); os outros, com um id opaco. Os mesmos vãos devolvem os MESMOS pedaços: abrir e fechar a porta
 * não troca a parede de quem guarda conta por referência.
 */
function pedacosDa(parede: Wall, vaos: readonly Vao[]): Wall[] {
  const chave = vaos.map((v) => `${v.de}:${v.ate}`).join('|')
  const daParede = pedacosPorParede.get(parede) ?? new Map<string, Wall[]>()
  pedacosPorParede.set(parede, daParede)
  const guardados = daParede.get(chave)
  if (guardados !== undefined) return guardados
  const comprimento = Math.hypot(parede.x2 - parede.x1, parede.y2 - parede.y1)
  // A ponta de verdade sai sem refazer a conta: a quina continua no mesmo ponto exato.
  const pontoEm = (s: number): { x: number; y: number } =>
    s <= 0 ? { x: parede.x1, y: parede.y1 } : s >= comprimento ? { x: parede.x2, y: parede.y2 } : { x: parede.x1 + ((parede.x2 - parede.x1) * s) / comprimento, y: parede.y1 + ((parede.y2 - parede.y1) * s) / comprimento }
  const pedacos: Wall[] = []
  const guardar = (de: number, ate: number): void => {
    if (ate - de < SOBRA_MINIMA_PX) return
    const p = pontoEm(de)
    const q = pontoEm(ate)
    pedacos.push({ ...parede, id: pedacos.length === 0 ? parede.id : idOpaco(`vao|${parede.id}|${pedacos.length}`), x1: p.x, y1: p.y, x2: q.x, y2: q.y })
  }
  let aqui = 0
  for (const vao of [...vaos].sort((v, w) => v.de - w.de)) {
    guardar(aqui, vao.de)
    aqui = Math.max(aqui, vao.ate)
  }
  guardar(aqui, comprimento)
  daParede.set(chave, pedacos)
  return pedacos
}

const listasProntas = new WeakMap<readonly Wall[], Map<string, Wall[]>>()

/**
 * As paredes com o vão de cada porta aberto em todas as que correm por cima dela. Nenhuma por cima (quase todo mapa):
 * a MESMA lista. A mesma lista e o mesmo filtro devolvem sempre a mesma resposta, por referência.
 */
export function paredesComVaoDasPortas(walls: Wall[], filtro?: FiltroDoVao): Wall[] {
  const tapando = paredesTapando(walls)
  if (tapando.length === 0) return walls
  const abertas = new Map<string, Wall[]>()
  const chave: string[] = []
  tapando.forEach(({ parede, vaos }, i) => {
    if (filtro !== undefined && !filtro.paredeCede(parede)) return
    const valem = filtro === undefined ? vaos : vaos.filter((v) => filtro.portaAbre(v.porta))
    if (valem.length === 0) return
    abertas.set(parede.id, pedacosDa(parede, valem))
    chave.push(`${i}:${valem.length === vaos.length ? '' : valem.map((v) => vaos.indexOf(v)).join(',')}`)
  })
  if (abertas.size === 0) return walls
  const porChave = listasProntas.get(walls) ?? new Map<string, Wall[]>()
  listasProntas.set(walls, porChave)
  const pronta = porChave.get(chave.join('|'))
  if (pronta !== undefined) return pronta
  const novas = walls.flatMap((w) => abertas.get(w.id) ?? [w])
  porChave.set(chave.join('|'), novas)
  return novas
}

const mapasProntos = new WeakMap<MapData, MapData>()

/** O mapa com o vão de cada porta aberto (`paredesComVaoDasPortas`); o MESMO mapa quando nenhuma parede tapa porta. */
export function mapaComVaoDasPortas(map: MapData): MapData {
  const pronto = mapasProntos.get(map)
  if (pronto !== undefined) return pronto
  const walls = paredesComVaoDasPortas(map.walls)
  const novo = walls === map.walls ? map : { ...map, walls }
  mapasProntos.set(map, novo)
  return novo
}
