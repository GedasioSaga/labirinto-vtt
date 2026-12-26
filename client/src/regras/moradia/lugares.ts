import { mesmaEstrutura } from '../../lib/caminhamento/malha'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { findContainingRoom } from '../../lib/roomNesting'
import { stairMidpoint } from '../../lib/stairCurve'
import type { MapData, Prop, Region, Wall } from '../../types/map'
import type { LugarDaMoradia } from '../../types/mapa/moradia'
import { comodosDaCasa, comodosDosPisos } from '../interior/aplicar'
import { casaDeParedes, casinhaDe, espacoDoPiso, meioDaCasinha, type EspacoDoPiso } from './espacoDeParedes'
import { camasDoMapa, leitosDaCama, type Leito } from './leitos'

/*
 * OS LUGARES DA CENA (População usa os cômodos, 26/12/2026): as casas e as lojas que o mapa já tem, achadas pelas camas e
 * pelos balcões. Um lugar é:
 * - uma Sala com as sub-salas dela, mais as Salas dos outros pisos que ficam em cima ou embaixo;
 * - ou, sem Sala desenhada, o espaço fechado por paredes, com os cômodos ligados por porta (`espacoDeParedes.ts`);
 * - e os dois andares ligados por escada, quando um deles é só de paredes.
 * Nada é gravado: "dorme N" sai das camas de agora, então mudar a planta ou tirar a cama muda o número.
 */

/** A Sala de fora maior que isto, em casas da grade, é bairro ou vila, e não a casa: a de dentro conta sozinha. */
export const MAIOR_SALA_DE_CASA_CASAS = 500

/** Uma parte do lugar: num piso, a Sala de fora com as de dentro, ou as casinhas do espaço de paredes. */
export type ParteDoLugar =
  | { readonly tipo: 'sala'; readonly piso: number; readonly raiz: Region; readonly salas: readonly Region[] }
  | { readonly tipo: 'paredes'; readonly piso: number; readonly espaco: EspacoDoPiso; readonly casinhas: ReadonlySet<number> }

export interface LugarDaCena {
  /** Estável enquanto a planta não muda: `sala:<id>` ou `paredes:<piso>:<casinha>`. */
  readonly id: string
  /** Como o mapa guarda este lugar (`MapData.moradia`). */
  readonly ref: LugarDaMoradia
  /** O nome da Sala; `''` se ela não tem nome ou o lugar é só de paredes (a tela numera). */
  readonly nome: string
  readonly partes: readonly ParteDoLugar[]
  readonly pisos: readonly number[]
  readonly camas: readonly Prop[]
  /** As vagas de dormir, com as que ninguém divide primeiro: `leitos.length` é o "dorme N". */
  readonly leitos: readonly Leito[]
  readonly balcoes: readonly Prop[]
  /** A planta gravada tem um cômodo de loja. */
  readonly comodoDeLoja: boolean
}

type MapaDosLugares = Pick<MapData, 'props' | 'regions' | 'walls' | 'stairs' | 'grid' | 'width' | 'height'>

/** Um pedaço de um piso, antes de juntar os andares. */
interface No {
  readonly chave: string
  readonly parte: ParteDoLugar
}

function areaEmCasas(sala: Region, grid: number): number {
  let soma = 0
  sala.points.forEach((p, i) => {
    const q = sala.points[(i + 1) % sala.points.length] ?? p
    soma += p.x * q.y - q.x * p.y
  })
  return Math.abs(soma) / 2 / (grid * grid)
}

/** O balcão: quem serve fica de um lado e o freguês do outro (`usoDoObjeto`). */
export function ehBalcao(prop: Pick<Prop, 'mobilia'>): boolean {
  return prop.mobilia !== undefined && usoDoObjeto(prop.mobilia)?.papel === 'balcao'
}

/** A Sala tem um cômodo de loja na planta gravada. */
function temComodoDeLoja(sala: Region): boolean {
  return sala.planta?.comodos.some((c) => c.uso === 'loja') === true
}

/** Quem acha o pedaço de um ponto, com o que já foi montado guardado: uma cidade tem cem camas na mesma conta. */
class Achador {
  private readonly salasDoPiso = new Map<number, Region[]>()
  private readonly espacos: Map<number, EspacoDoPiso>
  private readonly nos = new Map<string, No>()
  private readonly noDaCasinha = new Map<string, No | null>()

