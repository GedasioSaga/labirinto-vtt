/**
 * O RELEVO NO MAPA: leva o gesto para o mapa e acerta o que está em cima. A Sala, o cômodo e a casa cortados por uma beira sobem
 * inteiros; a passagem sem apoio sai, com recado; a ficha que ficaria na pedra vai para o lugar livre mais perto. Objeto, parede,
 * caminho e pino nunca saem. Tudo no mesmo gesto, para um Ctrl+Z só. Puro.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { AlturasDoPiso, CaraDoRelevo, MaterialDoRelevo, PatamarDoRelevo } from '../../types/mapa/relevo'
import { manchas, medidaDaMalha, type MedidaDaMalha } from '../caverna/malha'
import { comodosDeParedes } from '../caverna/reservas'
import { celulasDoContorno } from '../caverna/salas'
import { casasDoMapa } from '../cidade/paredes'
import { cabeDePe, lugarPerto } from './altura'
import { celula, gravarMancha } from './celulas'
import { chaoNoPonto, relevoDoAndar } from './dePe'
import { semOQuePerdeuOApoio, type CenaDoRelevo, type FeitoNoRelevo } from './gestos'
import { malhaDoPiso, type MalhaDoRelevo } from './malha'
import { CARA_PADRAO } from './medidas'
import { pisoDaPonte } from './passagens'

export const alturasDoAndar = (map: Pick<MapData, 'alturas'>, piso: number): AlturasDoPiso | undefined => map.alturas?.find((a) => pisoDe(a) === piso)

/** O andar ainda sem relevo, pronto para o primeiro gesto. */
const andarNovo = (map: Pick<MapData, 'grid'>, piso: number): AlturasDoPiso => ({ ...(piso === 0 ? {} : { piso }), grade: map.grid, proximo: 1, formas: [], cara: { ...CARA_PADRAO } })

export function cenaDoRelevo(map: MapData, piso: number): CenaDoRelevo {
  const alturas = alturasDoAndar(map, piso) ?? novoGuardado(map, piso)
  return { piso: alturas, medida: medidaDaMalha(map, alturas.grade) }
}
const novos = new WeakMap<MapData, Map<number, AlturasDoPiso>>()
/** Enquanto ele puxa, a cena vazia é sempre a mesma: a malha dela sai uma vez. */
function novoGuardado(map: MapData, piso: number): AlturasDoPiso {
  const porPiso = novos.get(map) ?? new Map<number, AlturasDoPiso>()
  novos.set(map, porPiso)
  const novo = porPiso.get(piso) ?? andarNovo(map, piso)
  porPiso.set(piso, novo)
  return novo
}

/** O mapa com o relevo do andar trocado; sem forma nem chão, ele sai da lista. */
function comAlturas(map: MapData, piso: number, nova: AlturasDoPiso): MapData {
  const antes = map.alturas ?? []
  const velha = alturasDoAndar(map, piso)
  if (velha === nova) return map
  if (nova.formas.length > 0 || nova.base !== undefined) return { ...map, alturas: velha === undefined ? [...antes, nova] : antes.map((a) => (a === velha ? nova : a)) }
  const ficam = antes.filter((a) => a !== velha)
  if (ficam.length > 0) return { ...map, alturas: ficam }
  const { alturas: _saiu, ...resto } = map
  return resto
}

// ---------------------------------------------------------------- o que sobe inteiro

interface Bloco {
  readonly celulas: readonly number[]
  readonly sala?: string
}

/** As Salas, os cômodos só de paredes e as casas do bairro deste andar, em células. */
function oQueSobeInteiro(map: MapData, piso: number, grade: number, medida: MedidaDaMalha): Bloco[] {
  const { L, A } = medida
  const doContorno = (pontos: readonly RegionPoint[]): number[] => {
    const s = celulasDoContorno(pontos, grade)
    const o: number[] = []
    if (s !== null) for (let j = 0; j < s.h && s.j0 + j < A; j += 1) for (let i = 0; i < s.w && s.i0 + i < L; i += 1) if (s.bits[j * s.w + i] === 1) o.push((s.j0 + j) * L + s.i0 + i)
    return o
  }
  const blocos: Bloco[] = map.regions.filter((r) => r.room !== undefined && pisoDe(r) === piso).map((r) => ({ celulas: doContorno(r.points), sala: r.id }))
  const deParedes = comodosDeParedes(map, piso, grade, medida, L * A * 0.5)
  if (deParedes.length > 0) {
    const dentro = new Uint8Array(L * A)
    for (const q of deParedes) dentro[q] = 1
    const dono = manchas(medida, (q) => dentro[q] === 1)
    const porMancha = new Map<number, number[]>()
    for (const q of deParedes) {
      const dele = porMancha.get(dono[q])
      if (dele === undefined) porMancha.set(dono[q], [q])
      else dele.push(q)
    }
    blocos.push(...[...porMancha.values()].map((celulas) => ({ celulas })))
  }
  if (piso === 0) for (const { cantos, muro } of casasDoMapa(map)?.casas ?? []) if (muro !== true) blocos.push({ celulas: doContorno(cantos.map(([x, y]) => ({ x, y }))) })
  return blocos.filter((b) => b.celulas.length > 0)
}

