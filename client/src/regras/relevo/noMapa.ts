/**
 * O RELEVO NO MAPA: leva o gesto para o mapa e acerta o que está em cima. A Sala, o cômodo e a casa que uma beira corta de fora para
 * dentro ficam inteiros numa altura só, com recado; o que ele faz dentro da Sala é relevo como no chão; a passagem sem apoio sai, com
 * recado; a ficha que ficaria na pedra vai para o lugar livre mais perto. Objeto, parede, caminho e pino nunca saem. Tudo no mesmo
 * gesto, para um Ctrl+Z só. Puro.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { AlturasDoPiso, CaraDoRelevo, MaterialDoRelevo, PatamarDoRelevo } from '../../types/mapa/relevo'
import { ligacoesDoPiso } from '../caverna/ligacoes'
import { medidaDaMalha, type MedidaDaMalha } from '../caverna/malha'
import { comTudoNoLugar } from '../caverna/noMapa'
import { comodosDeParedes } from '../caverna/reservas'
import { celulasDoContorno } from '../caverna/salas'
import { casasDoMapa } from '../cidade/paredes'
import { veiculoNoArDe } from '../veiculo/noAr'
import { cabeDePe, lugarPerto } from './altura'
import { celula, gravarMancha } from './celulas'
import { chaoNoPonto, relevoDoAndar } from './dePe'
import { semOQuePerdeuOApoio, type CenaDoRelevo, type FeitoNoRelevo } from './gestos'
import { malhaDoPiso, type MalhaDoRelevo } from './malha'
import { CARA_PADRAO, dizerAltura } from './medidas'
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
  /** Como o recado o chama: "A Sala Cozinha subiu inteira". */
  readonly nome: string
  readonly inteiro: 'inteiro' | 'inteira'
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
  const blocos: Bloco[] = map.regions.filter((r) => r.room !== undefined && pisoDe(r) === piso).map((r) => ({ celulas: doContorno(r.points), sala: r.id, nome: nomeDaSala(r.room?.name ?? ''), inteiro: 'inteira' }))
  // A parede da Sala também fecha um cômodo: é a mesma sala, e quem manda é ela.
  const daSala = new Uint8Array(L * A)
  for (const { celulas } of blocos) for (const q of celulas) daSala[q] = 1
  for (const celulas of comodosDeParedes(map, piso, grade, medida, L * A * 0.5)) if (celulas.filter((q) => daSala[q] === 1).length * 2 < celulas.length) blocos.push({ celulas, nome: 'Um cômodo', inteiro: 'inteiro' })
  if (piso === 0) for (const { cantos, muro } of casasDoMapa(map)?.casas ?? []) if (muro !== true) blocos.push({ celulas: doContorno(cantos.map(([x, y]) => ({ x, y }))), nome: 'Uma casa', inteiro: 'inteira' })
  // A sala dentro da outra vem depois dela, e vale.
  return blocos.filter((b) => b.celulas.length > 0).sort((a, b) => b.celulas.length - a.celulas.length)
}

const nomeDaSala = (nome: string): string => (nome.trim() === '' ? 'Uma Sala' : /^sala\b/i.test(nome.trim()) ? `A ${nome.trim()}` : `A Sala ${nome.trim()}`)

/** Cortada, a sala fica na altura mais alta que ocupa pelo menos esta parte dela: a que só perdeu um canto não sobe, a pedra recua. */
const PARTE_QUE_MANDA = 0.25
/** Tantas vezes maior que a forma, a sala é o terreno dela: o relevo entra e sai pela parede como no chão. */
const SALA_GRANDE = 6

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

/** O bloco e o que o relevo fez dele: as formas (pelo número na malha) que vivem lá dentro e, se foi cortado, a altura em que fica inteiro. */
interface Assentado {
  readonly bloco: Bloco
  readonly dentro: ReadonlySet<number>
  readonly h?: number
}

