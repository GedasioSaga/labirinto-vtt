/**
 * O RELEVO SEGURA O PASSO: a beira e o pé da pedra entram na lista de paredes de quem anda, sem serem parede no mapa. Só a escada,
 * a rampa e a ponte abrem caminho. Quem voa e quem escala passam, como no Barranco. Quem ficou dentro da pedra desce. Puro.
 */
import type { RegionPoint, Wall } from '../../types/map'
import { alturaDeQuemEsta, type FichaNoRelevo } from './altura'
import { chaoNoPonto, relevoDoAndar, type MapaComAlturas, type RelevoDePe } from './dePe'
import { naFaixa } from './medidas'
import type { PonteNaMalha } from './malha'

export const ehParedeDoRelevo = (id: string): boolean => id.startsWith('relevo:')

/** Há pedra em pé neste ponto (px de mundo)? O ponto de chegada, a reunião e a ficha nova usam. */
export function pedraNoPonto(map: MapaComAlturas, p: RegionPoint, piso = 0): boolean {
  const r = relevoDoAndar(map, piso)
  return r !== undefined && r.linhas.beiras.length + r.linhas.pes.length > 0 && chaoNoPonto(r, p) < 0
}

const RENTE = 0.6

/** As pontes que esta ficha pode pisar: a em que está e as que saem do andar dela. Para quem está embaixo, ponte não existe. */
function pontesDela({ malha }: RelevoDePe, ficha: FichaNoRelevo, z: number): PonteNaMalha[] {
  return malha.pontes.filter((p) => p.id === ficha.naPonte || Math.abs(z - p.za) <= RENTE || Math.abs(z - p.zb) <= RENTE)
}

/** O pedaço do trecho fora do piso da ponte. */
function foraDaPonte(w: Wall, { a, b, largura }: PonteNaMalha, grade: number): Wall[] {
  const p = [w.x1 / grade, w.y1 / grade, w.x2 / grade, w.y2 / grade]
  const [s0, v0, l] = naFaixa(a, b, p[0], p[1])
  const [s1, v1] = naFaixa(a, b, p[2], p[3])
  let [entra, sai] = [0, 1]
  // Corta a reta pelos quatro lados do piso.
  for (const [de, para, min, max] of [[s0, s1, 0, l], [v0, v1, -largura / 2, largura / 2]]) {
    const anda = para - de
    if (Math.abs(anda) < 1e-9) {
      if (de < min || de > max) return [w]
      continue
    }
    const [t0, t1] = [(min - de) / anda, (max - de) / anda]
    entra = Math.max(entra, Math.min(t0, t1))
    sai = Math.min(sai, Math.max(t0, t1))
  }
  if (sai <= entra) return [w]
  const em = (t: number): { x: number; y: number } => ({ x: w.x1 + (w.x2 - w.x1) * t, y: w.y1 + (w.y2 - w.y1) * t })
  const [e, s] = [em(entra), em(sai)]
  return [...(entra > 0 ? [{ ...w, x2: e.x, y2: e.y }] : []), ...(sai < 1 ? [{ ...w, id: `${w.id}b`, x1: s.x, y1: s.y }] : [])]
}

/** Os dois lados do piso, que seguram quem está em cima. */
function guardaCorpos({ id, a, b, largura }: PonteNaMalha, grade: number, piso: number): Wall[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [nx, ny] = [(-(b[1] - a[1]) / l) * (largura / 2), ((b[0] - a[0]) / l) * (largura / 2)]
  return [1, -1].map((lado) => ({
    id: `relevo:${piso}:ponte:${id}:${lado}`,
    x1: (a[0] + nx * lado) * grade, y1: (a[1] + ny * lado) * grade, x2: (b[0] + nx * lado) * grade, y2: (b[1] + ny * lado) * grade,
    blocksLight: false, blocksMove: true, door: null, ...(piso === 0 ? {} : { piso }),
  }))
}

/**
 * O que segura esta ficha, e a chave de quem é segurado igual. Sem ficha (morador, gente da rua, som) é uma lista só para o andar
 * inteiro, que não sabe em que altura cada um está: aberta em cima da ponte, ela seguraria quem passa por baixo. Fica fechada.
 */
function paredesDela(r: RelevoDePe, ficha: FichaNoRelevo | null): { readonly chave: string; readonly fazer: () => readonly Wall[] } {
  const { beiras, pes } = r.linhas
  if (ficha === null) return { chave: '', fazer: () => [...beiras, ...pes] }
  const naPedra = chaoNoPonto(r, ficha) < 0 && ficha.naPonte === undefined
  const pontes = naPedra ? [] : pontesDela(r, ficha, alturaDeQuemEsta(r, ficha))
  return {
    chave: `${naPedra ? 'pedra' : ''}|${pontes.map((p) => p.id).join(',')}`,
    fazer: () => {
      const paredes: readonly Wall[] = naPedra ? beiras : [...beiras, ...pes]
      const abertas = pontes.reduce((lista, p) => lista.flatMap((w) => foraDaPonte(w, p, r.grade)), paredes)
      return [...abertas, ...pontes.flatMap((p) => guardaCorpos(p, r.grade, r.piso ?? 0))]
    },
  }
}

const TETO_DE_CHAVES = 64
const comRelevo = new WeakMap<readonly Wall[], Map<string, { readonly relevo: RelevoDePe; readonly paredes: Wall[] }>>()
/** Listas que já saíram daqui: quem passa duas vezes pela porta não ganha o relevo em dobro. */
const jaTem = new WeakSet<readonly Wall[]>()

/** As paredes de sempre mais as do relevo do andar. Sem relevo, a própria lista; as mesmas entradas devolvem o MESMO array. */
export function comORelevoDeParede(walls: Wall[], map: MapaComAlturas, piso: number, de: FichaNoRelevo | null): Wall[] {
  const r = relevoDoAndar(map, piso)
  if (r === undefined || r.linhas.beiras.length + r.linhas.pes.length === 0 || jaTem.has(walls)) return walls
  const jeito = de?.movimento?.jeito
  if (jeito === 'voar' || jeito === 'escalar') return walls
  const { chave, fazer } = paredesDela(r, de)
  let porChave = comRelevo.get(walls)
  if (porChave === undefined || porChave.size > TETO_DE_CHAVES) {
    porChave = new Map()
    comRelevo.set(walls, porChave)
  }
  const pronta = porChave.get(chave)
  if (pronta !== undefined && pronta.relevo === r) return pronta.paredes
  const paredes = [...walls, ...fazer()]
  jaTem.add(paredes)
  porChave.set(chave, { relevo: r, paredes })
  return paredes
}
