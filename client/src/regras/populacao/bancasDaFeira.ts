import { aguaNoPonto } from '../../lib/agua/forma'
import { aguaDasRegioes } from '../../lib/agua/regiaoDeAgua'
import { papelDaParede } from '../../lib/caminhamento/malha'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { mapaDoPiso } from '../../lib/pisos'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import { semGenteNasCasas } from '../../lib/vida/moradores/naCena'
import { dentroDaSala, salaDaVida, salaOnde, type SalaDaVida } from '../../lib/vida/sala'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import type { BancasNaSala } from '../../types/mapa/bancasDaFeira'
import type { ManchaDeGente } from '../../types/mapa/manchaDeGente'
import { BANCAS_DA_FEIRA } from '../../types/populacao'
import { ehRenteAoPiso } from '../interior/rentesAoPiso'
import { casinhaDe, comodoFechado, type EspacoDoPiso, espacoDoPiso } from '../moradia/espacoDeParedes'
import { moradiaDaCena } from '../moradia/quemMoraOnde'
import type { ZonasDaCampanha } from './efetivo'
import { bancasPorSala, USO_DA_FEIRA } from './eventos'
import { casasDaMancha, ehRua, pontoNaPintura } from './rua/mancha'
import { areaDaRua, ruaViva } from './rua/ruaViva'

/*
 * AS BANCAS DA FEIRA (Cidade viva, parte 2, B8, 27/12/2026): com a feira ligada, cada Sala do Comércio ganha umas barracas em fileira; ao
 * desligar, elas saem. São objetos de verdade do mapa (`MapData.props`), e `MapData.bancasDaFeira` guarda só quais são da feira. Dentro de
 * casa e de loja, nunca: no Mercado que tem lojinhas feitas de paredes, elas ficam do lado de fora das paredes. A cama ou o balcão que ninguém
 * usa não conta. Sem um vão livre, nenhuma. Puro: quem aplica nas cenas, fora do Ctrl+Z, é `stores/bancasDaFeira.ts`.
 *
 * O mestre arruma a feira (move uma banca, apaga outra), e tirar a rua ou a Sala dela não pode perder isso: a mudança roda também nos mapas do
 * Ctrl+Z, e cada um só perde as bancas que ELE não quer mais. Desfazer devolve as mesmas, nos mesmos lugares.
 *
 * A rua pintada do Comércio (B5) também ganha as dela, nas casas da rua, uma fileira a cada tanto de casas: a pintura cresce traço a traço,
 * e as bancas que faltam vêm com ela, sem mexer nas que o mestre já arrumou.
 */

/** As que se revezam na fileira. São peças do catálogo que "atendem" (`lib/vida/jeitos/moveis.ts`), então a gente faz fila nelas. */
const TIPOS_DE_BANCA = ['barraca', 'bancaDeFrutas', 'barracaDeEspeciarias'] as const satisfies readonly TipoMobilia[]
const EH_BANCA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(TIPOS_DE_BANCA)

/** O vão que a fileira pede, em casas: em volta (e entre uma e outra) e na frente, onde fica a fila. */
const LIVRE_EM_VOLTA_CASAS = 1
const LIVRE_NA_FRENTE_CASAS = 3
/** Atrás e na frente da fileira, em casas. Na rua o vão encolhe até caber: a rua de 4 casas de largura também tem banca. */
interface Vao {
  readonly atras: number
  readonly frente: number
}
const VAO_DA_SALA: Vao = { atras: LIVRE_EM_VOLTA_CASAS, frente: LIVRE_NA_FRENTE_CASAS }
const MENOR_FRENTE_CASAS = 2
const VAOS_DA_RUA: readonly Vao[] = [VAO_DA_SALA, { atras: 0, frente: LIVRE_NA_FRENTE_CASAS }, { atras: 0, frente: MENOR_FRENTE_CASAS }]
/** A parede da casa ao lado passa bem na beira da rua: o vão rente a ela, com este recuo em casas, ainda está livre. */
const RECUO_DO_VAO_CASAS = 0.05
/** Na rua, o chão que fica livre diante de cada porta, dos dois lados dela, em casas: quem sai de casa contorna a banca. */
const LIVRE_NA_PORTA_CASAS = 2
/** Na rua, uma fileira a cada tantas casas, até o máximo de fileiras (`BANCAS_DA_FEIRA.fileirasNaRua`). */
export const CASAS_POR_FILEIRA = 120
/** Os lugares que se tentam, dos mais perto do meio da sala para fora: a sala enorme não paga por todas as casas dela. */
const LUGARES_TENTADOS = 2500

