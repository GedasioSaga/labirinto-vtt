import type { PadraoDaZona } from '../../../types/mapa/epoca'
import { acessoPermitido, cadeiaPelaPorta, portaAMaisPermitida } from './acesso'
import type { OpcoesResolvidas } from './limitesDaPlanta'
import type { ComodoDoPrograma, UsoDoComodo } from './programa'
import type { PlantaGerada } from './gerador'
import { arestasDeParede, chaveDoPar, vizinhanca, type Trecho } from './corredor'
import { casasDaAresta, type Rascunho } from './rascunho'

/*
 * AS PORTAS (§2.4), tiradas do grafo de vizinhança: uma árvore a partir do cômodo da entrada (e de quem a passagem já
 * liga a ele), na ordem público com público, social com hall ou sala, privado com corredor ou hall. Quem pode dar porta
 * para quem é a tabela da hierarquia de acesso (`acesso.ts`, P3a.1), com a cadeia de anexos: o cômodo sem vizinho
 * permitido deixa a planta sem portas (`null`), e o gerador tenta outra. O privado é folha (fora a suíte do rico):
 * ninguém passa por um quarto para chegar a outro cômodo. Cada porta fica num trecho de parede comum com
 * `portaLongeDoCanto` casas de parede de cada lado, no meio, puxada pela sorte. Proibido: banheiro abrindo para a
 * cozinha, quarto visto da porta da rua (com as portas de dentro abertas) e duas portas no mesmo canto. A segunda
 * porta de um cômodo só entra se encurta o caminho de algum cômodo em `ATALHO_MINIMO` casas.
 */

export interface PortaDoRascunho {
  /** As arestas da porta (a `larguraDaPorta`), em ordem ao longo da parede. */
  readonly arestas: readonly number[]
  readonly a: number
  readonly b: number
  readonly aberta: boolean
}

/** A segunda porta só entra se encurta o caminho de algum cômodo em tantas casas (§2.4). */
const ATALHO_MINIMO = 4
/** No máximo tantas segundas portas por planta. */
const SEGUNDAS_PORTAS = 2
const FOLGA = 1e-9

const ehCirculacao = (c: ComodoDoPrograma): boolean => c.uso === 'corredor' || c.uso === 'hall'
const SOCIAL = new Set(['salaDeEstar', 'jantar', 'cozinha', 'escritorio', 'lavabo', 'loja'])
const DESPENSAS = new Set(['despensa', 'porao', 'adega'])

/** O cômodo `para` pode ganhar a porta que dá para `de` (já ligado à entrada), sem contar a cadeia de anexos. */
function podeLigar(de: ComodoDoPrograma, para: ComodoDoPrograma, padrao: PadraoDaZona, o: OpcoesResolvidas): boolean {
  if (o.banheiroNaoAbreNaCozinha && ((para.uso === 'banheiro' && de.uso === 'cozinha') || (para.uso === 'cozinha' && de.uso === 'banheiro'))) return false
  if (o.hierarquiaDeAcesso.ligado) return acessoPermitido(de, para, padrao, o.hierarquiaDeAcesso)
  if (de.lugar === 'privado') return false
  if (para.uso === 'banheiro') return ehCirculacao(de)
  if (para.uso === 'quarto') return ehCirculacao(de) || de.uso === 'salaDeEstar'
  return true
}

/** A segunda porta entre `a` e `b`: a tabela num dos sentidos ou a porta a mais (o jantar com a cozinha). */
function segundaPermitida(a: ComodoDoPrograma, b: ComodoDoPrograma, padrao: PadraoDaZona, o: OpcoesResolvidas): boolean {
  if (o.banheiroNaoAbreNaCozinha && ((a.uso === 'banheiro' && b.uso === 'cozinha') || (a.uso === 'cozinha' && b.uso === 'banheiro'))) return false
  if (o.hierarquiaDeAcesso.ligado) return portaAMaisPermitida(a, b, padrao, o.hierarquiaDeAcesso)
  return podeLigar(a, b, padrao, o) || podeLigar(b, a, padrao, o)
}

