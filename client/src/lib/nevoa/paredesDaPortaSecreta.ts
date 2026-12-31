/**
 * PAREDES DA PORTA SECRETA: a porta secreta sai como parede comum, emendada com as vizinhas, e a borda da sala secreta sai disfarçada.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import { paredesComVaoDasPortas } from '../../regras/vaoDaPorta'
import type { Region, RegionPoint, Wall } from '../../types/map'
import { NESTING_TOLERANCE, pertoDoSegmento, pointOnPolygonBorder } from '../roomNesting'
import { wallLineSamples } from './amostras'
import { idOpaco } from './idOpaco'
import { gradeSoNaJanela, wallForPlayer } from './paredeParaJogador'

/** Só a reta de uma parede: o que as contas de continuidade e cobertura olham. */
export type WallLine = Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>

/** `other` continua `wall` na mesma reta: encosta numa ponta dela e as duas pontas dele estão na reta dela. */
function continuesInLine(wall: WallLine, other: WallLine): boolean {
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return false
  const ends = [
    { x: other.x1, y: other.y1 },
    { x: other.x2, y: other.y2 },
  ]
  const own = [
    { x: wall.x1, y: wall.y1 },
    { x: wall.x2, y: wall.y2 },
  ]
  const touches = ends.some((q) => own.some((p) => Math.hypot(p.x - q.x, p.y - q.y) <= NESTING_TOLERANCE))
  const offLine = (q: RegionPoint): number => Math.abs((wall.x2 - wall.x1) * (q.y - wall.y1) - (wall.y2 - wall.y1) * (q.x - wall.x1)) / len
  return touches && ends.every((q) => offLine(q) <= NESTING_TOLERANCE)
}

/** O vínculo da parede com a Sala. */
type Vinculo = Pick<Wall, 'regionId' | 'regionEdgeIndex'>

function vinculoDe({ regionId, regionEdgeIndex }: Wall): Vinculo {
  return { ...(regionId === undefined ? {} : { regionId }), ...(regionEdgeIndex === undefined ? {} : { regionEdgeIndex }) }
}

/** A parede como ela sai no fio: sem o que é só do editor (cadeado, desenho dono, planta da casa). */
function comoSai(wall: Wall): Wall {
  return gradeSoNaJanela(wallForPlayer(wall))
}

/** Parede lisa que segura a visão: a que pode dar a cara dela a um trecho disfarçado. Porta aberta e janela deixam ver. */
export function daACara(wall: Wall): boolean {
  return !wall.hidden && wall.door === null && wall.blocksLight && wall.janela !== true
}

/**
 * O trecho `line` com a CARA INTEIRA de `look`, uma parede que o jogador já recebe: todo campo dela vem junto (o
 * material, a altura, o que ainda vai nascer), menos o lugar, o id e o vínculo, que quem chama decide. Lista do que
 * vai, campo a campo, foi o defeito de 23/12/2026: o material nasceu depois da lista, e a porta secreta saía como um
 * vão no meio do tijolo.
 */
function comACaraDe(look: Wall, id: string, line: WallLine, vinculo: Vinculo): Wall {
  const { regionId: _sala, regionEdgeIndex: _aresta, ...cara } = comoSai(look)
  return { ...cara, id, x1: line.x1, y1: line.y1, x2: line.x2, y2: line.y2, blocksLight: true, door: null, ...vinculo }
}

/**
 * Porta secreta (`DoorState.secret`) como o jogador a conhece: parede comum
 * que bloqueia luz e passo, sem porta — então sem estado, sem o campo e sem
 * halo nem toque na tela dele. A cara e o vínculo são os do próprio pedaço,
 * que `addDoorOnWall` copiou da parede de onde a porta foi cortada. Outra
 * parede passa pela mesma referência.
 */
