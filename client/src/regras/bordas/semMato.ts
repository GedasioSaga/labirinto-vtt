/**
 * O MATO TIRADO À MÃO (01/01/2027): os lugares em que o mestre passou a borracha, na beira que ele quis limpa. O mato continua a nascer pela conta
 * de sempre (`pecas.ts`), e só a peça que cai num lugar destes não aparece: devolvido, ele volta igual ao que era. Meia casa de lado cada um. Puro.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { BlocoDeBordas, CasaSemMato } from '../../types/mapa/bordas'
import { CASAS_DO_BLOCO, gravarBloco, lerBloco } from './bloco'

/** Lado de cada lugar, em casas. */
export const LADO_DO_TIRADO = 0.5
/** Um mapa de 1.000 com a beira inteira de um rio limpa cabe aqui. */
export const TETO_DO_TIRADO = 40_000
/** O centro da peça passa até isto do bloco dela, em casas (`bloco.ts`). */
const FORA_DO_BLOCO = 1

export type PasseDoMato = 'tirar' | 'devolver'
type Lugar = readonly [x: number, y: number]

const chaveDe = (x: number, y: number): string => `${x},${y}`

export function centroDoTirado({ x, y }: CasaSemMato, grid: number): RegionPoint {
  const lado = LADO_DO_TIRADO * grid
  return { x: (x + 0.5) * lado, y: (y + 0.5) * lado }
}

/** Os lugares que o pincel toca indo de `de` a `ate`. `raio` em casas. */
export function lugaresDoPasse(de: RegionPoint, ate: RegionPoint, raio: number, grid: number): readonly Lugar[] {
  const lado = LADO_DO_TIRADO * grid
  const passos = Math.max(1, Math.ceil(Math.hypot(ate.x - de.x, ate.y - de.y) / lado))
  const alcance = raio * grid
  const achados = new Map<string, Lugar>()
  for (let i = 0; i <= passos; i += 1) {
    const [cx, cy] = [de.x + ((ate.x - de.x) * i) / passos, de.y + ((ate.y - de.y) * i) / passos]
    for (let y = Math.floor((cy - alcance) / lado); y <= Math.floor((cy + alcance) / lado); y += 1) {
      for (let x = Math.floor((cx - alcance) / lado); x <= Math.floor((cx + alcance) / lado); x += 1) {
        if (Math.hypot((x + 0.5) * lado - cx, (y + 0.5) * lado - cy) <= alcance) achados.set(chaveDe(x, y), [x, y])
      }
    }
  }
  return [...achados.values()]
}

/** O mapa depois do passe. Nada mudou: o MESMO mapa. O último devolvido tira o campo. */
export function comOPasseDoMato(map: MapData, lugares: readonly Lugar[], passe: PasseDoMato, piso: number): MapData {
  const antes = map.semMato ?? []
  const doPiso = (c: CasaSemMato): boolean => (c.piso ?? 0) === piso
  const ja = new Set(antes.filter(doPiso).map(({ x, y }) => chaveDe(x, y)))
  if (passe === 'tirar') {
    const novos = lugares.filter(([x, y]) => x >= 0 && y >= 0 && x * LADO_DO_TIRADO < map.width && y * LADO_DO_TIRADO < map.height && !ja.has(chaveDe(x, y)))
    if (novos.length === 0 || antes.length + novos.length > TETO_DO_TIRADO) return map
    return { ...map, semMato: [...antes, ...novos.map(([x, y]): CasaSemMato => (piso === 0 ? { x, y } : { x, y, piso }))] }
  }
  const voltam = new Set(lugares.map(([x, y]) => chaveDe(x, y)).filter((qual) => ja.has(qual)))
  if (voltam.size === 0) return map
  const ficam = antes.filter((c) => !doPiso(c) || !voltam.has(chaveDe(c.x, c.y)))
  const { semMato: _antes, ...resto } = map
  return ficam.length === 0 ? resto : { ...resto, semMato: ficam }
}

const conjuntos = new WeakMap<readonly CasaSemMato[], ReadonlySet<string>>()
function conjuntoDe(lista: readonly CasaSemMato[]): ReadonlySet<string> {
  const conjunto = conjuntos.get(lista) ?? new Set(lista.map(({ x, y }) => chaveDe(x, y)))
  conjuntos.set(lista, conjunto)
  return conjunto
}

/** Neste ponto o mato foi tirado? `lista` = a do piso. */
export function foiTirado(lista: readonly CasaSemMato[] | undefined, grid: number): (p: RegionPoint) => boolean {
  if (lista === undefined || lista.length === 0) return () => false
  const [conjunto, lado] = [conjuntoDe(lista), LADO_DO_TIRADO * grid]
  return ({ x, y }) => conjunto.has(chaveDe(Math.floor(x / lado), Math.floor(y / lado)))
}

/** O bloco sem as peças tiradas, guardado enquanto saem as mesmas: no arrasto da borracha só o bloco tocado se refaz. */
const cortados = new WeakMap<BlocoDeBordas, { readonly quais: string; readonly bloco: BlocoDeBordas }>()

/** Os blocos do piso sem o que o mestre tirou. Nada tirado: a mesma lista. */
export function semOsTirados(blocos: readonly BlocoDeBordas[], lista: readonly CasaSemMato[] | undefined, grid: number): readonly BlocoDeBordas[] {
  if (lista === undefined || lista.length === 0 || blocos.length === 0) return blocos
  const tirado = foiTirado(lista, grid)
  const tocados = new Set<string>()
  for (const { x, y } of lista) {
    const [cx, cy] = [x * LADO_DO_TIRADO, y * LADO_DO_TIRADO]
    for (const dx of [-FORA_DO_BLOCO, 0, FORA_DO_BLOCO]) for (const dy of [-FORA_DO_BLOCO, 0, FORA_DO_BLOCO]) tocados.add(chaveDe(Math.floor((cx + dx) / CASAS_DO_BLOCO), Math.floor((cy + dy) / CASAS_DO_BLOCO)))
  }
  return blocos.flatMap((bloco) => {
    if (!tocados.has(bloco.id)) return [bloco]
    const pecas = lerBloco(bloco, grid)
    const ficam = pecas.filter((p) => !tirado(p))
    if (ficam.length === pecas.length) return [bloco]
    if (ficam.length === 0) return []
    const quais = `${grid}|${pecas.map((p) => (tirado(p) ? 1 : 0)).join('')}`
    const pronto = cortados.get(bloco)
    if (pronto?.quais === quais) return [pronto.bloco]
    const [coluna, linha] = bloco.id.split(',').map(Number)
    const novo = gravarBloco(coluna, linha, ficam, grid)
    cortados.set(bloco, { quais, bloco: novo })
    return [novo]
  })
}
