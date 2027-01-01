/**
 * O RELEVO SEM O QUE O MESTRE ESCONDE: a mesma conta para a tela da jogadora e para o que a segura, como na caverna
 * (`cavernaEscondida.ts`). Onde há segredo, ela tem de ver o que veria se ele não existisse:
 * - a montanha, a escada e a ponte que MORAM na zona oculta ou na sala secreta fechada saem inteiras, e as que passam por elas ficam
 *   inteiras: a altura da montanha sai do meio e do raio dela, e cortada ela mudaria de forma do lado de fora;
 * - o penhasco e o rio vão como caminho; a pincelada, a tinta e o lago, casa por casa; o alto da muralha, como área (`formaNoLugar.ts`);
 * - o andar em que a sala secreta foi assentada sai com ela, e o morro segue como se ali não houvesse sala;
 * - a planta e a pedra que o mestre pôs ou tirou à mão vão quadrado por quadrado, como a pincelada;
 * - o rio e o lago que não vão para a tela dela levam junto a garganta que cavaram: canal sem água contaria que ali corre um rio.
 * O resto do relevo é refeito sem eles, pela conta de sempre. Pura.
 */
import type { Agua, MapData, Region, RegionPoint } from '../../types/map'
import type { AlturasDoPiso, BlocoDoRelevo, CaraDasAlturas, FormaDoRelevo, ManchaDeCelulas, PatamarDoRelevo, PlantasDaMao } from '../../types/mapa/relevo'
import { LADO_DO_BLOCO, lugarDoBloco } from '../../regras/caverna/malha'
import type { Ponto } from '../../regras/cidade/contas'
import { celula, colunaDe, gravarBlocoVisto, gravarMancha, lerBlocoVisto, lerMancha, linhaDe, type CelulasVistas } from '../../regras/relevo/celulas'
import type { MalhaDoRelevo } from '../../regras/relevo/malha'
import { degrausDaMontanha, degrausDoPenhasco } from '../../regras/relevo/montanha'
import { PLANTAS } from '../../regras/relevo/plantasNaMalha'
import { alturaDaCelula, restoDaCelula } from '../../regras/relevo/vista'
import { dentroDoAnel } from '../faixasDoPoligono'
import { chaveDosObjetos } from './cortesDaZona'
import { formaNoLugar, type FormaNoLugar } from './formaNoLugar'
import { lugaresDaLinha, mesmaPassagem, mora } from './trechosDoRelevo'

/** O que ela conhece do relevo do andar: a cara de agora, com as passagens em pedaços vistos, e as células. */
export interface RelevoLembrado {
  readonly cara: CaraDasAlturas
  readonly blocos: readonly BlocoDoRelevo[]
}

type Lugar = (p: RegionPoint) => boolean
type MapaDoAndar = Pick<MapData, 'alturas' | 'aguas' | 'grid'>
type FormaComAgua = Extract<FormaDoRelevo, { readonly agua: string }>

/** Quantos lugares de uma forma se olham para saber onde ela mora. */
const AMOSTRAS = 500

function espalhadas(mancha: ManchaDeCelulas): Ponto[] {
  const celulas = lerMancha(mancha) ?? []
  const passo = Math.max(1, Math.ceil(celulas.length / AMOSTRAS))
  const o: Ponto[] = []
  for (let k = 0; k < celulas.length; k += passo) o.push([(colunaDe(celulas[k]) + 0.5) / 2, (linhaDe(celulas[k]) + 0.5) / 2])
  return o
}

const temAgua = (f: FormaDoRelevo): f is FormaComAgua => f.tipo === 'rio' || f.tipo === 'lago'

/** As águas do relevo que não vão para a tela dela: quem decide é a água, pela mesma régua que a tira do recorte, e não a forma. */
function aguasQueSaem({ alturas = [], aguas = [] }: MapaDoAndar, escondida: (agua: Agua) => boolean): ReadonlySet<string> {
  const porId = new Map(aguas.map((a) => [a.id, a]))
  return new Set(alturas.flatMap(({ formas }) => formas.filter(temAgua).flatMap((f) => {
    const agua = porId.get(f.agua)
    return agua === undefined || agua.secret === true || escondida(agua) ? [f.agua] : []
  })))
}

