/**
 * A GENTE ANDA COM O LUGAR (B101, 01/01/2027). Os figurantes são da sessão, e não do arquivo: o lugar levado, girado ou copiado, a sala arrastada à mão e
 * o Ctrl+Z disso mudavam o mapa e deixavam a gente no canto velho. Aqui cada um vai para o mesmo ponto do lugar, no canto novo. Puro.
 */
import type { MapData } from '../../../types/map'
import type { AreaDeGente } from '../../../types/mapa/vida'
import type { Figurante, Ponto } from '../tipos'

type MapaDaGente = Pick<MapData, 'gente' | 'regions' | 'lugares' | 'basesDaMarinha' | 'megaestruturas'>
/** O que o lugar, a base e a megaestrutura têm em comum na lista do mapa. */
interface Registro {
  readonly id: string
  readonly tipo: string
  readonly tamanho: string
  readonly semente: number
  readonly entrada: number
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
  readonly pecas: readonly { readonly tipo: string; readonly id: string }[]
}
interface Ida {
  /** Em radianos, no sentido do relógio. */
  readonly giro: number
  readonly leva: (p: Ponto) => Ponto
}
export interface GenteLevada {
  /** Ninguém andou: a MESMA lista. */
  readonly figurantes: readonly Figurante[]
  readonly proximoId: number
  /** Quem andou: o caminho que esperava resposta era do canto velho. */
  readonly levados: readonly number[]
}

const PERTO_PX = 2
/** A sala retangular guarda os cantos a partir do de cima: girada, a lista dela começa noutro canto. */
const CANTOS_DO_RETANGULO = 4

const registrosDe = ({ lugares = [], basesDaMarinha = [], megaestruturas = [] }: MapaDaGente): readonly Registro[] => [...lugares, ...basesDaMarinha, ...megaestruturas]
const mesmosRegistros = (a: MapaDaGente, b: MapaDaGente): boolean => a.lugares === b.lugares && a.basesDaMarinha === b.basesDaMarinha && a.megaestruturas === b.megaestruturas

function ida(de: Ponto, para: Ponto, giro: number): Ida {
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  return { giro, leva: ({ x, y }) => ({ x: para.x + (x - de.x) * c - (y - de.y) * s, y: para.y + (x - de.x) * s + (y - de.y) * c }) }
}
const perto = (a: Ponto, b: Ponto): boolean => Math.hypot(a.x - b.x, a.y - b.y) <= PERTO_PX
const rumo = (a: Ponto, b: Ponto): number => Math.atan2(b.y - a.y, b.x - a.x)

/** A mesma forma noutro canto, girada ou não. `null` = a forma mudou. */
function idaDaForma(era: readonly Ponto[], ficou: readonly Ponto[]): Ida | null {
  const n = era.length
  if (n < 2 || n !== ficou.length) return null
  for (let volta = 0; volta < Math.min(n, CANTOS_DO_RETANGULO); volta += 1) {
    const canto = (i: number): Ponto => ficou[(i + volta) % n]
    const feita = ida(era[0], canto(0), rumo(canto(0), canto(1)) - rumo(era[0], era[1]))
    if (era.every((p, i) => perto(feita.leva(p), canto(i)))) return feita
  }
  return null
}

const mesmoArranjo = (a: Registro, b: Registro): boolean => a.tipo === b.tipo && a.tamanho === b.tamanho && a.semente === b.semente && a.largura + a.altura === b.largura + b.altura
const meioDele = ({ x, y, largura, altura }: Registro): Ponto => ({ x: x + largura / 2, y: y + altura / 2 })
const idaDoLugar = (era: Registro, ficou: Registro): Ida => ida(meioDele(era), meioDele(ficou), ((ficou.entrada - era.entrada) * Math.PI) / 2)

