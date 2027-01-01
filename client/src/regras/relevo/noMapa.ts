/**
 * O RELEVO NO MAPA: leva o gesto para o mapa e acerta o que está em cima. A Sala, o cômodo e a casa que uma beira corta de fora para
 * dentro ficam inteiros numa altura só, com recado; o que ele faz dentro da Sala é relevo como no chão; a passagem sem apoio sai, com
 * recado; a ficha que ficaria na pedra vai para o lugar livre mais perto. Objeto, parede, caminho e pino nunca saem. O rio e o lago
 * levam a `Agua` deles junto: o rio corre para baixo, e o lago fica só no andar dele. Tudo no mesmo gesto, para um Ctrl+Z só. Puro.
 */
import { AGUAS_MAX, comAguas, larguraDoRio, semCamposVazios } from '../../lib/agua/dados'
import { noFioDaAgua } from '../../lib/agua/forma'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { Agua, MapData, RegionPoint, Token } from '../../types/map'
import type { AlturasDoPiso, CaraDoRelevo, FormaDoRelevo, LagoDoRelevo, ManchaDeCelulas, MaterialDoRelevo, PatamarDoRelevo, PlantasDaMao, PontoDoRelevo, RioDoRelevo } from '../../types/mapa/relevo'
import { contornos } from '../caverna/aguaDaCaverna'
import { ligacoesDoPiso } from '../caverna/ligacoes'
import { medidaDaMalha, type MedidaDaMalha } from '../caverna/malha'
import { comTudoNoLugar } from '../caverna/noMapa'
import { comodosDeParedes } from '../caverna/reservas'
import { celulasDoContorno } from '../caverna/salas'
import { casasDoMapa } from '../cidade/paredes'
import { veiculoNoArDe } from '../veiculo/noAr'
import { desceComoEsta } from './agua'
import { cabeDePe, lugarPerto } from './altura'
import { aguaTrancada, comAsTrancadasNoLugar } from './aguaTrancada'
import { celula, gravarMancha, lerMancha } from './celulas'
import { chaoNoPonto, relevoDoAndar } from './dePe'
import { dizerQuemPerdeuOApoio, LAGO_SEM_CHAO, MENOR_LAGO, semOQuePerdeuOApoio, type CenaDoRelevo, type FeitoNoRelevo, type QuePassagem } from './gestos'
import { cadaUma, malhaDoPiso, soMudaramAsPlantas, type MalhaDoRelevo } from './malha'
import { CARA_PADRAO, dizerAltura } from './medidas'
import { plantasDaCara } from './plantas'
import { pisoDaPonte } from './passagens'
import { RECADO_DO_CADEADO } from './partesDoVulcao'
import { temAlgo } from './temAlgo'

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

