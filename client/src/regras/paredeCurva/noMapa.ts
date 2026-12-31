/**
 * A PAREDE CURVA NO MAPA (31/12/2026): os pedaços retos que o mestre vê e mexe como UMA parede. Aqui moram achar os pedaços dela, curvar,
 * endireitar, pôr e tirar porta e vão, apagar um trecho e levar junto o contorno da Sala. A conta da forma é de `conta.ts`.
 *
 * A parede reta é o mesmo caso com um pedaço só: quase tudo aqui aceita as duas.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import { hasRoomCornerHandles } from '../../lib/roomOps'
import type { DoorState, MapData, PedacoDeCurva, Region, RegionPoint, Wall } from '../../types/map'
import {
  ALCAS_MAX, comprimentos, curvaPorPontos, daCordaParaACorda, ligacaoSuave, pontoNaLinha, projetarNaLinha, saidaDaCorda, trechoDaCorda, type FormaDaCurva, type Ponto,
} from './conta'

/** Pontas a menos disto, em px, são a mesma. */
const ENCOSTA = 0.5
/** Sobra de corte menor que isto não vira pedaço de parede. */
const SOBRA = 0.5
/** Menor vão que a alça da ponta deixa a porta ter (`MIN_DOOR_LENGTH`, `lib/fabricaDoMapa/portas.ts`). */
const VAO_MINIMO = 16

const inicioDe = (w: Wall): Ponto => ({ x: w.x1, y: w.y1 })
const fimDe = (w: Wall): Ponto => ({ x: w.x2, y: w.y2 })
const longe = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.y - b.y)
const angulo = (w: Wall): number => Math.atan2(w.y2 - w.y1, w.x2 - w.x1)

/* ───────────── Achar os pedaços ───────────── */

/**
 * Os pedaços da parede de `wallId`, da 1ª ponta à 2ª, com as portas dela. A parede reta é ela mesma; id que não existe, nenhum. Um buraco no
 * meio (um trecho apagado) separa: do outro lado é outra parede.
 */
export function pedacosDaParede(walls: readonly Wall[], wallId: string): readonly Wall[] {
  const alvo = walls.find((w) => w.id === wallId)
  if (alvo === undefined) return []
  const { curva } = alvo
  if (curva === undefined) return [alvo]
  const daCurva = new Map<number, Wall>()
  for (const w of walls) if (w.curva?.id === curva.id && pisoDe(w) === pisoDe(alvo)) daCurva.set(w.curva.n, w)
  daCurva.set(curva.n, alvo)
  const pedacos = [alvo]
  for (let n = curva.n - 1, atual = daCurva.get(n); atual !== undefined && longe(fimDe(atual), inicioDe(pedacos[0])) <= ENCOSTA; n -= 1, atual = daCurva.get(n)) pedacos.unshift(atual)
  for (let n = curva.n + 1, atual = daCurva.get(n); atual !== undefined && longe(inicioDe(atual), fimDe(pedacos[pedacos.length - 1])) <= ENCOSTA; n += 1, atual = daCurva.get(n)) pedacos.push(atual)
  return pedacos
}

/**
 * As paredes como o mestre as conta: a curva é uma, com os pedaços dela juntos, e a porta dela é outra. `id` é o que responde por ela
 * (`idDaParedeInteira`). Numa passada só, para o laço num mapa de milhares de paredes.
 */
export function paredesInteiras(walls: readonly Wall[]): { readonly id: string; readonly pedacos: readonly Wall[] }[] {
  const vistas = new Set<string>()
  const curvas = new Map<string, Wall[]>()
  for (const w of walls) if (w.curva !== undefined) curvas.set(w.curva.id, [...(curvas.get(w.curva.id) ?? []), w])
  return walls.flatMap((w) => {
    if (w.curva === undefined || w.door !== null) return [{ id: w.id, pedacos: [w] }]
    if (vistas.has(w.id)) return []
    const pedacos = pedacosDaParede(curvas.get(w.curva.id) ?? [w], w.id).filter((p) => p.door === null)
    for (const p of pedacos) vistas.add(p.id)
    return [{ id: pedacos[0].id, pedacos }]
  })
}

/** O que a escolha de `wallId` mostra e mede: a porta, só ela; a curva, inteira. */
export function pedacosDaEscolha(walls: readonly Wall[], wallId: string): readonly Wall[] {
  const pedacos = pedacosDaParede(walls, wallId)
  const porta = pedacos.find((w) => w.id === wallId && w.door !== null)
  return porta === undefined ? pedacos : [porta]
}

/** O id que responde pela parede inteira: o do 1º pedaço que não é porta. A porta, e a parede reta, respondem por si. */
export function idDaParedeInteira(walls: readonly Wall[], wallId: string): string {
  const alvo = walls.find((w) => w.id === wallId)
  if (alvo?.curva === undefined || alvo.door !== null) return wallId
  return pedacosDaParede(walls, wallId).find((w) => w.door === null)?.id ?? wallId
}

/** A linha da parede: a 1ª ponta e o fim de cada pedaço. */
export function linhaDaParede(pedacos: readonly Wall[]): Ponto[] {
  return pedacos.length === 0 ? [] : [inicioDe(pedacos[0]), ...pedacos.map(fimDe)]
}

/** A alça que a porta cobre, no lugar em que ela estava na curva. */
function alcaDaPorta(porta: Wall): Ponto {
  const [ao, fora] = porta.curva?.naPorta ?? [0.5, 0]
  const [x, y] = [porta.x2 - porta.x1, porta.y2 - porta.y1]
  return { x: porta.x1 + x * ao - y * fora, y: porta.y1 + y * ao + x * fora }
}