export function secretDoorAsWall(wall: Wall): Wall {
  if (wall.door?.secret !== true) return wall
  // `janela` fora: pedaço de porta cortado de uma janela herdou o campo, e
  // parede sem porta com `janela` deixaria a visão atravessar a porta secreta.
  // A distância dela (`janelaDePerto`) sai junto: parede lisa não a tem.
  const { janela: _janela, janelaDePerto: _perto, ...plain } = wall
  return { ...plain, blocksLight: true, blocksMove: true, door: null }
}

/** Campos de posição e nome da parede; o resto é a cara e o vínculo dela. */
const WALL_GEOMETRY_KEYS: ReadonlySet<string> = new Set(['id', 'x1', 'y1', 'x2', 'y2'])
const CAMPOS_DO_VINCULO: ReadonlySet<string> = new Set(['regionId', 'regionEdgeIndex'])

/** Mesma cara no fio: todo campo que sai, fora de id e pontas, é igual (inclusive ausente dos dois lados). O cadeado de um dos pedaços não os separa. */
function sameWallLook(a: Wall, b: Wall, comVinculo = true): boolean {
  if ((a.hidden === true) !== (b.hidden === true)) return false
  const lookA = new Map<string, unknown>(Object.entries(comoSai(a)))
  const lookB = new Map<string, unknown>(Object.entries(comoSai(b)))
  for (const key of new Set([...lookA.keys(), ...lookB.keys()])) {
    if (WALL_GEOMETRY_KEYS.has(key) || (!comVinculo && CAMPOS_DO_VINCULO.has(key))) continue
    if (!Object.is(lookA.get(key), lookB.get(key))) return false
  }
  return true
}

/** Alguma ponta de `a` é ponta de `b` (tolerância `NESTING_TOLERANCE`). */
function sharesEnd(a: WallLine, b: WallLine): boolean {
  const aEnds = [
    { x: a.x1, y: a.y1 },
    { x: a.x2, y: a.y2 },
  ]
  const bEnds = [
    { x: b.x1, y: b.y1 },
    { x: b.x2, y: b.y2 },
  ]
  return aEnds.some((p) => bEnds.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= NESTING_TOLERANCE))
}

/** Nem as caixas das duas se tocam: é o caso de quase todas do mapa, e sai mais barato que medir ponto por ponto. */
const FOLGA_DA_CAIXA = 2 * NESTING_TOLERANCE
const afastadas = (a: WallLine, b: WallLine): boolean =>
  Math.min(a.x1, a.x2) > Math.max(b.x1, b.x2) + FOLGA_DA_CAIXA ||
  Math.min(b.x1, b.x2) > Math.max(a.x1, a.x2) + FOLGA_DA_CAIXA ||
  Math.min(a.y1, a.y2) > Math.max(b.y1, b.y2) + FOLGA_DA_CAIXA ||
  Math.min(b.y1, b.y2) > Math.max(a.y1, a.y2) + FOLGA_DA_CAIXA

/** Uma ponta de uma das duas está em cima da outra: a emenda, a quina, a curva e o T. */
function encosta(a: WallLine, b: WallLine): boolean {
  if (afastadas(a, b)) return false
  const emCima = (l: WallLine, m: WallLine): boolean =>
    pertoDoSegmento({ x: l.x1, y: l.y1 }, { x: m.x1, y: m.y1 }, { x: m.x2, y: m.y2 }, NESTING_TOLERANCE) ||
    pertoDoSegmento({ x: l.x2, y: l.y2 }, { x: m.x1, y: m.y1 }, { x: m.x2, y: m.y2 }, NESTING_TOLERANCE)
  return emCima(a, b) || emCima(b, a)
}

/**
 * A passagem virada parede (`ids`) com a cara da vizinha. O pedaço da porta costuma ter a da parede de onde foi
 * cortado, mas não sempre: o arquivo aberto liga a porta à Sala e deixa os pedaços do lado soltos, e a parede que
 * ganhou material depois não o passou à porta. Diferente das vizinhas, ele não emendaria e apareceria no meio delas.
 *
 * Quem manda é a vizinha da mesma reta (com o vínculo dela); sem nenhuma (curva, quina), a que encosta, e o vínculo
 * fica o do pedaço. Já igual a uma vizinha, ou sozinho, fica como está. `podeDar`: a parede que o jogador recebe.
 */
