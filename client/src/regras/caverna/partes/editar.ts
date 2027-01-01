/**
 * MEXER NUMA PARTE DA CAVERNA DEPOIS DE FEITA: mover, girar, esticar, puxar e somar contorno, alargar o túnel, trocar a altura, copiar, apagar e
 * trancar. A que o clique achou no desenho só é guardada aqui, na primeira mudança. Os níveis, a água, as luzes e as pontes de dentro vão junto. Pura.
 */
import type { MapData } from '../../../types/map'
import type { ParteDaCaverna } from '../../../types/mapa/caverna'
import type { PontoDoRelevo } from '../../../types/mapa/relevo'
import { comprimento, curto, type Ponto } from '../../cidade/contas'
import { celulasDaArea, type AreaDoTraco } from '../../formaDoTraco/formaDoTraco'
import { comEstas, encherVoltas, mapearVoltas, quantasCelulas, voltasExatas, type CelulasNaCaixa, type Volta } from '../../formaDoTraco/voltas'
import { LARGURA_LIVRE_DO_TUNEL, pegadaDoTunel, type CenaDaCaverna } from '../gestos'
import { ABISMO, CELULAS, CHAO, manchas } from '../malha'
import { cavernaDoPiso, cenaDaCaverna, comAsPartes, comOGesto, comTudoNoLugar, larguraQueSeVe, type JeitoDeCavar } from '../noMapa'
import { distanciaAte } from '../rochaEmVolta'
import { niveisDentro } from './achar'
import { celulasDe, codigoDaParte, ehEspaco, paraMancha, tem } from './celulas'
import { novoId, trocarPartes, type CenaDasPartes } from './compor'
import { levarJunto, oQueVaiJunto, vaiAlguem, type ComoVaoJunto, type VaoJunto } from './dentro'

export type MudaNaParte =
  /** Em quadrados; anda de meio em meio. */
  | { readonly como: 'mover' | 'copiar'; readonly dx: number; readonly dy: number }
  /** Cada ponto passa por `leva`: girar e esticar. */
  | { readonly como: 'transformar'; readonly leva: (p: Ponto) => Ponto }
  | { readonly como: 'voltas'; readonly voltas: readonly Volta[] }
  | { readonly como: 'somar' | 'tirar'; readonly area: AreaDoTraco }
  | { readonly como: 'linha'; readonly linha: readonly Ponto[] }
  | { readonly como: 'largura'; readonly largura: number }
  /** O código do nível; `CHAO` devolve o lugar ao chão, e `ABISMO` abre um buraco. */
  | { readonly como: 'nivel'; readonly nivel: number }
  | { readonly como: 'apagar' }
  | { readonly como: 'trancar'; readonly trancada: boolean }

export interface ParteMudada {
  readonly map: MapData
  /** Como ela ficou, com o id dela; `null` = saiu. */
  readonly parte: ParteDaCaverna | null
  readonly avisos: readonly string[]
}

/** O andar como ele estava quando a mão pegou a parte. Num arrasto, é feita uma vez só. */
export interface AndarNaMao extends CenaDasPartes {
  readonly map: MapData
  readonly piso: number
  readonly grade: number
}

/** Menor que isto, em células, a parte sumiria. */
const MENOR_PARTE = 6
export const CADEADO_DA_PARTE = 'Esta parte está trancada. Destranque no cartão para mexer nela.'
/** A parte de outra, ou o lugar para onde ela iria, está debaixo de um cadeado. */
export const CADEADO_DO_LADO = 'Há uma parte trancada neste lugar. Destranque-a para mexer aqui.'
const SUMIRIA = 'Assim ela sumiria inteira. Para tirar, use Apagar.'
const FECHARIA = 'Mais estreito, ele fecharia no meio do caminho.'

export function andarNaMao(map: MapData, piso: number, jeito: JeitoDeCavar): AndarNaMao | null {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined) return null
  const largura = larguraQueSeVe(map, piso)
  return { map, piso, grade: caverna.grade, cena: cenaDaCaverna(map, piso, { ...jeito, casca: largura ?? jeito.casca }), partes: caverna.partes ?? [], embaixo: caverna.embaixo ?? [], fina: largura !== null }
}

const passo = (v: number): number => Math.round(v * CELULAS)
const deslocadas = (c: CelulasNaCaixa, di: number, dj: number): CelulasNaCaixa => ({ ...c, i0: c.i0 + di, j0: c.j0 + dj })

