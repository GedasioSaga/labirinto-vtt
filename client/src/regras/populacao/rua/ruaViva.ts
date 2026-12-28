import { distanciaAoTraco, distanciaAteParede, folgaDaParede, papelDaParede } from '../../../lib/caminhamento/malha'
import { segmentsIntersect } from '../../../lib/collision'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { CORPO_DO_FIGURANTE, type Ponto } from '../../../lib/vida/tipos'
import type { MapData, Region, Wall } from '../../../types/map'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'
import type { Casa } from '../../gas'
import type { AlcanceDaSala } from '../../vida/alcanceDaSala'
import { type CasasQueValem, casasQueValem } from './casasDaRua'
import { espacoDaCasa } from './espacos'
import { mesmasBarreiras, paredesDaRua, paredesEmCimaDe } from './paredesDaRua'

/*
 * ANDAR NA RUA (Cidade viva, B5): o que o passo da gente precisa saber de uma rua pintada. No lugar do contorno da Sala, as
 * casas; no lugar das portas, as saídas: a beira do mapa e a porta destrancada que dá para a rua. `lib/vida/sala.ts` põe isto
 * dentro da `SalaDaVida`, e o resto da vida (susto, senta, fila, feira) anda aqui sem saber que é rua.
 *
 * De `lib/vida/sala.ts` só vêm tipos, por `alcanceDaSala.ts`: ele é que lê a rua, e o contrário fecharia um ciclo.
 */

/** Por onde se sai da rua de verdade: a pé para fora do mapa, ou por uma porta que só tem rua de um lado. */
export interface SaidaDaRua {
  readonly ponto: Ponto
  readonly pedaco: number
  readonly onde: 'mapa' | 'porta'
}

export interface RuaViva {
  /** A rua no formato de uma Sala: a caixa das casas, com o nome Rua. */
  readonly regiao: Region
  readonly paredes: Wall[]
  readonly barreiras: readonly Wall[]
  /** Quantas casas são rua agora: nunca há mais gente do que isto. */
  readonly quantas: number
  /** Os meios das casas onde dá para andar, para sortear. */
  readonly pontos: readonly Ponto[]
  /** O meio da casa mais perto do centro: o que se assiste, onde a câmera vai. */
  readonly meio: Ponto
  readonly saidas: readonly SaidaDaRua[]
  /** Os pedaços soltos da rua onde há gente, e em quantos deles não há saída nenhuma: a gente de lá não vai embora. */
  readonly pedacos: { readonly comGente: number; readonly semSaida: number }
  /** As pontas da pintura: por onde se chega à vista quando não há saída nem canto que ninguém veja. Ninguém sai por elas. */
  readonly pontas: readonly Ponto[]
  readonly alcance: AlcanceDaSala
  readonly dentro: (p: Ponto) => boolean
  /** As barreiras que podem tocar a caixa. */
  readonly perto: (x0: number, y0: number, x1: number, y1: number) => readonly Wall[]
}

/** O pedaço solto com menos casas que isto não recebe ninguém. */
const MENOR_PEDACO = 4
/** Só é ponta a casa de borda a pelo menos esta parte da maior distância do meio: as pontas da rua, e a volta toda da praça. */
const PARTE_DA_PONTA = 0.75
/** O ponto da saída fica a isto da beira do mapa ou, além da folga do corpo, da porta, em casas. */
const JUNTO_DA_SAIDA_CASAS = 0.1
const SEM_PAREDES: readonly Wall[] = []
/** Os vizinhos: retos e, depois, diagonais. */
const RETOS: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const DIAGONAIS: readonly (readonly [number, number])[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]]

interface Guardada {
  readonly casas: CasasQueValem
  readonly grid: number
  readonly paredes: Wall[]
  readonly quadro: Quadro
  readonly rua: RuaViva
}
const guardadas = new WeakMap<ManchaDeGente, Guardada>()