export function vestirComoAVizinha(walls: Wall[], ids: ReadonlySet<string>, podeDar: (wall: Wall) => boolean = () => true): Wall[] {
  if (ids.size === 0) return walls
  const vizinhas = walls.filter((o) => !ids.has(o.id) && daACara(o) && podeDar(o))
  return walls.map((w) => {
    if (!ids.has(w.id) || w.hidden) return w
    const naReta = vizinhas.filter((o) => continuesInLine(w, o))
    if (naReta.length > 0) {
      if (naReta.some((o) => sameWallLook(w, o))) return w
      const look = naReta.find((o) => o.regionId === w.regionId) ?? naReta[0]
      return comACaraDe(look, w.id, w, vinculoDe(look))
    }
    const deLado = vizinhas.filter((o) => encosta(w, o))
    if (deLado.length === 0 || deLado.some((o) => sameWallLook(w, o, false))) return w
    return comACaraDe(deLado[0], w.id, w, vinculoDe(w))
  })
}

/**
 * A porta secreta e as paredes encostadas nela, na mesma reta e com a mesma
 * cara, de ponta em ponta — outra porta secreta no caminho entra junto e a
 * corrente segue por ela.
 */
function seamChain(seam: Wall, walls: readonly Wall[]): Wall[] {
  const chain = [seam]
  // A reta é a do começo: separada antes, a corrente comprida não relê o mapa inteiro a cada pedaço.
  const naReta = walls.filter((other) => other.door === null && onSameLine(seam, other))
  // O for...of do Array enxerga o que é empurrado durante a volta: é a busca em largura.
  for (const current of chain) {
    for (const other of naReta) {
      if (!chain.includes(other) && sharesEnd(current, other) && sameWallLook(seam, other)) chain.push(other)
    }
  }
  return chain
}

/**
 * Uma parede só no lugar da corrente: a parede comum de onde a reta começa,
 * esticada, com o id e o sentido dela (o pedaço da sala secreta corre ao
 * contrário, e a parede virada contaria). Só porta secreta na corrente, a primeira.
 */
function joinChain(seam: Wall, chain: readonly Wall[], seamIds: ReadonlySet<string>): Wall {
  const dx = seam.x2 - seam.x1
  const dy = seam.y2 - seam.y1
  const along = (p: RegionPoint): number => (p.x - seam.x1) * dx + (p.y - seam.y1) * dy
  const ends = chain.flatMap((w) => [
    { p: { x: w.x1, y: w.y1 }, w },
    { p: { x: w.x2, y: w.y2 }, w },
  ])
  let start = ends[0] ?? { p: { x: seam.x1, y: seam.y1 }, w: seam }
  let end = start
  for (const e of ends) {
    if (along(e.p) < along(start.p)) start = e
    if (along(e.p) > along(end.p)) end = e
  }
  const plain = ends.filter((e) => !seamIds.has(e.w.id)).sort((a, b) => along(a.p) - along(b.p))
  const owner = plain[0]?.w ?? seam
  const aoContrario = along({ x: owner.x1, y: owner.y1 }) > along({ x: owner.x2, y: owner.y2 })
  const [de, ate] = aoContrario ? [end.p, start.p] : [start.p, end.p]
  // A que "Deixa passar" vai para a tela igual às que seguram (`wallForPlayer`): emendada nelas, segura inteira, como está lá.
  return { ...owner, blocksMove: chain.some((w) => w.blocksMove), x1: de.x, y1: de.y, x2: ate.x, y2: ate.y }
}

