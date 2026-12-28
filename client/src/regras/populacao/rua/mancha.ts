import type { MapData } from '../../../types/map'
import { QUANTIDADE_DO_NIVEL, SENTA_LIGADO } from '../../../types/mapa/genteDeFundo'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'
import type { AreaDeGente } from '../../../types/mapa/vida'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { bytesDe, type Casa, gravarBits, lerBits, porBit, temBit } from '../../gas'
import { espacoDaCasa, espacosDoPiso } from './espacos'

/*
 * A RUA PINTADA, os bits e a pincelada (Cidade viva, B5). Uma rua por zona em cada andar, e uma casa é de uma rua só: a
 * pincelada junta as casas à rua da zona e as tira das outras. Os bits de cada mancha são lidos uma vez e guardados com
 * ela: o passo da gente pergunta por ponto, centenas de vezes por tique. Pura.
 */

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

/** O ponto (px de mundo) cai numa casa pintada. Só a pintura: a casa que deixou de ser rua por baixo dela também conta. */
export function pontoNaPintura(m: ManchaDeGente, { x, y }: { x: number; y: number }): boolean {
  const [c, l] = [Math.floor(x / m.casa) - m.coluna, Math.floor(y / m.casa) - m.linha]
  return c >= 0 && l >= 0 && c < m.colunas && l < m.linhas && temBit(bitsDaMancha(m), l * m.colunas + c)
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
function semCasas(m: ManchaDeGente, tirar: ReadonlySet<string>, grid: number): ManchaDeGente | null {
  const antes = casasDaMancha(m)
  // A casa pintada com outra grade sai quando o meio dela cai numa casa apagada.
  const ficam = antes.filter(([c, l]) => !tirar.has(chaveDaCasa(Math.floor(((c + 0.5) * m.casa) / grid), Math.floor(((l + 0.5) * m.casa) / grid))))
  return ficam.length === antes.length ? m : manchaDasCasas(ficam, m)
}

/** As áreas sem estas casas no piso (a rua sem casa nenhuma some), menos a de id `menos`. Nada saiu: a MESMA lista. */
function areasSemCasas(gente: readonly AreaDeGente[], casas: readonly Casa[], piso: number, grid: number, menos?: string): readonly AreaDeGente[] {
  const tirar = new Set(casas.map(([c, l]) => chaveDaCasa(c, l)))
  let mudou = false
  const ficam = gente.flatMap((a) => {
    if (!ehRua(a) || a.id === menos || pisoDe(a.mancha) !== piso) return [a]
    const mancha = semCasas(a.mancha, tirar, grid)
    if (mancha === a.mancha) return [a]
    mudou = true
    return mancha === null ? [] : [{ ...a, mancha }]
  })
  return mudou ? ficam : gente
}

function comGente(map: MapData, gente: readonly AreaDeGente[]): MapData {
  if (gente === map.gente) return map
  if (gente.length > 0) return { ...map, gente: [...gente] }
  const { gente: _sai, ...semCampo } = map
  return semCampo
}

/** Um id de rua que o mapa não usa, nem em área nem em sala: a rua é a "sala" dela mesma (`area.sala === area.id`). */
function idDaRuaNova(map: MapData): string {
  const usados = new Set([...(map.gente ?? []).flatMap((a) => [a.id, a.sala]), ...map.regions.map((r) => r.id)])
  let n = 1
  while (usados.has(`rua-${n}`)) n += 1
  return `rua-${n}`
}

export interface PinceladaDaRua {
  readonly casas: readonly Casa[]
  readonly piso: number
}

/**
 * O mapa com as casas na rua da zona. Junta à rua da mesma zona, piso e grade; a cercada só junta à que já tem casa no mesmo
 * lugar fechado (dois pátios são duas ruas). A rua nova nasce com a quantidade Média (vale se a zona não tiver lotação) e o
 * Senta ligado, como a sala pintada (`comZonaNasSalas`). Nada mudou: o MESMO mapa.
 */
export function comRuaPintada(map: MapData, zonaId: string, { casas, piso }: PinceladaDaRua, cercada: boolean): MapData {
  const [primeira] = casas
  if (primeira === undefined) return map
  const espacos = espacosDoPiso(map, piso)
  const lugar = espacoDaCasa(espacos, primeira[0], primeira[1])
  const dela = (map.gente ?? []).filter(ehRua).find(({ zona, mancha }) =>
    zona === zonaId && pisoDe(mancha) === piso && mancha.casa === map.grid && (mancha.cercada === true) === cercada &&
    (!cercada || casasDaMancha(mancha).some(([c, l]) => espacoDaCasa(espacos, c, l) === lugar)))
  const gente = areasSemCasas(map.gente ?? [], casas, piso, map.grid, dela?.id)
  if (dela === undefined) {
    const mancha = manchaDasCasas(casas, { casa: map.grid, piso, ...(cercada ? { cercada: true } : {}) })
    if (mancha === null) return map
    const id = idDaRuaNova(map)
    return comGente(map, [...gente, { id, sala: id, quantidade: QUANTIDADE_DO_NIVEL.media, zona: zonaId, senta: { ...SENTA_LIGADO }, mancha }])
  }
  const juntas = new Map(casasDaMancha(dela.mancha).map((casa) => [chaveDaCasa(casa[0], casa[1]), casa] as const))
  const eram = juntas.size
  for (const casa of casas) juntas.set(chaveDaCasa(casa[0], casa[1]), casa)
  const mancha = juntas.size === eram ? dela.mancha : manchaDasCasas([...juntas.values()], dela.mancha)
  if (mancha === null || mancha === dela.mancha) return comGente(map, gente)
  return comGente(map, gente.map((a) => (a.id === dela.id ? { ...a, mancha } : a)))
}

/** O mapa sem as casas, de qualquer zona, no piso. A rua que ficou sem casa sai inteira. Nada mudou: o MESMO mapa. */
export function semCasasDaRua(map: MapData, { casas, piso }: PinceladaDaRua): MapData {
  return map.gente === undefined || casas.length === 0 ? map : comGente(map, areasSemCasas(map.gente, casas, piso, map.grid))
}