/** `BancasNaSala.casas` de quando a pintura mudou: nenhuma rua tem zero casas, então o vigia olha essa de novo. */
const POR_CONFERIR = 0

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

/** Quantas bancas a zona quer em cada lugar, sem olhar se ele virou casa ou loja: a conta barata, que roda em cada mapa do Ctrl+Z. */
function pedidasPelaZona(map: MapData, zonas: ZonasDaCampanha): Map<string, number> {
  const pedidas = new Map<string, number>()
  for (const area of map.gente ?? []) {
    const achada = area.zona === undefined ? undefined : zonas.get(area.zona)
    if (achada?.emEvento === undefined || achada.zona.uso !== USO_DA_FEIRA) continue
    const quantas = bancasPorSala(achada.emEvento)
    if (quantas > 0 && temOLugar(map, area.sala)) pedidas.set(area.sala, quantas)
  }
  return pedidas
}

/** Quantas bancas a feira quer em cada Sala agora. A casa com moradores e a loja aberta ficam fora: nelas já mora ou trabalha alguém. */
export function bancasPedidas(map: MapData, zonas: ZonasDaCampanha): ReadonlyMap<string, number> {
  // A casa sem loja já saiu daqui, como para a gente de fundo.
  const pedidas = pedidasPelaZona(semGenteNasCasas(map), zonas)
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

/**
 * O chão diante de cada porta do piso, a trancada também: a banca ali fecharia a casa. A secreta é parede (`papelDaParede`): deixar um vão
 * diante dela contaria à jogadora que ela existe.
 */
function frenteDasPortas(map: MapData, piso: number): Caixa[] {
  const longe = LIVRE_NA_PORTA_CASAS * map.grid
  return mapaDoPiso(map, piso).walls.flatMap((w) => {
    const papel = papelDaParede(w)
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if ((papel !== 'porta' && papel !== 'trancada') || comprimento === 0) return []
    const [mx, my] = [(Math.abs(w.y2 - w.y1) / comprimento) * longe, (Math.abs(w.x2 - w.x1) / comprimento) * longe]
    return [{ x1: Math.min(w.x1, w.x2) - mx, y1: Math.min(w.y1, w.y2) - my, x2: Math.max(w.x1, w.x2) + mx, y2: Math.max(w.y1, w.y2) + my }]
  })
}

/**
 * A banca rente à beira tapa uma boca: o beco que desemboca atrás dela, coberto de ponta a ponta. A boca que passa da banca para um dos lados
 * não conta, porque ali sobra a casa livre em volta.
 */
function tapaUmaBoca(chao: (c: Caixa) => boolean, { x1, y1, x2 }: Caixa, grid: number): boolean {
  const meia = grid / 2
  let [fechou, naBoca] = [false, false]
  for (let x = x1 - meia; x < x2 + grid; x += grid) {
    if (y1 >= meia && !chao({ x1: x, y1: y1 - meia, x2: x, y2: y1 + meia / 2 })) naBoca = fechou
    else if (naBoca) return true
    else fechou = true
  }
  return false
}

/** O vão está todo em casas da rua: um ponto por meia casa. */
function vaoNaRua(sala: SalaDaVida, { x1, y1, x2, y2 }: Caixa): boolean {
  const meia = sala.grid / 2
  for (let y = y1 + meia / 2; y < y2; y += meia) for (let x = x1 + meia / 2; x < x2; x += meia) if (!dentroDaSala(sala, { x, y })) return false
  return true
}

/** A fileira não cabe: `vao` é ela com o que fica livre em volta, e `bancas` são as peças postas nele. */
type Tapado = (vao: Caixa, bancas: readonly Prop[]) => boolean

interface Fileira {
  readonly bancas: readonly Prop[]
  /** As bancas e a fila na frente delas: a fileira seguinte não entra aqui. */
  readonly ocupa: Caixa
}

/**
 * Quem procura lugar para fileiras de `n` bancas, do vão livre mais perto do meio da Sala para fora, todas de frente para baixo; `null` = não
 * cabe (mais nenhuma). A pergunta seguinte continua de onde a outra parou: o que já não servia segue sem servir. `naRua`: só do lado de fora
 * das paredes; `null` = em qualquer vão.
 */
function procurarFileiras(map: MapData, sala: SalaDaVida, tapado: Tapado, naRua: NaRua | null, n: number, { atras, frente: naFrente }: Vao, novoId: () => string): () => Fileira | null {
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
    for (let frente = Math.ceil(y1 / g) * g + atras * g + fundo; frente + naFrente * g <= y2; frente += g) {
      // A caixa da rua comprida é quase toda de fora: sem este corte, os lugares tentados acabavam antes de chegar nela.
      if (noLugar(x, frente)) lugares.push({ x, frente, longe: Math.hypot(x + largura / 2 - meio.x, frente - fundo / 2 - meio.y) })
    }
  }
  lugares.sort((a, b) => a.longe - b.longe || a.frente - b.frente || a.x - b.x)
  const postasEm = ({ x, frente }: { x: number; frente: number }): Prop[] => {
    let esquerda = x
    return moldes.map((m) => {
      const banca = { ...m, x: esquerda + m.width / 2, y: frente - m.height / 2 }
      esquerda += m.width + volta
      return banca
    })
  }
  const servem = ({ x, frente }: { x: number; frente: number }): boolean => {
    const centro = { x: x + largura / 2, y: frente - fundo / 2 }
    const vao = { x1: x - volta, y1: frente - fundo - atras * g, x2: x + largura + volta, y2: frente + naFrente * g }
    const recuo = RECUO_DO_VAO_CASAS * g
    if (sala.rua !== undefined) return vaoNaRua(sala, vao) && !tapado({ x1: vao.x1 + recuo, y1: vao.y1 + recuo, x2: vao.x2 - recuo, y2: vao.y2 - recuo }, postasEm({ x, frente }))
    // Nenhuma parede corta o vão, então o meio dele diz se todo ele está na rua.
    return dentroDaSala(sala, centro) && !tapado(vao, postasEm({ x, frente })) && salaOnde(map, centro, sala.piso) === sala.sala.id && (naRua === null || naRua(sala.piso, centro.x, centro.y))
  }
  let proximo = 0
  return () => {
    for (; proximo < Math.min(lugares.length, LUGARES_TENTADOS); proximo += 1) {
      const lugar = lugares[proximo]
      if (lugar === undefined || !servem(lugar)) continue
      proximo += 1
      const bancas = postasEm(lugar).map((b): Prop => ({ ...b, id: novoId(), ...(sala.piso === 0 ? {} : { piso: sala.piso }) }))
      return { bancas, ocupa: { x1: lugar.x, y1: lugar.frente - fundo, x2: lugar.x + largura, y2: lugar.frente + naFrente * g } }
    }
    return null
  }
}

