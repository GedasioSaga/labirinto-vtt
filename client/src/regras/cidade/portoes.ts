/**
 * OS PORTÕES DA MURALHA (P32). A muralha é da cidade, mas o portão é uma parede com porta de verdade: abre, fecha, tranca e
 * avisa como qualquer outra. Aqui o vão de agora acha a porta que já estava nele, para o estado dela não se perder quando a
 * rua anda ou o muro muda. A porta que o mestre apagou não renasce: ali a passagem fica livre. Puro.
 */
import type { MapData, Wall } from '../../types/map'
import type { CasaVista, MuralhaDoMapa, PecaDoMuro, PortaoDaMuralha } from '../../types/mapa/cidade'
import { comprimento, numeroDoTexto } from './contas'
import { funduraDaCena } from './mar/aguasDeDentro'
import { PORTAO } from './modelos'
import { mesmasPecas, partesDaMuralha, pecasDaMuralha, quedaDaMuralha } from './muralha'
import { comOsTrechosMolhados } from './muroQueParaNaAgua'
import type { CenaDaCidade, ParedeDoPortao } from './terreno'

/** Até onde um portão pode ter andado e ainda ser o mesmo, em casas. */
const ANDOU_ATE = 3

/** O que muda nas paredes do mapa por causa dos portões. */
export interface PortasDoGesto {
  readonly novas: readonly Wall[]
  /** Só o id e as pontas: o estado da porta é o de agora, no mapa. */
  readonly mudam: readonly ParedeDoPortao[]
  readonly saem: readonly string[]
}

const umDecimo = (v: number): number => Math.round(v * 10) / 10

function pontasDoPortao([, x, y, giro, vao]: PecaDoMuro, grade: number): Omit<ParedeDoPortao, 'id'> {
  const [dx, dy] = [(Math.cos(giro) * vao) / 2, (Math.sin(giro) * vao) / 2]
  return { x1: umDecimo((x - dx) * grade), y1: umDecimo((y - dy) * grade), x2: umDecimo((x + dx) * grade), y2: umDecimo((y + dy) * grade) }
}

const mesmasPontas = (a: Omit<ParedeDoPortao, 'id'>, b: Omit<ParedeDoPortao, 'id'>): boolean => a.x1 === b.x1 && a.y1 === b.y1 && a.x2 === b.x2 && a.y2 === b.y2

/** O vão de cada portão anotado, do par mais perto para o mais longe. */
function casar(vaos: readonly PecaDoMuro[], antigos: readonly PortaoDaMuralha[]): ReadonlyMap<PecaDoMuro, PortaoDaMuralha> {
  const pares = vaos.flatMap((vao) => antigos.map((antigo) => ({ vao, antigo, d: comprimento(vao[1] - antigo[1], vao[2] - antigo[2]) })))
    .filter(({ vao, d }) => d <= Math.max(ANDOU_ATE, vao[4] / 2 + 1))
    .sort((a, b) => a.d - b.d)
  const casados = new Map<PecaDoMuro, PortaoDaMuralha>()
  const usados = new Set<PortaoDaMuralha>()
  for (const { vao, antigo } of pares) {
    if (casados.has(vao) || usados.has(antigo)) continue
    casados.set(vao, antigo)
    usados.add(antigo)
  }
  return casados
}

/** O id sai do lugar: o próximo número livre contaria à mesa quantas casas a cidade já teve. */
function idDoPortao([, x, y]: PecaDoMuro, ocupados: ReadonlySet<string>): string {
  for (let vez = 0; ; vez += 1) {
    const id = `portao-${numeroDoTexto(`${x}|${y}|${vez}`).toString(36)}`
    if (!ocupados.has(id)) return id
  }
}

/** O portão nasce aberto. */
const portaNova = (id: string, vao: PecaDoMuro, grade: number): Wall => ({ id, ...pontasDoPortao(vao, grade), blocksLight: true, blocksMove: true, door: { open: true, locked: false, kind: 'gate' } })
/** A porta deste portão, para pôr de volta a que o mestre tirou. `null` = a passagem não é mais desta muralha. */
export function paredeDoPortao({ pecas, portoes }: MuralhaDoMapa, id: string, grade: number): Wall | null {
  const portao = portoes.find((p) => p[0] === id)
  const vao = portao === undefined ? undefined : pecas.find(([tipo, x, y]) => tipo === PORTAO && x === portao[1] && y === portao[2])
  return vao === undefined ? null : portaNova(id, vao, grade)
}