/**
 * PORTA SECRETA SEM COSTURA NA REDE. `addDoorOnWall` parte a parede em
 * antes/porta/depois; com a porta virada parede (`secretDoorAsWall`) o jogador
 * receberia 3 pedaços na mesma reta, o do meio com o id da porta e o
 * comprimento exato de uma porta. Os trechos de `disguisedSecretBorderWalls`
 * emendam pela mesma conta (`paredesComoElaConhece`). Na tela não aparece (`drawWalls` encadeia os
 * pedaços), mas quem inspeciona o WebSocket acharia a passagem.
 *
 * Roda em `knownWalls`, ANTES de qualquer recorte e antes das duas visões:
 * daí para baixo a parede emendada é tratada exatamente como a parede lisa
 * seria. Rodando só no pacote final (como antes), sobravam três pistas:
 * - a visão (`vision`, que também vai pela rede) era calculada com os três
 *   pedaços, e o polígono ganhava vértices nas pontas exatas da porta;
 * - o pincel (`wallRunsWhere`) amostra cada parede a partir da ponta dela, e
 *   a borda do trecho pintado caía em posições medidas a partir da porta;
 * - pintado só sobre a porta, o pedaço dela saía sozinho, com o id dela.
 * Vizinha de outra cara (espessura, tipo, sala) não entra: a quebra ali já
 * existia no mapa do mestre antes de qualquer porta.
 *
 * `vale`: quem chama pode recusar uma emenda, e os pedaços dela ficam como estavam (`paredesForaDaZona.ts`).
 */
export function mergeSecretDoorSeams(walls: Wall[], seamIds: ReadonlySet<string>, vale: (emendada: Wall, pedacos: readonly Wall[]) => boolean = () => true): Wall[] {
  if (seamIds.size === 0 || !walls.some((w) => seamIds.has(w.id))) return walls
  // Parede da corrente → a junção (na posição da primeira da lista) ou `null` (absorvida).
  const replaced = new Map<Wall, Wall | null>()
  // A corrente é a mesma a partir de qualquer pedaço dela: recusada uma vez, não se monta de novo.
  const recusadas = new Set<Wall>()
  for (const seam of walls) {
    if (!seamIds.has(seam.id) || replaced.has(seam) || recusadas.has(seam)) continue
    const chain = seamChain(seam, walls)
    if (chain.length < 2) continue
    const joined = joinChain(seam, chain, seamIds)
    if (!vale(joined, chain)) {
      for (const w of chain) recusadas.add(w)
      continue
    }
    const first = walls.find((w) => chain.includes(w)) ?? seam
    for (const w of chain) replaced.set(w, w === first ? joined : null)
  }
  if (replaced.size === 0) return walls
  return walls.flatMap((w) => {
    const r = replaced.get(w)
    if (r === undefined) return [w]
    return r === null ? [] : [r]
  })
}

/**
 * As paredes do mestre que `sent` (o pacote) mostrou, para a memória da planta: as que saíram com o próprio id e as que
 * foram dentro de uma emendada, que leva o id de uma só. Sem elas, revelar a porta longe dos olhos da jogadora abriria
 * um buraco no lugar do outro pedaço. A porta que a emenda cobre fica de fora: ela ainda não a viu.
 */
export function paredesQueSairam(walls: readonly Wall[], sent: readonly Wall[]): Map<string, Wall> {
  const ids = new Set(sent.map((w) => w.id))
  const porId = new Map(walls.map((w) => [w.id, w]))
  const emendadas = sent.filter((w) => {
    const doMestre = porId.get(w.id)
    return w.door === null && (doMestre === undefined || doMestre.x1 !== w.x1 || doMestre.y1 !== w.y1 || doMestre.x2 !== w.x2 || doMestre.y2 !== w.y2)
  })
  const dentroDe = (w: Wall, o: Wall): boolean =>
    pontasDe(w).every((p) => pertoDoSegmento(p, { x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }, NESTING_TOLERANCE)) && sameWallLook(w, o)
  return new Map(walls.filter((w) => ids.has(w.id) || (w.door === null && !w.hidden && emendadas.some((o) => dentroDe(w, o)))).map((w) => [w.id, w]))
}

/**
 * As paredes do mestre com o vão que a porta da sala vizinha abriu NESTE pacote (`regras/vaoDaPorta.ts`): a memória da
 * planta guarda o que saiu. A que saiu inteira (a da sala secreta, que o recorte deixa de pé) fica inteira.
 */