/** O inverso de `alcaDaPorta`: onde a alça `h` fica na porta de `p` a `q`. */
function naPortaDe(p: Ponto, q: Ponto, h: Ponto): readonly [number, number] {
  const [x, y] = [q.x - p.x, q.y - p.y]
  const largura2 = x * x + y * y
  if (largura2 < 1) return [0.5, 0]
  return [((h.x - p.x) * x + (h.y - p.y) * y) / largura2, ((h.y - p.y) * x - (h.x - p.x) * y) / largura2]
}

/**
 * As alças da parede: as marcadas ou, sem nenhuma, o vértice do meio. A parede reta tem a do meio dela, que ainda não está gravada
 * (`reta: true`).
 */
export function alcasDaParede(pedacos: readonly Wall[]): { readonly pontos: readonly Ponto[]; readonly reta: boolean } {
  // A porta posta em cima de uma alça fica com a marca e com o lugar dela: a forma não se perde.
  const marcadas = pedacos.flatMap((w, i) => (w.curva?.alca !== true || (w.door === null && i === pedacos.length - 1) ? [] : [w.door === null ? fimDe(w) : alcaDaPorta(w)]))
  if (marcadas.length > 0) return { pontos: marcadas, reta: false }
  const linha = linhaDaParede(pedacos)
  if (linha.length < 2) return { pontos: [], reta: true }
  const s = comprimentos(linha)
  const metade = s[s.length - 1] / 2
  if (pedacos.length === 1) return { pontos: [pontoNaLinha(linha, s, metade)], reta: true }
  const meio = linha.slice(1, -1).reduce((melhor, p, i) => (Math.abs(s[i + 1] - metade) < Math.abs(melhor.s - metade) ? { p, s: s[i + 1] } : melhor), { p: linha[1], s: s[1] })
  return { pontos: [meio.p], reta: false }
}

const ehArco = (pedacos: readonly Wall[]): boolean => pedacos.some((w) => w.curva?.arco === true)

/**
 * O QUANTO A PAREDE CURVA, de -200 a 200: 0 é reta, 100 é a barriga de meia corda (meia volta), e o sinal é o lado. `null` = as pontas estão
 * no mesmo lugar (uma volta fechada não tem lado).
 */
export function quantoCurva(pedacos: readonly Wall[]): number | null {
  if (pedacos.length === 0) return null
  const a = inicioDe(pedacos[0])
  const b = fimDe(pedacos[pedacos.length - 1])
  return quantoDasAlcas(a, b, alcasDaParede(pedacos).pontos)
}

/** O mesmo número, de uma curva que ainda está na mão do mestre. */
export function quantoDasAlcas(a: Ponto, b: Ponto, alcas: readonly Ponto[]): number | null {
  const corda = longe(a, b)
  if (corda < 1) return null
  const maior = alcas.map((p) => saidaDaCorda(a, b, p)).reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0)
  return Math.round((maior / (corda / 2)) * 100)
}

/* ───────────── Trocar os pedaços, com o contorno da Sala junto ───────────── */

/** Um trecho da parede refeita; `parede: null` é um vão (na Sala, o contorno passa por ele sem parede). */
interface Trecho {
  readonly de: Ponto
  readonly ate: Ponto
  readonly parede: Wall | null
}

const trechoDe = (parede: Wall): Trecho => ({ de: inicioDe(parede), ate: fimDe(parede), parede })

function emLinhaReta(trechos: readonly Trecho[]): boolean {
  const a = trechos[0].de
  const b = trechos[trechos.length - 1].ate
  return trechos.every((t) => Math.abs(saidaDaCorda(a, b, t.ate)) < 1e-2) && longe(a, b) >= 1
}

function semACurva(w: Wall): Wall {
  if (w.curva === undefined) return w
  const { curva: _curva, ...reta } = w
  return reta
}

/**
 * Numera os pedaços na ordem. Depois de um vão é outra parede, com outro id; pedaço sozinho, ou uma linha reta sem alça marcada, é parede reta
 * e não leva a marca.
 */
function numerados(trechos: readonly Trecho[], id: string): Trecho[] {
  const saida: Trecho[] = []
  let grupo: Trecho[] = []
  let primeiro = true
  const fechar = (): void => {
    if (grupo.length === 0) return
    const daCurva = primeiro ? id : crypto.randomUUID()
    primeiro = false
    const reta = emLinhaReta(grupo) && !grupo.some((t) => t.parede?.curva?.alca === true)
    grupo.forEach(({ parede, ...resto }, n) => {
      if (parede === null) return
      const { alca, arco, naPorta } = parede.curva ?? {}
      const curva: PedacoDeCurva = { id: daCurva, n, ...(alca === true ? { alca } : {}), ...(alca === true && naPorta !== undefined ? { naPorta } : {}), ...(arco === true ? { arco } : {}) }
      saida.push({ ...resto, parede: reta || grupo.length === 1 ? semACurva(parede) : { ...parede, curva } })
    })
    grupo = []
  }
  for (const t of trechos) {
    if (t.parede !== null) {
      grupo.push(t)
      continue
    }
    fechar()
    saida.push(t)
  }
  fechar()
  return saida
}

interface ContornoNovo {
  readonly sala: Region
  /** A aresta de cada trecho, na ordem em que eles foram dados. */
  readonly arestas: readonly number[]
  /** A aresta nova das outras paredes da Sala. */
  readonly daOutra: (w: Wall) => number
}

