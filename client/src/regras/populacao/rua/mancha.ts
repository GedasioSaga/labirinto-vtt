import type { MapData } from '../../../types/map'
import { QUANTIDADE_DO_NIVEL, SENTA_LIGADO } from '../../../types/mapa/genteDeFundo'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'
import type { AreaDeGente } from '../../../types/mapa/vida'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { bytesDe, type Casa, gravarBits, lerBits, porBit, temBit } from '../../gas'
import { espacoDaCasa, espacosDoPiso } from './espacos'

/*
 * A RUA PINTADA, os bits e a pincelada (Cidade viva, B5). Uma rua é o que o mestre pintou ligado: a pincelada junta as casas às
 * ruas da zona que ela TOCA (tocou em duas, viram uma) e as tira das outras; longe de todas, nasce outra rua, com linha e nome
 * próprios. A borracha que corta a rua ao meio faz duas. Uma pincelada só, cortada por um lago, segue uma rua, e segue uma quando a
 * borracha só tira um canto dela. Os bits de cada mancha são lidos uma vez e guardados com ela: o passo da gente pergunta por ponto,
 * centenas de vezes por tique. Pura.
 */

/** O pedaço cortado com menos casas que isto não vira outra rua: fica com a principal. */
const MENOR_RUA_CORTADA = 4

const lidas = new WeakMap<ManchaDeGente, Uint8Array>()

/** Os bits da mancha. Não mude o que volta (é do cache). */
export function bitsDaMancha(m: ManchaDeGente): Uint8Array {
  const antes = lidas.get(m)
  if (antes !== undefined) return antes
  const bits = lerBits(m.bits, m.colunas * m.linhas)
  lidas.set(m, bits)
  return bits
}

/** As casas pintadas, em coluna e linha do mapa. */
export function casasDaMancha(m: ManchaDeGente): Casa[] {
  const bits = bitsDaMancha(m)
  const casas: Casa[] = []
  for (let i = 0; i < m.colunas * m.linhas; i += 1) if (temBit(bits, i)) casas.push([m.coluna + (i % m.colunas), m.linha + Math.floor(i / m.colunas)])
  return casas
}

/** As casas pintadas na grade de `grid` px. A grade do mapa mudou depois da pintura: valem as de agora cujo meio cai numa pintada. */
export function casasNaGrade(m: ManchaDeGente, grid: number): Casa[] {
  if (m.casa === grid) return casasDaMancha(m)
  const bits = bitsDaMancha(m)
  const casas: Casa[] = []
  for (let l = Math.floor((m.linha * m.casa) / grid); l < Math.ceil(((m.linha + m.linhas) * m.casa) / grid); l += 1) {
    for (let c = Math.floor((m.coluna * m.casa) / grid); c < Math.ceil(((m.coluna + m.colunas) * m.casa) / grid); c += 1) {
      const [i, j] = [Math.floor(((c + 0.5) * grid) / m.casa) - m.coluna, Math.floor(((l + 0.5) * grid) / m.casa) - m.linha]
      if (i >= 0 && j >= 0 && i < m.colunas && j < m.linhas && temBit(bits, j * m.colunas + i)) casas.push([c, l])
    }
  }
  return casas
}

/** A casa, em coluna e linha do mapa na grade da mancha, está pintada. */
function temCasa(m: ManchaDeGente, coluna: number, linha: number): boolean {
  const [c, l] = [coluna - m.coluna, linha - m.linha]
  return c >= 0 && l >= 0 && c < m.colunas && l < m.linhas && temBit(bitsDaMancha(m), l * m.colunas + c)
}

/** O ponto (px de mundo) cai numa casa pintada. Só a pintura: a casa que deixou de ser rua por baixo dela também conta. */
export function pontoNaPintura(m: ManchaDeGente, { x, y }: { x: number; y: number }): boolean {
  return temCasa(m, Math.floor(x / m.casa), Math.floor(y / m.casa))
}

/** As oito casas em volta. */
const VIZINHAS: readonly Casa[] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]

/** Alguma destas casas está na mancha ou encosta nela, nem que seja pela quina. */
function encosta(m: ManchaDeGente, casas: readonly Casa[]): boolean {
  return casas.some(([c, l]) => temCasa(m, c, l) || VIZINHAS.some(([dc, dl]) => temCasa(m, c + dc, l + dl)))
}

/** Os pedaços ligados da mancha (pelas oito vizinhas), do maior para o menor. */
function pedacosDa(m: ManchaDeGente): Casa[][] {
  const vistas = new Uint8Array(m.colunas * m.linhas)
  const pedacos: Casa[][] = []
  const entrar = (pedaco: Casa[], c: number, l: number): void => {
    const i = (l - m.linha) * m.colunas + (c - m.coluna)
    if (!temCasa(m, c, l) || vistas[i] === 1) return
    vistas[i] = 1
    pedaco.push([c, l])
  }
  for (const [c, l] of casasDaMancha(m)) {
    const pedaco: Casa[] = []
    entrar(pedaco, c, l)
    // A lista cresce enquanto é lida: é a fila da busca.
    for (const [pc, pl] of pedaco) for (const [dc, dl] of VIZINHAS) entrar(pedaco, pc + dc, pl + dl)
    if (pedaco.length > 0) pedacos.push(pedaco)
  }
  return pedacos.sort((a, b) => b.length - a.length)
}