/** As peças e os portões de todas as muralhas, pelas ruas de agora. Nada mudou: a própria cena, e `portas` ausente. */
export function comAsMuralhas(cena: CenaDaCidade): { readonly cena: CenaDaCidade; readonly portas?: PortasDoGesto } {
  const vivas = new Map((cena.portas ?? []).map((p) => [p.id, p]))
  const { muralhas = [] } = cena
  if (muralhas.length === 0 && vivas.size === 0) return { cena }
  const ocupados = new Set([...vivas.keys(), ...muralhas.flatMap((m) => m.portoes.map(([id]) => id))])
  const ficam = new Set<string>()
  const novas: Wall[] = []
  const mudam: ParedeDoPortao[] = []
  const agua = muralhas.some((m) => m.naAgua !== undefined) ? funduraDaCena(cena) : null
  const prontas = muralhas.map((como): MuralhaDoMapa => {
    const m = comOsTrechosMolhados(como, agua)
    const partes = partesDaMuralha(m, cena.ruas)
    const pecas = mesmasPecas(m.pecas, pecasDaMuralha(partes, m.largura, quedaDaMuralha(m)))
    const vaos = pecas.filter(([tipo]) => tipo === PORTAO)
    const casados = casar(vaos, m.portoes)
    const portoes = vaos.map((vao, i): PortaoDaMuralha => {
      const antigo = casados.get(vao)
      const { s, vao: abertura } = partes.vaos[i]
      const pontas = pontasDoPortao(vao, cena.grade)
      if (antigo === undefined) {
        const id = idDoPortao(vao, ocupados)
        ocupados.add(id)
        novas.push(portaNova(id, vao, cena.grade))
        return [id, vao[1], vao[2], s, abertura]
      }
      const [id] = antigo
      ficam.add(id)
      const viva = vivas.get(id)
      if (viva !== undefined && !mesmasPontas(viva, pontas)) mudam.push({ id, ...pontas })
      const novo: PortaoDaMuralha = [id, vao[1], vao[2], s, abertura]
      return novo.every((v, k) => v === antigo[k]) ? antigo : novo
    })
    const mesmos = portoes.length === m.portoes.length && portoes.every((p, i) => p === m.portoes[i])
    return pecas === m.pecas && mesmos ? m : { ...m, pecas, portoes: mesmos ? m.portoes : portoes }
  })
  const saem = [...vivas.keys()].filter((id) => !ficam.has(id))
  const iguais = prontas.every((m, i) => m === muralhas[i])
  const portas = novas.length + mudam.length + saem.length === 0 ? {} : { portas: { novas, mudam, saem } }
  return { cena: iguais ? cena : { ...cena, muralhas: prontas }, ...portas }
}

/** Um portão como se vê: a passagem na pedra e a porta que está nela. */
export interface PortaoDePe {
  readonly parede: Wall
  /** O meio, em casas da grade da cidade. */
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly vao: number
  readonly largura: number
}

type MapaComPortoes = Pick<MapData, 'walls' | 'grid'> & Partial<Pick<MapData, 'cidade' | 'casasVistas' | 'gradeDasCasas'>>
const NENHUM_PORTAO: ReadonlyMap<string, PortaoDePe> = new Map()
const dePe = new WeakMap<readonly Wall[], { readonly fonte: readonly MuralhaDoMapa[] | readonly CasaVista[]; readonly portoes: ReadonlyMap<string, PortaoDePe> }>()
/** O meio da porta está no da passagem, em casas: as pontas dela são guardadas com um décimo de px. */
const NO_MEIO = 0.1

/** As portas que estão numa passagem de muralha, pelo id delas: no mapa do mestre e no que a jogadora conhece. */
export function portoesDePe({ walls, grid, cidade, casasVistas, gradeDasCasas }: MapaComPortoes): ReadonlyMap<string, PortaoDePe> {
  const fonte = cidade?.muralhas ?? casasVistas
  if (fonte === undefined) return NENHUM_PORTAO
  const antes = dePe.get(walls)
  if (antes !== undefined && antes.fonte === fonte) return antes.portoes
  const passagens = cidade?.muralhas?.flatMap((m) => m.pecas.filter(([tipo]) => tipo === PORTAO)) ?? (casasVistas ?? []).flatMap(({ c: [x, y, giro], m }): PecaDoMuro[] => (m?.[0] === PORTAO ? [[PORTAO, x, y, giro, m[1], m[2]]] : []))
  const grade = cidade?.grade ?? gradeDasCasas ?? grid
  const portoes = passagens.length === 0 ? NENHUM_PORTAO : new Map(walls.flatMap((parede): [string, PortaoDePe][] => {
    if (parede.door === null) return []
    const [mx, my] = [(parede.x1 + parede.x2) / 2 / grade, (parede.y1 + parede.y2) / 2 / grade]
    const passagem = passagens.find(([, x, y]) => comprimento(x - mx, y - my) <= NO_MEIO)
    if (passagem === undefined) return []
    const [, x, y, giro, vao, largura] = passagem
    return [[parede.id, { parede, x, y, giro, vao, largura }]]
  }))
  dePe.set(walls, { fonte, portoes })
  return portoes
}

/** As paredes sem os portões da muralha: quem os mostra é a passarela (`pixi/cidade/portoesNoPalco.ts`). Sem nenhum, a própria lista. */
export function semOsPortoesDePe(walls: Wall[], map: MapaComPortoes): Wall[] {
  const portoes = portoesDePe(map)
  return portoes.size === 0 ? walls : walls.filter((w) => !portoes.has(w.id))
}

/** Esta parede é o portão de uma muralha? */
export const ehPortaoDaMuralha = (map: Pick<MapData, 'cidade'>, id: string): boolean => (map.cidade?.muralhas ?? []).some((m) => m.portoes.some(([parede]) => parede === id))

/** As paredes do mapa com os portões do gesto. O estado da porta que só andou é o de agora. */
export function comAsPortas(walls: Wall[], portas: PortasDoGesto | undefined): Wall[] {
  if (portas === undefined) return walls
  const saem = new Set(portas.saem)
  const pontas = new Map(portas.mudam.map((p) => [p.id, p]))
  return [...walls.filter((w) => !saem.has(w.id)).map((w) => (pontas.has(w.id) ? { ...w, ...pontas.get(w.id) } : w)), ...portas.novas]
}
