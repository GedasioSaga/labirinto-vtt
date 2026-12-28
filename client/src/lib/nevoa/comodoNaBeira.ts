/**
 * O CÔMODO ENCOSTADO NA BEIRA DA ZONA OCULTA (27/12/2026): a ferramenta da zona gruda no mesmo ímã da parede, e as paredes do que ela
 * esconde ficam em cima da linha dela. De que lugar é cada uma? A que só fecha o escondido sai da tela com ele; a que também é parede
 * de um lugar que a jogadora vê fica, senão aquele lugar perderia a parede dele.
 *
 * O dono faz cômodos só com paredes soltas, sem Sala. Por isso a pergunta é feita aos ESPAÇOS que as paredes fecham: elas são
 * partidas nos encontros e cada espaço é percorrido em volta. A parede comprida é julgada trecho por trecho.
 *
 * Fica o trecho que:
 * - corre na borda de uma Sala à vista que não tem parede própria ali;
 * - fecha um espaço à vista que se abriria sem ele;
 * - continua, de ponta a ponta, paredes que ela vê: o meio de uma parede comprida, ou a lateral de um corredor.
 */
import type { Region, RegionPoint, Wall } from '../../types/map'
import { segmentsIntersect } from '../collision'
import { pointInRing, signedArea } from '../floorContour'
import { NESTING_TOLERANCE, pertoDoSegmento, pointOnPolygonBorder } from '../roomNesting'
import { daACara, trechoDisfarcado, uncoveredSpans, type WallLine } from './paredesDaPortaSecreta'
import { wallStepSamples } from './pincelNoChao'
import { clippedIslandId } from './recorteNaZona'

export type LugarNaZona = 'dentro' | 'beira' | 'fora'

export interface ContextoDaBeira {
  walls: readonly Wall[]
  /** Todas as Salas do piso, e as que ficam na tela com a zona ligada. */
  salas: readonly Region[]
  salasQueFicam: readonly Region[]
  /** As que saíram com a zona. */
  cobertas: ReadonlySet<string>
  grid: number
  /** Até onde a parede ainda está em cima da beira, em px. */
  beira: number
  lugarDe: (p: RegionPoint) => LugarNaZona
  escondido: (p: RegionPoint) => boolean
  pertoDaZona: (linha: WallLine) => boolean
  /** A porta do escondido que dá para uma Sala à vista: fica na parede daquela, mesmo que ela tenha a própria. */
  daParaSalaAVista: (w: Wall) => boolean
}

/** O que a zona faz com uma parede da beira. */
export interface ParedeDaBeira {
  /** Os trechos que somem com o escondido. */
  somem: readonly WallLine[]
  /** A cara do que fica, quando ela era da Sala que saiu: a da vizinha, sem o nome daquela Sala. */
  cara: Wall | null
}

/** Até onde a parede em frente ainda faz um corredor com esta, em casas. */
const LARGURA_DO_CORREDOR = 4

type TipoDeEspaco = 'aberto' | 'avista' | 'escondido'

/** Dois inteiros numa chave só, sem montar texto: o mapa grande pergunta dezenas de milhares de vezes. */
const PAR = 2 ** 25
const parDe = (i: number, j: number): number => i * PAR + j

interface Trecho {
  a: number
  b: number
  donos: { parede: Wall; linha: WallLine }[]
  lugar: LugarNaZona
}

const pontas = (l: WallLine): [RegionPoint, RegionPoint] => [{ x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }]
const linhaDe = (a: RegionPoint, b: RegionPoint): WallLine => ({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })
const ehPassagem = (w: Wall): boolean => w.door !== null || w.janela === true

/** Onde duas retas que se cruzam se cruzam. Paralelas: nenhum lugar. */
function cruzamento(l: WallLine, m: WallLine): RegionPoint | null {
  const [lx, ly, mx, my] = [l.x2 - l.x1, l.y2 - l.y1, m.x2 - m.x1, m.y2 - m.y1]
  const giro = lx * my - ly * mx
  if (giro === 0) return null
  const t = ((m.x1 - l.x1) * my - (m.y1 - l.y1) * mx) / giro
  return { x: l.x1 + lx * t, y: l.y1 + ly * t }
}