export function comOVaoQueSaiu(walls: Wall[], sent: readonly Wall[]): Wall[] {
  const enviadas = new Map(sent.map((w) => [w.id, w]))
  const saiuInteira = (w: Wall): boolean => {
    const enviada = enviadas.get(w.id)
    return enviada !== undefined && enviada.x1 === w.x1 && enviada.y1 === w.y1 && enviada.x2 === w.x2 && enviada.y2 === w.y2
  }
  return paredesComVaoDasPortas(walls, { portaAbre: () => true, paredeCede: (w) => !saiuInteira(w) })
}

/** As duas pontas de `other` estão na reta de `wall` (tolerância `NESTING_TOLERANCE`). */
function onSameLine(wall: WallLine, other: WallLine): boolean {
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return false
  const offLine = (x: number, y: number): number => Math.abs((wall.x2 - wall.x1) * (y - wall.y1) - (wall.y2 - wall.y1) * (x - wall.x1)) / len
  return offLine(other.x1, other.y1) <= NESTING_TOLERANCE && offLine(other.x2, other.y2) <= NESTING_TOLERANCE
}

/** Ponta de um trecho: posição ao longo de `wall` (0 = início, 1 = fim) e o ponto exato. */
interface SpanEnd {
  t: number
  p: RegionPoint
}

/**
 * Trechos de `wall` que nenhuma parede de `covers` na mesma reta percorre. As
 * pontas de cada trecho são as pontas EXATAS de `wall` ou das paredes que a
 * cobrem — nada de ponto interpolado, que deixaria um fio de vão por
 * arredondamento.
 */
export function uncoveredSpans(wall: WallLine, covers: readonly WallLine[]): [SpanEnd, SpanEnd][] {
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return []
  const tol = NESTING_TOLERANCE / len
  const along = (p: RegionPoint): SpanEnd => ({ t: ((p.x - wall.x1) * (wall.x2 - wall.x1) + (p.y - wall.y1) * (wall.y2 - wall.y1)) / (len * len), p })
  const intervals = covers
    .filter((o) => onSameLine(wall, o))
    .map((o) => {
      const a = along({ x: o.x1, y: o.y1 })
      const b = along({ x: o.x2, y: o.y2 })
      return a.t <= b.t ? [a, b] : [b, a]
    })
    .sort((i, j) => i[0].t - j[0].t)
  const spans: [SpanEnd, SpanEnd][] = []
  let cursor: SpanEnd = { t: 0, p: { x: wall.x1, y: wall.y1 } }
  for (const [start, end] of intervals) {
    if (cursor.t >= 1 - tol) break
    if (start.t > cursor.t + tol) spans.push([cursor, start.t < 1 ? start : { t: 1, p: { x: wall.x2, y: wall.y2 } }])
    if (end.t > cursor.t) cursor = end
  }
  if (cursor.t < 1 - tol) spans.push([cursor, { t: 1, p: { x: wall.x2, y: wall.y2 } }])
  return spans
}

