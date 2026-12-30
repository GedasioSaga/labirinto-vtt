/**
 * O RELEVO SEM O QUE O MESTRE ESCONDE: a mesma conta para a tela da jogadora e para o que a segura, como na caverna
 * (`cavernaEscondida.ts`). Onde há segredo, ela tem de ver o que veria se ele não existisse:
 * - a montanha, o penhasco, a pincelada, a escada e a ponte que MORAM na zona oculta ou na sala secreta fechada saem inteiros; o
 *   que só passa por elas fica inteiro;
 * - o andar em que a sala secreta foi assentada sai com ela, e o morro segue como se ali não houvesse sala.
 * O resto do relevo é refeito sem eles, pela conta de sempre. Pura.
 */
import type { MapData, Region, RegionPoint } from '../../types/map'
import type { AlturasDoPiso, BlocoDoRelevo, CaraDasAlturas, FormaDoRelevo, ManchaDeCelulas, PatamarDoRelevo } from '../../types/mapa/relevo'
import { LADO_DO_BLOCO, lugarDoBloco } from '../../regras/caverna/malha'
import type { Ponto } from '../../regras/cidade/contas'
import { colunaDe, gravarBlocoVisto, lerBlocoVisto, lerMancha, linhaDe, SOMA_DA_ALTURA } from '../../regras/relevo/celulas'
import type { MalhaDoRelevo } from '../../regras/relevo/malha'
import { degrausDaMontanha, degrausDoPenhasco } from '../../regras/relevo/montanha'
import { restoDaCelula } from '../../regras/relevo/vista'
import { dentroDoAnel } from '../faixasDoPoligono'
import { chaveDosObjetos } from './cortesDaZona'
import { mesmaPassagem } from './trechosDoRelevo'

/** O que ela conhece do relevo do andar: a cara de agora, com as passagens em pedaços vistos, e as células. */
export interface RelevoLembrado {
  readonly cara: CaraDasAlturas
  readonly blocos: readonly BlocoDoRelevo[]
}

type Lugar = (p: RegionPoint) => boolean
type MapaDoAndar = Pick<MapData, 'alturas'>

/** Quantos lugares de uma forma se olham para saber onde ela mora. */
const AMOSTRAS = 500
const NA_LINHA = 9

function espalhadas(mancha: ManchaDeCelulas): Ponto[] {
  const celulas = lerMancha(mancha) ?? []
  const passo = Math.max(1, Math.ceil(celulas.length / AMOSTRAS))
  const o: Ponto[] = []
  for (let k = 0; k < celulas.length; k += passo) o.push([(colunaDe(celulas[k]) + 0.5) / 2, (linhaDe(celulas[k]) + 0.5) / 2])
  return o
}

/** Lugares da forma, em quadrados. */
function lugaresDe(f: FormaDoRelevo): Ponto[] {
  if (f.tipo === 'pincel' || f.tipo === 'tinta') return espalhadas(f.celulas)
  if (f.tipo === 'passagem' || f.tipo === 'ponte') return Array.from({ length: NA_LINHA }, (_, k): Ponto => [f.a[0] + ((f.b[0] - f.a[0]) * k) / (NA_LINHA - 1), f.a[1] + ((f.b[1] - f.a[1]) * k) / (NA_LINHA - 1)])
  const { i0, j0, L, A, degrau } = f.tipo === 'montanha' ? degrausDaMontanha(f) : degrausDoPenhasco(f)
  const passo = Math.max(1, Math.ceil(Math.sqrt((L * A) / AMOSTRAS)))
  const o: Ponto[] = []
  for (let j = 0; j < A; j += passo) for (let i = 0; i < L; i += passo) if (degrau[j * L + i] !== 0) o.push([(i0 + i + 0.5) / 2, (j0 + j + 0.5) / 2])
  return o
}

const mora = (lugares: readonly Ponto[], grade: number, escondido: Lugar): boolean => lugares.length > 0 && lugares.filter(([x, y]) => escondido({ x: x * grade, y: y * grade })).length * 2 > lugares.length