/** Quanto antes a porta entre `de` e `para` entra na árvore (menor primeiro). */
function prioridade(de: ComodoDoPrograma, para: ComodoDoPrograma): number {
  if (para.lugar === 'privado') return ehCirculacao(de) ? 0 : 3
  if (SOCIAL.has(para.uso)) return de.uso === 'salaDeEstar' || de.uso === 'hall' ? 0 : de.uso === 'corredor' || de.uso === 'cozinha' || de.uso === 'jantar' ? 1 : 2
  if (DESPENSAS.has(para.uso)) return de.uso === 'cozinha' ? 0 : de.uso === 'corredor' ? 1 : 2
  return de.uso === 'salaDeEstar' ? 2 : 1
}

/** As pontas (vértices da grade, `vy * (W + 1) + vx`) de uma aresta. */
function pontas(W: number, aresta: number): readonly [number, number] {
  const i = aresta >> 1
  const x = i % W
  const y = Math.floor(i / W)
  const V = W + 1
  return (aresta & 1) === 0 ? [y * V + x + 1, (y + 1) * V + x + 1] : [(y + 1) * V + x, (y + 1) * V + x + 1]
}

/** O segmento da aresta em casas do quadro. */
function segmento(W: number, aresta: number): readonly [number, number, number, number] {
  const i = aresta >> 1
  const x = i % W
  const y = Math.floor(i / W)
  return (aresta & 1) === 0 ? [x + 1, y, x + 1, y + 1] : [x, y + 1, x + 1, y + 1]
}

const orient = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
const noSegmento = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): boolean =>
  Math.min(ax, bx) - FOLGA <= cx && cx <= Math.max(ax, bx) + FOLGA && Math.min(ay, by) - FOLGA <= cy && cy <= Math.max(ay, by) + FOLGA

/** Os segmentos AB e CD se tocam (encostar conta). */
function cruza(a: readonly [number, number], b: readonly [number, number], s: readonly [number, number, number, number]): boolean {
  const [cx, cy, dx, dy] = s
  const o1 = orient(a[0], a[1], b[0], b[1], cx, cy)
  const o2 = orient(a[0], a[1], b[0], b[1], dx, dy)
  const o3 = orient(cx, cy, dx, dy, a[0], a[1])
  const o4 = orient(cx, cy, dx, dy, b[0], b[1])
  if (((o1 > FOLGA && o2 < -FOLGA) || (o1 < -FOLGA && o2 > FOLGA)) && ((o3 > FOLGA && o4 < -FOLGA) || (o3 < -FOLGA && o4 > FOLGA))) return true
  if (Math.abs(o1) <= FOLGA && noSegmento(a[0], a[1], b[0], b[1], cx, cy)) return true
  if (Math.abs(o2) <= FOLGA && noSegmento(a[0], a[1], b[0], b[1], dx, dy)) return true
  if (Math.abs(o3) <= FOLGA && noSegmento(cx, cy, dx, dy, a[0], a[1])) return true
  return Math.abs(o4) <= FOLGA && noSegmento(cx, cy, dx, dy, b[0], b[1])
}

/** O meio da porta, no quadro. */
function meioDaPorta(W: number, arestas: readonly number[]): readonly [number, number] {
  const p = segmento(W, arestas[0])
  const q = segmento(W, arestas[arestas.length - 1])
  return [(p[0] + q[2]) / 2, (p[1] + q[3]) / 2]
}

/**
 * A porta é vista da rua: a reta do meio da porta da rua (a borda de baixo da casa da entrada) ao meio desta porta
 * não cruza parede nenhuma, com as portas de dentro abertas (§2.4).
 */
export function vistaDaRua(r: Rascunho, paredes: readonly number[], abertas: ReadonlySet<number>, arestasDaPorta: readonly number[]): boolean {
  const de: readonly [number, number] = [r.ex + 0.5, 0]
  const ate = meioDaPorta(r.W, arestasDaPorta)
  const propria = new Set(arestasDaPorta)
  return !paredes.some((p) => !abertas.has(p) && !propria.has(p) && cruza(de, ate, segmento(r.W, p)))
}