/** Uma caixa de casas do mapa: da coluna `c0` e da linha `l0` para a frente. */
export interface CaixaDeCasas {
  readonly c0: number
  readonly l0: number
  readonly colunas: number
  readonly linhas: number
  readonly grid: number
}

/** A caixa das casas com uma casa de folga em volta, e a posição de cada casa nela. */
interface Quadro extends CaixaDeCasas {
  /** 1 = a casa é rua. */
  readonly rua: Uint8Array
}

function quadroDas(casas: readonly Casa[], grid: number): Quadro {
  let [c0, l0, c1, l1] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY]
  for (const [c, l] of casas) {
    c0 = Math.min(c0, c)
    l0 = Math.min(l0, l)
    c1 = Math.max(c1, c)
    l1 = Math.max(l1, l)
  }
  const [colunas, linhas] = [c1 - c0 + 3, l1 - l0 + 3]
  const rua = new Uint8Array(colunas * linhas)
  for (const [c, l] of casas) rua[(l - l0 + 1) * colunas + (c - c0 + 1)] = 1
  return { c0: c0 - 1, l0: l0 - 1, colunas, linhas, grid, rua }
}

function casaNo(q: Quadro, x: number, y: number): number {
  const c = Math.floor(x / q.grid) - q.c0
  const l = Math.floor(y / q.grid) - q.l0
  return c < 0 || l < 0 || c >= q.colunas || l >= q.linhas ? -1 : l * q.colunas + c
}
const ehCasaDaRua = (q: Quadro, x: number, y: number): boolean => q.rua[casaNo(q, x, y)] === 1
const meioDaCasa = (q: Quadro, i: number): Ponto => ({ x: (q.c0 + (i % q.colunas) + 0.5) * q.grid, y: (q.l0 + Math.floor(i / q.colunas) + 0.5) * q.grid })

/** As casas do quadro na caixa do traço, com `folga` px em volta: da coluna c0 à c1, da linha l0 à l1. */
function faixaDoQuadro(q: CaixaDeCasas, x0: number, y0: number, x1: number, y1: number): readonly [number, number, number, number] {
  return [
    Math.max(0, Math.floor(x0 / q.grid) - q.c0), Math.min(q.colunas - 1, Math.floor(x1 / q.grid) - q.c0),
    Math.max(0, Math.floor(y0 / q.grid) - q.l0), Math.min(q.linhas - 1, Math.floor(y1 / q.grid) - q.l0),
  ]
}

/**
 * A parede segura a gente desta rua? A porta aberta só deixa passar quando os DOIS lados são rua (o portão no meio dela). A da
 * casa ao lado segura sempre: ela abre e fecha o dia inteiro, e a rua não refaz as contas por isso.
 */
function segura(q: Quadro, w: Wall): boolean {
  const papel = papelDaParede(w)
  if (papel !== 'porta' || w.door?.open !== true) return papel !== 'ignora'
  const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
  if (comprimento === 0) return false
  const [nx, ny] = [((w.y1 - w.y2) / comprimento) * q.grid * 0.5, ((w.x2 - w.x1) / comprimento) * q.grid * 0.5]
  const [mx, my] = [(w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2]
  return !(ehCasaDaRua(q, mx + nx, my + ny) && ehCasaDaRua(q, mx - nx, my - ny))
}

/** As barreiras a até uma casa de alguma casa da rua. */
function barreirasDaRua(q: Quadro, paredes: readonly Wall[]): Wall[] {
  return paredes.filter((w) => {
    const [c0, c1, l0, l1] = faixaDoQuadro(q, Math.min(w.x1, w.x2) - q.grid, Math.min(w.y1, w.y2) - q.grid, Math.max(w.x1, w.x2) + q.grid, Math.max(w.y1, w.y2) + q.grid)
    for (let l = l0; l <= l1; l += 1) for (let c = c0; c <= c1; c += 1) if (q.rua[l * q.colunas + c] === 1) return segura(q, w)
    return false
  })
}

/** As barreiras por casa, para o passo não olhar a cidade inteira a cada figurante. A Sala também usa (`lib/vida/sala.ts`). */
export function criarPerto(q: CaixaDeCasas, barreiras: readonly Wall[]): RuaViva['perto'] {
  const porCasa = new Map<number, Wall[]>()
  for (const w of barreiras) {
    const [c0, c1, l0, l1] = faixaDoQuadro(q, Math.min(w.x1, w.x2), Math.min(w.y1, w.y2), Math.max(w.x1, w.x2), Math.max(w.y1, w.y2))
    for (let l = l0; l <= l1; l += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const lista = porCasa.get(l * q.colunas + c)
        if (lista === undefined) porCasa.set(l * q.colunas + c, [w])
        else lista.push(w)
      }
    }
  }
  return (x0, y0, x1, y1) => {
    const [c0, c1, l0, l1] = faixaDoQuadro(q, x0, y0, x1, y1)
    let juntas: readonly Wall[] = SEM_PAREDES
    for (let l = l0; l <= l1; l += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const daqui = porCasa.get(l * q.colunas + c)
        if (daqui !== undefined) juntas = juntas === SEM_PAREDES ? daqui : [...juntas, ...daqui]
      }
    }
    return juntas
  }
}