const ehBanca = (p: Prop): boolean => p.mobilia !== undefined && EH_BANCA.has(p.mobilia)

/** Quantas barracas de feira a Sala tem, da feira ou do mestre, fora as de `menos`. */
const barracasNaSala = (map: MapData, sala: SalaDaVida, menos: readonly string[] = []): number =>
  mapaDoPiso(map, sala.piso).props.filter((p) => ehBanca(p) && !menos.includes(p.id) && dentroDaSala(sala, p)).length

/** As bancas novas da Sala: as que faltam para `pedidas`, contando as barracas que o mestre já tinha ali; menos, se não couberem todas. */
function bancasDaSala(map: MapData, salaId: string, pedidas: number, naRua: NaRua | null, novoId: () => string): Prop[] {
  const sala = salaDaVida(map, salaId)
  if (sala === null) return []
  if (sala.rua !== undefined) return bancasDaRua(map, sala, sala.rua.quantas, pedidas, [], novoId)
  const tapado = ocupado(map, sala)
  for (let n = pedidas - barracasNaSala(map, sala); n > 0; n -= 1) {
    const achada = procurarFileiras(map, sala, tapado, naRua, n, VAO_DA_SALA, novoId)()
    if (achada !== null) return [...achada.bancas]
  }
  return []
}