/** O contorno da Sala com os `trechos` no lugar das arestas dos `antigos`. `null` = a parede não é de Sala. */
function contornoComOsTrechos(map: MapData, antigos: readonly Wall[], trechos: readonly Trecho[]): ContornoNovo | null {
  const { regionId, regionEdgeIndex } = antigos[0]
  const sala = map.regions.find((r) => r.id === regionId)
  const fim = antigos[antigos.length - 1].regionEdgeIndex
  if (sala === undefined || regionEdgeIndex === undefined || fim === undefined) return null
  const pontos = sala.points
  const n = pontos.length
  if (regionEdgeIndex >= n || fim >= n) return null
  const a = pontos[regionEdgeIndex]
  const b = pontos[(regionEdgeIndex + 1) % n]
  // A parede pode ter sido traçada no sentido contrário ao do contorno. Na curva, a ordem dos lados dela já diz qual é.
  const aFavor = antigos.length > 1 && n > 2 && fim !== regionEdgeIndex ? antigos[1].regionEdgeIndex === (regionEdgeIndex + 1) % n : (b.x - a.x) * (antigos[0].x2 - antigos[0].x1) + (b.y - a.y) * (antigos[0].y2 - antigos[0].y1) >= 0
  const cadeia = aFavor ? trechos : [...trechos].reverse().map((t) => ({ de: t.ate, ate: t.de, parede: t.parede }))
  const primeira = aFavor ? regionEdgeIndex : fim
  const ultima = aFavor ? fim : regionEdgeIndex
  // Os vértices que ficam: do fim da última aresta trocada até o começo da primeira.
  const quantosFicam = ((((primeira - ultima - 1) % n) + n) % n) + 1
  const ficam = Array.from({ length: quantosFicam }, (_, i) => (ultima + 1 + i) % n)
  const lugar = new Map(ficam.map((velho, novo) => [velho, novo]))
  const novos: RegionPoint[] = ficam.map((i) => pontos[i])
  const comeco = cadeia[0].de
  const termino = cadeia[cadeia.length - 1].ate
  if (longe(pontos[primeira], comeco) > ENCOSTA) novos.push(comeco)
  const base = novos.length - 1
  const reta = emLinhaReta(cadeia)
  if (!reta) for (const t of cadeia.slice(0, -1)) novos.push(t.ate)
  const sobraNoFim = longe(pontos[(ultima + 1) % n], termino) > ENCOSTA
  if (sobraNoFim) novos.push(termino)
  const total = novos.length
  // O vértice 0 continua sendo o 0, quando ele ficou: o resto do mapa conta as arestas a partir dele.
  const giro = lugar.get(0) ?? 0
  const depoisDoGiro = (i: number): number => (((i - giro) % total) + total) % total
  const naOrdem = cadeia.map((_, i) => depoisDoGiro(base + (reta ? 0 : i)))
  const aoLongo = (i: number, p: Ponto): number => {
    const de = pontos[i]
    const ate = pontos[(i + 1) % n]
    return (p.x - de.x) * (ate.x - de.x) + (p.y - de.y) * (ate.y - de.y)
  }
  const daOutra = (w: Wall): number => {
    const velha = w.regionEdgeIndex ?? 0
    const meio = { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }
    if (velha === ultima && sobraNoFim && aoLongo(ultima, meio) > aoLongo(ultima, termino)) return depoisDoGiro(total - 1)
    return depoisDoGiro(lugar.get(velha) ?? base)
  }
  const points = [...novos.slice(giro), ...novos.slice(0, giro)]
  const { room } = sala
  const shape = hasRoomCornerHandles(points) ? 'rect' : 'polygon'
  return {
    sala: { ...sala, points, ...(room === undefined || room.shape === shape ? {} : { room: { ...room, shape } }) },
    arestas: aFavor ? naOrdem : naOrdem.reverse(),
    daOutra,
  }
}

/** Troca os `antigos` (a parede inteira, na ordem) pelos `trechos`, no mesmo lugar da lista. */
function comOsTrechos(map: MapData, antigos: readonly Wall[], trechos: readonly Trecho[]): MapData {
  const contorno = contornoComOsTrechos(map, antigos, trechos)
  const novas = trechos.flatMap(({ parede }, i) => {
    if (parede === null) return []
    return [contorno === null ? parede : { ...parede, regionId: contorno.sala.id, regionEdgeIndex: contorno.arestas[i] }]
  })
  const saem = new Set(antigos.map((w) => w.id))
  const walls: Wall[] = []
  for (const w of map.walls) {
    if (w.id === antigos[0].id) walls.push(...novas)
    if (saem.has(w.id)) continue
    if (contorno === null || w.regionId !== contorno.sala.id) {
      walls.push(w)
      continue
    }
    const aresta = contorno.daOutra(w)
    walls.push(aresta === w.regionEdgeIndex ? w : { ...w, regionEdgeIndex: aresta })
  }
  return { ...map, walls, ...(contorno === null ? {} : { regions: map.regions.map((r) => (r.id === contorno.sala.id ? contorno.sala : r)) }) }
}

/* ───────────── Curvar e endireitar ───────────── */

/** Uma lista de ids que se gasta na ordem e, acabada, dá ids novos: a parede refeita guarda os que já tinha. */
function idsEmFila(ids: readonly string[]): () => string {
  let i = 0
  return () => {
    i += 1
    return ids[i - 1] ?? crypto.randomUUID()
  }
}

function pedacosDaForma(forma: FormaDaCurva, modelo: Wall, id: string, proximoId: () => string, arco: boolean): Wall[] {
  const alcas = new Set(forma.alcas)
  const comum = { ...semACurva(modelo), door: null }
  return forma.pontos.slice(1).map((ate, n) => {
    const de = forma.pontos[n]
    const curva: PedacoDeCurva = { id, n, ...(alcas.has(n + 1) ? { alca: true } : {}), ...(arco ? { arco: true } : {}) }
    return { ...comum, id: proximoId(), x1: de.x, y1: de.y, x2: ate.x, y2: ate.y, curva }
  })
}