/** A rede de casas onde se anda: as livres e as ligações, com a mesma folga da malha do motor. O que ela liga, o motor alcança. */
interface Rede {
  readonly anda: Uint8Array
  /** Um bit por direção: 0 a 3 as retas (`RETOS`), 4 a 7 as diagonais (`DIAGONAIS`). */
  readonly liga: Uint8Array
}

function redeDa(q: Quadro, perto: RuaViva['perto']): Rede {
  const folga = folgaDaParede(CORPO_DO_FIGURANTE * q.grid, q.grid)
  const [anda, liga] = [new Uint8Array(q.rua.length), new Uint8Array(q.rua.length)]
  const longeDeTudo = (a: Ponto, b: Ponto): boolean =>
    perto(Math.min(a.x, b.x) - folga, Math.min(a.y, b.y) - folga, Math.max(a.x, b.x) + folga, Math.max(a.y, b.y) + folga).every((w) => distanciaAteParede(a, b, w) >= folga)
  for (let i = 0; i < anda.length; i += 1) if (q.rua[i] === 1 && longeDeTudo(meioDaCasa(q, i), meioDaCasa(q, i))) anda[i] = 1
  for (let i = 0; i < anda.length; i += 1) {
    if (anda[i] !== 1) continue
    for (let d = 0; d < 2; d += 1) {
      const j = i + (d === 0 ? 1 : q.colunas)
      if (anda[j] !== 1 || !longeDeTudo(meioDaCasa(q, i), meioDaCasa(q, j))) continue
      liga[i] = (liga[i] ?? 0) | (1 << d)
      liga[j] = (liga[j] ?? 0) | (1 << (d + 2))
    }
  }
  // A diagonal vale quando os dois cantos levam ao mesmo lugar: a distância da praça fica redonda, e não em losango.
  for (let i = 0; i < anda.length; i += 1) {
    for (let d = 0; d < 4; d += 1) {
      const e = (d + 1) % 4
      if (vizinhaLigada(q, liga, i, d) < 0 || vizinhaLigada(q, liga, i, e) < 0) continue
      if (vizinhaLigada(q, liga, vizinhaLigada(q, liga, i, d), e) >= 0 && vizinhaLigada(q, liga, vizinhaLigada(q, liga, i, e), d) >= 0) liga[i] = (liga[i] ?? 0) | (1 << (4 + d))
    }
  }
  return { anda, liga }
}

/** A casa ligada a `i` na direção `d`; -1 = não liga. */
function vizinhaLigada(q: Quadro, liga: Uint8Array, i: number, d: number): number {
  if (((liga[i] ?? 0) & (1 << d)) === 0) return -1
  const [dc, dl] = (d < 4 ? RETOS[d] : DIAGONAIS[d - 4]) ?? [0, 0]
  return i + dl * q.colunas + dc
}