  constructor(
    private readonly map: MapaDosLugares,
    espacos: Map<number, EspacoDoPiso>,
  ) {
    this.espacos = espacos
  }

  private salas(piso: number): Region[] {
    let lista = this.salasDoPiso.get(piso)
    if (lista === undefined) {
      lista = this.map.regions.filter((r) => pisoDe(r) === piso)
      this.salasDoPiso.set(piso, lista)
    }
    return lista
  }

  espaco(piso: number): EspacoDoPiso {
    let espaco = this.espacos.get(piso)
    if (espaco === undefined) {
      espaco = espacoDoPiso(this.map, piso)
      this.espacos.set(piso, espaco)
    }
    return espaco
  }

  /** A Sala que é a casa de `sala`: sobe até a de fora, sem virar a vila inteira. A que tem planta gravada já é a casa. */
  raizDe(sala: Region): Region {
    let raiz = sala
    while (raiz.planta === undefined && raiz.parentId !== undefined) {
      const mae = this.map.regions.find((r) => r.id === raiz.parentId)
      if (mae === undefined || mae.room === undefined || pisoDe(mae) !== pisoDe(sala) || areaEmCasas(mae, this.map.grid) > MAIOR_SALA_DE_CASA_CASAS) break
      raiz = mae
    }
    return raiz
  }

  noDaSala(sala: Region): No {
    const raiz = this.raizDe(sala)
    const chave = `sala:${raiz.id}`
    const antes = this.nos.get(chave)
    if (antes !== undefined) return antes
    const no: No = { chave, parte: { tipo: 'sala', piso: pisoDe(raiz), raiz, salas: comodosDaCasa(this.map, raiz.id) } }
    this.nos.set(chave, no)
    return no
  }

  /** O pedaço do ponto: a Sala em que está, senão o espaço fechado por paredes; `null` = na rua. */
  noDoPonto(piso: number, x: number, y: number): No | null {
    const sala = findContainingRoom(this.salas(piso), [{ x, y }])
    if (sala !== null) return this.noDaSala(sala)
    const espaco = this.espaco(piso)
    const inicio = casinhaDe(espaco, x, y)
    const guardada = `${piso}:${inicio}`
    const antes = this.noDaCasinha.get(guardada)
    if (antes !== undefined) return antes
    const casinhas = casaDeParedes(espaco, inicio, (i) => findContainingRoom(this.salas(piso), [meioDaCasinha(espaco, i)]) !== null)
    if (casinhas === null) {
      this.noDaCasinha.set(guardada, null)
      return null
    }
    let menor = inicio
    for (const i of casinhas) if (i < menor) menor = i
    const no: No = { chave: `paredes:${piso}:${menor}`, parte: { tipo: 'paredes', piso, espaco, casinhas } }
    for (const i of casinhas) this.noDaCasinha.set(`${piso}:${i}`, no)
    this.nos.set(no.chave, no)
    return no
  }
}

/** O ponto está no lugar, naquele piso. */
export function pontoNoLugar(lugar: Pick<LugarDaCena, 'partes'>, piso: number, x: number, y: number): boolean {
  return lugar.partes.some((parte) => {
    if (parte.piso !== piso) return false
    if (parte.tipo === 'sala') return findContainingRoom([parte.raiz], [{ x, y }]) !== null
    return parte.casinhas.has(casinhaDe(parte.espaco, x, y))
  })
}

/** Junta os pedaços que são o mesmo prédio: quem aponta para quem, até a ponta. */
class Uniao {
  private readonly de = new Map<string, string>()

  raiz(chave: string): string {
    let atual = chave
    for (let mae = this.de.get(atual); mae !== undefined; mae = this.de.get(atual)) atual = mae
    return atual
  }

  juntar(a: string, b: string): void {
    const [ra, rb] = [this.raiz(a), this.raiz(b)]
    if (ra !== rb) this.de.set(ra, rb)
  }
}

/**
 * O ponto que guarda um espaço de paredes: a casinha dele mais perto do meio. Longe das paredes, então puxar uma delas não o
 * deixa do lado de fora.
 */