/** Lugares da forma, em quadrados. */
function lugaresDe(f: Exclude<FormaDoRelevo, FormaComAgua>): Ponto[] {
  if (f.tipo === 'pincel' || f.tipo === 'tinta') return espalhadas(f.celulas)
  if (f.tipo === 'passagem' || f.tipo === 'ponte') return lugaresDaLinha(f)
  if (f.tipo === 'muralha') return f.altos.flat()
  const { i0, j0, L, A, degrau } = f.tipo === 'montanha' ? degrausDaMontanha(f) : degrausDoPenhasco(f)
  const passo = Math.max(1, Math.ceil(Math.sqrt((L * A) / AMOSTRAS)))
  const o: Ponto[] = []
  for (let j = 0; j < A; j += passo) for (let i = 0; i < L; i += passo) if (degrau[j * L + i] !== 0) o.push([(i0 + i + 0.5) / 2, (j0 + j + 0.5) / 2])
  return o
}

const ORIGEM: RegionPoint = { x: 0, y: 0 }
const emPx = (pontos: readonly Ponto[], grade: number): RegionPoint[] => pontos.map(([x, y]) => ({ x: x * grade, y: y * grade }))
const emQuadrados = (pontos: readonly RegionPoint[], grade: number): Ponto[] => pontos.map(({ x, y }) => [x / grade, y / grade])

/** A mancha como ela é para quem não sabe do lugar; `null` = nada. `lado` = o de cada casa dela, em px. */
function manchaDeFora(mancha: ManchaDeCelulas, lado: number, forma: FormaNoLugar): ManchaDeCelulas | null {
  const tem = new Set(lerMancha(mancha) ?? [])
  const caixa = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const q of tem) {
    caixa.minX = Math.min(caixa.minX, colunaDe(q))
    caixa.maxX = Math.max(caixa.maxX, colunaDe(q))
    caixa.minY = Math.min(caixa.minY, linhaDe(q))
    caixa.maxY = Math.max(caixa.maxY, linhaDe(q))
  }
  const deDentro = tem.size === 0 ? [] : forma.casas({ lado, origem: ORIGEM, caixa, em: (x, y) => (tem.has(celula(x, y)) ? true : undefined) })
  if (deDentro.every(({ x, y, tem: fica }) => tem.has(celula(x, y)) === (fica === true))) return mancha
  for (const { x, y, tem: fica } of deDentro) {
    if (fica === true) tem.add(celula(x, y))
    else tem.delete(celula(x, y))
  }
  return gravarMancha(tem)
}

/** O que o pincel de plantas fez, sem o que é do lugar fechado. Ali vale o que se veria sem ele: nem a mais, nem a menos. */
function plantasDeFora(daMao: PlantasDaMao, grade: number, escondido: Lugar, forma: FormaNoLugar | null): PlantasDaMao | undefined {
  const o: PlantasDaMao = {}
  let mudou = false
  for (const faz of ['poe', 'tira'] as const) { // `as const`: os nomes são os das duas listas
    const manchas: NonNullable<PlantasDaMao['poe']> = {}
    for (const planta of PLANTAS) {
      const mancha = daMao[faz]?.[planta]
      if (mancha === undefined) continue
      const tem = lerMancha(mancha) ?? []
      const ficam = tem.filter((q) => !escondido({ x: (colunaDe(q) + 0.5) * grade, y: (linhaDe(q) + 0.5) * grade }))
      const deFora = forma !== null ? manchaDeFora(mancha, grade, forma) : ficam.length === tem.length ? mancha : gravarMancha(ficam)
      if (deFora !== mancha) mudou = true
      if (deFora !== null) manchas[planta] = deFora
    }
    if (Object.keys(manchas).length > 0) o[faz] = manchas
  }
  return !mudou ? daMao : Object.keys(o).length === 0 ? undefined : o
}