const meioDosPontos = (pontos: readonly Ponto[]): Ponto => {
  const [xs, ys] = [pontos.map((p) => p.x), pontos.map((p) => p.y)]
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

interface Onde {
  readonly meio: Ponto
  /** O contorno da sala; `null` = a rua pintada, que só anda em casas inteiras. */
  readonly pontos: readonly Ponto[] | null
}
function ondeEsta({ regions }: MapaDaGente, { sala, mancha }: AreaDeGente): Onde | null {
  if (mancha !== undefined) return { meio: { x: (mancha.coluna + mancha.colunas / 2) * mancha.casa, y: (mancha.linha + mancha.linhas / 2) * mancha.casa }, pontos: null }
  const pontos = regions.find((r) => r.id === sala)?.points
  return pontos === undefined || pontos.length === 0 ? null : { meio: meioDosPontos(pontos), pontos }
}

/** Para onde foi o que é desta área. `null` = ela não saiu do lugar, ou mudou de forma: aí a gente se acerta andando, como sempre. */
function idaDaArea(antes: MapaDaGente, depois: MapaDaGente, era: AreaDeGente, ficou: AreaDeGente, doLugar: (area: AreaDeGente) => Ida | null): Ida | null {
  const [de, para] = [ondeEsta(antes, era), ondeEsta(depois, ficou)]
  if (de === null || para === null) return null
  if (de.pontos === null || para.pontos === null) {
    if (era.mancha === ficou.mancha || (perto(de.meio, para.meio) && era.mancha?.bits === ficou.mancha?.bits)) return null
  } else if (de.pontos === para.pontos || (de.pontos.length === para.pontos.length && de.pontos.every((p, i) => para.pontos !== null && perto(p, para.pontos[i])))) return null
  // O lugar sabe quanto girou; a forma sozinha, numa sala quadrada, não diz.
  const dele = doLugar(era)
  if (dele !== null && perto(dele.leva(de.meio), para.meio)) return dele
  if (de.pontos !== null && para.pontos !== null) return idaDaForma(de.pontos, para.pontos)
  return era.mancha?.bits === ficou.mancha?.bits && era.mancha?.colunas === ficou.mancha?.colunas ? ida(de.meio, para.meio, 0) : null
}

function levado(f: Figurante, { giro, leva }: Ida): Figurante {
  const { sentadoEm: assento } = f
  return {
    ...f, ...leva(f), ang: f.ang + giro, angAlvo: f.angAlvo === null ? null : f.angAlvo + giro, alvo: f.alvo === null ? null : leva(f.alvo), caminho: f.caminho?.map(leva) ?? null, aguardando: false, ponte: undefined,
    ...(f.olhaNoAlvo === undefined ? {} : { olhaNoAlvo: f.olhaNoAlvo + giro }),
    ...(assento === undefined ? {} : { sentadoEm: { ...assento, ponto: leva(assento.ponto), chegada: leva(assento.chegada), olha: assento.olha + giro } }),
  }
}

/** O lugar que acabou de ser copiado de outro já tem a gente do primeiro, cada um no mesmo ponto. */
function daCopia(antes: MapaDaGente, depois: MapaDaGente, figurantes: readonly Figurante[], proximoId: number): Figurante[] {
  const [eram, areas] = [registrosDe(antes), new Map((antes.gente ?? []).map((a) => [a.id, a]))]
  const [ids, comGente] = [new Set(eram.map((r) => r.id)), new Set(figurantes.map((f) => f.area))]
  const semMorro = ({ pecas }: Registro): Registro['pecas'] => pecas.filter((p) => p.tipo !== 'relevo')
  const nasceram: Figurante[] = []
  for (const novo of registrosDe(depois)) {
    if (ids.has(novo.id)) continue
    const dele = semMorro(novo)
    for (const molde of eram) {
      const pecas = semMorro(molde)
      if (!mesmoArranjo(molde, novo) || molde.entrada !== novo.entrada || pecas.length !== dele.length) continue
      const par = new Map(dele.map((p, i) => [p.id, pecas[i].id]))
      const vai = idaDoLugar(molde, novo)
      const pares = (depois.gente ?? []).flatMap((area) => {
        if (areas.has(area.id)) return []
        const [mesma, sala] = [par.get(area.id), par.get(area.sala)]
        const era = mesma === undefined ? [...areas.values()].find((a) => sala !== undefined && a.sala === sala && a.quantidade === area.quantidade) : areas.get(mesma)
        return era === undefined || !comGente.has(era.id) ? [] : [{ era: era.id, ficou: area.id }]
      })
      if (pares.length === 0) continue
      for (const { era, ficou } of pares) for (const f of figurantes) if (f.area === era) nasceram.push({ ...levado(f, vai), id: proximoId + nasceram.length, area: ficou, sentadoEm: undefined })
      break
    }
  }
  return nasceram
}

/** A gente depois de o mapa mudar: quem é de uma área que andou anda com ela. */
export function genteComOLugar(antes: MapaDaGente, depois: MapaDaGente, figurantes: readonly Figurante[], proximoId: number): GenteLevada {
  const parados: GenteLevada = { figurantes, proximoId, levados: [] }
  const iguais = mesmosRegistros(antes, depois)
  if (figurantes.length === 0 || (iguais && antes.regions === depois.regions && antes.gente === depois.gente)) return parados
  const agora = new Map((depois.gente ?? []).map((a) => [a.id, a]))
  const ficaram = iguais ? null : new Map(registrosDe(depois).map((r) => [r.id, r]))
  const doLugar = ({ id, sala }: AreaDeGente): Ida | null => {
    const era = ficaram === null ? undefined : registrosDe(antes).find((r) => r.pecas.some((p) => p.id === id || p.id === sala))
    const ficou = era === undefined ? undefined : ficaram?.get(era.id)
    return era === undefined || ficou === undefined || era === ficou || !mesmoArranjo(era, ficou) ? null : idaDoLugar(era, ficou)
  }
  const idas = new Map<string, Ida>()
  const comGente = new Set(figurantes.map((f) => f.area))
  for (const era of antes.gente ?? []) {
    const ficou = comGente.has(era.id) ? agora.get(era.id) : undefined
    const vai = ficou === undefined ? null : idaDaArea(antes, depois, era, ficou, doLugar)
    if (vai !== null) idas.set(era.id, vai)
  }
  const nasceram = iguais ? [] : daCopia(antes, depois, figurantes, proximoId)
  if (idas.size === 0 && nasceram.length === 0) return parados
  const levados: number[] = []
  const lista = figurantes.map((f) => {
    const vai = idas.get(f.area)
    if (vai === undefined) return f
    levados.push(f.id)
    return levado(f, vai)
  })
  return { figurantes: [...lista, ...nasceram], proximoId: proximoId + nasceram.length, levados }
}
