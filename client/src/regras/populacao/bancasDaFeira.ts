import { aguaNoPonto } from '../../lib/agua/forma'
import { aguaDasRegioes } from '../../lib/agua/regiaoDeAgua'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { mapaDoPiso } from '../../lib/pisos'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import { semGenteNasCasas } from '../../lib/vida/moradores/naCena'
import { dentroDaSala, salaDaVida, salaOnde, type SalaDaVida } from '../../lib/vida/sala'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import type { BancasNaSala } from '../../types/mapa/bancasDaFeira'
import { ehRenteAoPiso } from '../interior/rentesAoPiso'
import { casinhaDe, comodoFechado, type EspacoDoPiso, espacoDoPiso } from '../moradia/espacoDeParedes'
import { moradiaDaCena } from '../moradia/quemMoraOnde'
import type { ZonasDaCampanha } from './efetivo'
import { bancasPorSala, USO_DA_FEIRA } from './eventos'
import { areaDaRua } from './rua/ruaViva'

/*
 * AS BANCAS DA FEIRA (Cidade viva, parte 2, B8, 27/12/2026): com a feira ligada, cada Sala do Comércio ganha umas barracas em fileira; ao
 * desligar, elas saem. São objetos de verdade do mapa (`MapData.props`), e `MapData.bancasDaFeira` guarda só quais são da feira. Dentro de
 * casa e de loja, nunca: no Mercado que tem lojinhas feitas de paredes, elas ficam do lado de fora das paredes. A cama ou o balcão que ninguém
 * usa não conta. Sem um vão livre, nenhuma. A rua pintada do Comércio (B5) também ganha as dela, nas casas da rua. Puro: quem aplica nas cenas, fora do Ctrl+Z, é `stores/bancasDaFeira.ts`.
 */

/** As que se revezam na fileira. São peças do catálogo que "atendem" (`lib/vida/jeitos/moveis.ts`), então a gente faz fila nelas. */
const TIPOS_DE_BANCA = ['barraca', 'bancaDeFrutas', 'barracaDeEspeciarias'] as const satisfies readonly TipoMobilia[]
const EH_BANCA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(TIPOS_DE_BANCA)

/** O vão que a fileira pede, em casas: em volta (e entre uma e outra) e na frente, onde fica a fila. */
const LIVRE_EM_VOLTA_CASAS = 1
const LIVRE_NA_FRENTE_CASAS = 3
/** Os lugares que se tentam, dos mais perto do meio da sala para fora: a sala enorme não paga por todas as casas dela. */
const LUGARES_TENTADOS = 2500