/** Os pontos em que cada parede é partida: as pontas dela, as das outras em cima dela e os cruzamentos. */
function encontros(walls: readonly Wall[]): RegionPoint[][] {
  const cortes = walls.map((w): RegionPoint[] => pontas(w))
  const caixas = walls.map((w) => ({ x0: Math.min(w.x1, w.x2), x1: Math.max(w.x1, w.x2), y0: Math.min(w.y1, w.y2), y1: Math.max(w.y1, w.y2) }))
  const emOrdem = walls.map((_, i) => i).sort((i, j) => caixas[i].x0 - caixas[j].x0)
  for (let k = 0; k < emOrdem.length; k += 1) {
    const i = emOrdem[k]
    for (let n = k + 1; n < emOrdem.length; n += 1) {
      const j = emOrdem[n]
      if (caixas[j].x0 > caixas[i].x1 + NESTING_TOLERANCE) break
      if (caixas[j].y0 > caixas[i].y1 + NESTING_TOLERANCE || caixas[j].y1 < caixas[i].y0 - NESTING_TOLERANCE) continue
      const [a1, a2] = pontas(walls[i])
      const [b1, b2] = pontas(walls[j])
      const deJ = [b1, b2].filter((p) => pertoDoSegmento(p, a1, a2, NESTING_TOLERANCE))
      const deI = [a1, a2].filter((p) => pertoDoSegmento(p, b1, b2, NESTING_TOLERANCE))
      cortes[i].push(...deJ)
      cortes[j].push(...deI)
      const cruza = deI.length + deJ.length === 0 && segmentsIntersect(a1, a2, b1, b2) ? cruzamento(walls[i], walls[j]) : null
      if (cruza === null) continue
      cortes[i].push(cruza)
      cortes[j].push(cruza)
    }
  }
  return cortes
}

/** As paredes partidas nos encontros. As que correm uma em cima da outra viram um trecho só, com as duas de donas. */
function trechosDe(walls: readonly Wall[], lugarDaLinha: (l: WallLine) => LugarNaZona): { nos: RegionPoint[]; trechos: Trecho[] } {
  const nos: RegionPoint[] = []
  const porCasa = new Map<number, number[]>()
  const noDe = (p: RegionPoint): number => {
    const [col, lin] = [Math.floor(p.x), Math.floor(p.y)]
    for (let x = col - 1; x <= col + 1; x += 1) {
      for (let y = lin - 1; y <= lin + 1; y += 1) {
        const perto = porCasa.get(parDe(x, y))?.find((n) => Math.hypot(nos[n].x - p.x, nos[n].y - p.y) <= NESTING_TOLERANCE)
        if (perto !== undefined) return perto
      }
    }
    nos.push(p)
    const casa = parDe(col, lin)
    porCasa.set(casa, [...(porCasa.get(casa) ?? []), nos.length - 1])
    return nos.length - 1
  }
  const trechos = new Map<number, Trecho>()
  const cortes = encontros(walls)
  walls.forEach((parede, i) => {
    const [de, ate] = pontas(parede)
    const aoLongo = (p: RegionPoint): number => (p.x - de.x) * (ate.x - de.x) + (p.y - de.y) * (ate.y - de.y)
    const emOrdem = cortes[i].sort((p, q) => aoLongo(p) - aoLongo(q))
    let anterior = emOrdem[0]
    for (const p of emOrdem) {
      const [a, b] = [noDe(anterior), noDe(p)]
      if (a === b) continue
      const chave = parDe(Math.min(a, b), Math.max(a, b))
      const trecho: Trecho = trechos.get(chave) ?? { a, b, donos: [], lugar: lugarDaLinha(linhaDe(nos[a], nos[b])) }
      trecho.donos.push({ parede, linha: linhaDe(anterior, p) })
      trechos.set(chave, trecho)
      anterior = p
    }
  })
  return { nos, trechos: [...trechos.values()] }
}

/**
 * Os espaços que os trechos fecham. Cada trecho tem dois lados: o lado `2i` anda de `a` para `b`, o `2i + 1` volta, e o espaço fica à
 * esquerda de quem anda. Área positiva é um espaço fechado; o resto é o lado de fora de um grupo de paredes.
 */
function espacosDe(nos: readonly RegionPoint[], trechos: readonly Trecho[]) {
  const origem = (lado: number): number => (lado % 2 === 0 ? trechos[lado >> 1].a : trechos[lado >> 1].b)
  const destino = (lado: number): number => origem(lado ^ 1)
  const rumo = (lado: number): number => Math.atan2(nos[destino(lado)].y - nos[origem(lado)].y, nos[destino(lado)].x - nos[origem(lado)].x)
  const saem: number[][] = nos.map(() => [])
  for (let lado = 0; lado < trechos.length * 2; lado += 1) saem[origem(lado)].push(lado)
  const vez = new Map<number, number>()
  for (const lados of saem) lados.sort((l, m) => rumo(l) - rumo(m)).forEach((lado, i) => vez.set(lado, i))
  const proximo = (lado: number): number => {
    const lados = saem[destino(lado)]
    return lados[((vez.get(lado ^ 1) ?? 0) + lados.length - 1) % lados.length]
  }
  const espacoDoLado = new Map<number, number>()
  const espacos: number[][] = []
  for (let comeco = 0; comeco < trechos.length * 2; comeco += 1) {
    if (espacoDoLado.has(comeco)) continue
    const volta: number[] = []
    for (let lado = comeco; !espacoDoLado.has(lado); lado = proximo(lado)) {
      espacoDoLado.set(lado, espacos.length)
      volta.push(lado)
    }
    espacos.push(volta)
  }
  return { saem, espacos, origem, destino, espacoDoLado: (lado: number): number => espacoDoLado.get(lado) ?? 0 }
}