/** A mancha destas casas, com a caixa justa; `null` = nenhuma casa. */
export function manchaDasCasas(casas: readonly Casa[], modelo: Pick<ManchaDeGente, 'casa' | 'piso' | 'cercada'>): ManchaDeGente | null {
  let [c0, l0, c1, l1] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY]
  for (const [c, l] of casas) {
    c0 = Math.min(c0, c)
    l0 = Math.min(l0, l)
    c1 = Math.max(c1, c)
    l1 = Math.max(l1, l)
  }
  if (c1 < c0) return null
  const [colunas, linhas] = [c1 - c0 + 1, l1 - l0 + 1]
  const bits = new Uint8Array(bytesDe(colunas * linhas))
  for (const [c, l] of casas) porBit(bits, (l - l0) * colunas + (c - c0), true)
  return {
    casa: modelo.casa, coluna: c0, linha: l0, colunas, linhas, bits: gravarBits(bits),
    ...(modelo.piso === undefined || modelo.piso === 0 ? {} : { piso: modelo.piso }),
    ...(modelo.cercada === true ? { cercada: true as const } : {}),
  }
}

/** Uma chave por casa, para a pincelada não repetir nem procurar em lista. */
export function chaveDaCasa(coluna: number, linha: number): string {
  return `${coluna},${linha}`
}

/** A área é uma rua pintada. */
export function ehRua(area: AreaDeGente): area is AreaDeGente & { mancha: ManchaDeGente } {
  return area.mancha !== undefined
}

/** A mancha sem as casas cobertas por `tirar` (chaves na grade de `grid` px). Nada saiu: a MESMA mancha. */
export function semCasas(m: ManchaDeGente, tirar: ReadonlySet<string>, grid: number): ManchaDeGente | null {
  const antes = casasDaMancha(m)
  // A casa pintada com outra grade sai quando o meio dela cai numa casa apagada.
  const ficam = antes.filter(([c, l]) => !tirar.has(chaveDaCasa(Math.floor(((c + 0.5) * m.casa) / grid), Math.floor(((l + 0.5) * m.casa) / grid))))
  return ficam.length === antes.length ? m : manchaDasCasas(ficam, m)
}

/**
 * A mancha `m`, que era `antes` da borracha, cortada em ruas: a principal na frente. Só vira outra rua o pedaço que a borracha separou: o que
 * já nasceu solto (o traço cortado por um lago) e os pedacinhos seguem com a principal. A cercada é um lugar só e não se parte.
 */
function ruasDaMancha(antes: ManchaDeGente, m: ManchaDeGente): ManchaDeGente[] {
  if (m.cercada === true) return [m]
  const pedacos = pedacosDa(m)
  if (pedacos.length < 2) return [m]
  const eraDo = new Map(pedacosDa(antes).flatMap((p, i) => p.map(([c, l]) => [chaveDaCasa(c, l), i] as const)))
  const comMaior = new Set<number | undefined>()
  const principal: Casa[] = []
  const cortados: Casa[][] = []
  // Do maior para o menor: o primeiro de cada pedaço de antes é o que segue com a rua.
  for (const p of pedacos) {
    const [coluna, linha] = p[0] ?? [0, 0]
    const era = eraDo.get(chaveDaCasa(coluna, linha))
    if (comMaior.has(era) && p.length >= MENOR_RUA_CORTADA) cortados.push(p)
    else principal.push(...p)
    comMaior.add(era)
  }
  return cortados.length === 0 ? [m] : [principal, ...cortados].flatMap((p) => manchaDasCasas(p, m) ?? [])
}

/** Um id de rua que não está nos `usados` (e passa a estar). A rua é a "sala" dela mesma (`area.sala === area.id`). */
function idDeRua(usados: Set<string>): string {
  let n = 1
  while (usados.has(`rua-${n}`)) n += 1
  usados.add(`rua-${n}`)
  return `rua-${n}`
}

/** Os ids que o mapa já usa, em área e em sala. */
const idsUsados = (map: MapData): Set<string> => new Set([...(map.gente ?? []).flatMap((a) => [a.id, a.sala]), ...map.regions.map((r) => r.id)])

/**
 * As áreas sem estas casas no piso (a rua sem casa nenhuma some), menos as de `menos`. A rua cortada em pedaços vira uma rua por
 * pedaço: a maior segue com o id e o nome, e as outras entram no fim, com o que ela tinha menos o nome. Nada saiu: a MESMA lista.
 */