interface Caixa {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

/** O ponto está na rua: fora de todo cômodo fechado por paredes. */
type NaRua = (piso: number, x: number, y: number) => boolean

/** Quem responde `NaRua` nesta cena; cada cômodo é medido uma vez só. */
function ruaDaCena(map: MapData): NaRua {
  const pisos = new Map<number, { readonly espaco: EspacoDoPiso; readonly fechadas: Set<number> }>()
  return (piso, x, y) => {
    const { espaco, fechadas } = pisos.get(piso) ?? { espaco: espacoDoPiso(map, piso), fechadas: new Set<number>() }
    pisos.set(piso, { espaco, fechadas })
    const casinha = casinhaDe(espaco, x, y)
    if (fechadas.has(casinha)) return false
    const comodo = comodoFechado(espaco, casinha)
    for (const c of comodo ?? []) fechadas.add(c)
    return comodo === null
  }
}

/** Um pedaço da Sala está na rua: ela é a praça em volta das lojinhas, e não a loja. */
function temRua(map: MapData, salaId: string, naRua: NaRua): boolean {
  const sala = map.regions.find((r) => r.id === salaId)
  if (sala === undefined) return false
  const [xs, ys] = [sala.points.map((p) => p.x), sala.points.map((p) => p.y)]
  const meia = map.grid / 2
  for (let y = (Math.floor(Math.min(...ys) / meia) + 0.5) * meia; y < Math.max(...ys); y += meia) {
    for (let x = (Math.floor(Math.min(...xs) / meia) + 0.5) * meia; x < Math.max(...xs); x += meia) {
      if (pointInPolygonInclusive({ x, y }, sala.points) && naRua(pisoDe(sala), x, y)) return true
    }
  }
  return false
}

/** As Salas em que há uma loja aberta, com as de dentro e as dos outros andares. */
function salasComLoja(map: MapData): ReadonlySet<string> {
  return new Set(moradiaDaCena(map).lojas.flatMap(({ lugar }) => (lugar?.partes ?? []).flatMap((p) => (p.tipo === 'sala' ? p.salas.map((s) => s.id) : []))))
}

/** A Sala existe no mapa, ou é uma rua pintada. */
const temOLugar = (map: MapData, id: string): boolean => map.regions.some((r) => r.id === id) || areaDaRua(map, id) !== null

/** Quantas bancas a feira quer em cada Sala agora. A casa com moradores e a loja aberta ficam fora: nelas já mora ou trabalha alguém. */
export function bancasPedidas(map: MapData, zonas: ZonasDaCampanha): ReadonlyMap<string, number> {
  const pedidas = new Map<string, number>()
  // A casa sem loja já saiu daqui, como para a gente de fundo.
  for (const area of semGenteNasCasas(map).gente ?? []) {
    const achada = area.zona === undefined ? undefined : zonas.get(area.zona)
    if (achada?.emEvento === undefined || achada.zona.uso !== USO_DA_FEIRA) continue
    const quantas = bancasPorSala(achada.emEvento)
    if (quantas > 0 && temOLugar(map, area.sala)) pedidas.set(area.sala, quantas)
  }
  if (pedidas.size === 0) return pedidas
  const naRua = ruaDaCena(map)
  for (const sala of salasComLoja(map)) if (pedidas.has(sala) && !temRua(map, sala, naRua)) pedidas.delete(sala)
  for (const { loja, lugar, posto } of moradiaDaCena(map).lojas) {
    const balcao = lugar?.balcoes.find((b) => b.id === (posto?.propId ?? loja.balcao))
    // O balcão sem parede em volta: a loja é a própria Sala dele.
    const sala = balcao !== undefined && naRua(pisoDe(balcao), balcao.x, balcao.y) ? salaOnde(map, balcao, pisoDe(balcao)) : null
    if (sala !== null) pedidas.delete(sala)
  }
  return pedidas
}

/** O trecho de `a` a `b` toca a caixa (Liang-Barsky). */
function trechoNaCaixa(a: { x: number; y: number }, b: { x: number; y: number }, c: Caixa): boolean {
  let [entra, sai] = [0, 1]
  const eixos = [[b.x - a.x, a.x - c.x1, c.x2 - a.x], [b.y - a.y, a.y - c.y1, c.y2 - a.y]] as const
  for (const [d, doComeco, ateOFim] of eixos) {
    if (Math.abs(d) < 1e-9) {
      if (doComeco < 0 || ateOFim < 0) return false
      continue
    }
    const [t1, t2] = [-doComeco / d, ateOFim / d]
    entra = Math.max(entra, Math.min(t1, t2))
    sai = Math.min(sai, Math.max(t1, t2))
  }
  return entra <= sai
}

const seTocam = (a: Caixa, b: Caixa): boolean => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2

/** A caixa reta que o objeto ocupa, com o giro dele. */
function caixaDoObjeto(p: Prop): Caixa {
  const giro = ((p.rotation ?? 0) * Math.PI) / 180
  const [cos, sen] = [Math.abs(Math.cos(giro)), Math.abs(Math.sin(giro))]
  const [mx, my] = [(p.width * cos + p.height * sen) / 2, (p.width * sen + p.height * cos) / 2]
  return { x1: p.x - mx, y1: p.y - my, x2: p.x + mx, y2: p.y + my }
}

/** O que não pode ficar debaixo da fileira, num piso: paredes e portas (abertas também), o que barra, objetos, fichas, pinos e escadas. */
function ocupado(map: MapData, sala: SalaDaVida): (c: Caixa) => boolean {
  const doPiso = mapaDoPiso(map, sala.piso)
  const { points } = sala.sala
  const trechos = [
    ...[...doPiso.walls, ...sala.barreiras].map((w) => ({ a: { x: w.x1, y: w.y1 }, b: { x: w.x2, y: w.y2 } })),
    // A beira da rua são as casas dela (`vaoNaRua`), e não a caixa.
    ...(sala.rua !== undefined ? [] : points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length]
      return b === undefined ? [] : [{ a, b }]
    })),
  ]
  const caixas: Caixa[] = [
    ...doPiso.props.filter((p) => p.mobilia === undefined || !ehRenteAoPiso(p.mobilia)).map(caixaDoObjeto),
    ...doPiso.tokens.map((t) => ({ x1: t.x - (t.size * map.grid) / 2, y1: t.y - (t.size * map.grid) / 2, x2: t.x + (t.size * map.grid) / 2, y2: t.y + (t.size * map.grid) / 2 })),
    ...doPiso.pins.map((p) => ({ x1: p.x - map.grid / 2, y1: p.y - map.grid / 2, x2: p.x + map.grid / 2, y2: p.y + map.grid / 2 })),
    ...doPiso.stairs.flatMap((e) => e.segments.map((s) => ({ x1: Math.min(s.x1, s.x2) - e.stepWidth / 2, y1: Math.min(s.y1, s.y2) - e.stepWidth / 2, x2: Math.max(s.x1, s.x2) + e.stepWidth / 2, y2: Math.max(s.y1, s.y2) + e.stepWidth / 2 }))),
  ]
  const aguas = (map.aguas ?? []).filter((a) => pisoDe(a) === sala.piso)
  const naRegiaoDeAgua = aguaDasRegioes(map.regions, sala.piso)
  const naAgua = (x: number, y: number): boolean => aguaNoPonto(aguas, map.grid, x, y) !== null || naRegiaoDeAgua?.(x, y) === true
  const temAgua = aguas.length > 0 || naRegiaoDeAgua !== null
  return (c) =>
    trechos.some(({ a, b }) => trechoNaCaixa(a, b, c)) ||
    caixas.some((o) => seTocam(o, c)) ||
    (temAgua && [c.x1, (c.x1 + c.x2) / 2, c.x2].some((x) => [c.y1, (c.y1 + c.y2) / 2, c.y2].some((y) => naAgua(x, y))))
}