/** Subir uma Sala põe pedra em volta dela, que pode pegar a vizinha: depois de umas voltas nada mais muda. */
const VOLTAS_DO_PATAMAR = 4

const lisos = new WeakMap<AlturasDoPiso, AlturasDoPiso>()
/** O andar sem o que sobe inteiro, sempre o mesmo objeto por andar: a malha dele sai uma vez. */
function semPatamares(piso: AlturasDoPiso): AlturasDoPiso {
  if (piso.patamares === undefined) return piso
  const guardado = lisos.get(piso)
  if (guardado !== undefined) return guardado
  const { patamares: _antes, ...liso } = piso
  lisos.set(piso, liso)
  return liso
}

function comPatamares(map: MapData, numero: number, { piso, medida }: CenaDoRelevo): AlturasDoPiso {
  const liso = semPatamares(piso)
  if (piso.formas.length === 0) return liso
  const blocos = oQueSobeInteiro(map, numero, piso.grade, medida)
  const subiram = new Map<Bloco, number>()
  let atual: AlturasDoPiso = liso
  for (let volta = 0; blocos.length > 0 && volta < VOLTAS_DO_PATAMAR; volta += 1) {
    const M = malhaDoPiso(atual, medida)
    let mudou = false
    for (const bloco of blocos) {
      const h = alturaDoPatamar(M, bloco.celulas)
      if (h === null || subiram.get(bloco) === h) continue
      subiram.set(bloco, h)
      mudou = true
    }
    if (!mudou) break
    atual = { ...liso, patamares: [...subiram].flatMap(([{ celulas, sala }, h]): PatamarDoRelevo[] => {
      const mancha = gravarMancha(celulas.map((q) => celula(q % medida.L, Math.floor(q / medida.L))))
      return mancha === null ? [] : [{ h, celulas: mancha, ...(sala === undefined ? {} : { sala }) }]
    }) }
  }
  return atual
}

/** A altura para onde o bloco sobe, ou `null` se ele já está inteiro num andar só. */
function alturaDoPatamar({ H, face, origem }: MalhaDoRelevo, celulas: readonly number[]): number | null {
  const primeira = H[celulas[0]]
  let maior = primeira
  let cortado = false
  for (const q of celulas) {
    if (H[q] !== primeira) cortado = true
    if (H[q] > maior) maior = H[q]
    if (face[q] === 0) continue
    // A pedra do vizinho de cima caiu dentro da sala: ela sobe até ele.
    cortado = true
    if (origem[q] >= 0 && H[origem[q]] > maior) maior = H[origem[q]]
  }
  return cortado ? maior : null
}

// ---------------------------------------------------------------- quem está em cima

function comFichasDePe(map: MapData, piso: number): { readonly map: MapData; readonly levadas: number } {
  const r = relevoDoAndar(map, piso)
  let levadas = 0
  const acertar = (t: Token): Token => {
    if (pisoDe(t) !== piso) return t
    const ponte = t.naPonte === undefined ? undefined : r?.malha.pontes.find((p) => p.id === t.naPonte)
    if (r !== undefined && ponte !== undefined && pisoDaPonte(ponte, t.x / r.grade, t.y / r.grade, 0.3) !== null) return t
    const { naPonte: _saiu, ...noChao } = t
    const depois: Token = t.naPonte === undefined ? t : noChao
    if (r === undefined || chaoNoPonto(r, t) >= 0 || t.movimento?.jeito === 'voar') return depois
    const lugar = lugarPerto(r, t, (p) => cabeDePe(r, p) && chaoNoPonto(r, p) >= 0)
    if (lugar === null) return depois
    levadas += 1
    return { ...depois, ...lugar }
  }
  const tokens = map.tokens.map(acertar)
  return { map: tokens.some((t, i) => t !== map.tokens[i]) ? { ...map, tokens } : map, levadas }
}