/** O andar com o que fica inteiro nele, e os blocos que ficaram noutra altura por causa de uma beira. */
function comPatamares(map: MapData, numero: number, { piso, medida }: CenaDoRelevo): { readonly piso: AlturasDoPiso; readonly planos: readonly Assentado[] } {
  const liso = semPatamares(piso)
  const blocos = piso.formas.length === 0 ? [] : oQueSobeInteiro(map, numero, piso.grade, medida)
  if (blocos.length === 0) return { piso: liso, planos: [] }
  const com = (assentados: Assentado[]): AlturasDoPiso => (assentados.length === 0 ? liso : { ...liso, patamares: assentados.sort(maiorPrimeiro).flatMap((a) => patamarDe(a, liso, medida)) })
  const M = malhaDoPiso(liso, medida)
  const tamanhos = new Uint32Array(piso.formas.length + 1)
  for (const d of M.dona) tamanhos[d] += 1
  const jaPlano = new Uint8Array(M.H.length)
  const planos: Assentado[] = []
  const inteiros: Assentado[] = []
  for (const bloco of blocos) {
    const assentado = assentar(M, bloco, tamanhos)
    // O que está dentro de uma sala que já ficou plana vai com ela.
    if (assentado.h === undefined || bloco.celulas.filter((q) => jaPlano[q] === 1).length * 2 >= bloco.celulas.length) {
      inteiros.push({ bloco, dentro: assentado.dentro })
      continue
    }
    planos.push(assentado)
    for (const q of bloco.celulas) jaPlano[q] = 1
  }
  const comOsPlanos = com(planos)
  const depois = malhaDoPiso(comOsPlanos, medida)
  const carimbo = new Uint32Array(M.H.length)
  const tocados = inteiros.filter((a, k) => pedraDeForaEntra(depois, a, carimbo, k + 1))
  return { piso: tocados.length === 0 ? comOsPlanos : com([...planos, ...tocados]), planos }
}

const maiorPrimeiro = (a: Assentado, b: Assentado): number => b.bloco.celulas.length - a.bloco.celulas.length

function assentar({ H, dona }: MalhaDoRelevo, bloco: Bloco, tamanhos: Uint32Array): Assentado {
  const { celulas } = bloco
  const quantas = new Map<number, number>()
  for (const q of celulas) if (dona[q] !== 0) quantas.set(dona[q], (quantas.get(dona[q]) ?? 0) + 1)
  const dentro = new Set([...quantas].filter(([forma, n]) => n * 2 >= tamanhos[forma] || celulas.length >= tamanhos[forma] * SALA_GRANDE).map(([forma]) => forma))
  const deFora = celulas.filter((q) => !dentro.has(dona[q]))
  const alturas = [...contar(deFora.map((q) => H[q]))].sort(([a], [b]) => b - a)
  if (alturas.length < 2) return { bloco, dentro }
  let acima = 0
  const manda = alturas.find(([, n]) => (acima += n) >= deFora.length * PARTE_QUE_MANDA)
  return { bloco, dentro, h: manda?.[0] ?? alturas[0][0] }
}

function contar(valores: readonly number[]): Map<number, number> {
  const quantos = new Map<number, number>()
  for (const v of valores) quantos.set(v, (quantos.get(v) ?? 0) + 1)
  return quantos
}

/** A pedra de um vizinho mais alto caiu dentro do bloco? A de uma forma que vive nele é dele. `carimbo` marca as células dele com `numero`. */
function pedraDeForaEntra({ face, origem, dona }: MalhaDoRelevo, { bloco: { celulas }, dentro }: Assentado, carimbo: Uint32Array, numero: number): boolean {
  if (!celulas.some((q) => face[q] === 1)) return false
  for (const q of celulas) carimbo[q] = numero
  return celulas.some((q) => face[q] === 1 && origem[q] >= 0 && carimbo[origem[q]] !== numero && !dentro.has(dona[origem[q]]))
}

function patamarDe({ bloco: { celulas, sala }, dentro, h }: Assentado, { formas }: AlturasDoPiso, { L }: MedidaDaMalha): PatamarDoRelevo[] {
  const mancha = gravarMancha(celulas.map((q) => celula(q % L, Math.floor(q / L))))
  const ids = formas.flatMap((f, n) => (dentro.has(n + 1) ? [f.id] : []))
  return mancha === null ? [] : [{ ...(h === undefined ? {} : { h }), celulas: mancha, ...(sala === undefined ? {} : { sala }), ...(ids.length === 0 ? {} : { dentro: ids }) }]
}

/** Até quantos recados com nome; mais que isto, um só conta todos. */
const NOMES_NO_RECADO = 2