/** O vão está todo em casas da rua: um ponto por meia casa. */
function vaoNaRua(sala: SalaDaVida, { x1, y1, x2, y2 }: Caixa): boolean {
  const meia = sala.grid / 2
  for (let y = y1 + meia / 2; y < y2; y += meia) for (let x = x1 + meia / 2; x < x2; x += meia) if (!dentroDaSala(sala, { x, y })) return false
  return true
}

/**
 * A fileira de `n` bancas no vão livre mais perto do meio da Sala, todas de frente para baixo; `null` = não cabe. `naRua`: só do lado de fora
 * das paredes; `null` = em qualquer vão.
 */
function fileira(map: MapData, sala: SalaDaVida, tapado: (c: Caixa) => boolean, naRua: NaRua | null, n: number, novoId: () => string): Prop[] | null {
  const g = map.grid
  const moldes = Array.from({ length: n }, (_, k) => criarMovel(TIPOS_DE_BANCA[k % TIPOS_DE_BANCA.length] ?? 'barraca', { x: 0, y: 0 }, g, ''))
  const volta = LIVRE_EM_VOLTA_CASAS * g
  const largura = moldes.reduce((soma, m) => soma + m.width, 0) + volta * (n - 1)
  const fundo = Math.max(...moldes.map((m) => m.height))
  const { points } = sala.sala
  const [x1, x2] = [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x))]
  const [y1, y2] = [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))]
  const meio = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }
  const lugares: { x: number; frente: number; longe: number }[] = []
  const noLugar = (x: number, frente: number): boolean => sala.rua === undefined || dentroDaSala(sala, { x: x + largura / 2, y: frente - fundo / 2 })
  // As bancas caem nas casas da grade, como as que o mestre põe.
  for (let x = Math.ceil(x1 / g) * g + volta; x + largura + volta <= x2; x += g) {
    for (let frente = Math.ceil(y1 / g) * g + volta + fundo; frente + LIVRE_NA_FRENTE_CASAS * g <= y2; frente += g) {
      // A caixa da rua comprida é quase toda de fora: sem este corte, os lugares tentados acabavam antes de chegar nela.
      if (noLugar(x, frente)) lugares.push({ x, frente, longe: Math.hypot(x + largura / 2 - meio.x, frente - fundo / 2 - meio.y) })
    }
  }
  lugares.sort((a, b) => a.longe - b.longe || a.frente - b.frente || a.x - b.x)
  const livre = lugares.slice(0, LUGARES_TENTADOS).find(({ x, frente }) => {
    const centro = { x: x + largura / 2, y: frente - fundo / 2 }
    const vao = { x1: x - volta, y1: frente - fundo - volta, x2: x + largura + volta, y2: frente + LIVRE_NA_FRENTE_CASAS * g }
    if (sala.rua !== undefined) return vaoNaRua(sala, vao) && !tapado(vao)
    // Nenhuma parede corta o vão, então o meio dele diz se todo ele está na rua.
    return dentroDaSala(sala, centro) && !tapado(vao) && salaOnde(map, centro, sala.piso) === sala.sala.id && (naRua === null || naRua(sala.piso, centro.x, centro.y))
  })
  if (livre === undefined) return null
  let x = livre.x
  return moldes.map((m) => {
    const banca: Prop = { ...m, id: novoId(), x: x + m.width / 2, y: livre.frente - m.height / 2, ...(sala.piso === 0 ? {} : { piso: sala.piso }) }
    x += m.width + volta
    return banca
  })
}

