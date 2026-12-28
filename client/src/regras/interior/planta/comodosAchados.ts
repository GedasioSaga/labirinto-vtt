import { findContainingRoom } from '../../../lib/roomNesting'
import type { MapData, Region, RegionPoint, Wall } from '../../../types/map'
import { casinhaDe, espacoDoPiso, meioDaCasinha, MAIOR_CASA_CASAS, MAIOR_COMODO_CASAS, type EspacoDoPiso } from '../../moradia/espacoDeParedes'
import { comodosDaCasa } from '../aplicar'
import { girar, giroDoQuadro, noPoligono } from '../gradeDaSala'
import { casaDividida } from './casaDividida'
import { contornoDoComodo } from './contornoDoComodo'
import { ehVao, vaosQueFecham } from './vaosQueFecham'

/*
 * OS CÔMODOS QUE A CASA JÁ TEM (27/12/2026; pedido do dono: "Se a casa já tiver paredes internas desenhadas por ele, o
 * app mobilia cada cômodo que já existe"). Serve à casa feita com a ferramenta Sala e à feita só de paredes. A casa é
 * posta reta num quadro só dela, a enchente (`regras/moradia/espacoDeParedes.ts`) separa os cômodos, e cada um vira uma
 * SALA EMPRESTADA: uma região que só existe durante a conta, para o `mobiliarSala` de sempre a arrumar
 * (`mobiliarComodoAchado.ts`). Nada daqui entra no mapa, na store nem na rede. Pura.
 */

type MapaDosComodos = Pick<MapData, 'grid' | 'regions' | 'walls'>

/** De onde a procura parte: a Sala da casa, ou pontos dos dois lados da parede clicada, na casa feita só de paredes. */
export type LugarDosComodos =
  | { readonly tipo: 'sala'; readonly salaId: string }
  | { readonly tipo: 'paredes'; readonly piso: number; readonly pontos: readonly RegionPoint[] }

export interface OpcoesDosComodos {
  /** A passagem sem porta separa dois cômodos. Ausente = sim. */
  readonly vaoSepara?: boolean
}

/** Uma porta ou passagem do cômodo. */
export interface PortaDoComodo {
  /** O id da parede da porta; `vao:` na passagem entre paredes; `aberto:` na divisa sem parede nenhuma. */
  readonly id: string
  /** Do outro lado não há cômodo desta casa. */
  readonly daRua: boolean
}

export interface ComodoAchado {
  /** O da própria Sala, ou `comodo:<piso>:<x>,<y>`, que só vale nesta conta. */
  readonly id: string
  readonly regiao: Region
  /** `false` = o cômodo é uma Sala do mapa; `true` = a região não está nele. */
  readonly emprestada: boolean
  readonly buracos: readonly (readonly RegionPoint[])[]
  /** Um ponto do chão perto do meio, no mundo: onde vai o número. */
  readonly centro: RegionPoint
  readonly colunas: number
  readonly linhas: number
  /** O chão, em casas. */
  readonly casas: number
  readonly portas: readonly PortaDoComodo[]
  /** Os ids dos cômodos a que se chega por porta ou passagem. */
  readonly vizinhos: readonly string[]
}

export interface ComodosDoLugar {
  readonly comodos: readonly ComodoAchado[]
  /** Quantas passagens sem porta há entre cômodos, separando ou não. */
  readonly passagens: number
}

const NADA: ComodosDoLugar = { comodos: [], passagens: 0 }

/** Menos chão que isto, em casas, é nicho ou grossura de parede. */
const MENOR_COMODO = 2
/** Quantos cômodos no máximo: mais que isso não é casa, é masmorra. */
const MAIS_COMODOS = 40
/** A casa só de paredes é procurada até esta distância do clique, em casas. */
const ALCANCE = 40
/** A folga em volta da casa no quadro dela, em casas: a rua. */
const MARGEM = 2
/** Quantas meias casas cabem numa casa. */
const MEIAS_CASAS = 4
/** De quantos em quantos graus as direções das paredes são somadas. */
const PASSO_DO_ANGULO = 0.5
/** A que distância da parede fica cada lado dela, em casas (a de `espacoDeParedes.ts`). */
const AO_LADO = 0.3

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0
const noPiso = (piso: number): { piso?: number } => (piso === 0 ? {} : { piso })