/** Quem foi inteiro para outra altura perdeu a porta para o chão de fora: o mestre precisa saber qual, e o que fazer. */
function avisosDoQueMudou(antes: AlturasDoPiso | undefined, medida: MedidaDaMalha, planos: readonly Assentado[]): string[] {
  const H = antes === undefined ? undefined : malhaDoPiso(antes, medida).H
  const alturaDeAntes = ({ celulas }: Bloco): number => [...contar(celulas.map((q) => H?.[q] ?? 0))].reduce((a, b) => (b[1] > a[1] ? b : a))[0]
  const mudaram = planos.flatMap(({ bloco, h = 0 }) => {
    const era = alturaDeAntes(bloco)
    return h === era ? [] : [`${bloco.nome} ${h > era ? 'subiu' : 'desceu'} ${bloco.inteiro} para ${dizerAltura(h)}: ponha uma escada na porta.`]
  })
  return mudaram.length <= NOMES_NO_RECADO ? mudaram : [`${mudaram.length} salas e casas foram inteiras para outra altura: ponha uma escada na porta de cada uma.`]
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
    if (r === undefined || chaoNoPonto(r, t) >= 0 || t.movimento?.jeito === 'voar' || veiculoNoArDe(map, t) !== null) return depois
    const lugar = lugarPerto(r, t, (p) => cabeDePe(r, p) && chaoNoPonto(r, p) >= 0)
    if (lugar === null) return depois
    levadas += 1
    return { ...depois, ...lugar }
  }
  const tokens = map.tokens.map(acertar)
  return { map: tokens.some((t, i) => t !== map.tokens[i]) ? { ...map, tokens } : map, levadas }
}

/** A ponte da caverna também se apoia neste chão. Vai antes das fichas: quem estava na que saiu não pode ficar no fundo do abismo. */
const comAsPontesNoLugar = (map: MapData, piso: number): ReturnType<typeof comTudoNoLugar> => (ligacoesDoPiso(map, piso).length === 0 ? { map, avisos: [] } : comTudoNoLugar(map, piso))

export interface RelevoNoMapa {
  readonly map: MapData
  readonly id: string | null
  readonly avisos: readonly string[]
}

/** O mapa com o que o gesto fez e com tudo em cima dele no lugar. O mesmo relevo: o próprio mapa. */
export function comOGestoNoRelevo(map: MapData, piso: number, { piso: novo, id, avisos }: FeitoNoRelevo): RelevoNoMapa {
  if (novo === alturasDoAndar(map, piso) || (novo.formas.length === 0 && novo.base === undefined && alturasDoAndar(map, piso) === undefined)) return { map, id: null, avisos }
  const medida = medidaDaMalha(map, novo.grade)
  const { piso: comSalas, planos } = comPatamares(map, piso, { piso: novo, medida })
  const firme = semOQuePerdeuOApoio({ piso: comSalas, medida })
  const { map: comPontes, avisos: daCaverna } = comAsPontesNoLugar(comAlturas(map, piso, firme.piso), piso)
  const { map: feito, levadas } = comFichasDePe(comPontes, piso)
  const recado = levadas === 0 ? [] : [levadas === 1 ? '1 ficha ficaria na pedra e foi para o lado.' : `${levadas} fichas ficariam na pedra e foram para o lado.`]
  return { map: feito, id: firme.piso.formas.some((f) => f.id === id) ? id : null, avisos: [...avisos, ...firme.avisos, ...avisosDoQueMudou(alturasDoAndar(map, piso), medida, planos), ...daCaverna, ...recado] }
}

/** Mapa em branco: nem imagem, nem chão, nem desenho. Ali o material Automático não teria o que mostrar no alto da montanha. */
export const semChaoNenhum = ({ background, floor, regions, drawings, texturas = [], aguas = [], cavernas = [], cidade, continente, alturas = [] }: MapData): boolean =>
  background.type === 'color' && [floor, regions, drawings, texturas, aguas, cavernas].every((l) => l.length === 0) && cidade === undefined && continente !== true && alturas.every((a) => a.base === undefined)

/** Refaz o que sobe inteiro depois que Sala, parede ou casa mudou de lugar. Nada mudou: o próprio mapa. */
export function comORelevoAcertado(map: MapData, piso: number): MapData {
  const alturas = alturasDoAndar(map, piso)
  if (alturas === undefined) return map
  const medida = medidaDaMalha(map, alturas.grade)
  const { piso: novo } = comPatamares(map, piso, { piso: alturas, medida })
  if (JSON.stringify(novo.patamares) === JSON.stringify(alturas.patamares)) return map
  return comFichasDePe(comAsPontesNoLugar(comAlturas(map, piso, semOQuePerdeuOApoio({ piso: novo, medida }).piso), piso).map, piso).map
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
