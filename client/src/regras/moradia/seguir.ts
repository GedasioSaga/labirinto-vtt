import { mesmaEstrutura, papelDaParede } from '../../lib/caminhamento/malha'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, Prop, Wall } from '../../types/map'
import type { CasaMorada, LojaAberta, LugarDaMoradia } from '../../types/mapa/moradia'
import { casinhaDe, meioDaCasinha } from './espacoDeParedes'
import { lugaresDaCena, pontoNoLugar, type LugarDaCena } from './lugares'
import { comMoradia, idLivre } from './mudancas'
import { type CasaComGente, chaveDoMorador, moradiaDaCena, type MoradiaDaCena, MORADORES_MAX, type Morador, objetoDaVaga, refsDaMoradia, type SemLugar } from './quemMoraOnde'

/*
 * A CASA SEGUE AS PAREDES (conferência da 0.6.63, 26/12/2026): o dono faz casas só com paredes e mexe nelas com gente
 * morando dentro. No fim de cada passo do editor, esta conta olha o mapa de antes e o de depois e deixa a moradia pronta
 * para a próxima mudança:
 * 1. cada morador com a cama em que dormia (é por ela que `moradiaDaCena` acha a casa, até no meio do gesto);
 * 2. sem cama nenhuma lá dentro, a casa é o lugar com a maior parte da área dela, ou o cercado pelas mesmas paredes;
 * 3. um lugar, uma casa: a que uma parede dividiu vira duas, cada morador com a cama dele, e as que se juntaram viram uma.
 * A casa que abriu não perde nada: fica guardada com as camas, e a parede que fecha de novo a traz de volta.
 * Pura; nada mudou para a moradia, devolve o MESMO mapa.
 */

/** A partir desta parte da área em comum, de uma ou da outra, é a mesma casa. */
const MAIOR_PARTE = 0.5
/** Quantos pontos do lugar de antes são procurados no mapa de depois. */
const PONTOS_DA_AREA = 60

interface Ponto {
  readonly x: number
  readonly y: number
}
interface PontoNoPiso extends Ponto {
  readonly piso: number
}

function mesmoEspaco(a: MapData, b: MapData): boolean {
  return a.regions === b.regions && a.stairs === b.stairs && a.grid === b.grid && a.width === b.width && a.height === b.height && mesmaEstrutura(a.walls, b.walls)
}

/** Pontos espalhados por igual pelo primeiro andar do lugar. */
function pontosDaArea(lugar: LugarDaCena, grid: number): PontoNoPiso[] {
  const [parte] = lugar.partes
  if (parte === undefined) return []
  let todos: Ponto[]
  if (parte.tipo === 'paredes') todos = [...parte.casinhas].map((i) => meioDaCasinha(parte.espaco, i))
  else {
    const [xs, ys] = [parte.raiz.points.map((p) => p.x), parte.raiz.points.map((p) => p.y)]
    todos = []
    for (let x = Math.min(...xs) + grid / 4; x < Math.max(...xs); x += grid / 2) {
      for (let y = Math.min(...ys) + grid / 4; y < Math.max(...ys); y += grid / 2) if (pontoNoLugar(lugar, parte.piso, x, y)) todos.push({ x, y })
    }
  }
  const salto = Math.max(1, todos.length / PONTOS_DA_AREA)
  const pontos: PontoNoPiso[] = []
  for (let i = 0; i < todos.length; i += salto) {
    const p = todos[Math.floor(i)]
    if (p !== undefined) pontos.push({ x: p.x, y: p.y, piso: parte.piso })
  }
  return pontos
}