function comMancha(p: ParteDaCaverna, celulas: CelulasNaCaixa, cena: CenaDaCaverna, linha?: readonly Ponto[], largura = p.largura): ParteDaCaverna | null {
  const mancha = quantasCelulas(celulas) < MENOR_PARTE ? null : paraMancha(celulas, cena)
  const { linha: _linha, largura: _largura, ...resto } = p
  return mancha === null ? null : { ...resto, celulas: mancha, ...(linha === undefined || largura === undefined ? {} : { linha: linha.map(([x, y]): PontoDoRelevo => [curto(x), curto(y)]), largura }) }
}

const deslocada = (p: ParteDaCaverna, di: number, dj: number, cena: CenaDaCaverna): ParteDaCaverna | null =>
  comMancha(p, deslocadas(celulasDe(p), di, dj), cena, p.linha?.map(([x, y]): Ponto => [x + di / CELULAS, y + dj / CELULAS]))

/** Girar não muda a largura do túnel; esticar muda, e aí ele passa a valer pelo contorno. */
function transformada(p: ParteDaCaverna, leva: (p: Ponto) => Ponto, cena: CenaDaCaverna): ParteDaCaverna | null {
  const [o, u, v] = [leva([0, 0]), leva([1, 0]), leva([0, 1])]
  const rigida = [u, v].every((q) => Math.abs(comprimento(q[0] - o[0], q[1] - o[1]) - 1) < 0.01)
  if (p.linha !== undefined && p.largura !== undefined && rigida) return doTunel(p, p.linha.map(leva), p.largura, cena)
  return comMancha(p, encherVoltas(mapearVoltas(voltasExatas(celulasDe(p)), leva)), cena)
}

/** O túnel refeito por esta linha. */
function doTunel(p: ParteDaCaverna, linha: readonly Ponto[], largura: number, cena: CenaDaCaverna): ParteDaCaverna | null {
  const celulas = new Set<number>()
  pegadaDoTunel(cena, linha, largura, (q) => celulas.add(q))
  let [i0, j0, i1, j1] = [Infinity, Infinity, -1, -1]
  for (const q of celulas) {
    const [i, j] = [q % cena.L, Math.floor(q / cena.L)]
    ;[i0, j0, i1, j1] = [Math.min(i0, i), Math.min(j0, j), Math.max(i1, i), Math.max(j1, j)]
  }
  if (i1 < 0) return null
  const [L, A] = [i1 - i0 + 1, j1 - j0 + 1]
  const dentro = new Uint8Array(L * A)
  for (const q of celulas) dentro[(Math.floor(q / cena.L) - j0) * L + (q % cena.L) - i0] = 1
  return comMancha(p, { i0, j0, L, A, dentro }, cena, linha, largura)
}

/** A largura de um túnel sem linha: o dobro da distância até a rocha no meio dele. */
export function larguraDaParte(p: ParteDaCaverna): number {
  if (p.largura !== undefined) return p.largura
  const c = celulasDe(p)
  const [L, A] = [c.L + 2, c.A + 2]
  const longe = distanciaAte({ L, A }, (q) => !tem({ ...c, i0: 1, j0: 1 }, q % L, Math.floor(q / L)), [0, 0, L / CELULAS, A / CELULAS])
  let maior = 0
  for (let q = 0; q < L * A; q += 1) maior = Math.max(maior, longe(q))
  return Math.min(LARGURA_LIVRE_DO_TUNEL.max, Math.max(LARGURA_LIVRE_DO_TUNEL.min, Math.round((maior - 0.25) * 2 * 2) / 2))
}

const pedacos = (c: CelulasNaCaixa): number => manchas(c, (q) => c.dentro[q] === 1).reduce((a, b) => Math.max(a, b), 0)

/** O túnel achado no desenho engorda ou afina por igual dos dois lados. `null` = fecharia. */
function comGrossura(c: CelulasNaCaixa, quanto: number): CelulasNaCaixa | null {
  const folga = Math.ceil(Math.abs(quanto) * CELULAS) + 2
  const caixa = { i0: c.i0 - folga, j0: c.j0 - folga, L: c.L + folga * 2, A: c.A + folga * 2 }
  const esta = (q: number): boolean => tem(c, caixa.i0 + (q % caixa.L), caixa.j0 + Math.floor(q / caixa.L))
  const inteira = [0, 0, caixa.L / CELULAS, caixa.A / CELULAS] as const // as const: a caixa de quatro números
  const longe = distanciaAte(caixa, quanto > 0 ? esta : (q) => !esta(q), inteira)
  const nova = { ...caixa, dentro: new Uint8Array(caixa.L * caixa.A).map((_, q) => (quanto > 0 ? (longe(q) <= quanto + 0.01 ? 1 : 0) : longe(q) > -quanto + 0.01 ? 1 : 0)) }
  return quanto < 0 && (quantasCelulas(nova) < MENOR_PARTE || pedacos(nova) > pedacos(c)) ? null : nova
}