/** O mapa com o relevo do andar trocado; sem forma, chão nem planta da mão, ele sai da lista. */
function comAlturas(map: MapData, piso: number, nova: AlturasDoPiso): MapData {
  const antes = map.alturas ?? []
  const velha = alturasDoAndar(map, piso)
  if (velha === nova) return map
  if (temAlgo(nova)) return { ...map, alturas: velha === undefined ? [...antes, nova] : antes.map((a) => (a === velha ? nova : a)) }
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

function doContorno(pontos: readonly RegionPoint[], grade: number, { L, A }: MedidaDaMalha): number[] {
  const s = celulasDoContorno(pontos, grade)
  const o: number[] = []
  if (s !== null) for (let j = 0; j < s.h && s.j0 + j < A; j += 1) for (let i = 0; i < s.w && s.i0 + i < L; i += 1) if (s.bits[j * s.w + i] === 1) o.push((s.j0 + j) * L + s.i0 + i)
  return o
}
const salasDoAndar = ({ regions }: Pick<MapData, 'regions'>, piso: number): MapData['regions'] => regions.filter((r) => r.room !== undefined && pisoDe(r) === piso)

/** As Salas, os cômodos só de paredes e as casas do bairro deste andar, em células. */
function oQueSobeInteiro(map: MapData, piso: number, grade: number, medida: MedidaDaMalha): Bloco[] {
  const { L, A } = medida
  const blocos: Bloco[] = salasDoAndar(map, piso).map((r) => ({ celulas: doContorno(r.points, grade, medida), sala: r.id, nome: nomeDaSala(r.room?.name ?? ''), inteiro: 'inteira' }))
  // A parede da Sala também fecha um cômodo: é a mesma sala, e quem manda é ela.
  const daSala = new Uint8Array(L * A)
  for (const { celulas } of blocos) for (const q of celulas) daSala[q] = 1
  for (const celulas of comodosDeParedes(map, piso, grade, medida, L * A * 0.5)) if (celulas.filter((q) => daSala[q] === 1).length * 2 < celulas.length) blocos.push({ celulas, nome: 'Um cômodo', inteiro: 'inteiro' })
  if (piso === 0) for (const { cantos, muro } of casasDoMapa(map)?.casas ?? []) if (muro !== true) blocos.push({ celulas: doContorno(cantos.map(([x, y]) => ({ x, y })), grade, medida), nome: 'Uma casa', inteiro: 'inteira' })
  // A sala dentro da outra vem depois dela, e vale.
  return blocos.filter((b) => b.celulas.length > 0).sort((a, b) => b.celulas.length - a.celulas.length)
}

/** 1 = a célula é de uma Sala, de um cômodo só de paredes ou de uma casa do bairro. */
export function celulasOcupadas(map: MapData, piso: number, { piso: { grade }, medida }: CenaDoRelevo): Uint8Array {
  const o = new Uint8Array(medida.L * medida.A)
  for (const { celulas } of oQueSobeInteiro(map, piso, grade, medida)) for (const q of celulas) o[q] = 1
  return o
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

const secos = new WeakMap<AlturasDoPiso, AlturasDoPiso>()
/** O andar sem os rios. A sala se assenta no chão de antes deles: a altura dela não pode contar de um rio que a jogadora não vê. */
function semRios(piso: AlturasDoPiso): AlturasDoPiso {
  if (!piso.formas.some((f) => f.tipo === 'rio')) return piso
  const seco = secos.get(piso) ?? { ...piso, formas: piso.formas.filter((f) => f.tipo !== 'rio') }
  secos.set(piso, seco)
  return seco
}

/** O bloco e o que o relevo fez dele: as formas (pelo número na malha sem os rios) que vivem lá dentro e, se foi cortado, a altura em que fica inteiro. */
interface Assentado {
  readonly bloco: Bloco
  readonly dentro: ReadonlySet<number>
  readonly h?: number
  readonly semRio?: true
}

/** O andar com o que fica inteiro nele, e os blocos que ficaram noutra altura por causa de uma beira. */
function comPatamares(map: MapData, numero: number, { piso, medida }: CenaDoRelevo): { readonly piso: AlturasDoPiso; readonly planos: readonly Assentado[] } {
  const liso = semPatamares(piso)
  const blocos = piso.formas.length === 0 ? [] : oQueSobeInteiro(map, numero, piso.grade, medida)
  if (blocos.length === 0) return { piso: liso, planos: [] }
  const seco = semRios(liso)
  const com = (andar: AlturasDoPiso, assentados: readonly Assentado[]): AlturasDoPiso => (assentados.length === 0 ? andar : { ...andar, patamares: [...assentados].sort(maiorPrimeiro).flatMap((a) => patamarDe(a, seco, medida)) })
  const M = malhaDoPiso(seco, medida)
  const tamanhos = new Uint32Array(seco.formas.length + 1)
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
  const depois = malhaDoPiso(com(seco, planos), medida)
  const carimbo = new Uint32Array(M.H.length)
  const tocados = new Set(inteiros.filter((a, k) => pedraDeForaEntra(depois, a, carimbo, k + 1)))
  const semCorte = com(liso, [...planos, ...tocados])
  if (seco === liso) return { piso: semCorte, planos }
  const { H } = malhaDoPiso(semCorte, medida)
  const cortados = new Set(inteiros.filter(({ bloco, dentro }) => bloco.celulas.some((q) => H[q] !== depois.H[q] && !dentro.has(depois.dona[q]))))
  if (cortados.size === 0) return { piso: semCorte, planos }
  return { piso: com(liso, [...planos, ...inteiros.flatMap((a): Assentado[] => (cortados.has(a) ? [{ ...a, semRio: true }] : tocados.has(a) ? [a] : []))]), planos }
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
  return celulas.some((q) => face[q] === 1 && origem[q] > 0 && carimbo[origem[q] - 1] !== numero && !dentro.has(dona[origem[q] - 1]))
}

function patamarDe({ bloco: { celulas, sala }, dentro, h, semRio }: Assentado, { formas }: AlturasDoPiso, { L }: MedidaDaMalha): PatamarDoRelevo[] {
  const mancha = gravarMancha(celulas.map((q) => celula(q % L, Math.floor(q / L))))
  const ids = formas.flatMap((f, n) => (dentro.has(n + 1) ? [f.id] : []))
  return mancha === null ? [] : [{ ...(h === undefined ? {} : { h }), ...(semRio === undefined ? {} : { semRio }), celulas: mancha, ...(sala === undefined ? {} : { sala }), ...(ids.length === 0 ? {} : { dentro: ids }) }]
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

// ---------------------------------------------------------------- o rio e o lago

/** O andar, com a forma de cada água no que o chão deixou, e as águas do mapa no lugar das formas. */
interface Molhado {
  readonly piso: AlturasDoPiso
  readonly aguas: readonly Agua[]
  readonly avisos: readonly string[]
}

const SEM_AGUAS: readonly Agua[] = []
const LAGO_QUE_SAIU = 'Um lago ficou sem chão plano e saiu.'
const AGUAS_DEMAIS = 'O mapa já tem o máximo de águas. Apague uma para pôr outra.'
/** Dois pontos a menos disto, em px, são o mesmo: a forma guarda o rio em quadrados, e a água, em px. */
const MESMO_LUGAR = 0.06

const mesmosPontos = (a: readonly RegionPoint[], b: readonly RegionPoint[]): boolean => a === b || (a.length === b.length && a.every((p, k) => Math.abs(p.x - b[k].x) <= MESMO_LUGAR && Math.abs(p.y - b[k].y) <= MESMO_LUGAR))

/** O lugar da água do rio: a linha da forma, no sentido em que ele desce. */
function pontosDoRio(M: MalhaDoRelevo, { linha }: RioDoRelevo, grade: number): RegionPoint[] {
  const pontos = linha.map(([x, y]) => ({ x: noFioDaAgua(x * grade), y: noFioDaAgua(y * grade) }))
  return desceComoEsta(M, linha) === false ? pontos.reverse() : pontos
}

/**
 * O lago só fica no chão plano do andar em que está a maior parte dele, num pedaço só. A ponte por cima não o corta. A mesma mancha =
 * nada a tirar; `null` = não sobrou lago. `daSala` ausente = como se não houvesse Sala nenhuma.
 */
function lagoNoChao(M: MalhaDoRelevo, pintado: ManchaDeCelulas, daSala?: Uint8Array): ManchaDeCelulas | null {
  const inteiro = lerMancha(pintado) ?? []
  const dele: number[] = []
  cadaUma(M, inteiro, (q) => dele.push(q))
  const secas = dele.filter((q) => M.face[q] === 0 && M.pass[q] === 0 && daSala?.[q] !== 1)
  const [nivel] = [...contar(secas.map((q) => M.H[q]))].reduce((a, b) => (b[1] > a[1] ? b : a), [0, 0])
  const falta = new Set(secas.filter((q) => M.H[q] === nivel))
  let maior: number[] = []
  for (const q0 of falta) {
    falta.delete(q0)
    const pedaco = [q0]
    for (let k = 0; k < pedaco.length; k += 1) {
      const q = pedaco[k]
      const i = q % M.L
      for (const v of [i > 0 ? q - 1 : -1, i < M.L - 1 ? q + 1 : -1, q - M.L, q + M.L]) if (falta.delete(v)) pedaco.push(v)
    }
    if (pedaco.length > maior.length) maior = pedaco
  }
  if (maior.length < MENOR_LAGO) return null
  return maior.length === inteiro.length ? pintado : gravarMancha(maior.map((q) => celula(q % M.L, Math.floor(q / M.L))))
}

/** Só a Sala por cima dele, ou o mapa que diminuiu, tira o chão deste lago? Então ele fica guardado como está. */
const soEstaCoberto = (M: MalhaDoRelevo, pintado: ManchaDeCelulas): boolean => {
  let noMapa = 0
  cadaUma(M, lerMancha(pintado), () => (noMapa += 1))
  return noMapa < MENOR_LAGO || lagoNoChao(M, pintado) !== null
}

const mesmaMancha = (a: ManchaDeCelulas, b: ManchaDeCelulas): boolean => a === b || (a.i === b.i && a.j === b.j && a.w === b.w && a.p === b.p)

/** A forma do lago com a parte que o chão deixou, lembrando o que o mestre pintou. A mesma forma = nada mudou. */
function lagoCom({ pintado: _antes, ...lago }: LagoDoRelevo, inteiro: ManchaDeCelulas, celulas: ManchaDeCelulas): LagoDoRelevo {
  return celulas === inteiro ? { ...lago, celulas } : { ...lago, celulas, pintado: inteiro }
}

function contornoDoLago(medida: MedidaDaMalha, celulas: ManchaDeCelulas, grade: number): RegionPoint[] {
  const molhadas = new Uint8Array(medida.L * medida.A)
  let [i1, j1] = [0, 0]
  cadaUma(medida, lerMancha(celulas), (q) => {
    molhadas[q] = 1
    i1 = Math.max(i1, (q % medida.L) + 1)
    j1 = Math.max(j1, Math.floor(q / medida.L) + 1)
  })
  return contornos(medida, molhadas, [celulas.i / 2, celulas.j / 2, i1 / 2, j1 / 2], grade)[0] ?? []
}

/** `feito` ausente = o passo não foi um gesto do Relevo, e então ele não tira lago nenhum. */
function comAsAguas(map: MapData, numero: number, { piso, medida }: CenaDoRelevo, feito?: Pick<FeitoNoRelevo, 'aguas' | 'tiraAguas'>): Molhado {
  const { aguas: novas = [], tiraAguas = [] } = feito ?? {}
  const tinha = map.aguas ?? SEM_AGUAS
  if (tiraAguas.length === 0 && !piso.formas.some((f) => f.tipo === 'rio' || f.tipo === 'lago')) return { piso, aguas: tinha, avisos: [] }
  const M = malhaDoPiso(piso, medida)
  const { grade } = piso
  const guardadas = new Map(tinha.map((a) => [a.id, a]))
  const caras = new Map(novas.map(({ id, cara }) => [id, cara]))
  const trocam = new Map<string, Agua>()
  const saem = new Set(tiraAguas)
  const nascem: Agua[] = []
  const avisos: string[] = []
  let daSala: Uint8Array | null = null
  const celulasDeSala = (): Uint8Array => {
    if (daSala !== null) return daSala
    daSala = new Uint8Array(M.H.length)
    for (const r of salasDoAndar(map, numero)) for (const q of doContorno(r.points, grade, medida)) daSala[q] = 1
    return daSala
  }
  /** Põe a água da forma no lugar; `false` = ela não existe nem pode nascer. */
  const assentarAgua = (f: RioDoRelevo | LagoDoRelevo, jeito: Pick<Agua, 'pontos' | 'largura' | 'reto'>): boolean => {
    const guardada = guardadas.get(f.agua)
    if (guardada !== undefined) {
      const larga = jeito.largura === undefined || Math.abs(jeito.largura - larguraDoRio(guardada)) < 0.01
      if (!larga || !mesmosPontos(guardada.pontos, jeito.pontos)) trocam.set(f.agua, semCamposVazios({ ...guardada, ...jeito }))
      return true
    }
    const cara = caras.get(f.agua)
    if (cara === undefined) return false
    if (tinha.length - saem.size + nascem.length >= AGUAS_MAX) {
      avisos.push(AGUAS_DEMAIS)
      return false
    }
    nascem.push(semCamposVazios({ ...cara, id: f.agua, tipo: f.tipo, ...jeito, ...(numero === 0 ? {} : { piso: numero }) }))
    return true
  }
  const deAntes = new Set(alturasDoAndar(map, numero)?.formas)
  const formas = piso.formas.flatMap((f): FormaDoRelevo[] => {
    if (f.tipo === 'rio') return assentarAgua(f, { pontos: pontosDoRio(M, f, grade), largura: Math.round((f.largura * grade * 100) / map.grid) / 100 }) ? [f] : []
    if (f.tipo !== 'lago') return [f]
    const inteiro = f.pintado ?? f.celulas
    const jaHavia = guardadas.has(f.agua)
    const celulas = lagoNoChao(M, inteiro, celulasDeSala())
    if (celulas === null) {
      if (jaHavia && (feito === undefined || (f.trancada === true && deAntes.has(f)) || soEstaCoberto(M, inteiro))) return [f]
      saem.add(f.agua)
      avisos.push(jaHavia ? LAGO_QUE_SAIU : LAGO_SEM_CHAO)
      return []
    }
    // Só o lago que já estava assim no andar: o que a mão levou ou redesenhou agora tem a mesma mancha, e a água ainda no lugar velho.
    if (jaHavia && deAntes.has(f) && mesmaMancha(celulas, f.celulas)) return [f]
    return assentarAgua(f, { pontos: contornoDoLago(medida, celulas, grade), reto: true }) ? [lagoCom(f, inteiro, celulas)] : []
  })
  const mudouAForma = formas.length !== piso.formas.length || formas.some((f, k) => f !== piso.formas[k])
  const mudouAAgua = trocam.size > 0 || nascem.length > 0 || tinha.some((a) => saem.has(a.id))
  return {
    piso: mudouAForma ? { ...piso, formas } : piso,
    aguas: mudouAAgua ? [...tinha.flatMap((a) => (saem.has(a.id) ? [] : [trocam.get(a.id) ?? a])), ...nascem] : tinha,
    avisos,
  }
}

/** O mapa com o andar e as águas dele no lugar. */
const comOMolhado = (map: MapData, numero: number, { piso, aguas }: Molhado): MapData => comAlturas(aguas === (map.aguas ?? SEM_AGUAS) ? map : comAguas(map, [...aguas]), numero, piso)

/**
 * Ele mexeu na água pela ferramenta Água: a linha e a largura do rio passam para a forma dele, e a garganta acompanha. A água apagada
 * tira a forma; o lago redesenhado à mão deixa de ser do relevo. Mudar cor, espuma ou som não refaz nada.
 */
function comAsFormasDaAgua(antes: MapData, depois: MapData): MapData {
  const [velhas, novas] = [antes, depois].map(({ aguas = SEM_AGUAS }) => new Map(aguas.map((a) => [a.id, a])))
  return (depois.alturas ?? []).reduce((map, andar) => {
    // O passo que mudou o relevo já pôs a água no lugar.
    if (antes.alturas?.includes(andar) !== true) return map
    const formas = andar.formas.flatMap((f): FormaDoRelevo[] => {
      if (f.tipo !== 'rio' && f.tipo !== 'lago') return [f]
      const [era, agua] = [velhas.get(f.agua), novas.get(f.agua)]
      // A sala que inunda sobe e desce com o relógio: o buraco dela no chão contaria a quem joga que ali vai encher.
      if (agua === undefined || agua.tipo !== f.tipo || agua.anel === true || agua.enchente !== undefined || pisoDe(agua) !== pisoDe(andar)) return []
      const largura = (larguraDoRio(agua) * depois.grid) / andar.grade
      const mudouALinha = era === undefined || !mesmosPontos(era.pontos, agua.pontos)
      if (f.tipo === 'lago') return mudouALinha ? [] : [f]
      return mudouALinha || Math.abs(largura - f.largura) > 0.01 ? [{ ...f, linha: linhaDaAgua(agua, andar.grade), largura }] : [f]
    })
    if (formas.length === andar.formas.length && formas.every((f, k) => f === andar.formas[k])) return map
    return comOGestoNoRelevo(map, pisoDe(andar), { piso: { ...andar, formas }, id: null, avisos: [] }).map
  }, depois)
}

/** A linha de um rio do mapa, em quadrados do relevo. */
export const linhaDaAgua = ({ pontos }: Pick<Agua, 'pontos'>, grade: number): PontoDoRelevo[] => pontos.map(({ x, y }) => [Math.round((x / grade) * 1e4) / 1e4, Math.round((y / grade) * 1e4) / 1e4])

// ---------------------------------------------------------------- quem está em cima

function comFichasDePe(map: MapData, piso: number): { readonly map: MapData; readonly levadas: number } {
  // Sem ficha no andar não há o que acertar, e a malha fica para quem for olhar ou desenhar: não cai toda na tarefa de soltar o mouse.
  if (!map.tokens.some((t) => pisoDe(t) === piso)) return { map, levadas: 0 }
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
export function comOGestoNoRelevo(map: MapData, piso: number, feito: FeitoNoRelevo): RelevoNoMapa {
  const { piso: novo, id, avisos } = feito
  if (novo === alturasDoAndar(map, piso) || (!temAlgo(novo) && alturasDoAndar(map, piso) === undefined)) return { map, id: null, avisos }
  const medida = medidaDaMalha(map, novo.grade)
  const { piso: comSalas, planos } = comPatamares(map, piso, { piso: novo, medida })
  const firme = semOQuePerdeuOApoio({ piso: comSalas, medida })
  const molhado = comAsAguas(map, piso, { piso: firme.piso, medida }, feito)
  const { map: comPontes, avisos: daCaverna } = comAsPontesNoLugar(comOMolhado(map, piso, molhado), piso)
  const { map: pronto, levadas } = comFichasDePe(comPontes, piso)
  const recado = levadas === 0 ? [] : [levadas === 1 ? '1 ficha ficaria na pedra e foi para o lado.' : `${levadas} fichas ficariam na pedra e foram para o lado.`]
  const nasceu = id === null || molhado.piso.formas.some((f) => f.id === id)
  // O lago que não coube não conta a cachoeira nem o que mais ele faria.
  return { map: pronto, id: nasceu ? id : null, avisos: [...(nasceu ? avisos : []), ...firme.avisos, ...molhado.avisos, ...avisosDoQueMudou(alturasDoAndar(map, piso), medida, planos), ...daCaverna, ...recado] }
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
  const firme = JSON.stringify(novo.patamares) === JSON.stringify(alturas.patamares) ? alturas : semOQuePerdeuOApoio({ piso: novo, medida }).piso
  const molhado = comAsAguas(map, piso, { piso: firme, medida })
  if (molhado.piso === alturas && molhado.aguas === (map.aguas ?? SEM_AGUAS)) return map
  return comFichasDePe(comAsPontesNoLugar(comOMolhado(map, piso, molhado), piso).map, piso).map
}

const SOBEM: readonly (keyof MapData)[] = ['regions', 'walls', 'cidade', 'floor', 'width', 'height', 'grid']

/** O passo que só mexeu na água não leva nem apaga a de uma forma trancada. O gesto do relevo e o mapa que mudou de tamanho têm a conta deles. */
function semMexerNasTrancadas(antes: MapData, depois: MapData): MapData {
  if (antes.aguas === depois.aguas || antes.alturas !== depois.alturas || (['grid', 'width', 'height'] as const).some((k) => antes[k] !== depois[k])) return depois // `as const`: são campos do mapa
  const aguas = comAsTrancadasNoLugar(antes, depois)
  return aguas === depois.aguas ? depois : comAguas(depois, aguas ?? [])
}

/** O passo que mexeu em sala, parede, casa, água ou no tamanho do mapa refaz o que sobe inteiro e a garganta, em todo andar com relevo. */
export function comORelevoSeguido(antes: MapData, pedido: MapData): MapData {
  if (pedido.alturas === undefined) return pedido
  const depois = semMexerNasTrancadas(antes, pedido)
  const comAgua = antes.aguas === depois.aguas && antes.grid === depois.grid ? depois : comAsFormasDaAgua(antes, depois)
  if (comAgua.alturas === undefined || SOBEM.every((k) => antes[k] === depois[k])) return comAgua
  return comAgua.alturas.reduce((map, a) => comORelevoAcertado(map, pisoDe(a)), comAgua)
}

/** O passo levou ou apagou a água de uma forma trancada, e ela voltou? */
function aguaTrancadaVoltou(pedido: Pick<MapData, 'aguas'>, feito: Pick<MapData, 'alturas' | 'aguas'>): boolean {
  if (pedido.aguas === feito.aguas) return false
  const pedida = new Map((pedido.aguas ?? []).map((a) => [a.id, a.pontos]))
  return (feito.aguas ?? []).some((a) => pedida.get(a.id) !== a.pontos && aguaTrancada(feito, a.id))
}

/**
 * O recado do que saiu do relevo num passo que não é dele (a Sala, a parede, a água redesenhada, o tamanho do mapa): a escada e a ponte
 * sem apoio, o lago sem chão, e a água que o cadeado segurou. `pedido`: o mapa como o passo o deixou. `null` = nada saiu.
 */
export function avisoDoQueSaiuDoRelevo(pedido: Pick<MapData, 'alturas' | 'aguas'>, feito: Pick<MapData, 'alturas' | 'aguas'>): string | null {
  if (pedido.alturas === feito.alturas) return aguaTrancadaVoltou(pedido, feito) ? RECADO_DO_CADEADO : null
  const semApoio = new Map<QuePassagem, number>()
  let lagos = 0
  const havia = new Set((pedido.aguas ?? []).map((a) => a.id))
  const ha = new Set((feito.aguas ?? []).map((a) => a.id))
  for (const andar of pedido.alturas ?? []) {
    const ficaram = new Set(alturasDoAndar(feito, pisoDe(andar))?.formas.map((f) => f.id))
    for (const f of andar.formas) {
      if (ficaram.has(f.id)) continue
      if (f.tipo === 'passagem' || f.tipo === 'ponte') semApoio.set(f.que, (semApoio.get(f.que) ?? 0) + 1)
      else if (f.tipo === 'lago' && havia.has(f.agua) && !ha.has(f.agua)) lagos += 1
    }
  }
  const frases = [...dizerQuemPerdeuOApoio(semApoio), ...(lagos === 0 ? [] : [lagos === 1 ? LAGO_QUE_SAIU : `${lagos} lagos ficaram sem chão plano e saíram.`])]
  return frases.length === 0 ? null : `${frases.join(' ')} Ctrl+Z traz de volta.`
}

const SO_PINTA: readonly (keyof CaraDoRelevo)[] = ['sombra', 'beiraClara', 'mato', 'arvores', 'pedras', 'nevoa', 'veLonge', 'corDaPedra', 'neveAcimaDe']

/** Muda a aparência do andar. Altura e passo não mudam. `undefined` apaga a escolha. */
export function comACaraDoRelevo(map: MapData, piso: number, muda: Partial<CaraDoRelevo>): MapData {
  const alturas = alturasDoAndar(map, piso)
  if (alturas === undefined) return map
  // No mapa em que os três ainda andam juntos, mudar só o mato deixa as árvores e as pedras onde estavam.
  const soltas = muda.mato === undefined || muda.mato === alturas.cara.mato ? {} : plantasDaCara(alturas.cara)
  const cara: CaraDoRelevo = { ...alturas.cara, ...soltas, ...muda }
  if (cara.neveAcimaDe === undefined) delete cara.neveAcimaDe
  if (cara.corDaPedra === undefined) delete cara.corDaPedra
  return SO_PINTA.every((k) => cara[k] === alturas.cara[k]) ? map : comAlturas(map, piso, { ...alturas, cara })
}

/** O que o pincel de plantas fez no andar. A altura e o passo são os mesmos: a malha pronta serve, e o traço não pesa num mapa grande. */
export function comPlantasDaMao(map: MapData, piso: number, plantasDaMao: PlantasDaMao | undefined): MapData {
  const cena = cenaDoRelevo(map, piso)
  const { plantasDaMao: antes, ...alturas } = cena.piso
  if (antes === plantasDaMao) return map
  const novo: AlturasDoPiso = { ...alturas, ...(plantasDaMao === undefined ? {} : { plantasDaMao }) }
  soMudaramAsPlantas(cena.piso, novo, cena.medida)
  return comAlturas(map, piso, novo)
}

/** O chão do andar inteiro. `undefined` = o que o mapa já tem. */
export function comABase(map: MapData, piso: number, base: MaterialDoRelevo | undefined): MapData {
  const { base: antes, ...alturas } = cenaDoRelevo(map, piso).piso
  return antes === base ? map : comAlturas(map, piso, base === undefined ? alturas : { ...alturas, base })
}