/** Quantas bancas a feira quer numa rua de `casas` casas: `porFileira` a cada tanto de casas. */
const quantasNaRua = (porFileira: number, casas: number): number => porFileira * Math.min(BANCAS_DA_FEIRA.fileirasNaRua, Math.max(1, Math.round(casas / CASAS_POR_FILEIRA)))

/**
 * As bancas que faltam na rua, em fileiras de até `porFileira`, contando as `postas` pela feira (a que o mestre apagou também: ela não volta)
 * e as barracas do mestre.
 */
function bancasDaRua(map: MapData, sala: SalaDaVida, casas: number, porFileira: number, postas: readonly string[], novoId: () => string): Prop[] {
  let faltam = quantasNaRua(porFileira, casas) - postas.length - barracasNaSala(map, sala, postas)
  if (faltam <= 0) return []
  const chao = ocupado(map, sala)
  // A fila na frente da banca que já está lá também é dela.
  const filas = mapaDoPiso(map, sala.piso).props.filter((p) => ehBanca(p) && (p.rotation ?? 0) === 0).map(caixaDoObjeto).map((c) => ({ ...c, y2: c.y2 + MENOR_FRENTE_CASAS * map.grid }))
  const portas = frenteDasPortas(map, sala.piso)
  const novas: Fileira[] = []
  const tapado: Tapado = (vao, bancas) =>
    filas.some((f) => seTocam(f, vao)) || novas.some((f) => seTocam(f.ocupa, vao)) || chao(vao) ||
    bancas.map(caixaDoObjeto).some((b) => portas.some((p) => seTocam(p, b)) || tapaUmaBoca(chao, b, map.grid))
  for (let n = Math.min(porFileira, faltam); n > 0; n -= 1) {
    for (const vao of VAOS_DA_RUA) {
      if (faltam < n) break
      const proxima = procurarFileiras(map, sala, tapado, null, n, vao, novoId)
      while (faltam >= n) {
        const achada = proxima()
        if (achada === null) break
        novas.push(achada)
        faltam -= n
      }
    }
  }
  return novas.flatMap((f) => f.bancas)
}

/** O que a rua tinha quando a feira procurou lugar nela: as casas e a pintura. `null` = o lugar é uma Sala. */
interface RuaDaConta {
  readonly casas: number
  readonly mancha: ManchaDeGente
}

function ruaDaConta(map: MapData, id: string): RuaDaConta | null {
  const mancha = areaDaRua(map, id)
  return mancha === null ? null : { mancha, casas: ruaViva(map, id)?.quantas ?? 0 }
}

/** O lugar em que a feira queria mais bancas do que couberam. A que o mestre apagou conta como posta: ele a tirou porque quis. */
export interface FaltaDeVao {
  readonly sala: string
  readonly pediu: number
  readonly coube: number
}

/** Os lugares em que faltou vão para as bancas, com as barracas que o mestre já tinha ali descontadas do pedido. */
export function faltasDeVao(map: MapData): FaltaDeVao[] {
  return (map.bancasDaFeira ?? []).flatMap(({ sala: id, pedidas, ids, casas }) => {
    const sala = salaDaVida(map, id)
    if (sala === null) return []
    // A anotação de antes do tamanho da rua é de uma fileira só.
    const querem = sala.rua === undefined || casas === undefined ? pedidas : quantasNaRua(pedidas, casas === POR_CONFERIR ? sala.rua.quantas : casas)
    const pediu = querem - barracasNaSala(map, sala, ids)
    return pediu > ids.length ? [{ sala: id, pediu, coube: ids.length }] : []
  })
}