function semOQueMora(alturas: AlturasDoPiso[], escondido: Lugar, patamarSai: (p: PatamarDoRelevo) => boolean): AlturasDoPiso[] {
  const novas = alturas.map((piso) => {
    const formas = piso.formas.filter((f) => !mora(lugaresDe(f), piso.grade, escondido))
    const patamares = piso.patamares?.filter((p) => !patamarSai(p) && !mora(espalhadas(p.celulas), piso.grade, escondido))
    if (formas.length === piso.formas.length && patamares?.length === piso.patamares?.length) return piso
    return { ...piso, formas, ...(patamares === undefined ? {} : { patamares }) }
  })
  return novas.every((a, i) => a === alturas[i]) ? alturas : novas
}

const MAX_CORTES = 8
const cortes = new WeakMap<AlturasDoPiso[], Map<string, AlturasDoPiso[]>>()

/** O corte guardado pela própria lista: enquanto o segredo não muda, volta o mesmo, e a malha dele também. */
function guardado(alturas: AlturasDoPiso[], chave: string, cortar: () => AlturasDoPiso[]): AlturasDoPiso[] {
  const daLista = cortes.get(alturas) ?? new Map<string, AlturasDoPiso[]>()
  cortes.set(alturas, daLista)
  const pronto = daLista.get(chave)
  if (pronto !== undefined) return pronto
  const novo = cortar()
  if (daLista.size >= MAX_CORTES) daLista.clear()
  daLista.set(chave, novo)
  return novo
}

const NENHUM = (): boolean => false

/** `chave` diz qual é a zona. */
export const alturasSemAZona = ({ alturas }: MapaDoAndar, chave: string, escondido: Lugar): AlturasDoPiso[] | undefined =>
  alturas === undefined ? undefined : guardado(alturas, `zona:${chave}`, () => semOQueMora(alturas, escondido, NENHUM))

/** Sem o que é das salas secretas que seguem fechadas. */
export function alturasSemASecreta({ alturas }: MapaDoAndar, fechadas: readonly Region[]): AlturasDoPiso[] | undefined {
  if (alturas === undefined || fechadas.length === 0) return alturas
  const ids = new Set(fechadas.map((r) => r.id))
  return guardado(alturas, `secreta:${chaveDosObjetos(fechadas.map((r) => r.points))}`, () =>
    semOQueMora(alturas, (p) => fechadas.some((r) => dentroDoAnel(p, r.points)), ({ sala }) => sala !== undefined && ids.has(sala)))
}

// ---------------------------------------------------------------- a lembrança

/** As células de um bloco lembrado, com o lugar de cada uma na malha. Devolve o próprio bloco quando nada muda. */
function trocarNoBloco(bloco: BlocoDoRelevo, { L, A }: MalhaDoRelevo, troca: (q: number, altura: number, resto: number) => readonly [altura: number, resto: number] | null): BlocoDoRelevo {
  const lugar = lugarDoBloco(bloco.id)
  const celulas = lerBlocoVisto(bloco)
  if (lugar === null || celulas === null) return bloco
  const [i0, j0] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
  let novas: { alturas: Uint8Array; resto: Uint8Array } | null = null
  for (let c = 0; c < celulas.alturas.length; c += 1) {
    if (celulas.alturas[c] === 0) continue
    const [i, j] = [i0 + (c % LADO_DO_BLOCO), j0 + Math.floor(c / LADO_DO_BLOCO)]
    if (i >= L || j >= A) continue
    const nova = troca(j * L + i, celulas.alturas[c], celulas.resto[c])
    if (nova === null || (nova[0] === celulas.alturas[c] && nova[1] === celulas.resto[c])) continue
    novas ??= { alturas: celulas.alturas.slice(), resto: celulas.resto.slice() }
    novas.alturas[c] = nova[0]
    novas.resto[c] = nova[1]
  }
  return novas === null ? bloco : gravarBlocoVisto(bloco.id, novas)
}