export interface RelevoNoMapa {
  readonly map: MapData
  readonly id: string | null
  readonly avisos: readonly string[]
}

/** O mapa com o que o gesto fez e com tudo em cima dele no lugar. O mesmo relevo: o próprio mapa. */
export function comOGestoNoRelevo(map: MapData, piso: number, { piso: novo, id, avisos }: FeitoNoRelevo): RelevoNoMapa {
  if (novo === alturasDoAndar(map, piso) || (novo.formas.length === 0 && novo.base === undefined && alturasDoAndar(map, piso) === undefined)) return { map, id: null, avisos }
  const medida = medidaDaMalha(map, novo.grade)
  const firme = semOQuePerdeuOApoio({ piso: comPatamares(map, piso, { piso: novo, medida }), medida })
  const { map: feito, levadas } = comFichasDePe(comAlturas(map, piso, firme.piso), piso)
  const recado = levadas === 0 ? [] : [levadas === 1 ? '1 ficha ficaria na pedra e foi para o lado.' : `${levadas} fichas ficariam na pedra e foram para o lado.`]
  return { map: feito, id: firme.piso.formas.some((f) => f.id === id) ? id : null, avisos: [...avisos, ...firme.avisos, ...recado] }
}

/** Mapa em branco: nem imagem, nem chão, nem desenho. Ali o material Automático não teria o que mostrar no alto da montanha. */
export const semChaoNenhum = ({ background, floor, regions, drawings, texturas = [], aguas = [], cavernas = [], cidade, continente, alturas = [] }: MapData): boolean =>
  background.type === 'color' && [floor, regions, drawings, texturas, aguas, cavernas].every((l) => l.length === 0) && cidade === undefined && continente !== true && alturas.every((a) => a.base === undefined)

/** Refaz o que sobe inteiro depois que Sala, parede ou casa mudou de lugar. Nada mudou: o próprio mapa. */
export function comORelevoAcertado(map: MapData, piso: number): MapData {
  const alturas = alturasDoAndar(map, piso)
  if (alturas === undefined) return map
  const medida = medidaDaMalha(map, alturas.grade)
  const novo = comPatamares(map, piso, { piso: alturas, medida })
  return JSON.stringify(novo.patamares) === JSON.stringify(alturas.patamares) ? map : comFichasDePe(comAlturas(map, piso, semOQuePerdeuOApoio({ piso: novo, medida }).piso), piso).map
}

const SOBEM: readonly (keyof MapData)[] = ['regions', 'walls', 'cidade', 'floor', 'width', 'height', 'grid']

/** O passo que mexeu em sala, parede, casa ou no tamanho do mapa refaz o que sobe inteiro, em todo andar com relevo. */
export function comORelevoSeguido(antes: MapData, depois: MapData): MapData {
  if (depois.alturas === undefined || SOBEM.every((k) => antes[k] === depois[k])) return depois
  return depois.alturas.reduce((map, a) => comORelevoAcertado(map, pisoDe(a)), depois)
}

const SO_PINTA: readonly (keyof CaraDoRelevo)[] = ['sombra', 'beiraClara', 'mato', 'nevoa', 'veLonge', 'corDaPedra', 'neveAcimaDe']

/** Muda a aparência do andar. Altura e passo não mudam. `undefined` apaga a escolha. */
export function comACaraDoRelevo(map: MapData, piso: number, muda: Partial<CaraDoRelevo>): MapData {
  const alturas = alturasDoAndar(map, piso)
  if (alturas === undefined) return map
  const cara: CaraDoRelevo = { ...alturas.cara, ...muda }
  if (cara.neveAcimaDe === undefined) delete cara.neveAcimaDe
  if (cara.corDaPedra === undefined) delete cara.corDaPedra
  return SO_PINTA.every((k) => cara[k] === alturas.cara[k]) ? map : comAlturas(map, piso, { ...alturas, cara })
}

/** O chão do andar inteiro. `undefined` = o que o mapa já tem. */
export function comABase(map: MapData, piso: number, base: MaterialDoRelevo | undefined): MapData {
  const { base: antes, ...alturas } = cenaDoRelevo(map, piso).piso
  return antes === base ? map : comAlturas(map, piso, base === undefined ? alturas : { ...alturas, base })
}