/** A forma do relevo num lugar fechado; `null` = não vai. */
function formaDeFora(f: FormaDoRelevo, grade: number, forma: FormaNoLugar): FormaDoRelevo | null {
  if (!temAgua(f)) {
    const lugares = emPx(lugaresDe(f), grade)
    if (forma.mora(lugares, lugares)) return null
  }
  switch (f.tipo) {
    case 'pincel':
    case 'tinta':
    case 'lago': {
      const celulas = manchaDeFora(f.celulas, grade / 2, forma)
      if (celulas === null || celulas === f.celulas) return celulas === null ? null : f
      if (f.tipo !== 'lago') return { ...f, celulas }
      const { pintado: _oPintado, ...lago } = f
      return { ...lago, celulas }
    }
    case 'penhasco':
    case 'rio': {
      // O contorno redesenhado à mão é uma área, como a da montanha: cortado, ele contaria onde o lugar fechado começa.
      if (f.tipo === 'penhasco' && f.area !== undefined) return f
      const linha = emPx(f.linha, grade)
      const ficam = forma.pontas(linha)
      return ficam === null ? null : ficam === linha ? f : { ...f, linha: emQuadrados(ficam, grade) }
    }
    case 'muralha': {
      const altos = f.altos.flatMap((alto) => {
        const anel = emPx(alto, grade)
        const deFora = forma.contorno(anel)
        return deFora === null ? [] : [deFora === anel ? alto : emQuadrados(deFora, grade)]
      })
      return altos.length === 0 ? null : altos.length === f.altos.length && altos.every((alto, i) => alto === f.altos[i]) ? f : { ...f, altos }
    }
    case 'montanha':
    case 'passagem':
    case 'ponte':
      return f
  }
}