/**
 * SALA SECRETA NA BORDA — parede ou porta de sala secreta que corre SOBRE o
 * contorno de uma sala que o jogador tem (a estante da Biblioteca, porta do
 * Quarto Secreto) é, para o jogador, a parede daquela sala. Tirá-la do recorte
 * (o que se fazia antes) deixava um VÃO: a visão atravessava e desenhava o
 * interior da sala secreta, e a parede chegava com um buraco — exatamente a
 * pista que o oculto promete não dar. Chave: a parede original; valor: as
 * paredes comuns que a substituem (`comACaraDe`) — lista vazia = some.
 *
 * Só sai o trecho que NENHUMA parede fixa não secreta já percorre. No caso
 * comum (cada Sala com a própria parede na aresta comum, `mapFactory`), a
 * Biblioteca já tem a parede leste inteira: a porta e os pedaços do Quarto
 * Secreto somem, porque mandá-los por cima dela seria a pista — o traço
 * sobreposto desenha mais claro (`drawWalls`) e as quebras na rede marcam as
 * pontas da porta. Um trecho descoberto herda a cara e o vínculo da parede que
 * continua a CORRENTE dele (o lado da sala secreta partido pela porta são
 * vários trechos seguidos, e só os das pontas encostam numa parede do jogador),
 * para ninguém distinguir onde um termina e o outro começa. Sem parede na mesma
 * reta, a cara é a da que encosta na quina; sem nenhuma, a aparência padrão.
 *
 * A borda não depende de Sala: corredor feito com a ferramenta de parede, sem
 * região, tem a mesma estante tapando o mesmo buraco. Fora do contorno de sala
 * do jogador, sai o trecho descoberto que TAPA UM BURACO numa parede reta que
 * o jogador recebe — as DUAS pontas da corrente continuam, na mesma reta, uma
 * parede fixa não secreta (`plugsGapInLine`) — ou num contorno que dobra ali
 * (a curva, a quina): sem o trecho, as duas vizinhas ficariam com a ponta no ar
 * (`plugsGapInOutline`).
 *
 * Trecho que continua a parede do jogador de um lado só (o norte do Quarto
 * Secreto seguindo o norte do corredor) não sai: seria um toco desenhando o
 * contorno da sala. Sala secreta solta no meio de um salão, sem encostar em
 * nada, continua sumindo inteira: não pode virar um bloco de paredes sem porta.
 *
 * `esbarradas` (as paredes em que ESTA jogadora parou): o lado em que ela esbarrou sai inteiro, encostado em algo ou não. A
 * ficha dela já mostrou que ali há uma parede, e a tela sem ela é que contaria que é escondida. Vale também para o lado feito de
 * paredes soltas (`soltaLaDentro`), que só assim entram na conta: as outras do lugar seguem fora da tela, e não emprestam a cara.
 */
function disguisedSecretBorderWalls(walls: readonly Wall[], secretIds: ReadonlySet<string>, playerRegions: readonly Region[], esbarradas: ReadonlySet<string> | undefined, soltaLaDentro: (w: Wall) => boolean): Map<Wall, Wall[]> {
  const out = new Map<Wall, Wall[]>()
  if (secretIds.size === 0) return out
  const isSecret = (w: Wall): boolean => w.regionId !== undefined && secretIds.has(w.regionId)
  const esbarrouEmSolta = esbarradas !== undefined && walls.some((w) => esbarradas.has(w.id) && !isSecret(w) && soltaLaDentro(w))
  const soltas = new Set(esbarrouEmSolta ? walls.filter((w) => !isSecret(w) && soltaLaDentro(w)) : [])
  const playerRegionIds = new Set(playerRegions.map((r) => r.id))
  // Parede que o jogador recebe e que segura a visão sempre: porta não conta
  // (aberta, deixaria a sala secreta à vista pelo vão).
  // Janela também não: a visão a atravessa, e a sala secreta apareceria por ela.
  const fixed = walls.filter((o) => !isSecret(o) && !soltas.has(o) && daACara(o))
  // Vizinha da mesma sala do jogador primeiro: é a cara e o vínculo que o trecho tem de ter.
  const looksFirst = [...fixed.filter((o) => o.regionId !== undefined && playerRegionIds.has(o.regionId)), ...fixed.filter((o) => o.regionId === undefined || !playerRegionIds.has(o.regionId))]

  const trechosDe = (w: Wall, naBorda: readonly Region[]): TrechoSecreto[] =>
    uncoveredSpans(w, fixed).map(([from, to], i) => ({ w, i, naBorda, line: { x1: from.p.x, y1: from.p.y, x2: to.p.x, y2: to.p.y } }))
  const daSala = walls.filter(isSecret).flatMap((w): TrechoSecreto[] => {
    const samples = wallLineSamples(w)
    const naBorda = playerRegions.filter((r) => samples.every((p) => pointOnPolygonBorder(p, r.points)))
    if (naBorda.length > 0) out.set(w, [])
    return trechosDe(w, naBorda)
  })
  // A Sala que ela não recebe por estar lá dentro ainda conta em `playerRegions`: a solta não corre na borda de nenhuma.
  const dasSoltas = [...soltas].flatMap((w) => trechosDe(w, []))
  for (const trechos of [daSala, dasSoltas]) {
    const emQueEsbarrou = trechos.filter((t) => esbarradas?.has(t.w.id) === true)
    for (const { w, i, naBorda, line } of trechos) {
      const corrente = correnteDoTrecho(line, trechos)
      const esbarrou = emQueEsbarrou.some((t) => dentroDaReta(t.line, corrente))
      if (!esbarrou && (soltas.has(w) || (naBorda.length === 0 && !plugsGapInLine(corrente, fixed) && !plugsGapInOutline(corrente, fixed)))) continue
      // O sufixo contaria que a parede foi partida ali: do segundo trecho em diante, id opaco.
      const id = i === 0 ? w.id : idOpaco(`trecho|${w.id}|${i}`)
      out.set(w, [...(out.get(w) ?? []), trechoDisfarcado(id, line, corrente, naBorda, looksFirst, playerRegionIds)])
    }
  }
  return out
}