export interface OpcoesDaCurva {
  /** Arco de círculo certinho (só com uma alça). */
  readonly arco?: boolean
  /** As pontas novas; sem elas, as de agora. */
  readonly a?: Ponto
  readonly b?: Ponto
}

/**
 * Refaz a parede passando pelas `alcas`; nenhuma a deixa reta. As pontas, o jeito da parede e as portas dela continuam: a porta fica no mesmo
 * lugar da parede, com o mesmo tamanho, reta e encaixada na curva.
 */
export function curvarParede(map: MapData, wallId: string, alcas: readonly Ponto[], opcoes: OpcoesDaCurva = {}): MapData {
  const pedacos = pedacosDaParede(map.walls, wallId)
  const modelo = pedacos.find((w) => w.door === null)
  if (modelo === undefined) return map
  const a = opcoes.a ?? inicioDe(pedacos[0])
  const b = opcoes.b ?? fimDe(pedacos[pedacos.length - 1])
  const linha = linhaDaParede(pedacos)
  const s = comprimentos(linha)
  const portas = pedacos.flatMap((porta, i) => (porta.door === null ? [] : [{ porta, fracao: (s[i] + s[i + 1]) / 2 / s[s.length - 1] }]))
  const arco = opcoes.arco === true && alcas.length === 1
  const forma = curvaPorPontos(a, alcas, b, map.grid, arco)
  const fila = idsEmFila(pedacos.filter((w) => w.door === null).map((w) => w.id))
  const novas = pedacosDaForma(forma, modelo, modelo.curva?.id ?? crypto.randomUUID(), fila, arco)
  const refeita = comOsTrechos(map, pedacos, numerados(novas.map(trechoDe), novas[0].curva?.id ?? crypto.randomUUID()))
  return portas.reduce((atual, { porta, fracao }) => {
    const agora = linhaDaParede(pedacosDaParede(atual.walls, novas[0].id))
    const daqui = comprimentos(agora)
    const onde = pontoNaLinha(agora, daqui, daqui[daqui.length - 1] * fracao)
    return comPortaNaCurva(atual, novas[0].id, onde, longe(inicioDe(porta), fimDe(porta)), porta)
  }, refeita)
}

export function endireitarACurva(map: MapData, wallId: string): MapData {
  return pedacosDaParede(map.walls, wallId).length <= 1 ? map : curvarParede(map, wallId, [])
}

/** Leva uma ponta da parede curva até `para`: a curva gira e estica junto, sem perder a forma. */
export function comPontaDaCurva(map: MapData, wallId: string, ponta: 0 | 1, para: Ponto): MapData {
  const pedacos = pedacosDaParede(map.walls, wallId)
  if (pedacos.length === 0) return map
  const a = inicioDe(pedacos[0])
  const b = fimDe(pedacos[pedacos.length - 1])
  return comAsPontasDaCurva(map, wallId, ponta === 0 ? para : a, ponta === 1 ? para : b)
}

/** As duas pontas de uma vez. Uma em cima da outra não faz parede: o mesmo mapa. */
export function comAsPontasDaCurva(map: MapData, wallId: string, na: Ponto, nb: Ponto): MapData {
  const pedacos = pedacosDaParede(map.walls, wallId)
  if (pedacos.length === 0 || longe(na, nb) < 1) return map
  const a = inicioDe(pedacos[0])
  const b = fimDe(pedacos[pedacos.length - 1])
  const { pontos, reta } = alcasDaParede(pedacos)
  return curvarParede(map, wallId, reta ? [] : pontos.map((p) => daCordaParaACorda(a, b, na, nb, p)), { a: na, b: nb, arco: ehArco(pedacos) })
}

/** "Mais um ponto de curva": as alças se espalham por igual em cima da curva de agora, que quase não muda. No teto, o mesmo mapa. */
export function comMaisUmPonto(map: MapData, wallId: string): MapData {
  const pedacos = pedacosDaParede(map.walls, wallId)
  const linha = linhaDaParede(pedacos)
  if (linha.length < 2) return map
  const quantos = alcasDaParede(pedacos).pontos.length + 1
  if (quantos > ALCAS_MAX) return map
  const s = comprimentos(linha)
  const total = s[s.length - 1]
  return curvarParede(map, wallId, Array.from({ length: quantos }, (_, i) => pontoNaLinha(linha, s, (total * (i + 1)) / (quantos + 1))))
}

/** Tira a alça `indice`; sem nenhuma, a parede volta a ser reta. */
export function semOPonto(map: MapData, wallId: string, indice: number): MapData {
  const { pontos, reta } = alcasDaParede(pedacosDaParede(map.walls, wallId))
  return reta ? map : curvarParede(map, wallId, pontos.filter((_, i) => i !== indice))
}

/** A régua do painel: a mesma curva com mais ou menos barriga (`quantoCurva`). 0 a deixa reta; no S fica 1, para a régua que passa pelo meio não perder a forma. */
export function comQuantoCurva(map: MapData, wallId: string, pedido: number): MapData {
  const pedacos = pedacosDaParede(map.walls, wallId)
  const agora = quantoCurva(pedacos)
  if (agora === null || !Number.isFinite(pedido)) return map
  const { pontos } = alcasDaParede(pedacos)
  if (Math.round(pedido) === 0 && pontos.length === 1) return endireitarACurva(map, wallId)
  const quanto = Math.round(pedido) === 0 ? Math.sign(agora) || 1 : pedido
  const a = inicioDe(pedacos[0])
  const b = fimDe(pedacos[pedacos.length - 1])
  const corda = longe(a, b)
  const normal = { x: -(b.y - a.y) / corda, y: (b.x - a.x) / corda }
  const barriga = (quanto / 100) * (corda / 2)
  const alcas = pontos.map((p) => {
    const sai = saidaDaCorda(a, b, p)
    const nova = agora === 0 ? barriga : (sai * quanto) / agora
    return { x: p.x + normal.x * (nova - sai), y: p.y + normal.y * (nova - sai) }
  })
  return curvarParede(map, wallId, alcas, { arco: ehArco(pedacos) })
}