function areasSemCasas(map: MapData, casas: readonly Casa[], piso: number, usados: Set<string>, menos: ReadonlySet<string> = new Set()): readonly AreaDeGente[] {
  const gente = map.gente ?? []
  const tirar = new Set(casas.map(([c, l]) => chaveDaCasa(c, l)))
  const cortadas: AreaDeGente[] = []
  let mudou = false
  const ficam = gente.flatMap((a) => {
    if (!ehRua(a) || menos.has(a.id) || pisoDe(a.mancha) !== piso) return [a]
    const mancha = semCasas(a.mancha, tirar, map.grid)
    if (mancha === a.mancha) return [a]
    mudou = true
    if (mancha === null) return []
    const [principal = mancha, ...outras] = ruasDaMancha(a.mancha, mancha)
    const { nome: _daMaior, ...semNome } = a
    for (const outra of outras) {
      const id = idDeRua(usados)
      cortadas.push({ ...semNome, id, sala: id, mancha: outra })
    }
    return [{ ...a, mancha: principal }]
  })
  return mudou ? [...ficam, ...cortadas] : gente
}

function comGente(map: MapData, gente: readonly AreaDeGente[]): MapData {
  if (gente === map.gente) return map
  if (gente.length > 0) return { ...map, gente: [...gente] }
  const { gente: _sai, ...semCampo } = map
  return semCampo
}

export interface PinceladaDaRua {
  readonly casas: readonly Casa[]
  readonly piso: number
}

type Rua = AreaDeGente & { mancha: ManchaDeGente }

/** Das ruas que viram uma, a que fica: a maior das que têm nome; sem nenhuma com nome, a maior. */
function ruaQueFica(ruas: readonly Rua[]): Rua | undefined {
  const comNome = ruas.filter((a) => a.nome !== undefined)
  const tamanho = (a: Rua): number => casasDaMancha(a.mancha).length
  return [...(comNome.length > 0 ? comNome : ruas)].sort((a, b) => tamanho(b) - tamanho(a))[0]
}

/**
 * O mapa com as casas na rua da zona. Junta às ruas da mesma zona, piso e grade em que a pincelada toca (tocou em duas, viram
 * uma); a cercada só junta à que já tem casa no mesmo lugar fechado (dois pátios são duas ruas). A rua nova nasce com a quantidade
 * Média (vale se a zona não tiver lotação) e o Senta ligado, como a sala pintada (`comZonaNasSalas`). Nada mudou: o MESMO mapa.
 */
export function comRuaPintada(map: MapData, zonaId: string, { casas, piso }: PinceladaDaRua, cercada: boolean): MapData {
  const [primeira] = casas
  if (primeira === undefined) return map
  const espacos = espacosDoPiso(map, piso)
  const lugar = espacoDaCasa(espacos, primeira[0], primeira[1])
  const tocadas = (map.gente ?? []).filter(ehRua).filter(({ zona, mancha }) =>
    zona === zonaId && pisoDe(mancha) === piso && mancha.casa === map.grid && (mancha.cercada === true) === cercada &&
    (cercada ? casasDaMancha(mancha).some(([c, l]) => espacoDaCasa(espacos, c, l) === lugar) : encosta(mancha, casas)))
  const dela = ruaQueFica(tocadas)
  const juntam = new Set(tocadas.map((a) => a.id))
  const usados = idsUsados(map)
  const gente = areasSemCasas(map, casas, piso, usados, juntam)
  if (dela === undefined) {
    const mancha = manchaDasCasas(casas, { casa: map.grid, piso, ...(cercada ? { cercada: true } : {}) })
    if (mancha === null) return map
    const id = idDeRua(usados)
    return comGente(map, [...gente, { id, sala: id, quantidade: QUANTIDADE_DO_NIVEL.media, zona: zonaId, senta: { ...SENTA_LIGADO }, mancha }])
  }
  const juntas = new Map(casasDaMancha(dela.mancha).map((casa) => [chaveDaCasa(casa[0], casa[1]), casa] as const))
  const eram = juntas.size
  for (const casa of [...tocadas.flatMap((a) => (a === dela ? [] : casasDaMancha(a.mancha))), ...casas]) juntas.set(chaveDaCasa(casa[0], casa[1]), casa)
  const mancha = juntas.size === eram ? dela.mancha : manchaDasCasas([...juntas.values()], dela.mancha)
  if (mancha === null || mancha === dela.mancha) return comGente(map, gente)
  return comGente(map, gente.flatMap((a) => (a.id === dela.id ? [{ ...a, mancha }] : juntam.has(a.id) ? [] : [a])))
}

/** O mapa sem as casas, de qualquer zona, no piso. A rua que ficou sem casa sai inteira. Nada mudou: o MESMO mapa. */
export function semCasasDaRua(map: MapData, { casas, piso }: PinceladaDaRua): MapData {
  return map.gente === undefined || casas.length === 0 ? map : comGente(map, areasSemCasas(map, casas, piso, idsUsados(map)))
}