/** O que a mudança troca na lista: as que saem e as que entram no lugar, e como vai o que está dentro. */
interface Troca {
  readonly saem: readonly ParteDaCaverna[]
  readonly entram: readonly ParteDaCaverna[]
  readonly junto?: ComoVaoJunto
  readonly nova: ParteDaCaverna | null
}

function trocaDe(andar: AndarNaMao, p: ParteDaCaverna, muda: MudaNaParte): Troca | string {
  const { cena, partes } = andar
  const caverna = cavernaDoPiso(andar.map, andar.piso)
  const dentro = (): ParteDaCaverna[] => (caverna === undefined || !ehEspaco(p) ? [] : niveisDentro(caverna, celulasDe(p)).filter((n) => n.trancada !== true))
  let seguinte = Number(novoId(partes).slice(1))
  const comId = (n: ParteDaCaverna, outro = false): ParteDaCaverna => {
    if (n.id !== '' && !outro) return n
    seguinte += 1
    return { ...n, id: `p${seguinte - 1}` }
  }
  const id = comId(p).id
  /** Só o contorno mudou: o nível de dentro perde o que ficou de fora. */
  const comOContorno = (nova: ParteDaCaverna | null, seSumir = SUMIRIA): Troca | string => {
    if (nova === null) return seSumir
    const [velhas, novas] = [celulasDe(p), celulasDe(nova)]
    const cortados = dentro().flatMap((n): [ParteDaCaverna, ParteDaCaverna | null][] => {
      const c = celulasDe(n)
      const fica = { ...c, dentro: c.dentro.map((v, q) => { const [i, j] = [c.i0 + (q % c.L), c.j0 + Math.floor(q / c.L)]; return v === 1 && (tem(novas, i, j) || !tem(velhas, i, j)) ? 1 : 0 }) }
      return quantasCelulas(fica) === quantasCelulas(c) ? [] : [[n, comMancha(comId(n), fica, cena)]]
    })
    return { saem: [p, ...cortados.map(([n]) => n)], entram: [{ ...nova, id }, ...cortados.flatMap(([, n]) => (n === null ? [] : [n]))], nova: { ...nova, id } }
  }
  const comOsDeDentro = (leva: (n: ParteDaCaverna) => ParteDaCaverna | null, junto: ComoVaoJunto, copia = false): Troca | string => {
    const nova = leva({ ...p, id: copia ? comId(p, true).id : id })
    if (nova === null) return SUMIRIA
    const { trancada: _trancada, ...solta } = nova
    const niveis = dentro()
    const levados = niveis.flatMap((n) => {
      const levado = leva(comId(n, copia))
      return levado === null ? [] : [levado]
    })
    return { saem: copia ? [] : [p, ...niveis], entram: [solta, ...levados], junto, nova: solta }
  }
  switch (muda.como) {
    case 'mover':
    case 'copiar': {
      const [di, dj] = [passo(muda.dx), passo(muda.dy)]
      const leva = ([x, y]: Ponto): Ponto => [x + di / CELULAS, y + dj / CELULAS]
      return comOsDeDentro((n) => deslocada(n, di, dj, cena), { como: muda.como === 'mover' ? 'vai' : 'copia', leva }, muda.como === 'copiar')
    }
    case 'transformar':
      return comOsDeDentro((n) => transformada(n, muda.leva, cena), { como: 'vai', leva: muda.leva })
    case 'voltas':
      return comOContorno(comMancha(p, encherVoltas(muda.voltas), cena))
    case 'somar':
    case 'tirar':
      return comOContorno(comMancha(p, comEstas(celulasDe(p), celulasDaArea(muda.area), muda.como === 'tirar'), cena))
    case 'linha':
      return p.largura === undefined || muda.linha.length < 2 ? SUMIRIA : comOContorno(doTunel(p, muda.linha, p.largura, cena))
    case 'largura': {
      const largura = Math.min(LARGURA_LIVRE_DO_TUNEL.max, Math.max(LARGURA_LIVRE_DO_TUNEL.min, muda.largura))
      if (p.linha !== undefined) return comOContorno(doTunel(p, p.linha, largura, cena))
      const quanto = (largura - larguraDaParte(p)) / 2
      const nova = quanto === 0 ? celulasDe(p) : comGrossura(celulasDe(p), quanto)
      return nova === null ? FECHARIA : comOContorno(comMancha(p, nova, cena))
    }
    case 'nivel': {
      if (muda.nivel === CHAO) return { saem: [p], entram: [], nova: null }
      const { nivel: _nivel, ...resto } = p
      const nova: ParteDaCaverna = muda.nivel === ABISMO ? { ...resto, id, que: 'abismo' } : { ...resto, id, que: 'nivel', nivel: muda.nivel }
      return { saem: [p], entram: [nova], nova }
    }
    case 'apagar':
      return { saem: [p, ...dentro()], entram: [], junto: { como: 'some' }, nova: null }
    case 'trancar': {
      const { trancada: _antes, ...resto } = p
      const nova: ParteDaCaverna = muda.trancada ? { ...resto, id, trancada: true } : { ...resto, id }
      return { saem: [p], entram: [nova], nova }
    }
  }
}