function pontoDoMeio(espaco: EspacoDoPiso, casinhas: ReadonlySet<number>): { x: number; y: number } {
  let [somaC, somaL] = [0, 0]
  for (const i of casinhas) {
    somaC += i % espaco.colunas
    somaL += Math.floor(i / espaco.colunas)
  }
  const [c, l] = [somaC / casinhas.size, somaL / casinhas.size]
  let [melhor, distancia] = [0, Number.MAX_VALUE]
  for (const i of casinhas) {
    const d = Math.hypot((i % espaco.colunas) - c, Math.floor(i / espaco.colunas) - l)
    if (d < distancia) [melhor, distancia] = [i, d]
  }
  return meioDaCasinha(espaco, melhor)
}

/** O térreo primeiro; depois o andar mais perto dele. */
const porAndar = (a: number, b: number): number => Math.abs(a) - Math.abs(b) || a - b

function montarLugar(nos: readonly No[], camas: readonly Prop[], balcoes: readonly Prop[]): LugarDaCena {
  const partes = nos.map((n) => n.parte).sort((a, b) => porAndar(a.piso, b.piso))
  const primeiro = [...nos].sort((a, b) => porAndar(a.parte.piso, b.parte.piso) || (a.chave < b.chave ? -1 : 1))[0]
  const parte = primeiro?.parte
  const ref: LugarDaMoradia =
    parte === undefined || parte.tipo === 'sala'
      ? { sala: parte?.raiz.id ?? '' }
      : { ...pontoDoMeio(parte.espaco, parte.casinhas), ...(parte.piso === 0 ? {} : { piso: parte.piso }) }
  const leitos = camas.flatMap(leitosDaCama)
  return {
    id: primeiro?.chave ?? '',
    ref,
    nome: parte?.tipo === 'sala' ? (parte.raiz.room?.name.trim() ?? '') : '',
    partes,
    pisos: [...new Set(partes.map((p) => p.piso))],
    camas,
    // Ninguém divide sem querer: a 2ª vaga da cama de casal fica para o fim.
    leitos: [...leitos.filter((l) => !l.dividida), ...leitos.filter((l) => l.dividida)],
    balcoes,
    comodoDeLoja: partes.some((p) => p.tipo === 'sala' && p.salas.some(temComodoDeLoja)),
  }
}

function juntarAndares(map: MapaDosLugares, achador: Achador, nos: Map<string, No>, uniao: Uniao): void {
  const entrar = (no: No): void => {
    nos.set(no.chave, no)
  }
  for (const no of [...nos.values()]) {
    if (no.parte.tipo !== 'sala') continue
    for (const sala of comodosDosPisos(map, no.parte.raiz.id)) {
      const outro = achador.noDaSala(sala)
      entrar(outro)
      uniao.juntar(outro.chave, no.chave)
    }
  }
  // A escada junta os andares quando um deles é só de paredes: entre Salas, quem diz é o "fica em cima" de sempre.
  for (const escada of map.stairs) {
    const leva = escada.levaAoPiso
    const meio = leva === undefined || escada.secret === true || leva === pisoDe(escada) ? null : stairMidpoint(escada)
    if (meio === null || leva === undefined) continue
    const [a, b] = [achador.noDoPonto(pisoDe(escada), meio.x, meio.y), achador.noDoPonto(leva, meio.x, meio.y)]
    if (a === null || b === null || (a.parte.tipo === 'sala' && b.parte.tipo === 'sala')) continue
    if (!nos.has(a.chave) && !nos.has(b.chave)) continue
    entrar(a)
    entrar(b)
    uniao.juntar(a.chave, b.chave)
  }
}

/** O pedaço que o mapa guardou: a Sala pelo id, o espaço de paredes pelo ponto; `null` = não existe mais ou não fecha. */
function noDaRef(map: MapaDosLugares, achador: Achador, ref: LugarDaMoradia): No | null {
  if (!('sala' in ref)) return achador.noDoPonto(ref.piso ?? 0, ref.x, ref.y)
  const sala = map.regions.find((r) => r.id === ref.sala && r.room !== undefined && r.points.length >= 3)
  return sala === undefined ? null : achador.noDaSala(sala)
}

export interface LugaresDaCena {
  readonly lugares: readonly LugarDaCena[]
  /** O lugar de cada referência pedida, na ordem; `null` = não existe mais (a Sala saiu, a parede abriu). */
  readonly dasRefs: readonly (LugarDaCena | null)[]
}