/** Os degraus a pé de `inicio` a cada casa da rede; -1 = não chega. */
function degrausDe(q: Quadro, { liga }: Rede, inicio: readonly number[]): Int32Array {
  const degraus = new Int32Array(q.rua.length).fill(-1)
  const fila = new Int32Array(q.rua.length)
  let fim = 0
  const entrar = (i: number, d: number): void => {
    if (degraus[i] !== -1) return
    degraus[i] = d
    fila[fim] = i
    fim += 1
  }
  for (const i of inicio) entrar(i, 0)
  for (let k = 0; k < fim; k += 1) {
    const i = fila[k] ?? 0
    for (let d = 0; d < 8; d += 1) {
      const j = vizinhaLigada(q, liga, i, d)
      if (j >= 0) entrar(j, (degraus[i] ?? 0) + 1)
    }
  }
  return degraus
}

/** A casa de borda dá para fora: a beira do mapa ou uma vizinha que é chão de rua sem pintura, sem barreira no meio. */
function daParaFora(map: MapData, q: Quadro, i: number, { terreno }: CasasQueValem, perto: RuaViva['perto']): boolean {
  const [coluna, linha] = [q.c0 + (i % q.colunas), q.l0 + Math.floor(i / q.colunas)]
  const lugar = espacoDaCasa(terreno.espacos, coluna, linha)
  return RETOS.some(([dc, dl]) => {
    if (q.rua[i + dl * q.colunas + dc] === 1) return false
    const [c, l] = [coluna + dc, linha + dl]
    const naBeiraDoMapa = c < 0 || l < 0 || c >= map.width || l >= map.height
    if (!naBeiraDoMapa && terreno.recusa(c, l, lugar) !== null && terreno.recusa(c, l, 0) !== null) return false
    const [a, b] = [meioDaCasa(q, i), { x: (c + 0.5) * q.grid, y: (l + 0.5) * q.grid }]
    // A porta do pátio murado também dá para fora; a secreta e a trancada são parede (`papelDaParede`).
    return !perto(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y))
      .some((w) => papelDaParede(w) !== 'porta' && segmentsIntersect(a, b, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }))
  })
}

const maisPertoDe = (q: Quadro, casas: readonly number[], x: number, y: number): number =>
  casas.reduce((melhor, i) => {
    const [a, b] = [meioDaCasa(q, i), meioDaCasa(q, melhor)]
    return Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? i : melhor
  }, casas[0] ?? -1)