/** As Salas em que a feira quis bancas e nenhuma coube. A que já tinha barracas do mestre não está aqui. */
export function salasSemVao(map: MapData): string[] {
  return (map.bancasDaFeira ?? []).flatMap(({ sala: id, ids }) => {
    const sala = ids.length === 0 ? salaDaVida(map, id) : null
    return sala === null || barracasNaSala(map, sala) > 0 ? [] : [id]
  })
}

/** O que faz de um lugar uma casa ou uma loja. */
type ChaoDaCena = Pick<MapData, 'moradia' | 'walls' | 'regions'>

/** Um lugar cujas bancas saem. */
interface LugarSemFeira {
  readonly sala: string
  /** A zona ainda as pede ali, mas neste chão o lugar virou casa ou loja; `null` = a zona não as pede mais. */
  readonly virouCasa: ChaoDaCena | null
}

/** O que muda nas bancas de uma cena. */
export interface MudancaDasBancas {
  readonly tira: readonly LugarSemFeira[]
  readonly poe: readonly { readonly sala: string; readonly pedidas: number; readonly bancas: readonly Prop[]; readonly rua: RuaDaConta | null }[]
  /** A rua pintada que mudou de tamanho: as bancas que ela ganha, sem mexer nas que tem. */
  readonly mais: readonly { readonly sala: string; readonly bancas: readonly Prop[]; readonly rua: RuaDaConta | null }[]
}

/**
 * A feira procura lugar de novo nesta rua? Só a que mudou de tamanho desde a última vez. A anotação sem o tamanho é de mapa de antes dele: as
 * bancas de lá abrem como estavam, até a pintura mudar, e só a feira que não tinha posto nenhuma tenta de novo.
 */
function ruaPorConferir(map: MapData, { sala: id, pedidas, ids, casas }: BancasNaSala, rua: RuaDaConta | null): boolean {
  if (rua === null || casas !== undefined) return casas !== rua?.casas
  const sala = ids.length === 0 ? salaDaVida(map, id) : null
  return sala !== null && barracasNaSala(map, sala) < pedidas
}

/**
 * O que falta para a cena ter as bancas que a feira quer; `null` = nada. A Sala com o número certo fica como está: a banca que o mestre
 * moveu fica onde ele a pôs, e a que ele apagou não volta. A rua pintada que mudou de tamanho só ganha as que faltam.
 */
export function bancasQueFaltam(map: MapData, zonas: ZonasDaCampanha, novoId: () => string): MudancaDasBancas | null {
  const [pedidas, pelaZona] = [bancasPedidas(map, zonas), pedidasPelaZona(map, zonas)]
  const postas = map.bancasDaFeira ?? []
  const tira = postas.filter((b) => pedidas.get(b.sala) !== b.pedidas).map((b): LugarSemFeira => ({ sala: b.sala, virouCasa: pelaZona.get(b.sala) === b.pedidas ? map : null }))
  const ficam = new Map(postas.filter((b) => pedidas.get(b.sala) === b.pedidas).map((b) => [b.sala, b] as const))
  const faltam = [...pedidas].filter(([sala]) => !ficam.has(sala))
  const mudaram = [...ficam.values()].map((posta) => ({ posta, rua: ruaDaConta(map, posta.sala) })).filter(({ posta, rua }) => ruaPorConferir(map, posta, rua))
  if (tira.length === 0 && faltam.length === 0 && mudaram.length === 0) return null
  const limpo = semAsBancasDe(map, new Set(tira.map(({ sala }) => sala)))
  const comLoja = salasComLoja(limpo)
  const naRua = ruaDaCena(limpo)
  return {
    tira,
    poe: faltam.map(([sala, quantas]) => ({ sala, pedidas: quantas, rua: ruaDaConta(limpo, sala), bancas: bancasDaSala(limpo, sala, quantas, comLoja.has(sala) ? naRua : null, novoId) })),
    mais: mudaram.map(({ posta, rua }) => {
      const lugar = rua === null ? null : salaDaVida(limpo, posta.sala)
      return { sala: posta.sala, rua, bancas: lugar === null || rua === null ? [] : bancasDaRua(limpo, lugar, rua.casas, posta.pedidas, posta.ids, novoId) }
    }),
  }
}