/* ───────────── Porta, vão e borracha ───────────── */

/** O trecho `[de, ate]` da linha dos `pedacos` (px do começo dela), em pedaços com o jeito e o id dos de origem. */
function recorte(pedacos: readonly Wall[], linha: readonly Ponto[], s: readonly number[], de: number, ate: number, usados: Set<string>): Wall[] {
  if (ate - de < SOBRA) return []
  const dentro = s.map((valor, i) => ({ valor, i })).filter(({ valor }) => valor > de + SOBRA && valor < ate - SOBRA)
  const cortes = [{ valor: de, p: pontoNaLinha(linha, s, de), i: -1 }, ...dentro.map(({ valor, i }) => ({ valor, p: linha[i], i })), { valor: ate, p: pontoNaLinha(linha, s, ate), i: -1 }]
  return cortes.slice(1).map((fim, k) => {
    const comeco = cortes[k]
    const meio = (comeco.valor + fim.valor) / 2
    const origem = pedacos[Math.max(0, s.findIndex((valor) => valor > meio) - 1)]
    const id = usados.has(origem.id) ? crypto.randomUUID() : origem.id
    usados.add(id)
    const alca = fim.i > 0 && pedacos[fim.i - 1].curva?.alca === true
    const { alca: _alca, ...marca } = origem.curva ?? { id: '', n: 0 }
    return { ...origem, id, x1: comeco.p.x, y1: comeco.p.y, x2: fim.p.x, y2: fim.p.y, curva: { ...marca, ...(alca ? { alca: true as const } : {}) } }
  })
}

/** Os pedaços sem porta em volta do `i`, até a porta ou a ponta de cada lado. */
function lisosEmVolta(pedacos: readonly Wall[], i: number): readonly [number, number] {
  let de = i
  let ate = i
  while (de > 0 && pedacos[de - 1].door === null) de -= 1
  while (ate < pedacos.length - 1 && pedacos[ate + 1].door === null) ate += 1
  return [de, ate]
}

/** O pedaço sem porta mais perto do ponto. */
function pedacoLiso(pedacos: readonly Wall[], onde: Ponto): number {
  let melhor = -1
  let menor = Number.POSITIVE_INFINITY
  pedacos.forEach((w, i) => {
    if (w.door !== null) return
    const linha = [inicioDe(w), fimDe(w)]
    const s = comprimentos(linha)
    const d = longe(onde, pontoNaLinha(linha, s, projetarNaLinha(linha, s, onde)))
    if (d >= menor) return
    menor = d
    melhor = i
  })
  return melhor
}

/** O corte no trecho liso `[i, j]` da parede: o que fica antes, a porta (reta) ou o vão, e o que fica depois. */
function cortar(map: MapData, pedacos: readonly Wall[], [i, j]: readonly [number, number], de: number, ate: number, porta: Wall | null): MapData {
  const lisos = pedacos.slice(i, j + 1)
  const linha = linhaDaParede(lisos)
  const s = comprimentos(linha)
  const total = s[s.length - 1]
  const inicio = de < SOBRA * 2 ? 0 : de
  const fim = total - ate < SOBRA * 2 ? total : ate
  const usados = new Set(porta === null ? [] : [porta.id])
  const coberta = lisos.findIndex((w, k) => k < lisos.length - 1 && w.curva?.alca === true && s[k + 1] >= inicio - SOBRA && s[k + 1] <= fim + SOBRA)
  const antes = recorte(lisos, linha, s, 0, inicio, usados).map(trechoDe)
  const depois = recorte(lisos, linha, s, fim, total, usados).map(trechoDe)
  const p = pontoNaLinha(linha, s, inicio)
  const q = pontoNaLinha(linha, s, fim)
  // No vão, o contorno da Sala continua na curva; na porta ele é a própria porta.
  const meio: Trecho[] = porta === null
    ? recorte(lisos, linha, s, inicio, fim, new Set(usados)).map((w) => ({ ...trechoDe(w), parede: null }))
    : [{ de: p, ate: q, parede: { ...porta, x1: p.x, y1: p.y, x2: q.x, y2: q.y, curva: { id: '', n: 0, ...(coberta === -1 ? {} : { alca: true as const, naPorta: naPortaDe(p, q, linha[coberta + 1]) }), ...(ehArco(lisos) ? { arco: true as const } : {}) } } }]
  const trechos = [...pedacos.slice(0, i).map(trechoDe), ...antes, ...meio, ...depois, ...pedacos.slice(j + 1).map(trechoDe)]
  return comOsTrechos(map, pedacos, numerados(trechos, pedacos[0].curva?.id ?? crypto.randomUUID()))
}