function montar(map: MapData, id: string, piso: number, validas: CasasQueValem, q: Quadro, paredes: Wall[], barreiras: readonly Wall[]): RuaViva {
  const { grid } = q
  const perto = criarPerto(q, barreiras)
  const rede = redeDa(q, perto)
  const dentro = (p: Ponto): boolean => ehCasaDaRua(q, p.x, p.y)

  // Os pedaços ligados e as pontas de cada um.
  const pedacoDaCasa = new Int32Array(q.rua.length)
  const pedacos: { numero: number; casas: number[]; pontas: Ponto[] }[] = []
  let numero = 0
  for (let i = 0; i < rede.anda.length; i += 1) {
    if (rede.anda[i] !== 1 || pedacoDaCasa[i] !== 0) continue
    numero += 1
    const casas = [i]
    pedacoDaCasa[i] = numero
    for (const de of casas) {
      for (let d = 0; d < 4; d += 1) {
        const j = vizinhaLigada(q, rede.liga, de, d)
        if (j < 0 || pedacoDaCasa[j] !== 0) continue
        pedacoDaCasa[j] = numero
        casas.push(j)
      }
    }
    // O miolo da torre posta em cima da rua não é rua: fechado pelo contorno dela, daria uma "saída" por dentro.
    if (casas.length >= MENOR_PEDACO && paredesEmCimaDe(map, piso, meioDaCasa(q, i)).length > 0) continue
    if (casas.length < MENOR_PEDACO) {
      pedacos.push({ numero, casas, pontas: [] })
      continue
    }
    const soma = casas.reduce((s, j) => ({ x: s.x + meioDaCasa(q, j).x, y: s.y + meioDaCasa(q, j).y }), { x: 0, y: 0 })
    const doMeio = degrausDe(q, rede, [maisPertoDe(q, casas, soma.x / casas.length, soma.y / casas.length)])
    const bordas = casas.filter((j) => daParaFora(map, q, j, validas, perto))
    const maior = bordas.reduce((m, j) => Math.max(m, doMeio[j] ?? 0), 0)
    pedacos.push({ numero, casas, pontas: bordas.filter((j) => (doMeio[j] ?? 0) >= maior * PARTE_DA_PONTA).map((j) => meioDaCasa(q, j)) })
  }
  const maiorPedaco = pedacos.reduce((m, p) => (p.casas.length > (m?.casas.length ?? 0) ? p : m), pedacos[0])
  const valem = pedacos.filter((p) => p === maiorPedaco || p.pontas.length > 0)
  const numerosQueValem = new Set(valem.map((p) => p.numero))
  const andaveis = valem.flatMap((p) => p.casas)

  const corpo = CORPO_DO_FIGURANTE * grid
  const livre = (p: Ponto): boolean => dentro(p) && perto(p.x - corpo, p.y - corpo, p.x + corpo, p.y + corpo).every((w) => distanciaAoTraco(p.x, p.y, w.x1, w.y1, w.x2, w.y2) >= corpo)
  /** As casas da rede em volta de `p` (a dele e as oito vizinhas) que a reta de `p` alcança. */
  const casasEmVolta = (p: Ponto): number[] => {
    const daqui = casaNo(q, p.x, p.y)
    if (daqui < 0) return []
    const achadas: number[] = []
    for (const [dc, dl] of [[0, 0] as const, ...RETOS, ...DIAGONAIS]) {
      const j = daqui + dl * q.colunas + dc
      if (rede.anda[j] !== 1) continue
      const m = meioDaCasa(q, j)
      if (perto(Math.min(p.x, m.x), Math.min(p.y, m.y), Math.max(p.x, m.x), Math.max(p.y, m.y)).some((w) => segmentsIntersect(p, m, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }))) continue
      achadas.push(j)
    }
    return achadas
  }
  const pedacosDe = (p: Ponto): number[] => [...new Set(casasEmVolta(p).map((j) => pedacoDaCasa[j] ?? 0))]
  const alcance: AlcanceDaSala = {
    livre,
    chega: (p) => livre(p) && pedacosDe(p).some((n) => numerosQueValem.has(n)),
    pedacos: pedacosDe,
    aPe: (de) => {
      let degraus: Int32Array | null = null
      return (p) => {
        degraus ??= degrausDe(q, rede, casasEmVolta(de))
        const feitos = degraus
        return casasEmVolta(p).reduce((menor, j) => ((feitos[j] ?? -1) < 0 ? menor : Math.min(menor, (feitos[j] ?? 0) * grid)), Number.POSITIVE_INFINITY)
      }
    },
  }

  /** A pé para fora do mapa: as casas da rua na beira dele, sem parede no meio. */
  const largura = map.width * grid
  const altura = map.height * grid
  const pelaBeira = andaveis.flatMap((i): SaidaDaRua[] => {
    const m = meioDaCasa(q, i)
    for (const [dc, dl] of RETOS) {
      const fora = { x: m.x + dc * grid, y: m.y + dl * grid }
      if (fora.x > 0 && fora.y > 0 && fora.x < largura && fora.y < altura) continue
      if (perto(Math.min(m.x, fora.x), Math.min(m.y, fora.y), Math.max(m.x, fora.x), Math.max(m.y, fora.y)).some((w) => segmentsIntersect(m, fora, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }))) continue
      const junto = JUNTO_DA_SAIDA_CASAS * grid
      const naBeira = { x: dc === 0 ? m.x : dc < 0 ? junto : largura - junto, y: dl === 0 ? m.y : dl < 0 ? junto : altura - junto }
      return [{ ponto: livre(naBeira) ? naBeira : m, pedaco: pedacoDaCasa[i] ?? 0, onde: 'mapa' }]
    }
    return []
  })
  /** Pela porta da casa ou do pátio. A secreta e a trancada são parede (`papelDaParede`): sair por elas contaria o segredo. */
  const pelaPorta = barreiras.flatMap((w): SaidaDaRua[] => {
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (papelDaParede(w) !== 'porta' || comprimento === 0) return []
    const [nx, ny] = [(w.y1 - w.y2) / comprimento, (w.x2 - w.x1) / comprimento]
    const aLado = (lado: number, longe: number): Ponto => ({ x: (w.x1 + w.x2) / 2 + nx * lado * longe, y: (w.y1 + w.y2) / 2 + ny * lado * longe })
    const lados = [1, -1].filter((lado) => dentro(aLado(lado, grid / 2)))
    const lado = lados[0]
    if (lado === undefined || lados.length > 1) return []
    const ponto = aLado(lado, folgaDaParede(corpo, grid) + JUNTO_DA_SAIDA_CASAS * grid)
    const pedaco = livre(ponto) ? pedacosDe(ponto).find((n) => numerosQueValem.has(n)) : undefined
    return pedaco === undefined ? [] : [{ ponto, pedaco, onde: 'porta' }]
  })

  const saidas = [...pelaBeira, ...pelaPorta]
  const comSaida = new Set(saidas.map((s) => s.pedaco))
  const [x0, y0] = [(q.c0 + 1) * grid, (q.l0 + 1) * grid]
  const [x1, y1] = [(q.c0 + q.colunas - 1) * grid, (q.l0 + q.linhas - 1) * grid]
  const centro = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
  const doCentro = maisPertoDe(q, andaveis, centro.x, centro.y)
  return {
    regiao: {
      id, points: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
      tag: '', fillColor: '', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Rua' }, ...(piso === 0 ? {} : { piso }),
    },
    paredes, barreiras, dentro, perto, alcance,
    quantas: validas.casas.length,
    pontos: andaveis.map((i) => meioDaCasa(q, i)),
    meio: doCentro < 0 ? centro : meioDaCasa(q, doCentro),
    saidas,
    pedacos: { comGente: valem.length, semSaida: valem.filter((p) => !comSaida.has(p.numero)).length },
    pontas: valem.flatMap((p) => p.pontas),
  }
}