function semAsBancasDe(map: MapData, salas: ReadonlySet<string>): MapData {
  const saem = (map.bancasDaFeira ?? []).filter((b) => salas.has(b.sala))
  if (saem.length === 0) return map
  const ids = new Set(saem.flatMap((b) => b.ids))
  const { bancasDaFeira = [], ...resto } = map
  const ficam: BancasNaSala[] = bancasDaFeira.filter((b) => !salas.has(b.sala))
  return { ...resto, props: ids.size === 0 ? map.props : map.props.filter((p) => !ids.has(p.id)), ...(ficam.length === 0 ? {} : { bancasDaFeira: ficam }) }
}

/** A anotação de uma Sala, que não tem o tamanho da rua. */
function semCasas({ casas: _sai, ...posta }: BancasNaSala): BancasNaSala {
  return posta
}

const mesmoChao = (a: ChaoDaCena, b: ChaoDaCena): boolean => a.moradia === b.moradia && a.walls === b.walls && a.regions === b.regions

/**
 * O mapa com a mudança. Serve também aos mapas do Ctrl+Z, e cada um responde por si: o que ainda tem a feira naquele lugar guarda as bancas dele
 * como o mestre as arrumou (nada a mudar: o MESMO mapa); o que não a tem ali não ganha banca, e o que já as tem não as repete. Neles a rua pode
 * ter outra pintura: a que já tem as dela fica como está, e a que as ganha agora só fica com as que caem em casa pintada dali, até o vigia a
 * conferir.
 */
export function comMudancaDasBancas(map: MapData, { tira, poe, mais }: MudancaDasBancas, zonas: ZonasDaCampanha): MapData {
  const pedidas = pedidasPelaZona(map, zonas)
  const antes = new Map((map.bancasDaFeira ?? []).map((b) => [b.sala, b.pedidas] as const))
  const saem = tira.filter(({ sala, virouCasa }) => pedidas.get(sala) !== antes.get(sala) || (virouCasa !== null && mesmoChao(virouCasa, map)))
  const limpo = semAsBancasDe(map, new Set(saem.map(({ sala }) => sala)))
  const bancasNovas: Prop[] = []
  const crescem = new Map(mais.map((m) => [m.sala, m] as const))
  const postas = (limpo.bancasDaFeira ?? []).map((b) => {
    const m = crescem.get(b.sala)
    if (m === undefined) return b
    if (m.rua === null) return semCasas(b)
    if (areaDaRua(limpo, b.sala) !== m.rua.mancha) return b
    const chegam = m.bancas.filter((banca) => !b.ids.includes(banca.id))
    bancasNovas.push(...chegam)
    return { ...b, ids: [...b.ids, ...chegam.map((banca) => banca.id)], casas: m.rua.casas }
  })
  const novas = poe.filter((p) => pedidas.get(p.sala) === p.pedidas && !postas.some((b) => b.sala === p.sala)).map(({ sala, pedidas: quantas, bancas, rua }): BancasNaSala => {
    const aqui = rua === null ? null : areaDaRua(limpo, sala)
    const cabem = rua === null || aqui === null || aqui === rua.mancha ? bancas : bancas.filter((banca) => pontoNaPintura(aqui, banca))
    bancasNovas.push(...cabem)
    return { sala, pedidas: quantas, ids: cabem.map((banca) => banca.id), ...(rua === null || aqui === null ? {} : { casas: aqui === rua.mancha ? rua.casas : POR_CONFERIR }) }
  })
  if (novas.length === 0 && crescem.size === 0) return limpo
  return { ...limpo, props: bancasNovas.length === 0 ? limpo.props : [...limpo.props, ...bancasNovas], bancasDaFeira: [...postas, ...novas] }
}