/** A parede com a porta `porta` (o jeito e o estado são dela) no ponto `onde`, com `largura` px de ponta a ponta. */
function comPortaNaCurva(map: MapData, wallId: string, onde: Ponto, largura: number, porta: Wall): MapData {
  const pedacos = pedacosDaParede(map.walls, wallId)
  const perto = pedacoLiso(pedacos, onde)
  if (perto === -1) return map
  const faixa = lisosEmVolta(pedacos, perto)
  const linha = linhaDaParede(pedacos.slice(faixa[0], faixa[1] + 1))
  const s = comprimentos(linha)
  const [de, ate] = trechoDaCorda(linha, s, projetarNaLinha(linha, s, onde), largura)
  return cortar(map, pedacos, faixa, de, ate, porta)
}

/** PORTA NUM PONTO DA CURVA: reta, encaixada nela. A distância da janela de perto é da janela e não vai para a porta. */
export function porPortaNaCurva(map: MapData, wallId: string, onde: Ponto, largura: number, door: DoorState): MapData {
  const pedacos = pedacosDaParede(map.walls, wallId)
  const perto = pedacoLiso(pedacos, onde)
  if (perto === -1) return map
  const { janelaDePerto: _daJanela, ...jeito } = pedacos[perto]
  return comPortaNaCurva(map, wallId, onde, largura, { ...jeito, id: crypto.randomUUID(), door })
}

/** VÃO ABERTO num ponto da curva: o trecho some e o resto vira duas paredes. No clique em cima de uma porta, é ela que vira vão. */
export function abrirVaoNaCurva(map: MapData, wallId: string, onde: Ponto, largura: number): MapData {
  const pedacos = pedacosDaParede(map.walls, wallId)
  const clicada = pedacos.findIndex((w) => w.id === wallId)
  if (clicada === -1) return map
  if (pedacos[clicada].door !== null) {
    const trechos = pedacos.map((w, i) => (i === clicada ? { ...trechoDe(w), parede: null } : trechoDe(w)))
    return comOsTrechos(map, pedacos, numerados(trechos, pedacos[0].curva?.id ?? crypto.randomUUID()))
  }
  const faixa = lisosEmVolta(pedacos, pedacoLiso(pedacos, onde))
  const linha = linhaDaParede(pedacos.slice(faixa[0], faixa[1] + 1))
  const s = comprimentos(linha)
  const centro = projetarNaLinha(linha, s, onde)
  return cortar(map, pedacos, faixa, Math.max(0, centro - largura / 2), Math.min(s[s.length - 1], centro + largura / 2), null)
}

const versor = (graus: number): Ponto => ({ x: Math.cos(graus), y: Math.sin(graus) })

/** A direção da curva na ponta de um pedaço, contando meio passo do giro que ela vinha fazendo. */
function direcaoNaPonta(pedaco: Wall, vizinho: Wall | undefined): number {
  if (vizinho === undefined || vizinho.door !== null) return angulo(pedaco)
  const giro = angulo(pedaco) - angulo(vizinho)
  return angulo(pedaco) + Math.atan2(Math.sin(giro), Math.cos(giro)) / 2
}

/** TIRAR A PORTA da curva: o trecho dela volta suave, e a parede volta a ser uma só. O 1º pedaço dele fica com `id`. */
export function semPortaNaCurva(map: MapData, doorId: string, id: string = doorId): MapData {
  const pedacos = pedacosDaParede(map.walls, doorId)
  const i = pedacos.findIndex((w) => w.id === doorId)
  const porta = pedacos.at(i)
  if (i === -1 || porta === undefined || porta.door === null) return map
  const antes = i > 0 && pedacos[i - 1].door === null ? pedacos[i - 1] : undefined
  const depois = i < pedacos.length - 1 && pedacos[i + 1].door === null ? pedacos[i + 1] : undefined
  const reta = angulo(porta)
  const saida = antes === undefined ? null : direcaoNaPonta(antes, pedacos[i - 2])
  const chegada = depois === undefined ? null : direcaoNaPonta(depois, pedacos[i + 2])
  // Porta na ponta da parede: o outro lado dela espelha a direção do lado que tem curva.
  const ligacao = ligacaoSuave(inicioDe(porta), versor(saida ?? (chegada === null ? reta : 2 * reta - chegada)), fimDe(porta), versor(chegada ?? (saida === null ? reta : 2 * reta - saida)), map.grid)
  const jeito = antes ?? depois ?? { ...porta, door: null }
  const pontos = [inicioDe(porta), ...ligacao, fimDe(porta)]
  const { alca, naPorta: _naPorta, ...marca } = porta.curva ?? { id: '', n: 0 }
  const doMeio = alca === true ? Math.max(0, Math.ceil((pontos.length - 1) / 2) - 1) : -1
  const volta = pontos.slice(1).map((ate, k): Trecho => {
    const de = pontos[k]
    return trechoDe({ ...jeito, id: k === 0 ? id : crypto.randomUUID(), x1: de.x, y1: de.y, x2: ate.x, y2: ate.y, curva: { ...marca, ...(k === doMeio ? { alca: true as const } : {}) } })
  })
  const trechos = [...pedacos.slice(0, i).map(trechoDe), ...volta, ...pedacos.slice(i + 1).map(trechoDe)]
  return comOsTrechos(map, pedacos, numerados(trechos, pedacos[0].curva?.id ?? crypto.randomUUID()))
}

/** Outro tipo ou outro tamanho de porta, no mesmo meio. */
export function comOutraPortaNaCurva(map: MapData, doorId: string, largura: number, door: DoorState): MapData {
  const porta = map.walls.find((w) => w.id === doorId)
  if (porta === undefined) return map
  const id = crypto.randomUUID()
  return comPortaNaCurva(semPortaNaCurva(map, doorId, id), id, { x: (porta.x1 + porta.x2) / 2, y: (porta.y1 + porta.y2) / 2 }, largura, { ...porta, door })
}