/** Um trecho de parede da sala secreta que nenhuma parede do jogador cobre, e as salas dele em cuja borda ela corre. */
interface TrechoSecreto {
  w: Wall
  i: number
  naBorda: readonly Region[]
  line: WallLine
}

/** De ponta a ponta, os trechos que continuam `line` na mesma reta: o lado da sala secreta partido pela porta é um só. */
function correnteDoTrecho(line: WallLine, trechos: readonly TrechoSecreto[]): WallLine {
  const corrente = [line]
  for (const atual of corrente) {
    for (const { line: outra } of trechos) {
      if (!corrente.includes(outra) && sharesEnd(atual, outra) && onSameLine(line, outra)) corrente.push(outra)
    }
  }
  const aoLongo = (p: RegionPoint): number => (p.x - line.x1) * (line.x2 - line.x1) + (p.y - line.y1) * (line.y2 - line.y1)
  const pontas = corrente.flatMap((l) => [{ x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }]).sort((a, b) => aoLongo(a) - aoLongo(b))
  const [de, ate] = [pontas[0], pontas[pontas.length - 1]]
  return { x1: de.x, y1: de.y, x2: ate.x, y2: ate.y }
}

/**
 * A parede que o jogador recebe no lugar do trecho: a cara e o vínculo de uma parede que ele já recebe, nunca os da
 * parede secreta, cuja espessura ou `regionId` já seriam a pista. O vínculo só vem de parede de sala do jogador
 * (`playerRegionIds`): sem ele o trecho sairia como um pedaço sem sala no meio da borda dela.
 */
export function trechoDisfarcado(id: string, line: WallLine, corrente: WallLine, naBorda: readonly Region[], looksFirst: readonly Wall[], playerRegionIds: ReadonlySet<string>): Wall {
  const naReta = looksFirst.find((o) => continuesInLine(corrente, o))
  if (naReta !== undefined) return comACaraDe(naReta, id, line, naReta.regionId === undefined || playerRegionIds.has(naReta.regionId) ? vinculoDe(naReta) : {})
  const daSala = looksFirst.filter((o) => naBorda.some((r) => r.id === o.regionId))
  const look = daSala.find((o) => encosta(corrente, o)) ?? looksFirst.find((o) => encosta(corrente, o)) ?? daSala[0]
  if (look === undefined) return { id, ...line, blocksLight: true, blocksMove: true, door: null }
  return comACaraDe(look, id, line, vinculoDaAresta(line, naBorda.find((r) => r.id === look.regionId)))
}