/** `forma` = a regra do lugar fechado; `null` com o pincel de revelar, em que sai o que tem a maior parte lá. */
function semOQueMora(alturas: AlturasDoPiso[], escondido: Lugar, secas: ReadonlySet<string>, patamarSai: (p: PatamarDoRelevo) => boolean, forma: FormaNoLugar | null): AlturasDoPiso[] {
  const novas = alturas.map((piso) => {
    const formas = piso.formas.flatMap((f): FormaDoRelevo[] => {
      if (temAgua(f) && secas.has(f.agua)) return []
      const deFora = forma !== null ? formaDeFora(f, piso.grade, forma) : temAgua(f) || !mora(lugaresDe(f), piso.grade, escondido) ? f : null
      return deFora === null ? [] : [deFora]
    })
    const patamares = piso.patamares?.filter((p) => !patamarSai(p) && !mora(espalhadas(p.celulas), piso.grade, escondido))
    const { plantasDaMao: daMao, ...semAMao } = piso
    const plantasDaMao = daMao === undefined ? undefined : plantasDeFora(daMao, piso.grade, escondido, forma)
    if (formas.length === piso.formas.length && formas.every((f, i) => f === piso.formas[i]) && patamares?.length === piso.patamares?.length && plantasDaMao === daMao) return piso
    return { ...semAMao, formas, ...(patamares === undefined ? {} : { patamares }), ...(plantasDaMao === undefined ? {} : { plantasDaMao }) }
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

/** `chave` diz qual é a zona, e `aguaMora`, se a água é de lá. `forma`: a regra dela; ausente ou `null`, vale a maioria. */
export function alturasSemAZona(map: MapaDoAndar, chave: string, escondido: Lugar, aguaMora: (agua: Agua) => boolean, forma: FormaNoLugar | null = null): AlturasDoPiso[] | undefined {
  const { alturas } = map
  if (alturas === undefined) return undefined
  const secas = aguasQueSaem(map, aguaMora)
  return guardado(alturas, `zona:${chave}|${[...secas].join(',')}`, () => semOQueMora(alturas, escondido, secas, NENHUM, forma))
}

/** Sem o que é das salas secretas que seguem fechadas, e sem o rio e o lago que a jogadora não recebe. `veOChao`: a camada em que a água mora. */
export function alturasSemASecreta(map: MapaDoAndar, fechadas: readonly Region[], veOChao: boolean): AlturasDoPiso[] | undefined {
  const { alturas, grid } = map
  if (alturas === undefined) return undefined
  const naSala: Lugar = (p) => fechadas.some((r) => dentroDoAnel(p, r.points))
  const forma = formaNoLugar(fechadas, naSala, grid)
  const secas = aguasQueSaem(map, (agua) => !veOChao || forma.agua(agua) === null)
  if (fechadas.length === 0 && secas.size === 0) return alturas
  const ids = new Set(fechadas.map((r) => r.id))
  return guardado(alturas, `secreta:${chaveDosObjetos(fechadas.map((r) => r.points))}|${[...secas].join(',')}`, () =>
    semOQueMora(alturas, naSala, secas, ({ sala }) => sala !== undefined && ids.has(sala), forma))
}

// ---------------------------------------------------------------- a lembrança

type CelulaLembrada = readonly [altura: number, resto: number, plantas: number]
const plantasEm = ({ plantas }: { readonly plantas?: Uint16Array }, q: number): number => plantas?.[q] ?? 0

/** As células de um bloco lembrado, com o lugar de cada uma na malha. Devolve o próprio bloco quando nada muda. */
function trocarNoBloco(bloco: BlocoDoRelevo, { L, A }: MalhaDoRelevo, troca: (q: number, ...antes: CelulaLembrada) => CelulaLembrada | null): BlocoDoRelevo {
  const lugar = lugarDoBloco(bloco.id)
  const celulas = lerBlocoVisto(bloco)
  if (lugar === null || celulas === null) return bloco
  const [i0, j0] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
  let novas: Required<CelulasVistas> | null = null
  for (let c = 0; c < celulas.alturas.length; c += 1) {
    if (celulas.alturas[c] === 0) continue
    const [i, j] = [i0 + (c % LADO_DO_BLOCO), j0 + Math.floor(c / LADO_DO_BLOCO)]
    if (i >= L || j >= A) continue
    const nova = troca(j * L + i, celulas.alturas[c], celulas.resto[c], plantasEm(celulas, c))
    if (nova === null || (nova[0] === celulas.alturas[c] && nova[1] === celulas.resto[c] && nova[2] === plantasEm(celulas, c))) continue
    novas ??= { alturas: celulas.alturas.slice(), resto: celulas.resto.slice(), plantas: celulas.plantas?.slice() ?? new Uint16Array(celulas.alturas.length) }
    novas.alturas[c] = nova[0]
    novas.resto[c] = nova[1]
    novas.plantas[c] = nova[2]
  }
  return novas === null ? bloco : gravarBlocoVisto(bloco.id, novas)
}

/** A lembrança de um lugar que a zona passou a esconder: onde o relevo do mestre muda sem ela, vale o de sem ela. */
export function lembradoSemAZona(lembrado: RelevoLembrado, inteira: MalhaDoRelevo, semEla: MalhaDoRelevo): RelevoLembrado {
  const mudou = (q: number): boolean => alturaDaCelula(inteira, q) !== alturaDaCelula(semEla, q) || restoDaCelula(inteira, q) !== restoDaCelula(semEla, q) || plantasEm(inteira, q) !== plantasEm(semEla, q)
  const blocos = lembrado.blocos.map((b) => trocarNoBloco(b, semEla, (q) => (mudou(q) ? [alturaDaCelula(semEla, q), restoDaCelula(semEla, q), plantasEm(semEla, q)] : null)))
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
    return [trocarNoBloco(b, malha, (q, altura, resto, plantas) => {
      const c = (Math.floor(q / malha.L) - j0) * LADO_DO_BLOCO + (q % malha.L) - i0
      return altura === lt.alturas[c] && resto === lt.resto[c] && plantas === plantasEm(lt, c) ? [la.alturas[c], la.resto[c], plantasEm(la, c)] : null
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
    return gravarBlocoVisto(b.id, { alturas: a.alturas.map((v, c) => (v === 0 ? n.alturas[c] : v)), resto: a.resto.map((v, c) => (a.alturas[c] === 0 ? n.resto[c] : v)), ...(a.plantas === undefined && n.plantas === undefined ? {} : { plantas: Uint16Array.from(a.alturas, (v, c) => plantasEm(v === 0 ? n : a, c)) }) })
  })
  const tem = new Set(antigo.blocos.map((b) => b.id))
  const deNovo = novo.cara.passagens.filter((p) => !antigo.cara.passagens.some((o) => mesmaPassagem(p, o) || mesmaPassagem(o, p)))
  const passagens = [...antigo.cara.passagens, ...deNovo].map((p, i) => ({ ...p, id: `p${i + 1}` }))
  return { cara: { ...antigo.cara, passagens }, blocos: [...doisLados, ...novo.blocos.filter((b) => !tem.has(b.id))] }
}