/** Quantas barracas de feira a Sala tem, da feira ou do mestre. */
const barracasNaSala = (map: MapData, sala: SalaDaVida): number =>
  mapaDoPiso(map, sala.piso).props.filter((p) => p.mobilia !== undefined && EH_BANCA.has(p.mobilia) && dentroDaSala(sala, p)).length

/** As bancas novas da Sala: as que faltam para `pedidas`, contando as barracas que o mestre já tinha ali; menos, se não couberem todas. */
function bancasDaSala(map: MapData, salaId: string, pedidas: number, naRua: NaRua | null, novoId: () => string): Prop[] {
  const sala = salaDaVida(map, salaId)
  if (sala === null) return []
  const tapado = ocupado(map, sala)
  for (let n = pedidas - barracasNaSala(map, sala); n > 0; n -= 1) {
    const bancas = fileira(map, sala, tapado, naRua, n, novoId)
    if (bancas !== null) return bancas
  }
  return []
}

/** As Salas em que a feira quis bancas e nenhuma coube. A que já tinha barracas do mestre não está aqui. */
export function salasSemVao(map: MapData): string[] {
  return (map.bancasDaFeira ?? []).flatMap(({ sala: id, ids }) => {
    const sala = ids.length === 0 ? salaDaVida(map, id) : null
    return sala === null || barracasNaSala(map, sala) > 0 ? [] : [id]
  })
}

/** O que muda nas bancas de uma cena. */
export interface MudancaDasBancas {
  /** As Salas cujas bancas saem. */
  readonly tira: readonly string[]
  readonly poe: readonly { readonly sala: string; readonly pedidas: number; readonly bancas: readonly Prop[] }[]
}

/**
 * O que falta para a cena ter as bancas que a feira quer; `null` = nada. A Sala com o número certo fica como está: a banca que o mestre
 * moveu fica onde ele a pôs, e a que ele apagou não volta.
 */
export function bancasQueFaltam(map: MapData, pedidas: ReadonlyMap<string, number>, novoId: () => string): MudancaDasBancas | null {
  const postas = map.bancasDaFeira ?? []
  const tira = postas.filter((b) => pedidas.get(b.sala) !== b.pedidas).map((b) => b.sala)
  const ficam = new Set(postas.filter((b) => pedidas.get(b.sala) === b.pedidas).map((b) => b.sala))
  const faltam = [...pedidas].filter(([sala]) => !ficam.has(sala))
  if (tira.length === 0 && faltam.length === 0) return null
  const limpo = semAsBancasDe(map, new Set(tira))
  const comLoja = salasComLoja(limpo)
  const naRua = ruaDaCena(limpo)
  return { tira, poe: faltam.map(([sala, quantas]) => ({ sala, pedidas: quantas, bancas: bancasDaSala(limpo, sala, quantas, comLoja.has(sala) ? naRua : null, novoId) })) }
}

function semAsBancasDe(map: MapData, salas: ReadonlySet<string>): MapData {
  const saem = (map.bancasDaFeira ?? []).filter((b) => salas.has(b.sala))
  if (saem.length === 0) return map
  const ids = new Set(saem.flatMap((b) => b.ids))
  const { bancasDaFeira = [], ...resto } = map
  const ficam: BancasNaSala[] = bancasDaFeira.filter((b) => !salas.has(b.sala))
  return { ...resto, props: ids.size === 0 ? map.props : map.props.filter((p) => !ids.has(p.id)), ...(ficam.length === 0 ? {} : { bancasDaFeira: ficam }) }
}

/** O mapa com a mudança. Serve também aos mapas do Ctrl+Z: a Sala que não existe neles não ganha banca, e a que já as tem não as repete. */
export function comMudancaDasBancas(map: MapData, { tira, poe }: MudancaDasBancas): MapData {
  const limpo = semAsBancasDe(map, new Set(tira))
  const novas = poe.filter(({ sala }) => temOLugar(limpo, sala) && limpo.bancasDaFeira?.some((b) => b.sala === sala) !== true)
  if (novas.length === 0) return limpo
  return {
    ...limpo,
    props: [...limpo.props, ...novas.flatMap((n) => n.bancas)],
    bancasDaFeira: [...(limpo.bancasDaFeira ?? []), ...novas.map(({ sala, pedidas, bancas }) => ({ sala, pedidas, ids: bancas.map((b) => b.id) }))],
  }
}