/** O quadro da casa: girada até ficar reta e com o canto da caixa em (0, 0). */
interface Quadro {
  readonly pivo: RegionPoint
  readonly giro: number
  /** O canto da caixa, já no giro, em px. */
  readonly origem: RegionPoint
  /** O tamanho da caixa, em casas. */
  readonly largura: number
  readonly altura: number
}

const paraDentro = (q: Quadro, p: RegionPoint): RegionPoint => {
  const r = girar(p, q.pivo, -q.giro)
  return { x: r.x - q.origem.x, y: r.y - q.origem.y }
}
const paraOMundo = (q: Quadro, p: RegionPoint): RegionPoint => girar({ x: p.x + q.origem.x, y: p.y + q.origem.y }, q.pivo, q.giro)

interface Caixa {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

const caixaDe = (pontos: readonly RegionPoint[]): Caixa => ({
  x1: Math.min(...pontos.map((p) => p.x)),
  y1: Math.min(...pontos.map((p) => p.y)),
  x2: Math.max(...pontos.map((p) => p.x)),
  y2: Math.max(...pontos.map((p) => p.y)),
})

/**
 * O quadro com a caixa (já no giro) e a rua em volta. `fase`: uma linha de parede em cada eixo; a grade das meias casas
 * passa por ela, e a casa que não cai na grade do mapa também é contada em casas inteiras.
 */
function quadroDaCaixa(caixa: Caixa, pivo: RegionPoint, giro: number, grid: number, fase: { readonly x: number; readonly y: number }): Quadro {
  const inicio = (linha: number, menor: number): number => linha - Math.ceil((linha - menor) / grid - 1e-6 + MARGEM) * grid
  const origem = { x: inicio(fase.x, caixa.x1), y: inicio(fase.y, caixa.y1) }
  return { pivo, giro, origem, largura: Math.ceil((caixa.x2 - origem.x) / grid + MARGEM), altura: Math.ceil((caixa.y2 - origem.y) / grid + MARGEM) }
}

/** As paredes do piso que tocam a caixa, no quadro. A porta secreta e a trancada são portas: o mestre sabe delas. */
function paredesNoQuadro(q: Quadro, walls: readonly Wall[], piso: number, grid: number): Wall[] {
  const saida: Wall[] = []
  for (const w of walls) {
    if (pisoDe(w) !== piso) continue
    const a = paraDentro(q, { x: w.x1, y: w.y1 })
    const b = paraDentro(q, { x: w.x2, y: w.y2 })
    if (Math.max(a.x, b.x) < 0 || Math.max(a.y, b.y) < 0 || Math.min(a.x, b.x) > q.largura * grid || Math.min(a.y, b.y) > q.altura * grid) continue
    saida.push({ ...w, x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...(w.door === null ? {} : { blocksMove: true, door: { ...w.door, secret: false } }) })
  }
  return saida
}

/** A borda de uma Sala como paredes da conta: ela cerca mesmo onde o dono não pôs parede. */
function bordaDaSala(q: Quadro, sala: Region): Wall[] {
  const pontos = sala.points.map((p) => paraDentro(q, p))
  return pontos.map((a, i) => {
    const b = pontos[(i + 1) % pontos.length]
    return { id: `borda:${sala.id}:${i}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: false, blocksMove: true, door: null, ...noPiso(pisoDe(sala)) }
  })
}

/** Os pedaços do espaço que não dão para a rua, cada um com as casinhas dele. `dono`: o pedaço de cada casinha; -1 = rua. */
interface Pedacos {
  readonly dono: Int32Array
  readonly casinhas: readonly (readonly number[])[]
}

function pedacosDe(e: EspacoDoPiso): Pedacos {
  const RUA = -1
  const SEM_DONO = -2
  const dono = new Int32Array(e.colunas * e.linhas).fill(SEM_DONO)
  const casinhas: number[][] = []
  const encher = (inicio: number, quem: number): number[] => {
    dono[inicio] = quem
    const fila = [inicio]
    for (let k = 0; k < fila.length; k += 1) {
      const i = fila[k]
      const c = i % e.colunas
      const vizinhas = [
        c === e.colunas - 1 || e.leste[i] === 1 ? -1 : i + 1,
        c === 0 || e.leste[i - 1] === 1 ? -1 : i - 1,
        i + e.colunas >= dono.length || e.sul[i] === 1 ? -1 : i + e.colunas,
        i < e.colunas || e.sul[i - e.colunas] === 1 ? -1 : i - e.colunas,
      ]
      for (const v of vizinhas) {
        if (v < 0 || dono[v] !== SEM_DONO) continue
        dono[v] = quem
        fila.push(v)
      }
    }
    return fila
  }
  for (let i = 0; i < dono.length; i += 1) {
    const c = i % e.colunas
    const naBeira = c === 0 || c === e.colunas - 1 || i < e.colunas || i >= dono.length - e.colunas
    if (naBeira && dono[i] === SEM_DONO) encher(i, RUA)
  }
  for (let i = 0; i < dono.length; i += 1) if (dono[i] === SEM_DONO) casinhas.push(encher(i, casinhas.length))
  return { dono, casinhas }
}

/** O pedaço tem onde pôr um móvel: chão que baste e uma casa inteira (a fresta entre a parede e a borda não tem). */
function ehComodo(e: EspacoDoPiso, casinhas: readonly number[]): boolean {
  if (casinhas.length < MENOR_COMODO * MEIAS_CASAS) return false
  const dele = new Set(casinhas)
  return casinhas.some((i) => dele.has(i + 1) && dele.has(i + e.colunas) && dele.has(i + e.colunas + 1))
}

/** A casinha do pedaço mais perto do meio dele. */
function casinhaDoMeio(e: EspacoDoPiso, casinhas: readonly number[]): number {
  const meios = casinhas.map((i) => meioDaCasinha(e, i))
  const cx = meios.reduce((s, p) => s + p.x, 0) / meios.length
  const cy = meios.reduce((s, p) => s + p.y, 0) / meios.length
  let melhor = 0
  meios.forEach((p, k) => {
    if (Math.hypot(p.x - cx, p.y - cy) < Math.hypot(meios[melhor].x - cx, meios[melhor].y - cy) - 1e-6) melhor = k
  })
  return casinhas[melhor]
}

const areaEmPx = (pontos: readonly RegionPoint[]): number => Math.abs(pontos.reduce((s, a, i) => {
  const b = pontos[(i + 1) % pontos.length]
  return s + a.x * b.y - b.x * a.y
}, 0)) / 2

/** Tudo o que a conta de uma casa precisa: o quadro, as paredes nele e a grade das meias casas. */
interface Obra {
  readonly quadro: Quadro
  readonly piso: number
  readonly grid: number
  /** As paredes e as bordas, sem as divisas de mentira. */
  readonly paredes: readonly Wall[]
  readonly vaos: readonly Wall[]
  readonly espaco: EspacoDoPiso
  readonly pedacos: Pedacos
}

const espacoDe = (q: Quadro, paredes: readonly Wall[], piso: number, grid: number): EspacoDoPiso => espacoDoPiso({ walls: [...paredes], grid, width: q.largura, height: q.altura }, piso)

function obraDe(quadro: Quadro, map: MapaDosComodos, piso: number, salas: readonly Region[]): Obra {
  const reais = paredesNoQuadro(quadro, map.walls, piso, map.grid)
  const bordas = salas.flatMap((s) => bordaDaSala(quadro, s))
  const vaos = vaosQueFecham(reais, bordas, map.grid)
  const paredes = [...reais, ...bordas]
  const espaco = espacoDe(quadro, [...paredes, ...vaos], piso, map.grid)
  return { quadro, piso, grid: map.grid, paredes, vaos, espaco, pedacos: pedacosDe(espaco) }
}

/** Os dois lados de cada porta e passagem, como pedaços. */
function ligacoes(obra: Obra): { readonly id: string; readonly lados: readonly [number, number] }[] {
  const { dono } = obra.pedacos
  const de = (casinha: number): number => (casinha < 0 ? -1 : dono[casinha])
  return obra.espaco.portas.map((p) => ({ id: p.id, lados: [de(p.lados[0]), de(p.lados[1])] }))
}

/** A obra em que as passagens sem porta de dentro da casa não separam: só as que dão para a rua ainda fecham. */
function semOsVaosDeDentro(obra: Obra, daCasa: ReadonlySet<number>): Obra {
  const deDentro = new Set(ligacoes(obra).filter((l) => ehVao(l.id) && l.lados.every((p) => daCasa.has(p))).map((l) => l.id))
  if (deDentro.size === 0) return obra
  const vaos = obra.vaos.filter((v) => !deDentro.has(v.id))
  const espaco = espacoDe(obra.quadro, [...obra.paredes, ...vaos], obra.piso, obra.grid)
  return { ...obra, vaos, espaco, pedacos: pedacosDe(espaco) }
}

/** Quantas passagens sem porta há entre dois pedaços da casa. */
const passagensDe = (obra: Obra, daCasa: ReadonlySet<number>): number =>
  ligacoes(obra).filter((l) => ehVao(l.id) && l.lados[0] !== l.lados[1] && l.lados.every((p) => daCasa.has(p))).length

/** As divisas sem parede nenhuma entre dois pedaços (a borda de uma Sala por onde se passa), uma por par. */
function divisasAbertas(obra: Obra): { readonly id: string; readonly lados: readonly [number, number] }[] {
  if (!obra.paredes.some((w) => w.id.startsWith('borda:'))) return []
  const semBorda = espacoDe(obra.quadro, obra.paredes.filter((w) => !w.id.startsWith('borda:')), obra.piso, obra.grid)
  const { dono } = obra.pedacos
  const { espaco: e } = obra
  const pares = new Map<string, readonly [number, number]>()
  const olhar = (i: number, j: number, com: Uint8Array, sem: Uint8Array): void => {
    if (com[i] === 0 || sem[i] === 1 || dono[i] === dono[j]) return
    const lados: readonly [number, number] = dono[i] < dono[j] ? [dono[i], dono[j]] : [dono[j], dono[i]]
    pares.set(lados.join('-'), lados)
  }
  for (let i = 0; i < dono.length; i += 1) {
    if (i % e.colunas < e.colunas - 1) olhar(i, i + 1, e.leste, semBorda.leste)
    if (i + e.colunas < dono.length) olhar(i, i + e.colunas, e.sul, semBorda.sul)
  }
  return [...pares.values()].map((lados) => ({ id: `aberto:${lados.join('-')}`, lados }))
}

/** Um pedaço da obra a virar cômodo; `sala` = ele é uma Sala inteira do mapa. */
interface Escolhido {
  readonly pedaco: number
  readonly sala?: Region
}

/** Os cômodos da obra, na ordem de leitura (de cima para baixo, da esquerda para a direita). */
function comodosDaObra(obra: Obra, escolhidos: readonly Escolhido[]): ComodoAchado[] {
  const { espaco: e, quadro, grid, piso, pedacos } = obra
  const topo = (k: Escolhido): readonly [number, number] => {
    const lista = pedacos.casinhas[k.pedaco]
    const linha = Math.min(...lista.map((i) => Math.floor(i / e.colunas)))
    return [linha, Math.min(...lista.filter((i) => Math.floor(i / e.colunas) === linha).map((i) => i % e.colunas))]
  }
  const naOrdem = escolhidos.map((k) => ({ k, topo: topo(k) })).sort((a, b) => a.topo[0] - b.topo[0] || a.topo[1] - b.topo[1]).map((x) => x.k)
  const meios = new Map(naOrdem.map((k) => [k.pedaco, paraOMundo(quadro, meioDaCasinha(e, casinhaDoMeio(e, pedacos.casinhas[k.pedaco])))]))
  const idDe = new Map(naOrdem.map((k) => {
    const meio = meios.get(k.pedaco) ?? { x: 0, y: 0 }
    return [k.pedaco, k.sala?.id ?? `comodo:${piso}:${Math.round(meio.x)},${Math.round(meio.y)}`]
  }))
  const passagens = [...ligacoes(obra), ...divisasAbertas(obra)].filter((l) => l.lados[0] !== l.lados[1])
  const retas = [...obra.paredes, ...obra.vaos]
  return naOrdem.slice(0, MAIS_COMODOS).flatMap((k) => {
    const contorno = contornoDoComodo(e, pedacos.casinhas[k.pedaco], retas, grid)
    const id = idDe.get(k.pedaco)
    const centro = meios.get(k.pedaco)
    if (contorno === null || id === undefined || centro === undefined) return []
    const minhas = passagens.filter((l) => l.lados.includes(k.pedaco)).map((l) => ({ id: l.id, outro: l.lados[0] === k.pedaco ? l.lados[1] : l.lados[0] }))
    const caixa = caixaDe(contorno.fora)
    const regiao: Region = k.sala ?? {
      id, points: contorno.fora.map((p) => paraOMundo(quadro, p)), tag: 'sala', fillColor: '#888888', fillPattern: 'solid', data: {},
      room: { shape: 'polygon', name: '' }, ...noPiso(piso),
    }
    return [{
      id,
      regiao,
      emprestada: k.sala === undefined,
      buracos: k.sala === undefined ? contorno.buracos.map((b) => b.map((p) => paraOMundo(quadro, p))) : [],
      centro,
      colunas: Math.floor((caixa.x2 - caixa.x1) / grid + 1e-6),
      linhas: Math.floor((caixa.y2 - caixa.y1) / grid + 1e-6),
      casas: Math.round((areaEmPx(contorno.fora) - contorno.buracos.reduce((s, b) => s + areaEmPx(b), 0)) / (grid * grid)),
      portas: minhas.map((l) => ({ id: l.id, daRua: !idDe.has(l.outro) })),
      vizinhos: [...new Set(minhas.flatMap((l) => idDe.get(l.outro) ?? []))],
    }]
  })
}

/** A casa feita com a ferramenta Sala: a borda dela e a das sub-salas cercam, e cada pedaço de dentro é um cômodo. */
function daSala(map: MapaDosComodos, salaId: string, vaoSepara: boolean): ComodosDoLugar {
  const salas = comodosDaCasa(map, salaId)
  const casa = salas[0]
  if (casa === undefined || casa.points.length < 3) return NADA
  const giro = giroDoQuadro(casa.points)
  const pivo = casa.points[0]
  const caixa = caixaDe(casa.points.map((p) => girar(p, pivo, -giro)))
  const inteira = obraDe(quadroDaCaixa(caixa, pivo, giro, map.grid, { x: caixa.x1, y: caixa.y1 }), map, pisoDe(casa), salas)

  /** De que Sala é cada pedaço: a mais de dentro das que contêm uma casinha dele. */
  const daQual = (obra: Obra, casinhas: readonly number[]): Region | undefined => {
    const p = paraOMundo(obra.quadro, meioDaCasinha(obra.espaco, casinhaDoMeio(obra.espaco, casinhas)))
    return salas.filter((s) => noPoligono(p, s.points, 0)).sort((a, b) => areaEmPx(a.points) - areaEmPx(b.points))[0]
  }
  const escolher = (obra: Obra): { readonly porSala: ReadonlyMap<Region, number[]>; readonly daCasa: ReadonlySet<number> } => {
    const porSala = new Map<Region, number[]>()
    const daCasa = new Set<number>()
    obra.pedacos.casinhas.forEach((casinhas, k) => {
      const sala = daQual(obra, casinhas)
      if (sala === undefined) return
      daCasa.add(k)
      // A casa que o programa dividiu tem a tela dela (`PlantaDaCasa`): os cômodos são os da planta.
      if (ehComodo(obra.espaco, casinhas) && !casaDividida(map, sala.id)) porSala.set(sala, [...(porSala.get(sala) ?? []), k])
    })
    return { porSala, daCasa }
  }
  const { daCasa } = escolher(inteira)
  const obra = vaoSepara ? inteira : semOsVaosDeDentro(inteira, daCasa)
  // A Sala de um pedaço só é ela mesma: nada emprestado.
  const escolhidos = [...escolher(obra).porSala].flatMap(([sala, lista]): Escolhido[] => (lista.length === 1 ? [{ pedaco: lista[0], sala }] : lista.map((pedaco) => ({ pedaco }))))
  return { comodos: comodosDaObra(obra, escolhidos), passagens: passagensDe(inteira, daCasa) }
}

/** Os pedaços da casa só de paredes: os clicados, os ligados a eles por porta ou passagem e o vizinho sem porta nenhuma. */
function pedacosDaCasa(obra: Obra, pontos: readonly RegionPoint[], emSala: (p: RegionPoint) => boolean): number[] {
  const { espaco: e, pedacos } = obra
  const serve = (k: number): boolean => {
    if (k < 0) return false
    const casinhas = pedacos.casinhas[k]
    return casinhas.length <= MAIOR_COMODO_CASAS * MEIAS_CASAS && !emSala(paraOMundo(obra.quadro, meioDaCasinha(e, casinhaDoMeio(e, casinhas))))
  }
  const clicados = [...new Set(pontos.map((p) => paraDentro(obra.quadro, p)).map((p) => casinhaDe(e, p.x, p.y)).map((i) => (i < 0 ? -1 : pedacos.dono[i])))].filter(serve)
  const portas = ligacoes(obra)
  const comPorta = new Set(portas.flatMap((l) => l.lados))
  const casa = new Set(clicados)
  const fila = [...clicados]
  let chao = 0
  for (let n = 0; n < fila.length; n += 1) {
    const k = fila[n]
    chao += pedacos.casinhas[k].length
    if (chao > MAIOR_CASA_CASAS * MEIAS_CASAS) return clicados
    const porPorta = portas.filter((l) => l.lados.includes(k)).map((l) => (l.lados[0] === k ? l.lados[1] : l.lados[0]))
    // De parede-meia e sem porta nenhuma: o dono ainda não abriu a porta. O que tem porta própria é a casa do vizinho.
    const colados = pedacos.casinhas[k].flatMap((i) => [i + 1, i - 1, i + e.colunas, i - e.colunas]).map((i) => pedacos.dono[i]).filter((o) => o !== k && !comPorta.has(o))
    for (const outro of [...porPorta, ...colados]) {
      if (casa.has(outro) || !serve(outro)) continue
      casa.add(outro)
      fila.push(outro)
    }
  }
  return fila
}

/** O giro que endireita a casa (a direção com mais parede) e uma linha de parede em cada eixo, já no giro. */
function giroEFase(paredes: readonly Wall[], pivo: RegionPoint): { readonly giro: number; readonly x: number; readonly y: number } {
  const comprimento = (w: Wall): number => Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
  const angulo = (w: Wall): number => ((((Math.atan2(w.y2 - w.y1, w.x2 - w.x1) * 180) / Math.PI + 45) % 90) + 90) % 90 - 45
  const soma = new Map<number, { total: number; maior: Wall }>()
  for (const w of paredes) {
    const chave = Math.round(angulo(w) / PASSO_DO_ANGULO)
    const antes = soma.get(chave)
    soma.set(chave, { total: (antes?.total ?? 0) + comprimento(w), maior: antes !== undefined && comprimento(antes.maior) >= comprimento(w) ? antes.maior : w })
  }
  const melhor = [...soma.values()].sort((a, b) => b.total - a.total)[0]
  const bruto = melhor === undefined ? 0 : angulo(melhor.maior)
  const giro = Math.abs(bruto) < 0.01 ? 0 : bruto
  /** A linha da maior parede em pé (ou deitada) no giro. */
  const linha = (emPe: boolean): number => {
    let maior = -1
    let onde = 0
    for (const w of paredes) {
      const a = girar({ x: w.x1, y: w.y1 }, pivo, -giro)
      const b = girar({ x: w.x2, y: w.y2 }, pivo, -giro)
      const [fixo, corre] = emPe ? [Math.abs(a.x - b.x), Math.abs(a.y - b.y)] : [Math.abs(a.y - b.y), Math.abs(a.x - b.x)]
      if (fixo > corre * 0.01 || corre <= maior) continue
      maior = corre
      onde = emPe ? (a.x + b.x) / 2 : (a.y + b.y) / 2
    }
    return onde
  }
  return { giro, x: linha(true), y: linha(false) }
}

/** A casa feita só de paredes: uma volta no quadro do mapa para saber qual é, outra no quadro dela para medir. */
function dasParedes(map: MapaDosComodos, piso: number, pontos: readonly RegionPoint[], vaoSepara: boolean): ComodosDoLugar {
  if (pontos.length === 0) return NADA
  const salas = map.regions.filter((r) => r.room !== undefined && pisoDe(r) === piso)
  const emSala = (p: RegionPoint): boolean => findContainingRoom(salas, [p]) !== null
  const pivo = pontos[0]
  const perto = caixaDe(pontos)
  const alcance = ALCANCE * map.grid
  const busca = obraDe(quadroDaCaixa({ x1: perto.x1 - alcance, y1: perto.y1 - alcance, x2: perto.x2 + alcance, y2: perto.y2 + alcance }, pivo, 0, map.grid, { x: 0, y: 0 }), map, piso, [])
  const achados = new Set(pedacosDaCasa(busca, pontos, emSala))
  if (achados.size === 0) return NADA

  const cercam = busca.paredes.filter((w) => {
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (comprimento === 0) return false
    const [nx, ny] = [(-(w.y2 - w.y1) / comprimento) * AO_LADO * map.grid, ((w.x2 - w.x1) / comprimento) * AO_LADO * map.grid]
    return [1, -1].some((s) => {
      const i = casinhaDe(busca.espaco, (w.x1 + w.x2) / 2 + nx * s, (w.y1 + w.y2) / 2 + ny * s)
      return i >= 0 && achados.has(busca.pedacos.dono[i])
    })
  }).map((w) => {
    const a = paraOMundo(busca.quadro, { x: w.x1, y: w.y1 })
    const b = paraOMundo(busca.quadro, { x: w.x2, y: w.y2 })
    return { ...w, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  })
  const { giro, x, y } = giroEFase(cercam, pivo)
  const chao = [...achados].flatMap((k) => busca.pedacos.casinhas[k]).map((i) => girar(paraOMundo(busca.quadro, meioDaCasinha(busca.espaco, i)), pivo, -giro))
  const inteira = obraDe(quadroDaCaixa(caixaDaLista(chao), pivo, giro, map.grid, { x, y }), map, piso, [])
  const daCasa = new Set(pedacosDaCasa(inteira, pontos, emSala))
  const obra = vaoSepara ? inteira : semOsVaosDeDentro(inteira, daCasa)
  const escolhidos = (obra === inteira ? [...daCasa] : pedacosDaCasa(obra, pontos, emSala)).filter((k) => ehComodo(obra.espaco, obra.pedacos.casinhas[k])).map((pedaco) => ({ pedaco }))
  return { comodos: comodosDaObra(obra, escolhidos), passagens: passagensDe(inteira, daCasa) }
}

/** A caixa de uma lista comprida de pontos: o `Math.min(...)` de `caixaDe` estoura a pilha com muitos milhares. */
function caixaDaLista(pontos: readonly RegionPoint[]): Caixa {
  let [x1, y1, x2, y2] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY]
  for (const p of pontos) {
    x1 = Math.min(x1, p.x)
    y1 = Math.min(y1, p.y)
    x2 = Math.max(x2, p.x)
    y2 = Math.max(y2, p.y)
  }
  return { x1, y1, x2, y2 }
}

/** Os cômodos que a casa já tem, na ordem de leitura. Lugar que não fecha, ou que não é casa: lista vazia. */
export function comodosDoLugar(map: MapaDosComodos, lugar: LugarDosComodos, opcoes: OpcoesDosComodos = {}): ComodosDoLugar {
  if (!(map.grid > 0)) return NADA
  const vaoSepara = opcoes.vaoSepara !== false
  return lugar.tipo === 'sala' ? daSala(map, lugar.salaId, vaoSepara) : dasParedes(map, lugar.piso, lugar.pontos, vaoSepara)
}