/** A ALÇA DA PONTA DA PORTA na curva: a ponta `ponta` anda pela parede até perto de `para`; a outra não sai do lugar. `passo` prende a largura. */
export function comPontaDaPortaNaCurva(map: MapData, doorId: string, ponta: 0 | 1, para: Ponto, passo?: number): MapData {
  const porta = map.walls.find((w) => w.id === doorId)
  if (porta === undefined || porta.door === null) return map
  const id = crypto.randomUUID()
  const lisa = semPortaNaCurva(map, doorId, id)
  const pedacos = pedacosDaParede(lisa.walls, id)
  const faixa = lisosEmVolta(pedacos, pedacos.findIndex((w) => w.id === id))
  const linha = linhaDaParede(pedacos.slice(faixa[0], faixa[1] + 1))
  const s = comprimentos(linha)
  const total = s[s.length - 1]
  const parada = projetarNaLinha(linha, s, ponta === 0 ? fimDe(porta) : inicioDe(porta))
  const sentido = ponta === 0 ? -1 : 1
  const cabe = sentido === 1 ? total - parada : parada
  const daMao = Math.max(0, (projetarNaLinha(linha, s, para) - parada) * sentido)
  const emPassos = passo !== undefined && passo > 0 ? Math.round(daMao / passo) * passo : daMao
  const largura = Math.min(cabe, Math.max(emPassos, Math.min(VAO_MINIMO, cabe)))
  const movel = parada + sentido * largura
  return cortar(lisa, pedacos, faixa, Math.min(parada, movel), Math.max(parada, movel), porta)
}

/** A BORRACHA NUM TRECHO: sai o que o círculo toca, e o resto fica. A porta tocada sai inteira. Nada tocado: o mesmo mapa. */
export function apagarTrechoDaCurva(map: MapData, wallId: string, centro: Ponto, raio: number): MapData {
  const pedacos = pedacosDaParede(map.walls, wallId)
  if (pedacos.length === 0) return map
  let tocou = false
  const trechos = pedacos.flatMap((w): Trecho[] => {
    const dentro = dentroDoCirculo(w, centro, raio)
    if (dentro === null) return [trechoDe(w)]
    tocou = true
    const comprimento = longe(inicioDe(w), fimDe(w))
    const [t0, t1] = w.door === null ? dentro : [0, 1]
    const em = (t: number): Ponto => (t <= 0 ? inicioDe(w) : t >= 1 ? fimDe(w) : { x: w.x1 + (w.x2 - w.x1) * t, y: w.y1 + (w.y2 - w.y1) * t })
    const de = t0 * comprimento < SOBRA ? 0 : t0
    const ate = (1 - t1) * comprimento < SOBRA ? 1 : t1
    const pedaco = (inicio: number, fim: number, id: string): Trecho => trechoDe({ ...w, id, x1: em(inicio).x, y1: em(inicio).y, x2: em(fim).x, y2: em(fim).y })
    return [...(de > 0 ? [pedaco(0, de, w.id)] : []), { de: em(de), ate: em(ate), parede: null }, ...(ate < 1 ? [pedaco(ate, 1, de > 0 ? crypto.randomUUID() : w.id)] : [])]
  })
  return tocou ? comOsTrechos(map, pedacos, numerados(trechos, pedacos[0].curva?.id ?? crypto.randomUUID())) : map
}

/** O trecho do segmento dentro do círculo, em 0 a 1; `null` = não toca. */
function dentroDoCirculo(w: Wall, centro: Ponto, raio: number): readonly [number, number] | null {
  const dx = w.x2 - w.x1
  const dy = w.y2 - w.y1
  const fx = w.x1 - centro.x
  const fy = w.y1 - centro.y
  const a = dx * dx + dy * dy
  if (a === 0) return null
  const b = fx * dx + fy * dy
  const delta = b * b - a * (fx * fx + fy * fy - raio * raio)
  if (delta <= 0) return null
  const raiz = Math.sqrt(delta)
  const t0 = Math.max(0, (-b - raiz) / a)
  const t1 = Math.min(1, (-b + raiz) / a)
  return t1 > t0 ? [t0, t1] : null
}

/* ───────────── O que vale para a parede inteira ───────────── */

/** O que é de cada pedaço, e não da parede: nunca passa de um para o outro. */
const DO_PEDACO: ReadonlySet<string> = new Set(['id', 'x1', 'y1', 'x2', 'y2', 'door', 'regionId', 'regionEdgeIndex', 'curva'])
/** O que a porta da curva acompanha: o jeito de desenhar. O que ela deixa ver e passar é dela. */
const DA_PORTA_TAMBEM: ReadonlySet<string> = new Set(['wallKind', 'thickness', 'lineStyle', 'feitio', 'material', 'color', 'alturaDaSombra', 'piso', 'camada'])

const valorDe = (w: Wall, chave: string): unknown => Object.entries(w).find(([nome]) => nome === chave)?.[1]

function mudancas(antes: Wall, depois: Wall): string[] {
  if (antes === depois) return []
  return [...new Set([...Object.keys(antes), ...Object.keys(depois)])].filter((chave) => !DO_PEDACO.has(chave) && !Object.is(valorDe(antes, chave), valorDe(depois, chave)))
}

/**
 * UMA PAREDE SÓ: o que o passo mudou num pedaço (a cor, a janela, o cadeado, o olho) vale para a curva inteira. Toda mudança do mapa passa por
 * aqui, então nenhum botão precisa saber de curva. Sem curva no mapa, ou sem parede mudada, devolve o mesmo mapa.
 */