function calcular(map: MapaDosLugares, refs: readonly LugarDaMoradia[], espacos: Map<number, EspacoDoPiso>): LugaresDaCena {
  const achador = new Achador(map, espacos)
  const nos = new Map<string, No>()
  const daPeca = new Map<string, string>()
  const camas = camasDoMapa(map)
  const balcoes = map.props.filter((p) => ehBalcao(p) && p.hidden !== true)
  for (const p of [...camas, ...balcoes]) {
    const no = achador.noDoPonto(pisoDe(p), p.x, p.y)
    if (no === null) continue
    nos.set(no.chave, no)
    daPeca.set(p.id, no.chave)
  }
  const guardados = refs.map((ref) => noDaRef(map, achador, ref))
  for (const no of guardados) if (no !== null) nos.set(no.chave, no)
  for (const sala of map.regions) {
    if (sala.room === undefined || !temComodoDeLoja(sala)) continue
    const no = achador.noDaSala(sala)
    nos.set(no.chave, no)
  }
  const uniao = new Uniao()
  juntarAndares(map, achador, nos, uniao)

  const grupos = new Map<string, { nos: No[]; camas: Prop[]; balcoes: Prop[] }>()
  for (const no of nos.values()) {
    const raiz = uniao.raiz(no.chave)
    const grupo = grupos.get(raiz) ?? { nos: [], camas: [], balcoes: [] }
    grupo.nos.push(no)
    grupos.set(raiz, grupo)
  }
  const por = (lista: readonly Prop[], qual: 'camas' | 'balcoes'): void => {
    for (const p of lista) {
      const chave = daPeca.get(p.id)
      if (chave !== undefined) grupos.get(uniao.raiz(chave))?.[qual].push(p)
    }
  }
  por(camas, 'camas')
  por(balcoes, 'balcoes')
  const doGrupo = new Map([...grupos].map(([raiz, g]) => [raiz, montarLugar(g.nos, g.camas, g.balcoes)] as const))
  return {
    lugares: [...doGrupo.values()],
    dasRefs: guardados.map((no) => (no === null ? null : (doGrupo.get(uniao.raiz(no.chave)) ?? null))),
  }
}

interface Guardado {
  readonly map: MapaDosLugares
  readonly pecas: readonly Prop[]
  readonly refs: string
  readonly espacos: Map<number, EspacoDoPiso>
  readonly lugares: LugaresDaCena
}

/** As últimas cenas pedidas: a aberta e as de fundo, no relógio da vida e na tela. */
const GUARDADOS_MAX = 6
let guardados: Guardado[] = []

const mesmaPeca = (a: Prop, b: Prop | undefined): boolean =>
  a === b || (b !== undefined && a.id === b.id && a.mobilia === b.mobilia && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height && a.rotation === b.rotation && a.piso === b.piso)

/**
 * Os lugares da cena, com o resultado guardado: a porta que abre, a tocha que acende e a mesa que anda não refazem a
 * conta (as mesmas camas e balcões, as mesmas Salas e a mesma forma das paredes devolvem o MESMO objeto).
 */
export function lugaresDaCena(map: MapaDosLugares, refs: readonly LugarDaMoradia[] = []): LugaresDaCena {
  const chave = JSON.stringify(refs)
  const pecas = map.props.filter((p) => ehBalcao(p) || leitosDaCama(p).length > 0).filter((p) => p.hidden !== true)
  const mesmasParedes = (a: readonly Wall[]): boolean => mesmaEstrutura(a, map.walls)
  let espacos: Map<number, EspacoDoPiso> | null = null
  for (const g of guardados) {
    if (g.map.grid !== map.grid || g.map.width !== map.width || g.map.height !== map.height || !mesmasParedes(g.map.walls)) continue
    espacos = g.espacos
    if (g.refs !== chave || g.map.regions !== map.regions || g.map.stairs !== map.stairs) continue
    if (g.pecas.length === pecas.length && g.pecas.every((p, i) => mesmaPeca(p, pecas[i]))) return g.lugares
  }
  const novos = espacos ?? new Map<number, EspacoDoPiso>()
  const lugares = calcular(map, refs, novos)
  guardados = [{ map, pecas, refs: chave, espacos: novos, lugares }, ...guardados].slice(0, GUARDADOS_MAX)
  return lugares
}