/** A área com pintura cuja "sala" é `id`. */
export function areaDaRua(map: Pick<MapData, 'gente'>, id: string): ManchaDeGente | null {
  return map.gente?.find((a) => a.mancha !== undefined && a.sala === id)?.mancha ?? null
}

/** A rua `id` pronta para o passo; `null` = não é rua pintada ou nenhuma casa dela vale agora. O mesmo chão devolve o MESMO objeto. */
export function ruaViva(map: MapData, id: string): RuaViva | null {
  const mancha = areaDaRua(map, id)
  if (mancha === null) return null
  const piso = pisoDe(mancha)
  const casas = casasQueValem(map, mancha)
  if (casas.casas.length === 0) return null
  const paredes = paredesDaRua(map, piso)
  const antes = guardadas.get(mancha)
  const mesmoChao = antes !== undefined && antes.casas === casas && antes.grid === map.grid
  if (mesmoChao && antes.paredes === paredes) return antes.rua
  const q = mesmoChao ? antes.quadro : quadroDas(casas.casas, map.grid)
  const barreiras = barreirasDaRua(q, paredes)
  // A parede longe desta rua mudou, ou a porta da casa ao lado abriu: as contas de antes valem.
  const rua = mesmoChao && mesmasBarreiras(antes.rua.barreiras, barreiras) ? { ...antes.rua, paredes } : montar(map, id, piso, casas, q, paredes, barreiras)
  guardadas.set(mancha, { casas, grid: map.grid, paredes, quadro: q, rua })
  return rua
}