export function comCurvasInteiras(antes: MapData, depois: MapData): MapData {
  if (antes.walls === depois.walls || !depois.walls.some((w) => w.curva !== undefined)) return depois
  const velhas = new Map(antes.walls.map((w) => [w.id, w]))
  const mudou = new Map<string, { modelo: Wall; chaves: string[] }>()
  for (const w of depois.walls) {
    if (w.curva === undefined || w.door !== null || mudou.has(w.curva.id)) continue
    const velha = velhas.get(w.id)
    if (velha === undefined || velha === w || velha.curva?.id !== w.curva.id || velha.door !== null) continue
    const chaves = mudancas(velha, w)
    if (chaves.length > 0) mudou.set(w.curva.id, { modelo: w, chaves })
  }
  if (mudou.size === 0) return depois
  const daParede = new Set([...mudou.values()].flatMap(({ modelo }) => pedacosDaParede(depois.walls, modelo.id).map((w) => w.id)))
  let trocou = false
  const walls = depois.walls.map((w) => {
    const mudanca = w.curva === undefined || !daParede.has(w.id) ? undefined : mudou.get(w.curva.id)
    if (mudanca === undefined || w === mudanca.modelo) return w
    const chaves = mudanca.chaves.filter((chave) => (w.door === null || DA_PORTA_TAMBEM.has(chave)) && !Object.is(valorDe(w, chave), valorDe(mudanca.modelo, chave)))
    if (chaves.length === 0) return w
    trocou = true
    const doModelo = Object.fromEntries(Object.entries(mudanca.modelo).filter(([chave]) => chaves.includes(chave)))
    const saem = chaves.filter((chave) => !(chave in doModelo))
    const nova: Wall = { ...w, ...doModelo }
    return saem.length === 0 ? nova : semAsChaves(nova, saem)
  })
  return trocou ? { ...depois, walls } : depois
}

/** A parede sem os campos opcionais dados. Os obrigatórios nunca saem: eles existem nos dois lados da comparação. */
function semAsChaves(w: Wall, chaves: readonly string[]): Wall {
  const { id, x1, y1, x2, y2, blocksLight, blocksMove, door, ...opcionais } = w
  const ficam: Partial<Wall> = Object.fromEntries(Object.entries(opcionais).filter(([chave]) => !chaves.includes(chave)))
  return { ...ficam, id, x1, y1, x2, y2, blocksLight, blocksMove, door, wallKind: w.wallKind, thickness: w.thickness, lineStyle: w.lineStyle }
}

/** As paredes copiadas viram curvas delas: o id da curva é novo, e o das outras não muda. */
export function comCurvaNova(copiadas: readonly Wall[]): Wall[] {
  const novos = new Map<string, string>()
  return copiadas.map((w) => {
    if (w.curva === undefined) return w
    const id = novos.get(w.curva.id) ?? crypto.randomUUID()
    novos.set(w.curva.id, id)
    return { ...w, curva: { ...w.curva, id } }
  })
}

/** Os vértices do contorno da Sala que são o miolo de uma curva (sem alça de canto), e os lados que são pedaço dela (sem alça de meio). */
export function curvasDoContorno(walls: readonly Wall[], sala: Pick<Region, 'id' | 'points'>): { readonly vertices: ReadonlySet<number>; readonly lados: ReadonlySet<number> } {
  const vertices = new Set<number>()
  const lados = new Set<number>()
  const daSala = walls.filter((w) => w.regionId === sala.id && w.curva !== undefined && w.regionEdgeIndex !== undefined)
  if (daSala.length === 0) return { vertices, lados }
  const total = sala.points.length
  const donos = new Map(daSala.map((w) => [w.regionEdgeIndex ?? 0, w.curva?.id]))
  for (const [lado, curva] of donos) {
    lados.add(lado)
    if (donos.get((lado + 1) % total) === curva) vertices.add((lado + 1) % total)
  }
  return { vertices, lados }
}

/** As curvas da Sala que terminam no vértice `indice`, com a ponta que é dele: mexer no canto leva a curva junto. */
export function curvasNoVertice(walls: readonly Wall[], sala: Pick<Region, 'id' | 'points'>, indice: number): { readonly wallId: string; readonly ponta: 0 | 1 }[] {
  const p = sala.points[indice]
  const vistas = new Set<string>()
  return walls.flatMap((w) => {
    if (w.regionId !== sala.id || w.curva === undefined || vistas.has(w.curva.id)) return []
    vistas.add(w.curva.id)
    const pedacos = pedacosDaParede(walls, w.id)
    const pontas: { wallId: string; ponta: 0 | 1 }[] = []
    if (longe(inicioDe(pedacos[0]), p) <= ENCOSTA) pontas.push({ wallId: w.id, ponta: 0 })
    if (longe(fimDe(pedacos[pedacos.length - 1]), p) <= ENCOSTA) pontas.push({ wallId: w.id, ponta: 1 })
    return pontas
  })
}

/** Duas pontas a menos disto, em px do mundo, são a mesma. */
const MESMO_LUGAR = 1e-3

/** Para onde vai a parede que acaba em `ponta` (a última desenhada, se há mais de uma): a direção de quem continua dela. `null` = nenhuma acaba ali. */
export function saidaDaPonta(walls: readonly Wall[], ponta: Ponto): Ponto | null {
  for (let i = walls.length - 1; i >= 0; i -= 1) {
    const [de, ate] = [inicioDe(walls[i]), fimDe(walls[i])]
    if (longe(de, ate) < MESMO_LUGAR) continue
    if (longe(ate, ponta) < MESMO_LUGAR) return versor(Math.atan2(ate.y - de.y, ate.x - de.x))
    if (longe(de, ponta) < MESMO_LUGAR) return versor(Math.atan2(de.y - ate.y, de.x - ate.x))
  }
  return null
}