/** O que estas partes põem nesta célula; `null` = nenhuma passa por ela. */
function codigoAqui(partes: readonly ParteDaCaverna[], i: number, j: number): number | null {
  const aqui = partes.filter((p) => tem(celulasDe(p), i, j))
  const nivel = aqui.filter((p) => !ehEspaco(p)).at(-1)
  return nivel !== undefined ? codigoDaParte(nivel) : aqui.length > 0 ? CHAO : null
}

/** A mudança tocaria numa célula de outra parte trancada? Então nada muda: nem o lugar, nem a água e as luzes que iriam junto. */
function esbarraNoCadeado(partes: readonly ParteDaCaverna[], { saem, entram }: Troca): boolean {
  const delas = new Set(saem.map((p) => p.id))
  return partes.some((t) => {
    if (t.trancada !== true || delas.has(t.id)) return false
    const c = celulasDe(t)
    return c.dentro.some((v, q) => {
      const [i, j] = [c.i0 + (q % c.L), c.j0 + Math.floor(q / c.L)]
      return v === 1 && codigoAqui(saem, i, j) !== codigoAqui(entram, i, j)
    })
  })
}

/** O que a mudança levaria junto: a store pergunta antes se a camada da água ou dos objetos está com o cadeado. */
export function vaoComAParte({ map, piso, grade }: AndarNaMao, p: ParteDaCaverna): VaoJunto {
  return oQueVaiJunto(map, piso, grade, [celulasDe(p)])
}

/** O mapa com a parte mudada. `rascunho` = a mão ainda está mexendo: a ficha e a ponte só se acertam ao soltar. */
export function mudarParte(andar: AndarNaMao, p: ParteDaCaverna, muda: MudaNaParte, rascunho = false): ParteMudada {
  const { map, piso, cena } = andar
  if (p.trancada === true && muda.como !== 'trancar' && muda.como !== 'copiar') return { map, parte: p, avisos: [CADEADO_DA_PARTE] }
  if (muda.como === 'mover' && passo(muda.dx) === 0 && passo(muda.dy) === 0) return { map, parte: p, avisos: [] }
  const troca = trocaDe(andar, p, muda)
  if (typeof troca === 'string') return { map, parte: p, avisos: [troca] }
  const mesma = troca.saem.length === troca.entram.length && troca.saem.every((s, k) => mesmaParte(s, troca.entram[k]))
  if (mesma) return { map, parte: p, avisos: [] }
  if (esbarraNoCadeado(andar.partes, troca)) return { map, parte: p, avisos: [CADEADO_DO_LADO] }
  const { feito, partes, embaixo } = trocarPartes(andar, troca.saem, troca.entram)
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined) return { map, parte: null, avisos: [] }
  const com = comAsPartes(comOGesto(map, piso, feito, caverna), piso, { partes, embaixo }, andar.fina ? cena.casca : undefined)
  const parte = troca.nova === null ? null : (partes.find((n) => n.id === troca.nova?.id) ?? null)
  if (rascunho) return { map: com, parte, avisos: [] }
  const vao = troca.junto === undefined ? null : oQueVaiJunto(map, piso, andar.grade, [celulasDe(p)])
  const levado = vao === null || troca.junto === undefined || !vaiAlguem(vao) ? com : levarJunto(com, piso, andar.grade, vao, troca.junto)
  return { ...comTudoNoLugar(levado, piso), parte, ...(cena === feito.cena && troca.nova !== null && parte === null ? { avisos: [SUMIRIA] } : {}) }
}

const mesmaParte = (a: ParteDaCaverna, b: ParteDaCaverna): boolean =>
  a.id === b.id && a.que === b.que && a.nivel === b.nivel && a.trancada === b.trancada && a.largura === b.largura && a.celulas.i === b.celulas.i && a.celulas.j === b.celulas.j && a.celulas.w === b.celulas.w && a.celulas.p === b.celulas.p