/** Os lugares de porta de um trecho, do meio para as pontas, com a sorte. */
function lugaresNoTrecho(t: Trecho, o: OpcoesResolvidas, sorte: () => number, emFrente: (aresta: number) => boolean): number[] {
  const n = t.arestas.length
  const lw = o.larguraDaPorta
  const k = o.portaLongeDoCanto
  const naFrente = t.arestas.findIndex(emFrente)
  const meio = naFrente >= 0 ? naFrente : (n - lw) / 2
  const lugares: { p: number; nota: number }[] = []
  for (let p = k; p <= n - k - lw; p += 1) lugares.push({ p, nota: Math.abs(p - meio) + sorte() * (naFrente >= 0 ? 0 : 1.5) })
  return lugares.sort((a, b) => a.nota - b.nota).map((l) => l.p)
}

interface Estado {
  readonly portas: PortaDoRascunho[]
  readonly vertices: Set<number>
  readonly abertas: Set<number>
}

/** Tenta pôr a porta entre `a` e `b` num dos trechos; `true` = posta. */
function porNoPar(r: Rascunho, trechos: readonly Trecho[], a: number, b: number, paredes: readonly number[], e: Estado, o: OpcoesResolvidas, sorte: () => number, serve: (abertas: ReadonlySet<number>) => boolean = () => true): boolean {
  const quarto = r.comodos[a].comodo.uso === 'quarto' || r.comodos[b].comodo.uso === 'quarto'
  // Na casa de salão, a porta do quintal fica em frente à da rua: a passagem de porta a porta (24/12/2026).
  const passagem = r.estrategia === 'salao' && [a, b].some((k) => r.comodos[k].comodo.uso === 'quintal') && [a, b].includes(r.dono[r.ex])
  const emFrente = (aresta: number): boolean => passagem && (aresta & 1) === 1 && (aresta >> 1) % r.W === r.ex
  const ordem = [...trechos].sort((p, q) => Number(q.arestas.some(emFrente)) - Number(p.arestas.some(emFrente)) || q.arestas.length - p.arestas.length)
  for (const t of ordem) {
    for (const p of lugaresNoTrecho(t, o, sorte, emFrente)) {
      const arestas = t.arestas.slice(p, p + o.larguraDaPorta)
      const vs = arestas.flatMap((x) => pontas(r.W, x))
      if (vs.some((v) => e.vertices.has(v))) continue
      if (quarto && o.quartoNaoVistoDaRua && vistaDaRua(r, paredes, e.abertas, arestas)) continue
      if (!serve(new Set([...e.abertas, ...arestas]))) continue
      e.portas.push({ arestas, a, b, aberta: false })
      for (const v of vs) e.vertices.add(v)
      for (const x of arestas) e.abertas.add(x)
      return true
    }
  }
  return false
}

/** As distâncias, em casas, da casa da entrada a cada casa (parede barra; porta e passagem deixam passar). */
export function distanciasDaEntrada(r: Rascunho, paredes: readonly number[], abertas: ReadonlySet<number>): Int32Array {
  const fechadas = new Set(paredes.filter((p) => !abertas.has(p)))
  const { W, H } = r
  const dist = new Int32Array(W * H).fill(-1)
  const fila = [r.ex]
  dist[r.ex] = 0
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    const x = i % W
    const y = Math.floor(i / W)
    const vizinhos: [number, number][] = []
    if (x + 1 < W) vizinhos.push([i + 1, 2 * i])
    if (x > 0) vizinhos.push([i - 1, 2 * (i - 1)])
    if (y + 1 < H) vizinhos.push([i + W, 2 * i + 1])
    if (y > 0) vizinhos.push([i - W, 2 * (i - W) + 1])
    for (const [j, aresta] of vizinhos) {
      if (dist[j] !== -1 || fechadas.has(aresta)) continue
      dist[j] = dist[i] + 1
      fila.push(j)
    }
  }
  return dist
}