/** As paredes que cercam o lugar: de um lado delas é dentro, do outro não. */
function paredesEmVolta(walls: readonly Wall[], lugar: LugarDaCena, grid: number): Wall[] {
  const [parte] = lugar.partes
  if (parte?.tipo !== 'paredes') return []
  const dentro = (x: number, y: number): boolean => parte.casinhas.has(casinhaDe(parte.espaco, x, y))
  return walls.filter((w) => {
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (comprimento === 0 || pisoDe(w) !== parte.piso || papelDaParede(w) === 'ignora') return false
    const [nx, ny] = [(-(w.y2 - w.y1) / comprimento) * (grid / 4), ((w.x2 - w.x1) / comprimento) * (grid / 4)]
    const [mx, my] = [(w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2]
    return dentro(mx + nx, my + ny) !== dentro(mx - nx, my - ny)
  })
}

const meioDas = (walls: readonly Wall[]): Ponto => ({
  x: walls.reduce((soma, w) => soma + w.x1 + w.x2, 0) / (2 * walls.length),
  y: walls.reduce((soma, w) => soma + w.y1 + w.y2, 0) / (2 * walls.length),
})

/** Se as paredes em volta andaram todas juntas (a casa movida ou girada inteira), para onde cada ponto dela foi. */
function andouInteira(antes: MapData, depois: MapData, lugar: LugarDaCena): ((p: PontoNoPiso) => PontoNoPiso) | null {
  const eram = paredesEmVolta(antes.walls, lugar, antes.grid)
  const agora = new Map(depois.walls.map((w) => [w.id, w] as const))
  const pares = eram.flatMap((w) => {
    const nova = agora.get(w.id)
    return nova === undefined ? [] : [{ w, nova }]
  })
  const [primeiro] = pares
  if (primeiro === undefined || pares.length < eram.length) return null
  const mexeu = ({ w, nova }: { w: Wall; nova: Wall }): boolean => w.x1 !== nova.x1 || w.y1 !== nova.y1 || w.x2 !== nova.x2 || w.y2 !== nova.y2
  if (!pares.every(mexeu)) return null
  const [de, para] = [meioDas(pares.map((p) => p.w)), meioDas(pares.map((p) => p.nova))]
  const rumo = (w: Wall): number => Math.atan2(w.y2 - w.y1, w.x2 - w.x1)
  const giro = rumo(primeiro.nova) - rumo(primeiro.w)
  const [cos, sen] = [Math.cos(giro), Math.sin(giro)]
  return ({ x, y, piso }) => ({ x: para.x + (x - de.x) * cos - (y - de.y) * sen, y: para.y + (x - de.x) * sen + (y - de.y) * cos, piso })
}

/**
 * O lugar de depois que é a mesma casa pela área: a maior parte dela ainda está lá dentro, ou as paredes em volta são as
 * mesmas; ou (`oQueSobrou`) ele inteiro é um pedaço dela. `null` = não dá para dizer.
 */
function mesmoPelaArea(antes: MapData, depois: MapData, era: LugarDaCena, oQueSobrou: boolean): LugarDaCena | null {
  const eram = pontosDaArea(era, antes.grid)
  const levar = andouInteira(antes, depois, era)
  const pontos = levar === null ? eram : eram.map(levar)
  const quantos = new Map<LugarDaCena, number>()
  for (const lugar of lugaresDaCena(depois, pontos).dasRefs) if (lugar !== null) quantos.set(lugar, (quantos.get(lugar) ?? 0) + 1)
  const [melhor] = [...quantos].sort((a, b) => b[1] - a[1])
  if (melhor === undefined) return null
  const [lugar, emComum] = melhor
  if (emComum >= pontos.length * MAIOR_PARTE || levar !== null) return lugar
  // Encolheu muito, mas é cercada só pelas paredes que já a cercavam: puxaram uma delas, e a casa segue fechada.
  const cercavam = new Set(paredesEmVolta(antes.walls, era, antes.grid).map((w) => w.id))
  const cercam = paredesEmVolta(depois.walls, lugar, depois.grid)
  if (cercam.length > 0 && cercam.every((w) => cercavam.has(w.id))) return lugar
  if (!oQueSobrou) return null
  const deLa = pontosDaArea(lugar, depois.grid)
  return deLa.filter((p) => pontoNoLugar(era, p.piso, p.x, p.y)).length >= deLa.length * MAIOR_PARTE ? lugar : null
}

/** O lugar guardado (`ref`) já é este? */
function guardaEste(ref: LugarDaMoradia, lugar: LugarDaCena): boolean {
  if ('sala' in ref) return lugar.partes.some((p) => p.tipo === 'sala' && p.salas.some((s) => s.id === ref.sala))
  return pontoNoLugar(lugar, ref.piso ?? 0, ref.x, ref.y)
}

const gruposDa = (moradia: MoradiaDaCena, id: string): CasaComGente[] => moradia.casas.filter((c) => c.casa.id === id)

/** As camas e os balcões que estão em algum lugar da cena (fora da rua). */
const comLugarDe = (lugares: readonly LugarDaCena[]): Map<string, Prop> => new Map(lugares.flatMap((l) => [...l.camas, ...l.balcoes].map((p) => [p.id, p] as const)))

/**
 * 1. A cama em que cada um dormia antes desta mudança. `levados`: só os móveis andaram, e estes estão num lugar; a cama que
 * foi parar em OUTRA casa não leva o dono. Na rua, ela segue sendo a dele, para quando voltar.
 */
function comAsCamasDeAntes(casa: CasaMorada, era: MoradiaDaCena, levados: ReadonlyMap<string, Prop> | null): CasaMorada {
  const grupos = gruposDa(era, casa.id)
  const camas = Array.from({ length: casa.moradores }, (_, n) => {
    const grupo = grupos.find((g) => g.quem.includes(n))
    const cama = grupo?.camas.get(n)?.chave ?? casa.camas?.[n] ?? ''
    const movel = levados?.get(objetoDaVaga(cama))
    const saiu = movel !== undefined && grupo !== undefined && grupo.lugar !== null && !pontoNoLugar(grupo.lugar, pisoDe(movel), movel.x, movel.y)
    return saiu ? '' : cama
  })
  return { ...casa, camas }
}

function comOBalcaoDeAntes(loja: LojaAberta, era: MoradiaDaCena, levados: ReadonlyMap<string, Prop> | null): LojaAberta {
  const antes = era.lojas.find((l) => l.loja.id === loja.id)
  const balcao = antes?.posto?.propId ?? loja.balcao
  const movel = levados?.get(balcao ?? '')
  const { balcao: _antes, ...resto } = loja
  if (balcao === undefined || (movel !== undefined && antes != null && antes.lugar !== null && !pontoNoLugar(antes.lugar, pisoDe(movel), movel.x, movel.y))) return resto
  return { ...resto, balcao }
}

/** 2. O lugar guardado de cada casa e loja: onde estão as camas ou o balcão dela, senão onde está a área dela. */
function comOsLugares(antes: MapData, depois: MapData, era: MoradiaDaCena, soMoveis: boolean): MapData {
  const agora = moradiaDaCena(depois)
  const comLugar = comLugarDe(agora.lugares)
  const objetos = new Map(depois.props.map((p) => [p.id, p] as const))
  const novo = (ref: LugarDaMoradia, dela: readonly string[], lugar: LugarDaCena | null, eraLugar: LugarDaCena | null): LugarDaMoradia => {
    if (dela.some((id) => comLugar.has(id))) return lugar === null || guardaEste(ref, lugar) ? ref : lugar.ref
    if (soMoveis || eraLugar === null || ('sala' in ref && lugar !== null)) return ref
    // As camas ficaram na rua: só a maior parte da casa conta. O quartinho que sobrou fechado não é ela, e a casa está aberta.
    const naRua = dela.map((id) => objetos.get(id)).find((p) => p !== undefined)
    const certo = mesmoPelaArea(antes, depois, eraLugar, naRua === undefined)
    if (certo !== null) return guardaEste(ref, certo) ? ref : certo.ref
    return naRua === undefined || lugar === null ? ref : { x: naRua.x, y: naRua.y, ...(pisoDe(naRua) === 0 ? {} : { piso: pisoDe(naRua) }) }
  }
  const casas = (depois.moradia?.casas ?? []).map((casa): CasaMorada => {
    const dela = (casa.camas ?? []).filter((c) => c !== '').map(objetoDaVaga)
    return { ...casa, lugar: novo(casa.lugar, dela, gruposDa(agora, casa.id)[0]?.lugar ?? null, gruposDa(era, casa.id)[0]?.lugar ?? null) }
  })
  const lojas = (depois.moradia?.lojas ?? []).map((loja): LojaAberta => {
    const doId = (m: MoradiaDaCena): LugarDaCena | null => m.lojas.find((l) => l.loja.id === loja.id)?.lugar ?? null
    return { ...loja, lugar: novo(loja.lugar, loja.balcao === undefined ? [] : [loja.balcao], doId(agora), doId(era)) }
  })
  return comMoradia(depois, casas, lojas)
}

/** 3. Um lugar, uma casa. Quem cuida de loja leva o número novo. As camas gravadas saem as de agora. */
function umaCasaPorLugar(map: MapData): MapData {
  const { casas: grupos, lojas } = moradiaDaCena(map)
  const casas: { casa: CasaMorada; camas: string[]; lugar: LugarDaCena | null }[] = []
  const numeros = new Map<string, Morador>()
  // O id fica com o primeiro grupo da casa; o que se separou ganha um que nenhuma outra usa.
  const ids = (map.moradia?.casas ?? []).map((c) => ({ id: c.id }))
  const jaTem = new Set<string>()
  for (const { casa, lugar, quem, camas } of grupos) {
    let dela = lugar === null ? undefined : casas.find((c) => c.lugar === lugar && c.camas.length + quem.length <= MORADORES_MAX)
    if (dela === undefined) {
      const id = jaTem.has(casa.id) ? idLivre('casa', ids) : casa.id
      ids.push({ id })
      dela = { casa: { ...casa, id, lugar: jaTem.has(casa.id) && lugar !== null ? lugar.ref : casa.lugar }, camas: [], lugar }
      casas.push(dela)
    }
    jaTem.add(casa.id)
    for (const n of quem) {
      numeros.set(chaveDoMorador({ casa: casa.id, n }), { casa: dela.casa.id, n: dela.camas.length })
      dela.camas.push(camas.get(n)?.chave ?? casa.camas?.[n] ?? '')
    }
  }
  return comMoradia(
    map,
    casas.map(({ casa, camas }) => ({ ...casa, moradores: camas.length, camas })),
    lojas.map(({ loja, posto }) => {
      const dono = loja.dono === undefined ? undefined : (numeros.get(chaveDoMorador(loja.dono)) ?? loja.dono)
      return { ...loja, ...(dono === undefined ? {} : { dono: { casa: dono.casa, n: dono.n } }), ...(posto === null ? {} : { balcao: posto.propId }) }
    }),
  )
}

/** A moradia de `depois` seguindo o que mudou desde `antes`: o mesmo passo do Ctrl+Z que mexeu no mapa. */
export function comMoradiaSeguida(antes: MapData, depois: MapData): MapData {
  if (depois.moradia === undefined || antes === depois) return depois
  // A porta que abre, a mesa que anda e a ficha que passeia não mexem nas casas: os lugares são os mesmos.
  if (antes.moradia === depois.moradia && refsDaMoradia(antes) === refsDaMoradia(depois)) return depois
  const era = moradiaDaCena(antes)
  const soMoveis = mesmoEspaco(antes, depois)
  const levados = soMoveis ? comLugarDe(refsDaMoradia(depois).lugares) : null
  const comCamas = comMoradia(
    depois,
    (depois.moradia.casas ?? []).map((c) => comAsCamasDeAntes(c, era, levados)),
    (depois.moradia.lojas ?? []).map((l) => comOBalcaoDeAntes(l, era, levados)),
  )
  const pronto = umaCasaPorLugar(comOsLugares(antes, comCamas, era, soMoveis))
  return JSON.stringify(pronto.moradia) === JSON.stringify(depois.moradia) ? depois : pronto
}

/** As casas que tinham lugar e ficaram sem neste passo: a tela avisa. `nome` é o da Sala, ou `''`. */
export function casasQueAbriram(antes: MapData, depois: MapData): { nome: string; moradores: number; porque: SemLugar }[] {
  if (antes.moradia?.casas === undefined || depois.moradia?.casas === undefined) return []
  const era = moradiaDaCena(antes)
  return moradiaDaCena(depois).casas.flatMap((c) => {
    const lugar = c.lugar === null ? gruposDa(era, c.casa.id)[0]?.lugar : null
    return lugar == null || c.semLugar === null ? [] : [{ nome: lugar.nome, moradores: c.moradores, porque: c.semLugar }]
  })
}