/** A lembrança de um lugar que a zona passou a esconder: onde o relevo do mestre muda sem ela, vale o de sem ela. */
export function lembradoSemAZona(lembrado: RelevoLembrado, inteira: MalhaDoRelevo, semEla: MalhaDoRelevo): RelevoLembrado {
  const mudou = (q: number): boolean => inteira.H[q] !== semEla.H[q] || restoDaCelula(inteira, q) !== restoDaCelula(semEla, q)
  const blocos = lembrado.blocos.map((b) => trocarNoBloco(b, semEla, (q) => (mudou(q) ? [semEla.H[q] + SOMA_DA_ALTURA, restoDaCelula(semEla, q)] : null)))
  const sairam = [...inteira.passagens, ...inteira.pontes].filter((p) => ![...semEla.passagens, ...semEla.pontes].some((o) => mesmaPassagem(p, o)))
  const passagens = lembrado.cara.passagens.filter((t) => !sairam.some((p) => mesmaPassagem(t, p)))
  if (blocos.every((b, i) => b === lembrado.blocos[i]) && passagens.length === lembrado.cara.passagens.length) return lembrado
  return { cara: { ...lembrado.cara, passagens }, blocos }
}

/** A lembrança depois do recorte com o que a zona só tapou de volta: a célula que ela não viu de novo é a que lembrava. */
export function comORelevoDeVolta(agora: RelevoLembrado | undefined, antes: RelevoLembrado, tapado: RelevoLembrado, malha: MalhaDoRelevo): RelevoLembrado {
  if (agora === undefined || agora.cara.grade !== antes.cara.grade) return agora ?? antes
  const [deAntes, doTapado, deAgora] = [antes, tapado, agora].map((v) => new Map(v.blocos.map((b) => [b.id, b])))
  const blocos = [...new Set([...deAgora.keys(), ...deAntes.keys()])].flatMap((id): BlocoDoRelevo[] => {
    const [a, t, b] = [deAntes.get(id), doTapado.get(id), deAgora.get(id)]
    if (a === undefined || t === undefined) return b === undefined ? [] : [b]
    if (b === undefined) return [a]
    const [la, lt] = [lerBlocoVisto(a), lerBlocoVisto(t)]
    if (la === null || lt === null || a === t) return [b]
    const [i0, j0] = (lugarDoBloco(id) ?? [0, 0]).map((v) => v * LADO_DO_BLOCO)
    return [trocarNoBloco(b, malha, (q, altura, resto) => {
      const c = (Math.floor(q / malha.L) - j0) * LADO_DO_BLOCO + (q % malha.L) - i0
      return altura === lt.alturas[c] && resto === lt.resto[c] ? [la.alturas[c], la.resto[c]] : null
    })]
  })
  const voltam = antes.cara.passagens.filter((p) => !tapado.cara.passagens.includes(p) && !agora.cara.passagens.some((o) => mesmaPassagem(p, o)))
  const usados = new Set(agora.cara.passagens.map((p) => p.id))
  return { cara: { ...agora.cara, passagens: [...agora.cara.passagens, ...voltam.filter((p) => !usados.has(p.id))] }, blocos }
}

/** Duas lembranças numa: a de `antigo` vale, e `novo` só diz o que ela não conhecia. */
export function relevosSomados(antigo: RelevoLembrado | undefined, novo: RelevoLembrado | undefined): RelevoLembrado | undefined {
  if (antigo === undefined || novo === undefined || antigo.cara.grade !== novo.cara.grade) return antigo ?? novo
  const doNovo = new Map(novo.blocos.map((b) => [b.id, b]))
  const doisLados = antigo.blocos.map((b) => {
    const [a, n] = [lerBlocoVisto(b), lerBlocoVisto(doNovo.get(b.id) ?? b)]
    if (a === null || n === null || a === n || !a.alturas.some((v, c) => v === 0 && n.alturas[c] !== 0)) return b
    return gravarBlocoVisto(b.id, { alturas: a.alturas.map((v, c) => (v === 0 ? n.alturas[c] : v)), resto: a.resto.map((v, c) => (a.alturas[c] === 0 ? n.resto[c] : v)) })
  })
  const tem = new Set(antigo.blocos.map((b) => b.id))
  const deNovo = novo.cara.passagens.filter((p) => !antigo.cara.passagens.some((o) => mesmaPassagem(p, o) || mesmaPassagem(o, p)))
  const passagens = [...antigo.cara.passagens, ...deNovo].map((p, i) => ({ ...p, id: `p${i + 1}` }))
  return { cara: { ...antigo.cara, passagens }, blocos: [...doisLados, ...novo.blocos.filter((b) => !tem.has(b.id))] }
}
