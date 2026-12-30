/**
 * O RELEVO SEGURA O PASSO: a beira e o pé da pedra entram na lista de paredes de quem anda, sem serem parede no mapa. Só a escada,
 * a rampa e a ponte abrem caminho. Quem voa e quem escala passam, como no Barranco. Quem ficou dentro da pedra desce. Puro.
 */
import type { RegionPoint, Wall } from '../../types/map'
import { alturaDeQuemEsta, type FichaNoRelevo } from './altura'
import { ehPeDaPonte } from './beira'
import { chaoNoPonto, relevoDoAndar, type MapaComAlturas, type RelevoDePe } from './dePe'
import { ehParedeDeAbismo } from '../../lib/abismo'
import { DEGRAU_DE_ANDAR, naFaixa } from './medidas'
import { celulaEm, type MalhaDoRelevo, type PonteNaMalha } from './malha'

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

/** Junto da ponta o piso já é chão: a beira que passe pelo canto dele ali continua segurando. */
const PONTA_FECHADA = 0.3

/** O pedaço do trecho fora do piso da ponte. */
function foraDaPonte(w: Wall, { a, b, largura }: PonteNaMalha, grade: number): Wall[] {
  const p = [w.x1 / grade, w.y1 / grade, w.x2 / grade, w.y2 / grade]
  const [s0, v0, l] = naFaixa(a, b, p[0], p[1])
  const [s1, v1] = naFaixa(a, b, p[2], p[3])
  let [entra, sai] = [0, 1]
  // Corta a reta pelos quatro lados do piso.
  for (const [de, para, min, max] of [[s0, s1, PONTA_FECHADA, l - PONTA_FECHADA], [v0, v1, -largura / 2, largura / 2]]) {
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

/** A linha da beira não corre rente à célula: até isto em volta do lado do piso ela ainda pode ter entrado nele. */
const RENTE_AO_PISO = 0.4

/** Quanto além da ponta se olha para saber se ali há chão. */
const LOGO_ALEM = 0.1

/** Os dois lados do piso, que seguram quem está em cima. Onde o piso encosta no chão da mesma altura não há lado: por ali se entra e se sai. */
function guardaCorpos(M: MalhaDoRelevo, { id, a, b, largura, za, zb }: PonteNaMalha, grade: number, piso: number): Wall[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  const passos = Math.max(1, Math.round(l * 4))
  return [1, -1].flatMap((lado) => {
    const em = (n: number, fora = 0): readonly [number, number] => [a[0] + (ux * l * n) / passos - uy * (largura / 2 + fora) * lado, a[1] + (uy * l * n) / passos + ux * (largura / 2 + fora) * lado]
    const alem = (RENTE_AO_PISO * passos) / l
    // Quem abre a beira debaixo do piso fecha o lado por onde se cairia dela: a queda a um palmo dele também conta.
    const noVao = (n: number): boolean =>
      [em(n + 0.5), em(n + 0.5, RENTE_AO_PISO), em(n + 0.5 - alem), em(n + 0.5 + alem)].some(([x, y]) => {
        const q = celulaEm(M, x, y)
        return q < 0 || M.face[q] === 1 || Math.abs(za + ((zb - za) * (n + 0.5)) / passos - M.Z[q]) > DEGRAU_DE_ANDAR
      })
    const lados: Wall[] = []
    for (let n = 0; n < passos; n += 1) {
      if (!noVao(n)) continue
      const de = n
      while (n + 1 < passos && noVao(n + 1)) n += 1
      const [[x1, y1], [x2, y2]] = [em(de), em(n + 1)]
      lados.push({ id: `relevo:${piso}:ponte:${id}:${lado}${lados.length === 0 ? '' : `:${lados.length}`}`, x1: x1 * grade, y1: y1 * grade, x2: x2 * grade, y2: y2 * grade, blocksLight: false, blocksMove: true, door: null, ...(piso === 0 ? {} : { piso }) })
    }
    return lados
  })
}

/** O pedaço da ponta que passa da beira: a quina do piso no ar não é porta. O resto da ponta é por onde se entra e se sai. */
function pontasNoAr(M: MalhaDoRelevo, { id, a, b, largura, za, zb }: PonteNaMalha, grade: number, piso: number): Wall[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  const passos = Math.max(1, Math.round(largura * 4))
  return [{ de: a, z: za, fora: -1 }, { de: b, z: zb, fora: 1 }].flatMap(({ de, z, fora }) => {
    const em = (n: number, alem = 0): readonly [number, number] => {
      const v = (largura * n) / passos - largura / 2
      return [de[0] + ux * alem * fora - uy * v, de[1] + uy * alem * fora + ux * v]
    }
    const noAr = (n: number): boolean => {
      const q = celulaEm(M, ...em(n + 0.5, LOGO_ALEM))
      return q < 0 || M.face[q] === 1 || Math.abs(z - M.Z[q]) > DEGRAU_DE_ANDAR
    }
    const pedacos: Wall[] = []
    for (let n = 0; n < passos; n += 1) {
      if (!noAr(n)) continue
      const comeco = n
      while (n + 1 < passos && noAr(n + 1)) n += 1
      const [[x1, y1], [x2, y2]] = [em(comeco), em(n + 1)]
      pedacos.push({ id: `relevo:${piso}:ponte:${id}:ponta${fora}:${pedacos.length}`, x1: x1 * grade, y1: y1 * grade, x2: x2 * grade, y2: y2 * grade, blocksLight: false, blocksMove: true, door: null, ...(piso === 0 ? {} : { piso }) })
    }
    return pedacos
  })
}

function naFace({ malha: M, grade }: RelevoDePe, ficha: FichaNoRelevo): boolean {
  const q = celulaEm(M, ficha.x / grade, ficha.y / grade)
  return q < 0 || M.face[q] === 1
}

/** Está no fundo do abismo da caverna, ou na pedra que desce para ele? */
function noAbismo({ malha: M, grade }: RelevoDePe, ficha: FichaNoRelevo): boolean {
  if (M.caverna === undefined || ficha.naPonte !== undefined) return false
  const q = celulaEm(M, ficha.x / grade, ficha.y / grade)
  return q >= 0 && M.caverna.abismo[q] === 1
}

/**
 * O que segura esta ficha, e a chave de quem é segurado igual. Sem ficha (morador, gente da rua, som) é uma lista só para o andar
 * inteiro, que não sabe em que altura cada um está: aberta em cima da ponte, ela seguraria quem passa por baixo. Fica fechada.
 */
function paredesDela(r: RelevoDePe, ficha: FichaNoRelevo | null): { readonly chave: string; readonly fazer: () => readonly Wall[] } {
  const { beiras, pes } = r.linhas
  if (ficha === null) return { chave: '', fazer: () => [...beiras, ...pes] }
  const naPedra = chaoNoPonto(r, ficha) < 0 && ficha.naPonte === undefined
  // Quem desceu do lado baixo da ponte está no chão, só que debaixo dela: a pedra em volta o segura como a qualquer um.
  const debaixo = naPedra && !naFace(r, ficha)
  const pontes = naPedra ? [] : pontesDela(r, ficha, alturaDeQuemEsta(r, ficha))
  // O abismo não prende: quem caiu, ou foi posto lá, sai por qualquer beira.
  const caiu = noAbismo(r, ficha)
  return {
    chave: `${debaixo ? 'debaixo' : naPedra ? 'pedra' : ''}${caiu ? 'abismo' : ''}|${pontes.map((p) => p.id).join(',')}`,
    fazer: () => {
      const todas: readonly Wall[] = debaixo ? [...beiras, ...pes.filter((w) => !ehPeDaPonte(w.id))] : naPedra ? beiras : [...beiras, ...pes]
      const paredes = caiu ? todas.filter((w) => !ehParedeDeAbismo(w.id)) : todas
      const abertas = pontes.reduce((lista, p) => lista.flatMap((w) => foraDaPonte(w, p, r.grade)), paredes)
      return [...abertas, ...pontes.flatMap((p) => [...guardaCorpos(r.malha, p, r.grade, r.piso ?? 0), ...pontasNoAr(r.malha, p, r.grade, r.piso ?? 0)])]
    },
  }
}

/** Uma ponte do andar para quem planeja o caminho: as duas pontas, em px. */
export interface PassagemDoRelevo {
  readonly id: string
  readonly a: RegionPoint
  readonly b: RegionPoint
}

const NENHUMA_PASSAGEM: readonly PassagemDoRelevo[] = []
const passagensPorRelevo = new WeakMap<RelevoDePe, readonly PassagemDoRelevo[]>()

/** As pontes do andar que ligam dois chãos, inclusive as da caverna. A que a jogadora só viu até a metade acaba no ar, e não liga nada. */
export function passagensDoCaminho(map: MapaComAlturas, piso: number): readonly PassagemDoRelevo[] {
  const r = relevoDoAndar(map, piso)
  if (r === undefined || r.malha.pontes.length === 0) return NENHUMA_PASSAGEM
  const prontas = passagensPorRelevo.get(r)
  if (prontas !== undefined) return prontas
  const { malha: M, grade } = r
  const emPx = ([x, y]: readonly [number, number]): RegionPoint => ({ x: Math.round(x * grade), y: Math.round(y * grade) })
  const noChao = (p: RegionPoint, z: number): boolean => {
    const q = chaoNoPonto(r, p)
    return q >= 0 && Math.abs(M.Z[q] - z) <= RENTE && M.conhecido?.[q] !== 0
  }
  const passagens = M.pontes.map(({ id, a, b, za, zb }) => ({ id, a: emPx(a), b: emPx(b), za, zb })).filter(({ a, b, za, zb }) => noChao(a, za) && noChao(b, zb)).map(({ id, a, b }) => ({ id, a, b }))
  passagensPorRelevo.set(r, passagens)
  return passagens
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