/** A menor distância de cada cômodo à entrada. */
function distanciaDosComodos(r: Rascunho, dist: Int32Array): number[] {
  const d = r.comodos.map(() => Number.POSITIVE_INFINITY)
  for (let i = 0; i < r.dono.length; i += 1) if (dist[i] >= 0) d[r.dono[i]] = Math.min(d[r.dono[i]], dist[i])
  return d
}

/** As portas da planta; `null` = algum cômodo ficou sem porta possível. */
export function porAsPortas(r: Rascunho, o: OpcoesResolvidas, sorte: () => number, padrao: PadraoDaZona): PortaDoRascunho[] | null {
  const n = r.comodos.length
  const viz = vizinhanca(r)
  const paredes = arestasDeParede(r)
  const ligado = new Uint8Array(n)
  // A fila de anexos de trabalho de cada cômodo já ligado (a passagem não conta: é a boca do corredor).
  const cadeia = new Array<number>(n).fill(0)
  const h = o.hierarquiaDeAcesso
  const espalhar = (k: number): void => {
    ligado[k] = 1
    for (const p of r.passagens) {
      const [i, j] = casasDaAresta(r.W, p)
      for (const [de, para] of [[r.dono[i], r.dono[j]], [r.dono[j], r.dono[i]]]) if (de === k && ligado[para] === 0) espalhar(para)
    }
  }
  espalhar(r.dono[r.ex])
  const e: Estado = { portas: [], vertices: new Set(), abertas: new Set() }
  const sem = new Set<number>()
  for (;;) {
    let melhor: { de: number; para: number; nota: number } | null = null
    for (const t of viz.values()) {
      const { a, b } = t[0]
      if (ligado[a] === ligado[b] || sem.has(chaveDoPar(a, b))) continue
      const de = ligado[a] === 1 ? a : b
      const para = de === a ? b : a
      if (!podeLigar(r.comodos[de].comodo, r.comodos[para].comodo, padrao, o)) continue
      if (h.ligado && cadeiaPelaPorta(r.comodos[de].comodo, cadeia[de], r.comodos[para].comodo) > h.cadeiaDeAnexos) continue
      const nota = prioridade(r.comodos[de].comodo, r.comodos[para].comodo) + sorte() * 0.5
      if (melhor === null || nota < melhor.nota) melhor = { de, para, nota }
    }
    if (melhor === null) break
    const t = viz.get(chaveDoPar(melhor.de, melhor.para)) ?? []
    if (!porNoPar(r, t, melhor.de, melhor.para, paredes, e, o, sorte)) {
      sem.add(chaveDoPar(melhor.de, melhor.para))
      continue
    }
    cadeia[melhor.para] = cadeiaPelaPorta(r.comodos[melhor.de].comodo, cadeia[melhor.de], r.comodos[melhor.para].comodo)
    espalhar(melhor.para)
  }
  if (ligado.some((l) => l === 0)) return null
  portasQueFaltam(r, viz, paredes, e, o, sorte)
  segundasPortas(r, viz, paredes, e, o, sorte, padrao)
  return e.portas.map((p) => ({ ...p, aberta: nasceAberta(r.comodos[p.a].comodo, r.comodos[p.b].comodo, o) }))
}

/** Onde se passa e onde a família passa o dia: entre estes a porta fica aberta, e da rua se chega à sala sem abrir nada. */
const PASSAGEM_E_CONVIVIO: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['hall', 'corredor', 'salaDeEstar', 'jantar', 'cozinha'])

/**
 * A porta de dentro nasce ABERTA só entre a entrada, o corredor, a sala, o jantar e a cozinha (24/12/2026, pela
 * referência: a passagem cruzada só tem um biombo para o salão). O resto nasce fechado: quarto e banheiro pela
 * privacidade; despensa, depósito e oficina pelo cheiro e pela poeira; a loja porque é de estranhos. Até aqui o nível 1
 * abria também a despensa e o depósito. Fechar a entrada prendia nela a gente de fundo (`plantaComGente.robo.test.ts`).
 */
