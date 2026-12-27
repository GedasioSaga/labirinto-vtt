import { aguaNoPonto } from '../../lib/agua/forma'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { mapaDoPiso } from '../../lib/pisos'
import { dentroDaSala, salaDaVida, salaOnde, type SalaDaVida } from '../../lib/vida/sala'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import type { BancasNaSala } from '../../types/mapa/bancasDaFeira'
import { ehRenteAoPiso } from '../interior/rentesAoPiso'
import { moradiaDaCena } from '../moradia/quemMoraOnde'
import type { ZonasDaCampanha } from './efetivo'
import { bancasPorSala, USO_DA_FEIRA } from './eventos'

/*
 * AS BANCAS DA FEIRA (Cidade viva, parte 2, B8, 27/12/2026): com a feira ligada, cada Sala do Comércio ganha umas barracas em fileira; ao
 * desligar, elas saem. São objetos de verdade do mapa (`MapData.props`), e `MapData.bancasDaFeira` guarda só quais são da feira. Dentro de
 * casa e de loja, nunca; sem um vão livre, nenhuma. Puro: quem aplica nas cenas, fora do Ctrl+Z, é `stores/bancasDaFeira.ts`.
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

/** Quantas bancas a feira quer em cada Sala agora. Sala de casa ou de loja fica fora: nela já mora ou trabalha alguém. */
export function bancasPedidas(map: MapData, zonas: ZonasDaCampanha): ReadonlyMap<string, number> {
  const pedidas = new Map<string, number>()
  for (const area of map.gente ?? []) {
    const achada = area.zona === undefined ? undefined : zonas.get(area.zona)
    if (achada?.emEvento === undefined || achada.zona.uso !== USO_DA_FEIRA) continue
    const quantas = bancasPorSala(achada.emEvento)
    if (quantas > 0 && map.regions.some((r) => r.id === area.sala)) pedidas.set(area.sala, quantas)
  }
  if (pedidas.size === 0) return pedidas
  for (const lugar of moradiaDaCena(map).lugares) for (const parte of lugar.partes) if (parte.tipo === 'sala') for (const sala of parte.salas) pedidas.delete(sala.id)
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
    ...points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length]
      return b === undefined ? [] : [{ a, b }]
    }),
  ]
  const caixas: Caixa[] = [
    ...doPiso.props.filter((p) => p.mobilia === undefined || !ehRenteAoPiso(p.mobilia)).map(caixaDoObjeto),
    ...doPiso.tokens.map((t) => ({ x1: t.x - (t.size * map.grid) / 2, y1: t.y - (t.size * map.grid) / 2, x2: t.x + (t.size * map.grid) / 2, y2: t.y + (t.size * map.grid) / 2 })),
    ...doPiso.pins.map((p) => ({ x1: p.x - map.grid / 2, y1: p.y - map.grid / 2, x2: p.x + map.grid / 2, y2: p.y + map.grid / 2 })),
    ...doPiso.stairs.flatMap((e) => e.segments.map((s) => ({ x1: Math.min(s.x1, s.x2) - e.stepWidth / 2, y1: Math.min(s.y1, s.y2) - e.stepWidth / 2, x2: Math.max(s.x1, s.x2) + e.stepWidth / 2, y2: Math.max(s.y1, s.y2) + e.stepWidth / 2 }))),
  ]
  const aguas = (map.aguas ?? []).filter((a) => pisoDe(a) === sala.piso)
  return (c) =>
    trechos.some(({ a, b }) => trechoNaCaixa(a, b, c)) ||
    caixas.some((o) => seTocam(o, c)) ||
    (aguas.length > 0 && [c.x1, (c.x1 + c.x2) / 2, c.x2].some((x) => [c.y1, (c.y1 + c.y2) / 2, c.y2].some((y) => aguaNoPonto(aguas, map.grid, x, y) !== null)))
}

/** A fileira de `n` bancas no vão livre mais perto do meio da Sala, todas de frente para baixo; `null` = não cabe. */
function fileira(map: MapData, sala: SalaDaVida, tapado: (c: Caixa) => boolean, n: number, novoId: () => string): Prop[] | null {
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
  // As bancas caem nas casas da grade, como as que o mestre põe.
  for (let x = Math.ceil(x1 / g) * g + volta; x + largura + volta <= x2; x += g) {
    for (let frente = Math.ceil(y1 / g) * g + volta + fundo; frente + LIVRE_NA_FRENTE_CASAS * g <= y2; frente += g) {
      lugares.push({ x, frente, longe: Math.hypot(x + largura / 2 - meio.x, frente - fundo / 2 - meio.y) })
    }
  }
  lugares.sort((a, b) => a.longe - b.longe || a.frente - b.frente || a.x - b.x)
  const livre = lugares.slice(0, LUGARES_TENTADOS).find(({ x, frente }) => {
    const centro = { x: x + largura / 2, y: frente - fundo / 2 }
    return dentroDaSala(sala, centro) && !tapado({ x1: x - volta, y1: frente - fundo - volta, x2: x + largura + volta, y2: frente + LIVRE_NA_FRENTE_CASAS * g }) && salaOnde(map, centro, sala.piso) === sala.sala.id
  })
  if (livre === undefined) return null
  let x = livre.x
  return moldes.map((m) => {
    const banca: Prop = { ...m, id: novoId(), x: x + m.width / 2, y: livre.frente - m.height / 2, ...(sala.piso === 0 ? {} : { piso: sala.piso }) }
    x += m.width + volta
    return banca
  })
}

/** As bancas novas da Sala: as que faltam para `pedidas`, contando as barracas que o mestre já tinha ali; menos, se não couberem todas. */
function bancasDaSala(map: MapData, salaId: string, pedidas: number, novoId: () => string): Prop[] {
  const sala = salaDaVida(map, salaId)
  if (sala === null) return []
  const jaTem = mapaDoPiso(map, sala.piso).props.filter((p) => p.mobilia !== undefined && EH_BANCA.has(p.mobilia) && dentroDaSala(sala, p)).length
  const tapado = ocupado(map, sala)
  for (let n = pedidas - jaTem; n > 0; n -= 1) {
    const bancas = fileira(map, sala, tapado, n, novoId)
    if (bancas !== null) return bancas
  }
  return []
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
  return { tira, poe: faltam.map(([sala, quantas]) => ({ sala, pedidas: quantas, bancas: bancasDaSala(limpo, sala, quantas, novoId) })) }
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
  const novas = poe.filter(({ sala }) => limpo.regions.some((r) => r.id === sala) && limpo.bancasDaFeira?.some((b) => b.sala === sala) !== true)
  if (novas.length === 0) return limpo
  return {
    ...limpo,
    props: [...limpo.props, ...novas.flatMap((n) => n.bancas)],
    bancasDaFeira: [...(limpo.bancasDaFeira ?? []), ...novas.map(({ sala, pedidas, bancas }) => ({ sala, pedidas, ids: bancas.map((b) => b.id) }))],
  }
}