/** Os espaços que viram um só quando os trechos entre eles somem. */
function juncao(total: number) {
  const pai = Array.from({ length: total }, (_, i) => i)
  const raiz = (i: number): number => {
    let atual = i
    while (pai[atual] !== atual) atual = pai[atual]
    pai[i] = atual
    return atual
  }
  const junta = (i: number, j: number): void => {
    pai[raiz(i)] = raiz(j)
  }
  return { raiz, junta }
}

/** O que a zona faz com cada parede que corre em cima da beira dela, por id. As que ficam como estão não entram. */
export function paredesDaBeira(ctx: ContextoDaBeira): ReadonlyMap<string, ParedeDaBeira> {
  const { salas, salasQueFicam, cobertas, beira, lugarDe, escondido, pertoDaZona } = ctx
  const ficaram = new Set(salasQueFicam.map((r) => r.id))
  const daSalaQueFicou = (w: Wall): boolean => w.regionId !== undefined && ficaram.has(w.regionId)
  const daSalaQueSaiu = (w: Wall): boolean => w.regionId !== undefined && cobertas.has(w.regionId)
  const lugares = (l: WallLine): LugarNaZona[] => (pertoDaZona(l) ? wallStepSamples(l)?.map(lugarDe) : undefined) ?? ['fora']
  const lugarDaLinha = (l: WallLine): LugarNaZona => {
    const todos = lugares(l)
    return todos.includes('fora') ? 'fora' : todos.includes('dentro') ? 'dentro' : 'beira'
  }

  const walls = ctx.walls.filter((w) => [w.x1, w.y1, w.x2, w.y2].every(Number.isFinite))
  // A zona folgada, longe das paredes, é o caso comum: nada a perguntar.
  if (!walls.some((w) => !daSalaQueFicou(w) && lugares(w).includes('beira'))) return new Map()

  const { nos, trechos } = trechosDe(walls, lugarDaLinha)
  const { saem, espacos, origem, destino, espacoDoLado } = espacosDe(nos, trechos)

  // ------------------------------------------------------------------ que espaço é cada um

  const comprimento = (lado: number): number => Math.hypot(nos[destino(lado)].x - nos[origem(lado)].x, nos[destino(lado)].y - nos[origem(lado)].y)
  /** Um ponto logo à esquerda do meio do trecho, já fora da beira: dentro do espaço daquele lado. */
  const sonda = (lado: number, longe = beira * 1.5): RegionPoint => {
    const [a, b] = [nos[origem(lado)], nos[destino(lado)]]
    const tamanho = comprimento(lado)
    return { x: (a.x + b.x) / 2 - ((b.y - a.y) / tamanho) * longe, y: (a.y + b.y) / 2 + ((b.x - a.x) / tamanho) * longe }
  }
  /** Dentro da Sala secreta ou da que saiu, a tela dela mostra só chão. */
  const soChaoNaTela = salas.filter((r) => r.secret === true || cobertas.has(r.id))
  const tipos = espacos.map((lados): TipoDeEspaco => {
    const area = signedArea(lados.map((lado) => nos[origem(lado)]))
    if (area <= 0) return 'aberto'
    // Duas paredes quase juntas (a sala redimensionada à mão) deixam uma fresta, e não um lugar.
    if ((2 * area) / lados.reduce((soma, lado) => soma + comprimento(lado), 0) <= beira) return 'escondido'
    if (lados.every((lado) => trechos[lado >> 1].lugar === 'dentro' || (trechos[lado >> 1].lugar === 'beira' && escondido(sonda(lado))))) return 'escondido'
    const maior = lados.reduce((m, lado) => (comprimento(lado) > comprimento(m) ? lado : m))
    return soChaoNaTela.some((r) => pointInRing(sonda(maior), r.points)) ? 'aberto' : 'avista'
  })
  const ladosDe = (i: number): [number, number] => [espacoDoLado(2 * i), espacoDoLado(2 * i + 1)]

  // ------------------------------------------------------------------ que trechos estão em jogo

  const comPedacoDeFora = new Set(trechos.filter((t) => t.lugar === 'fora').flatMap((t) => t.donos.map((d) => d.parede.id)))
  /** Os donos que podem sair: a parede da Sala que saiu, e a solta que fecha um espaço escondido. */
  const emJogo = trechos.map((t, i): Trecho['donos'] => {
    if (t.lugar !== 'beira') return []
    const fechaOEscondido = ladosDe(i).some((espaco) => tipos[espaco] === 'escondido')
    return t.donos.filter(({ parede }) => daSalaQueSaiu(parede) || (fechaOEscondido && !daSalaQueFicou(parede)))
  })
  /** A Sala à vista tem a parede dela ali: a de cima sai, sem mais perguntas. */
  const temAPropria = (t: Trecho): boolean => t.donos.some(({ parede }) => daSalaQueFicou(parede))
  const candidatos = trechos.map((_, i) => i).filter((i) => emJogo[i].length > 0 && !temAPropria(trechos[i]))
  /** Trecho de uma parede que segue para fora da zona: ela é uma peça só, e só sai o que passa do lugar que se vê. */
  const deParedeComprida = (i: number): boolean => emJogo[i].some(({ parede }) => comPedacoDeFora.has(parede.id))

  // ------------------------------------------------------------------ o que segura cada um

  const naTela = (i: number): boolean => trechos[i].donos.some(({ parede }) => !parede.hidden && (trechos[i].lugar === 'fora' || daSalaQueFicou(parede)))
  const tocadoPorQuemFica = (no: number): boolean => saem[no].some((lado) => naTela(lado >> 1))
  const estaEmJogo = new Set(candidatos)
  /** De ponta a ponta, o trecho e os que o continuam na mesma reta até a primeira parede que ela vê. */
  const corrente = (i: number): { linha: WallLine; tocada: boolean } => {
    const segue = (lado: number): number => {
      let atual = lado
      for (let passos = 0; passos < candidatos.length && !tocadoPorQuemFica(destino(atual)); passos += 1) {
        const [de, no] = [nos[origem(lado)], nos[destino(atual)]]
        const reto = saem[destino(atual)].find((o) => {
          const p = nos[destino(o)]
          const [fx, fy, px, py] = [no.x - de.x, no.y - de.y, p.x - no.x, p.y - no.y]
          return o !== (atual ^ 1) && estaEmJogo.has(o >> 1) && fx * px + fy * py > 0 && Math.abs(fx * py - fy * px) <= NESTING_TOLERANCE * Math.hypot(fx, fy)
        })
        if (reto === undefined) break
        atual = reto
      }
      return destino(atual)
    }
    const [ida, volta] = [segue(2 * i), segue(2 * i + 1)]
    return { linha: linhaDe(nos[volta], nos[ida]), tocada: tocadoPorQuemFica(ida) && tocadoPorQuemFica(volta) }
  }
  /** Há uma parede à vista logo em frente, do lado de fora: as duas fazem um corredor. */
  const temParedeEmFrente = (i: number): boolean =>
    [2 * i, 2 * i + 1].some((lado) => {
      const [perto, longe] = [sonda(lado), sonda(lado, LARGURA_DO_CORREDOR * ctx.grid)]
      return !escondido(perto) && trechos.some((t, j) => naTela(j) && segmentsIntersect(perto, longe, nos[t.a], nos[t.b]))
    })
  const continuaOQueElaVe = (i: number): boolean => corrente(i).tocada && (deParedeComprida(i) || temParedeEmFrente(i))
  const naBordaDe = (i: number): Region[] => {
    const meio = sonda(2 * i, 0)
    const semParedePropria = (r: Region): boolean => !walls.some((w) => w.regionId === r.id && pertoDoSegmento(meio, ...pontas(w), beira))
    return salasQueFicam.filter(
      (r) => r.room !== undefined && r.secret !== true && pointOnPolygonBorder(meio, r.points, beira) && [2 * i, 2 * i + 1].some((lado) => pointInRing(sonda(lado), r.points)) && semParedePropria(r),
    )
  }

  // ------------------------------------------------------------------ o que fica

  const segura = new Map(candidatos.map((i) => [i, naBordaDe(i).length > 0 || continuaOQueElaVe(i)]))
  const some = (i: number): boolean => segura.get(i) === false
  /** Os espaços que ela vê em cada grupo, com os trechos `abertos` fora do caminho. */
  const espacosJuntos = (abertos: (i: number) => boolean) => {
    const { raiz, junta } = juncao(espacos.length)
    trechos.forEach((t, i) => {
      if (t.lugar === 'dentro' || abertos(i)) junta(...ladosDe(i))
    })
    const doGrupo = new Map<number, number[]>()
    tipos.forEach((tipo, espaco) => {
      if (tipo !== 'escondido') doGrupo.set(raiz(espaco), [...(doGrupo.get(raiz(espaco)) ?? []), espaco])
    })
    return (espaco: number): readonly number[] => doGrupo.get(raiz(espaco)) ?? []
  }
  // Primeiro as paredes que são só do escondido: a que fecha um lugar à vista fica, se sem ela ele se abriria para outro.
  const semAsDele = espacosJuntos((i) => some(i) && !deParedeComprida(i))
  for (const i of candidatos) {
    if (some(i) && !deParedeComprida(i) && ladosDe(i).some((espaco) => tipos[espaco] === 'avista' && semAsDele(espaco).length > 1)) segura.set(i, true)
  }
  // Depois as compridas: o escondido que virou parte de um lugar à vista (o armário no canto do quarto) não o abre.
  const comOQueSaiu = espacosJuntos((i) => some(i) && !deParedeComprida(i))
  for (const i of candidatos) {
    if (some(i) && deParedeComprida(i) && ladosDe(i).some((espaco) => comOQueSaiu(espaco).some((e) => tipos[e] === 'avista'))) segura.set(i, true)
  }

  // ------------------------------------------------------------------ por parede

  const somem = new Map<string, WallLine[]>()
  /** As da Sala que saiu que ficam, cada uma com um trecho dela que fica. */
  const vestem = new Map<Wall, number>()
  trechos.forEach((_, i) => {
    const fica = segura.get(i) === true
    // Uma parede por trecho: a solta, que já é o que parece; só sem ela, a da Sala que saiu.
    const escolhida = (emJogo[i].find(({ parede }) => !daSalaQueSaiu(parede)) ?? emJogo[i].find(({ parede }) => !parede.hidden))?.parede
    for (const { parede, linha } of emJogo[i]) {
      if (ehPassagem(parede) && ctx.daParaSalaAVista(parede)) {
        if (daSalaQueSaiu(parede)) vestem.set(parede, i)
      } else if (!fica || (daSalaQueSaiu(parede) && parede !== escolhida)) somem.set(parede.id, [...(somem.get(parede.id) ?? []), linha])
      else if (daSalaQueSaiu(parede)) vestem.set(parede, i)
    }
  })
  const vizinhas = walls.filter((w) => daACara(w) && !daSalaQueSaiu(w) && !somem.has(w.id) && !salas.some((r) => r.secret === true && r.id === w.regionId))
  const daSalaPrimeiro = [...vizinhas.filter(daSalaQueFicou), ...vizinhas.filter((w) => !daSalaQueFicou(w))]
  const caraDe = (w: Wall, i: number): Wall => {
    if (!ehPassagem(w)) return { ...trechoDisfarcado(w.id, linhaDe(...pontas(w)), corrente(i).linha, naBordaDe(i), daSalaPrimeiro, ficaram), blocksMove: w.blocksMove }
    const { regionId: _sala, regionEdgeIndex: _aresta, ...semVinculo } = w
    return semVinculo
  }
  const decididas = new Map<string, ParedeDaBeira>()
  // A porta não se corta: com um trecho dela na tela, fica inteira.
  for (const w of walls) {
    const trecho = vestem.get(w)
    const fora = somem.get(w.id) ?? []
    if (trecho === undefined && (fora.length === 0 || (ehPassagem(w) && uncoveredSpans(w, fora).length > 0))) continue
    decididas.set(w.id, { somem: trecho !== undefined && ehPassagem(w) ? [] : fora, cara: trecho === undefined ? null : caraDe(w, trecho) })
  }
  return decididas
}

/**
 * O que sobra da parede. O 1º pedaço leva o id dela, como todo corte (`regras/vaoDaPorta.ts`); os outros, um opaco. Vale também para
 * a parede lembrada, que pode ter outro tamanho.
 */
export function semOsTrechosDaBeira(w: Wall, { somem, cara }: ParedeDaBeira): Wall[] {
  const base = cara ?? w
  if (somem.length === 0) return [{ ...base, x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 }]
  if (ehPassagem(w)) return []
  return uncoveredSpans(w, somem).map(([de, ate], i) => ({ ...base, id: i === 0 ? w.id : clippedIslandId(`parede|${w.id}`, i), x1: de.p.x, y1: de.p.y, x2: ate.p.x, y2: ate.p.y }))
}