const nasceAberta = (a: ComodoDoPrograma, b: ComodoDoPrograma, o: OpcoesResolvidas): boolean => o.portasAbertas && PASSAGEM_E_CONVIVIO.has(a.uso) && PASSAGEM_E_CONVIVIO.has(b.uso)

/** A mesma planta com todas as portas de dentro fechadas (a chave da tela desligada): as paredes não mudam. */
export const comAsPortasFechadas = (planta: PlantaGerada): PlantaGerada => ({ ...planta, portas: planta.portas.map((p) => (p.aberta ? { ...p, aberta: false } : p)) })

/** Os pares que abrem um para o outro sempre que se encostam: da sala se vai aos quartos, e a mercadoria vai do depósito à loja. */
const PARES_COM_PORTA: readonly (readonly [UsoDoComodo, UsoDoComodo])[] = [['salaDeEstar', 'corredor'], ['deposito', 'loja']]

/** A porta de um par que se encosta e que a árvore ligou por outro caminho (24/12/2026, o conselho dos cômodos). */
function portasQueFaltam(r: Rascunho, viz: Map<number, Trecho[]>, paredes: readonly number[], e: Estado, o: OpcoesResolvidas, sorte: () => number): void {
  const uso = (k: number): UsoDoComodo => r.comodos[k].comodo.uso
  const juntos = new Set([...e.portas.map((p) => chaveDoPar(p.a, p.b)), ...[...r.passagens].map((p) => casasDaAresta(r.W, p)).map(([i, j]) => chaveDoPar(r.dono[i], r.dono[j]))])
  for (const [k, trechos] of viz) {
    const { a, b } = trechos[0]
    if (juntos.has(k) || !PARES_COM_PORTA.some(([u, v]) => (uso(a) === u && uso(b) === v) || (uso(a) === v && uso(b) === u))) continue
    const quartos = e.portas.filter((q) => uso(q.a) === 'quarto' || uso(q.b) === 'quarto')
    porNoPar(r, trechos, a, b, paredes, e, o, sorte, (abertas) => !o.quartoNaoVistoDaRua || !quartos.some((q) => vistaDaRua(r, paredes, abertas, q.arestas)))
  }
}

/** A segunda porta: só entre cômodos de fora do privado, e só se encurta o caminho de alguém em `ATALHO_MINIMO`. */
function segundasPortas(r: Rascunho, viz: Map<number, Trecho[]>, paredes: readonly number[], e: Estado, o: OpcoesResolvidas, sorte: () => number, padrao: PadraoDaZona): void {
  const comPorta = new Set(e.portas.map((p) => chaveDoPar(p.a, p.b)))
  const quartos = (): PortaDoRascunho[] => e.portas.filter((p) => r.comodos[p.a].comodo.uso === 'quarto' || r.comodos[p.b].comodo.uso === 'quarto')
  let antes = distanciaDosComodos(r, distanciasDaEntrada(r, paredes, e.abertas))
  let postas = 0
  for (const [k, trechos] of viz) {
    if (postas >= SEGUNDAS_PORTAS) return
    const { a, b } = trechos[0]
    const ca = r.comodos[a].comodo
    const cb = r.comodos[b].comodo
    if (comPorta.has(k) || ca.lugar === 'privado' || cb.lugar === 'privado' || !segundaPermitida(ca, cb, padrao, o)) continue
    const copia: Estado = { portas: [...e.portas], vertices: new Set(e.vertices), abertas: new Set(e.abertas) }
    if (!porNoPar(r, trechos, a, b, paredes, copia, o, sorte)) continue
    const depois = distanciaDosComodos(r, distanciasDaEntrada(r, paredes, copia.abertas))
    if (!depois.some((d, i) => antes[i] - d >= ATALHO_MINIMO)) continue
    if (o.quartoNaoVistoDaRua && quartos().some((q) => vistaDaRua(r, paredes, copia.abertas, q.arestas))) continue
    e.portas.push(copia.portas[copia.portas.length - 1])
    for (const v of copia.vertices) e.vertices.add(v)
    for (const x of copia.abertas) e.abertas.add(x)
    comPorta.add(k)
    antes = depois
    postas += 1
  }
}