/** O vínculo com a aresta da sala em que o trecho corre; sem sala, nenhum. */
function vinculoDaAresta(line: WallLine, sala: Region | undefined): Vinculo {
  if (sala === undefined) return {}
  const n = sala.points.length
  const aresta = sala.points.findIndex((a, i) => {
    const b = sala.points[(i + 1) % n]
    return pertoDoSegmento({ x: line.x1, y: line.y1 }, a, b, NESTING_TOLERANCE) && pertoDoSegmento({ x: line.x2, y: line.y2 }, a, b, NESTING_TOLERANCE)
  })
  return aresta === -1 ? { regionId: sala.id } : { regionId: sala.id, regionEdgeIndex: aresta }
}

function pontasDe(line: WallLine): RegionPoint[] {
  return [
    { x: line.x1, y: line.y1 },
    { x: line.x2, y: line.y2 },
  ]
}

/** `line` corre inteira em cima de `reta`. */
export function dentroDaReta(line: WallLine, reta: WallLine): boolean {
  return pontasDe(line).every((p) => pertoDoSegmento(p, { x: reta.x1, y: reta.y1 }, { x: reta.x2, y: reta.y2 }, NESTING_TOLERANCE))
}

function terminaEm(o: WallLine, p: RegionPoint): boolean {
  return pontasDe(o).some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= NESTING_TOLERANCE)
}

/** Cada uma das duas pontas de `line` é ponta de alguma parede de `fixed` na mesma reta: o trecho tapa um buraco nela. */
function plugsGapInLine(line: WallLine, fixed: readonly Wall[]): boolean {
  const inLine = fixed.filter((o) => onSameLine(line, o))
  return pontasDe(line).every((p) => inLine.some((o) => terminaEm(o, p)))
}

/** Cada ponta de `line` é a ponta solta de uma parede de `fixed` (só ela termina ali): sem o trecho, o contorno abriria. */
function plugsGapInOutline(line: WallLine, fixed: readonly Wall[]): boolean {
  return pontasDe(line).every((p) => fixed.filter((o) => encosta(o, { x1: p.x, y1: p.y, x2: p.x, y2: p.y })).length === 1 && fixed.some((o) => terminaEm(o, p)))
}

/**
 * AS PAREDES COMO ELA AS CONHECE, a conta inteira num lugar só: a porta secreta e a borda da sala secreta viram parede
 * com a cara da vizinha e emendam nela. A mesma lista quando o mapa não tem segredo. A parede da sala secreta que não
 * vira disfarce continua na lista, com o vínculo: quem chama a tira. `esbarradas`: as de `PlayerMemory.paredesReveladas`, no
 * lugar em que ela esbarrou (`esbarradasNoLugar`); `soltaLaDentro`: a de dentro da sala sem o vínculo dela (`soltaNaSecreta.ts`).
 */
export function paredesComoElaConhece(walls: Wall[], secretRoomIds: ReadonlySet<string>, playerRegions: readonly Region[], esbarradas?: ReadonlySet<string>, soltaLaDentro: (w: Wall) => boolean = () => false): Wall[] {
  const portas = walls.filter((w) => w.door?.secret === true)
  const lisas = portas.length > 0 ? walls.map(secretDoorAsWall) : walls
  const disfarces = disguisedSecretBorderWalls(lisas, secretRoomIds, playerRegions, esbarradas, soltaLaDentro)
  if (portas.length === 0 && disfarces.size === 0) return walls
  const daSalaSecreta = (w: Wall): boolean => w.regionId !== undefined && secretRoomIds.has(w.regionId)
  const conhecidas = disfarces.size === 0 ? lisas : lisas.flatMap((w) => disfarces.get(w) ?? [w])
  const jaDisfarcadas = new Set([...disfarces.keys()].map((w) => w.id))
  const portasDela = new Set(portas.filter((w) => !daSalaSecreta(w) && !jaDisfarcadas.has(w.id)).map((w) => w.id))
  const vestidas = vestirComoAVizinha(conhecidas, portasDela, (o) => !daSalaSecreta(o))
  return mergeSecretDoorSeams(vestidas, new Set([...portas.map((w) => w.id), ...[...disfarces.values()].flat().map((w) => w.id)]))
}