/**
 * O pincel e a borracha de zona, no mesmo passo do Ctrl+Z: a banca da feira segue a rua que tem a casa dela agora, na mesma zona e andar. A que
 * ficou sem rua (apagada, ou pintada com outra zona) sai junto. A rua que se juntou a outra passa a ela todas as dela, as apagadas também; a que
 * foi cortada passa as que caem em cada pedaço. A que mudou fica por conferir. Desfazer devolve as bancas onde estavam.
 */
export function comBancasSoNaRua(antes: MapData, depois: MapData): MapData {
  const { bancasDaFeira } = depois
  if (bancasDaFeira === undefined || depois.gente === antes.gente) return depois
  const pecas = new Map(depois.props.map((p) => [p.id, p] as const))
  const saem = new Set<string>()
  const ficam = new Map(bancasDaFeira.map((b) => [b.sala, b] as const))
  for (const b of bancasDaFeira) {
    const [era, agora] = [areaDaRua(antes, b.sala), areaDaRua(depois, b.sala)]
    if (era === null || era === agora) continue
    const zona = antes.gente?.find((a) => a.sala === b.sala)?.zona
    const irmas = (depois.gente ?? []).filter(ehRua).filter((a) => a.zona === zona && pisoDe(a.mancha) === pisoDe(era))
    // Quem se juntou a outra deixou nela todas as casas, então a primeira diz qual é.
    const [coluna, linha] = casasDaMancha(era)[0] ?? [-1, -1]
    const herdeira = agora !== null ? b.sala : irmas.find((a) => pontoNaPintura(a.mancha, { x: (coluna + 0.5) * era.casa, y: (linha + 0.5) * era.casa }))?.sala
    const ruaDe = (id: string): string | undefined => {
      const banca = pecas.get(id)
      if (banca === undefined || pisoDe(banca) !== pisoDe(era) || !pontoNaPintura(era, banca)) return herdeira
      return irmas.find((a) => pontoNaPintura(a.mancha, banca))?.sala
    }
    const daqui = ficam.get(b.sala)
    if (agora === null) ficam.delete(b.sala)
    else if (daqui !== undefined) ficam.set(b.sala, { ...daqui, ids: daqui.ids.filter((id) => !b.ids.includes(id)), casas: POR_CONFERIR })
    for (const id of b.ids) {
      const rua = ruaDe(id)
      if (rua === undefined) saem.add(id)
      else {
        const dela = ficam.get(rua) ?? { sala: rua, pedidas: b.pedidas, ids: [] }
        ficam.set(rua, { ...dela, ids: [...dela.ids, id], casas: POR_CONFERIR })
      }
    }
  }
  const { bancasDaFeira: _antes, ...resto } = depois
  return { ...resto, props: saem.size === 0 ? depois.props : depois.props.filter((p) => !saem.has(p.id)), ...(ficam.size === 0 ? {} : { bancasDaFeira: [...ficam.values()] }) }
}

/** Quantas bancas da feira estão nas ruas pintadas desta zona; `sem-vao` = nenhuma coube; `null` = a feira não está em nenhuma delas. */
export function bancasNasRuas(map: MapData, zonaId: string): number | 'sem-vao' | null {
  if (map.bancasDaFeira === undefined) return null
  const ruas = new Set((map.gente ?? []).flatMap((a) => (a.zona === zonaId && a.mancha !== undefined ? [a.sala] : [])))
  const postas = map.bancasDaFeira.filter((b) => ruas.has(b.sala))
  if (postas.length === 0) return null
  const ids = new Set(postas.flatMap((b) => b.ids))
  // Sem banca dela e sem falta de vão: as barracas que o mestre já tinha ali bastam.
  if (ids.size === 0) return salasSemVao(map).some((id) => ruas.has(id)) ? 'sem-vao' : null
  return map.props.filter((p) => ids.has(p.id)).length
}
