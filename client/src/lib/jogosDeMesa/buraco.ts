/**
 * Buraco (canastra brasileira), de 2 pessoas ou de 4 em duplas (0 e 2 contra 1
 * e 3), com dois baralhos, quatro curingas e dois mortos. As regras, as fontes e
 * o que cada opção muda estão em `docs/pedidos/2026-12-24-buraco.md`.
 *
 * O lance é sempre pequeno: abrir um jogo com três cartas, ou pôr UMA carta num
 * jogo da dupla. Quem baixa sete de uma vez faz cinco lances seguidos (a conta
 * está em `passosParaBaixar`), e a mesa vê as cartas caírem uma a uma.
 *
 * Ninguém fica preso: o lance que deixaria a mão sem carta (ou com uma só, que
 * teria de ser descartada) só vale se há morto para pegar, se a dupla já pode
 * bater ou se a que sobrou fecha a canastra que falta. É a mesma conta na tela
 * (`cabeNaMao`).
 */

import { caraDe, darAsCartas, sorteioDaSemente, sortearLugar, type Carta, type EstadoDoSorteio } from './cartas.ts'
import { conferirLugares, lerOpcoes, lugarValido, type JogoDeMesa, type OpcaoDoJogo, type OpcoesDaPartida, type Resultado, type RespostaDoLance } from './contrato.ts'
import { baralhoFrances } from './frances.ts'
import { canastraDe, CARTAS_DA_CANASTRA, jogosDeTres, lerJogo, lixoFechado, premioDaCanastra, somaDasCartas, valeTrinca, type JogoArrumado, type TipoDeCanastra } from './jogosDoBuraco.ts'
import { roboDoBuraco } from './roboDoBuraco.ts'

export const CARTAS_POR_MAO = 11
const LUGARES_POSSIVEIS: readonly number[] = [2, 4]
export const METAS = [1500, 3000, 5000] as const
export const PONTOS_POR_BATER = 100
export const MULTA_DO_MORTO = 100
const EVENTOS_MAX = 24
/** O host manda no máximo 512 lances. Os que passam daqui são variações do mesmo jogo com outro curinga. */
const LANCES_MAX = 480

export const BARALHO_DO_BURACO: readonly Carta[] = baralhoFrances({ copias: 2, curingas: 4 })

export const OPCOES_DO_BURACO: readonly OpcaoDoJogo[] = [
  { id: 'lixo', nome: 'Lixo', dica: 'Aberto: todos veem as cartas, e dá para levar o lixo sempre. Fechado: só a de cima aparece, e ela precisa entrar num jogo na mesma hora.', escolhas: ['Aberto', 'Fechado'], padrao: 0 },
  { id: 'ate', nome: 'A partida vai até', dica: 'Quem passar primeiro ganha; se as duas passarem juntas, a de mais pontos.', escolhas: ['1.500 pontos', '3.000 pontos', '5.000 pontos'], padrao: 1 },
  { id: 'bater', nome: 'Para bater', dica: 'O que a dupla precisa ter na mesa para acabar a mão.', escolhas: ['Canastra limpa', 'Qualquer canastra'], padrao: 0 },
  { id: 'trinca', nome: 'Trinca', dica: 'Três ou mais cartas iguais também são um jogo. Com o lixo fechado, vale sempre.', padrao: 0 },
  { id: 'reais', nome: 'Canastra de ás a rei', dica: 'A limpa de 13 cartas vale 500 e a de ás a ás, 1.000. Desligada, valem 200.', padrao: 1 },
  { id: 'lado', nome: 'Duas pessoas e dois robôs', dica: 'Como as duas pessoas se sentam.', escolhas: ['Juntas, na mesma dupla', 'Uma contra a outra'], padrao: 0 },
]

/** 0 = os lugares 0 e 2; 1 = os lugares 1 e 3. */
export type DuplaDoBuraco = 0 | 1
export type FaseBuraco = 'comprar' | 'jogar'

export type LanceBuraco =
  | { tipo: 'comprar' }
  /** Aberto: sem mais nada. Fechado: a carta de cima entra num jogo da mesa (`jogo`) ou abre um com duas da mão (`com`). */
  | { tipo: 'lixo'; jogo?: number; com?: Carta[] }
  | { tipo: 'baixar'; cartas: Carta[] }
  | { tipo: 'completar'; jogo: number; carta: Carta }
  | { tipo: 'descartar'; carta: Carta }
  /** A mão acabou: alguém dá as cartas. */
  | { tipo: 'continuar' }

export interface EventoBuraco {
  /** Conta desde o começo da partida: a tela sabe o que já animou. */
  n: number
  tipo: 'mao' | 'comprou' | 'lixo' | 'baixou' | 'completou' | 'descartou' | 'morto' | 'mortoNoMonte' | 'bateu' | 'semCartas'
  lugar: number
  /** As cartas que TODOS viram: baixadas, descartadas, a que entrou no jogo. A comprada nunca. Com o lixo fechado, a visão só diz o descarte que está em cima. */
  cartas?: Carta[]
  /** O jogo da mesa, na lista da dupla. */
  jogo?: number
  /** Quantas vieram do lixo. */
  quantas?: number
  /** A canastra que acabou de fechar. */
  canastra?: TipoDeCanastra
}

/** As contas de uma dupla no fim da mão. */
export interface ContaDaMao {
  /** Cartas na mesa. */
  cartas: number
  canastras: number
  limpas: number
  sujas: number
  bateu: number
  /** O que sobrou nas mãos (negativo ou zero). */
  naMao: number
  /** Não pegou o morto (negativo ou zero). */
  morto: number
  total: number
}

export interface FimDaMaoDeBuraco {
  /** Quem bateu; `null` = as cartas acabaram. */
  bateu: number | null
  contas: [ContaDaMao, ContaDaMao]
}

export interface EstadoBuraco {
  lugares: number
  opcoes: OpcoesDaPartida
  maos: Carta[][]
  monte: Carta[]
  /** O fim da lista é o topo. */
  lixo: Carta[]
  mortos: Carta[][]
  pegouMorto: [boolean, boolean]
  /** Os jogos de cada dupla, cada um na ordem em que fica na mesa. */
  jogos: [Carta[][], Carta[][]]
  sorteio: EstadoDoSorteio
  quemDeu: number
  vez: number
  fase: FaseBuraco
  /** O que o lugar da vez acabou de comprar, para a tela DELE mostrar. */
  novas: Carta[]
  /** Levou o lixo de uma carta só: devolvê-la na mesma vez faria a mesa andar sem sair do lugar. */
  naoDescarta: Carta | null
  mao: number
  placar: [number, number]
  fimDaMao: FimDaMaoDeBuraco | null
  eventos: EventoBuraco[]
  contagem: number
  lancesFeitos: number
  fim: Resultado | null
}

export interface VisaoBuraco {
  lugar: number | null
  lugares: number
  opcoes: OpcoesDaPartida
  minhaMao: Carta[] | null
  /** O que acabou de chegar à minha mão. */
  novas: Carta[]
  quantidadeNaMao: number[]
  monte: number
  /** Quantas cartas há no lixo. */
  noLixo: number
  /** As que se veem: todas no aberto, só a de cima no fechado. */
  lixo: Carta[]
  mortos: number
  pegouMorto: [boolean, boolean]
  jogos: [Carta[][], Carta[][]]
  quemDeu: number
  vez: number | null
  fase: FaseBuraco
  /** A carta que voltaria ao lixo de onde veio; `null` = pode descartar qualquer uma. */
  naoDescarta: Carta | null
  mao: number
  placar: [number, number]
  fimDaMao: FimDaMaoDeBuraco | null
  eventos: EventoBuraco[]
  lancesFeitos: number
  fim: Resultado | null
}

export const duplaNoBuraco = (lugar: number): DuplaDoBuraco => (lugar % 2 === 0 ? 0 : 1)
export const metaDaPartida = (opcoes: OpcoesDaPartida): number => METAS[opcoes.ate ?? 1] ?? METAS[1]
const proximo = (e: EstadoBuraco, lugar: number): number => (lugar + 1) % e.lugares
const ligada = (opcoes: OpcoesDaPartida, opcao: string): boolean => opcoes[opcao] === 1

/** A dupla com estes jogos já pode acabar a mão? */
export function podeBater(jogos: readonly (readonly Carta[])[], opcoes: OpcoesDaPartida): boolean {
  return jogos.some((cartas) => {
    const jogo = lerJogo(cartas, valeTrinca(opcoes))
    const canastra = jogo === null ? null : canastraDe(jogo)
    return canastra === 'limpa' || (canastra === 'suja' && ligada(opcoes, 'bater'))
  })
}

/** O que a conta da mão precisa saber da mesa: serve ao estado inteiro e à visão de um lugar. */
export interface MesaDaDupla {
  opcoes: OpcoesDaPartida
  temMorto: boolean
  jogos: readonly (readonly Carta[])[]
}

/** Com estas cartas na mão depois do lance, ela não fica presa. */
export function cabeNaMao(mesa: MesaDaDupla, restam: readonly Carta[]): boolean {
  if (restam.length >= 2 || mesa.temMorto || podeBater(mesa.jogos, mesa.opcoes)) return true
  const [ultima] = restam
  // A última entra num jogo e fecha a canastra que falta: ela bate no lance seguinte.
  return ultima !== undefined && mesa.jogos.some((jogo, i) => lerJogo([...jogo, ultima], valeTrinca(mesa.opcoes)) !== null && podeBater(mesa.jogos.map((j, k) => (k === i ? [...j, ultima] : j)), mesa.opcoes))
}

const temMorto = (e: EstadoBuraco, dupla: DuplaDoBuraco): boolean => !e.pegouMorto[dupla] && e.mortos.length > 0

function anotar(e: EstadoBuraco, evento: Omit<EventoBuraco, 'n'>): EstadoBuraco {
  const n = e.contagem + 1
  return { ...e, contagem: n, eventos: [...e.eventos, { n, ...evento }].slice(-EVENTOS_MAX) }
}

/** As cartas da mão passada saem do relato: elas voltaram ao baralho, e uma pode estar agora na mão de alguém. */
function novaMao(e: EstadoBuraco, quemDeu: number): EstadoBuraco {
  const dadas = darAsCartas(BARALHO_DO_BURACO, Array.from({ length: e.lugares }, () => false), CARTAS_POR_MAO, e.sorteio)
  const monte = [...dadas.monte]
  const mortos = [monte.splice(-CARTAS_POR_MAO), monte.splice(-CARTAS_POR_MAO)]
  const abre = proximo(e, quemDeu)
  return anotar(
    { ...e, maos: dadas.maos, monte, lixo: [], mortos, pegouMorto: [false, false], jogos: [[], []], sorteio: dadas.sorteio, quemDeu, vez: abre, fase: 'comprar', novas: [], naoDescarta: null, mao: e.mao + 1, fimDaMao: null, eventos: e.eventos.filter((ev) => ev.cartas === undefined) },
    { tipo: 'mao', lugar: quemDeu },
  )
}

const lugaresDa = (e: EstadoBuraco, dupla: DuplaDoBuraco): number[] => Array.from({ length: e.lugares }, (_, l) => l).filter((l) => duplaNoBuraco(l) === dupla)
const pontosPorLugar = (e: EstadoBuraco): number[] => Array.from({ length: e.lugares }, (_, l) => e.placar[duplaNoBuraco(l)])

function contaDa(e: EstadoBuraco, dupla: DuplaDoBuraco, bateu: number | null): ContaDaMao {
  const jogos = e.jogos[dupla].flatMap((cartas) => lerJogo(cartas, valeTrinca(e.opcoes)) ?? [])
  const tipos = jogos.map(canastraDe)
  const conta = {
    cartas: somaDasCartas(e.jogos[dupla].flat()),
    canastras: jogos.reduce((soma, j) => soma + premioDaCanastra(j, ligada(e.opcoes, 'reais')), 0),
    limpas: tipos.filter((t) => t === 'limpa').length,
    sujas: tipos.filter((t) => t === 'suja').length,
    bateu: bateu !== null && duplaNoBuraco(bateu) === dupla ? PONTOS_POR_BATER : 0,
    naMao: 0 - somaDasCartas(lugaresDa(e, dupla).flatMap((l) => e.maos[l] ?? [])),
    morto: e.pegouMorto[dupla] ? 0 : -MULTA_DO_MORTO,
  }
  return { ...conta, total: conta.cartas + conta.canastras + conta.bateu + conta.naMao + conta.morto }
}

function encerrarMao(e: EstadoBuraco, bateu: number | null): EstadoBuraco {
  const contas: [ContaDaMao, ContaDaMao] = [contaDa(e, 0, bateu), contaDa(e, 1, bateu)]
  const placar: [number, number] = [e.placar[0] + contas[0].total, e.placar[1] + contas[1].total]
  const depois = anotar({ ...e, placar, novas: [], naoDescarta: null, fimDaMao: { bateu, contas } }, bateu === null ? { tipo: 'semCartas', lugar: e.vez } : { tipo: 'bateu', lugar: bateu })
  const meta = metaDaPartida(e.opcoes)
  if (Math.max(...placar) < meta || placar[0] === placar[1]) return depois
  const venceu: DuplaDoBuraco = placar[0] > placar[1] ? 0 : 1
  return { ...depois, fim: { vencedores: lugaresDa(e, venceu), empate: false, motivo: `passou dos ${meta.toLocaleString('pt-BR')} pontos`, pontos: pontosPorLugar(depois) } }
}

/** A mão ficou sem carta: pega o morto, ou bate. */
function semCartaNaMao(e: EstadoBuraco, lugar: number): EstadoBuraco {
  const dupla = duplaNoBuraco(lugar)
  if (!temMorto(e, dupla)) return encerrarMao(e, lugar)
  const mortos = [...e.mortos]
  const morto = mortos.shift() ?? []
  const pegouMorto: [boolean, boolean] = [e.pegouMorto[0] || dupla === 0, e.pegouMorto[1] || dupla === 1]
  return anotar({ ...e, mortos, pegouMorto, maos: e.maos.map((m, l) => (l === lugar ? morto : m)), novas: [] }, { tipo: 'morto', lugar })
}

/** Passa a vez. Monte vazio: o morto que sobrou vira monte; sem morto, a mão acaba e se conta. */
function passarAVez(e: EstadoBuraco): EstadoBuraco {
  const passada: EstadoBuraco = { ...e, vez: proximo(e, e.vez), fase: 'comprar', novas: [], naoDescarta: null }
  if (e.monte.length > 0) return passada
  const mortos = [...e.mortos]
  const monte = mortos.pop()
  return monte === undefined ? encerrarMao({ ...e, novas: [] }, null) : anotar({ ...passada, mortos, monte }, { tipo: 'mortoNoMonte', lugar: passada.vez })
}

const semEstas = (mao: readonly Carta[], cartas: readonly Carta[]): Carta[] => mao.filter((c) => !cartas.includes(c))
const fechouAgora = (antes: number, jogo: JogoArrumado): { canastra?: TipoDeCanastra } => {
  const canastra = canastraDe(jogo)
  return canastra !== null && antes < CARTAS_DA_CANASTRA ? { canastra } : {}
}

/** As cartas saem da mão para a mesa: um jogo novo (`onde` = quantos já há) ou um da dupla. */
function porNaMesa(e: EstadoBuraco, lugar: number, onde: number, cartas: readonly Carta[]): EstadoBuraco {
  const dupla = duplaNoBuraco(lugar)
  const antes = e.jogos[dupla][onde] ?? []
  const jogo = lerJogo([...antes, ...cartas], valeTrinca(e.opcoes))
  if (jogo === null) return e
  const daDupla = antes.length === 0 ? [...e.jogos[dupla], jogo.ordem] : e.jogos[dupla].map((j, i) => (i === onde ? jogo.ordem : j))
  const jogos: [Carta[][], Carta[][]] = dupla === 0 ? [daDupla, e.jogos[1]] : [e.jogos[0], daDupla]
  const posta = anotar(
    { ...e, jogos, maos: e.maos.map((m, l) => (l === lugar ? semEstas(m, cartas) : m)), naoDescarta: null },
    { tipo: antes.length === 0 ? 'baixou' : 'completou', lugar, cartas: [...cartas], jogo: onde, ...fechouAgora(antes.length, jogo) },
  )
  return posta.maos[lugar]?.length === 0 ? semCartaNaMao(posta, lugar) : posta
}

/** O lixo inteiro vem para a mão. */
function pegarOLixo(e: EstadoBuraco, lugar: number): EstadoBuraco {
  const vieram = e.lixo
  return anotar(
    { ...e, lixo: [], maos: e.maos.map((m, l) => (l === lugar ? [...m, ...vieram] : m)), fase: 'jogar', novas: [...vieram], naoDescarta: vieram.length === 1 ? (vieram[0] ?? null) : null },
    { tipo: 'lixo', lugar, quantas: vieram.length },
  )
}

const mesaDa = (e: EstadoBuraco, dupla: DuplaDoBuraco, jogos: readonly (readonly Carta[])[] = e.jogos[dupla]): MesaDaDupla => ({ opcoes: e.opcoes, temMorto: temMorto(e, dupla), jogos })

/** Estas cartas da mão podem ir para a mesa agora? */
function cabeNaMesa(e: EstadoBuraco, lugar: number, onde: number | null, cartas: readonly Carta[], naMao: readonly Carta[]): boolean {
  const dupla = duplaNoBuraco(lugar)
  const antes = onde === null ? [] : e.jogos[dupla][onde]
  if (antes === undefined) return false
  const jogo = lerJogo([...antes, ...cartas], valeTrinca(e.opcoes))
  if (jogo === null) return false
  const depois = onde === null ? [...e.jogos[dupla], jogo.ordem] : e.jogos[dupla].map((j, i) => (i === onde ? jogo.ordem : j))
  return cabeNaMao(mesaDa(e, dupla, depois), semEstas(naMao, cartas))
}

const temTodas = (mao: readonly Carta[], cartas: readonly Carta[]): boolean => new Set(cartas).size === cartas.length && cartas.every((c) => mao.includes(c))

/** O lance vale agora? A conta é pela regra, e não por estar na lista: a lista tem teto. */
function vale(e: EstadoBuraco, lugar: number, lance: LanceBuraco): boolean {
  if (e.fim !== null || !lugarValido(lugar, e.lugares)) return false
  if (e.fimDaMao !== null) return lance.tipo === 'continuar'
  const mao = e.maos[lugar] ?? []
  const doLixo = e.lixo[e.lixo.length - 1]
  if (lugar !== e.vez) return false
  if (e.fase === 'comprar') {
    if (lance.tipo === 'comprar') return e.monte.length > 0
    if (lance.tipo !== 'lixo' || doLixo === undefined) return false
    if (!lixoFechado(e.opcoes)) return lance.jogo === undefined && lance.com === undefined
    const total = [...mao, ...e.lixo]
    if (lance.jogo !== undefined) return lance.com === undefined && cabeNaMesa(e, lugar, lance.jogo, [doLixo], total)
    return lance.com !== undefined && lance.com.length === 2 && temTodas(mao, lance.com) && cabeNaMesa(e, lugar, null, [doLixo, ...lance.com], total)
  }
  switch (lance.tipo) {
    case 'baixar':
      return lance.cartas.length === 3 && temTodas(mao, lance.cartas) && cabeNaMesa(e, lugar, null, lance.cartas, mao)
    case 'completar':
      return mao.includes(lance.carta) && cabeNaMesa(e, lugar, lance.jogo, [lance.carta], mao)
    case 'descartar':
      return mao.includes(lance.carta) && lance.carta !== e.naoDescarta && (mao.length > 1 || cabeNaMao(mesaDa(e, duplaNoBuraco(lugar)), []))
    default:
      return false
  }
}

/** Uma carta de cada cara: a cópia não muda o lance. */
const umaDeCadaCara = (mao: readonly Carta[]): Carta[] => [...new Map([...mao].reverse().map((c) => [caraDe(c), c])).values()].reverse()

function lancesDe(e: EstadoBuraco, lugar: number): LanceBuraco[] {
  if (e.fim !== null || !lugarValido(lugar, e.lugares)) return []
  if (e.fimDaMao !== null) return [{ tipo: 'continuar' }]
  if (lugar !== e.vez) return []
  const mao = e.maos[lugar] ?? []
  const trinca = valeTrinca(e.opcoes)
  const daDupla = e.jogos[duplaNoBuraco(lugar)]
  const cada = umaDeCadaCara(mao)
  let todos: LanceBuraco[]
  if (e.fase === 'comprar') {
    const topo = e.lixo[e.lixo.length - 1]
    const doLixo: LanceBuraco[] = !lixoFechado(e.opcoes)
      ? [{ tipo: 'lixo' }]
      : topo === undefined
        ? []
        : [
            ...daDupla.map((_, jogo): LanceBuraco => ({ tipo: 'lixo', jogo })),
            ...cada.flatMap((a, i) => cada.slice(i + 1).map((b): LanceBuraco => ({ tipo: 'lixo', com: [a, b] }))),
            // Duas iguais da mão com a de cima: só a trinca aceita.
            ...(trinca ? mao.flatMap((a, i) => mao.slice(i + 1).flatMap((b): LanceBuraco[] => (caraDe(a) === caraDe(b) ? [{ tipo: 'lixo', com: [a, b] }] : []))) : []),
          ]
    todos = [{ tipo: 'comprar' }, ...doLixo]
  } else {
    todos = [
      ...mao.map((carta): LanceBuraco => ({ tipo: 'descartar', carta })),
      ...daDupla.flatMap((_, jogo) => cada.map((carta): LanceBuraco => ({ tipo: 'completar', jogo, carta }))),
      ...jogosDeTres(mao, trinca).map((cartas): LanceBuraco => ({ tipo: 'baixar', cartas })),
    ]
  }
  return todos.filter((l) => vale(e, lugar, l)).slice(0, LANCES_MAX)
}

function aplicar(e: EstadoBuraco, lugar: number, lance: LanceBuraco): EstadoBuraco {
  switch (lance.tipo) {
    case 'comprar': {
      const carta = e.monte[e.monte.length - 1]
      if (carta === undefined) return e
      return anotar({ ...e, monte: e.monte.slice(0, -1), maos: e.maos.map((m, l) => (l === lugar ? [...m, carta] : m)), fase: 'jogar', novas: [carta] }, { tipo: 'comprou', lugar })
    }
    case 'lixo': {
      const topo = e.lixo[e.lixo.length - 1]
      const pego = pegarOLixo(e, lugar)
      if (topo === undefined || !lixoFechado(e.opcoes)) return pego
      return porNaMesa(pego, lugar, lance.jogo ?? e.jogos[duplaNoBuraco(lugar)].length, [topo, ...(lance.com ?? [])])
    }
    case 'baixar':
      return porNaMesa(e, lugar, e.jogos[duplaNoBuraco(lugar)].length, lance.cartas)
    case 'completar':
      return porNaMesa(e, lugar, lance.jogo, [lance.carta])
    case 'descartar': {
      const posta = anotar({ ...e, lixo: [...e.lixo, lance.carta], maos: e.maos.map((m, l) => (l === lugar ? semEstas(m, [lance.carta]) : m)) }, { tipo: 'descartou', lugar, cartas: [lance.carta] })
      const depois = posta.maos[lugar]?.length === 0 ? semCartaNaMao(posta, lugar) : posta
      return depois.fimDaMao === null ? passarAVez(depois) : depois
    }
    case 'continuar':
      return novaMao(e, proximo(e, e.quemDeu))
  }
}

const ehTexto = (valor: unknown): valor is string => typeof valor === 'string'
const ehListaDeTexto = (valor: unknown): valor is string[] => Array.isArray(valor) && valor.every(ehTexto)

/** O lance, se tiver a forma de um: o pedido pode vir de qualquer lugar. */
function lerLance(lance: unknown): LanceBuraco | null {
  if (typeof lance !== 'object' || lance === null) return null
  const campo = (nome: string): unknown => Reflect.get(lance, nome)
  const [tipo, jogo, carta, cartas, com] = [campo('tipo'), campo('jogo'), campo('carta'), campo('cartas'), campo('com')]
  if (tipo === 'comprar' || tipo === 'continuar') return { tipo }
  if (tipo === 'lixo') return { tipo, ...(typeof jogo === 'number' ? { jogo } : {}), ...(ehListaDeTexto(com) ? { com } : {}) }
  if (tipo === 'baixar') return ehListaDeTexto(cartas) ? { tipo, cartas } : null
  if (tipo === 'completar') return typeof jogo === 'number' && ehTexto(carta) ? { tipo, jogo, carta } : null
  if (tipo === 'descartar') return ehTexto(carta) ? { tipo, carta } : null
  return null
}

function comecar(lugares: number, semente: number, opcoes?: OpcoesDaPartida): EstadoBuraco {
  conferirLugares('Buraco', lugares, 2, 4)
  if (!LUGARES_POSSIVEIS.includes(lugares)) throw new RangeError('Buraco é para 2 ou 4 pessoas (pedido: 3).')
  const quem = sortearLugar(lugares, sorteioDaSemente(semente))
  const lidas = lerOpcoes(OPCOES_DO_BURACO, opcoes)
  const vazio: EstadoBuraco = {
    lugares,
    opcoes: lidas,
    maos: [],
    monte: [],
    lixo: [],
    mortos: [],
    pegouMorto: [false, false],
    jogos: [[], []],
    sorteio: quem.sorteio,
    quemDeu: quem.lugar,
    vez: 0,
    fase: 'comprar',
    novas: [],
    naoDescarta: null,
    mao: 0,
    placar: [0, 0],
    fimDaMao: null,
    eventos: [],
    contagem: 0,
    lancesFeitos: 0,
    fim: null,
  }
  return novaMao(vazio, quem.lugar)
}

function jogar(e: EstadoBuraco, lugar: number, lance: LanceBuraco): RespostaDoLance<EstadoBuraco> {
  if (e.fim !== null) return { ok: false, motivo: 'A partida acabou.' }
  const lido = lerLance(lance)
  if (lido === null || !vale(e, lugar, lido)) return { ok: false, motivo: 'Esse lance não vale agora.' }
  return { ok: true, estado: { ...aplicar(e, lugar, lido), lancesFeitos: e.lancesFeitos + 1 } }
}

const copiaDosJogos = ([zero, um]: readonly [Carta[][], Carta[][]]): [Carta[][], Carta[][]] => [zero.map((j) => [...j]), um.map((j) => [...j])]

/** Com o lixo fechado, a carta coberta some também do relato: só o descarte que está em cima diz qual é. */
function eventosAVista(e: EstadoBuraco): EventoBuraco[] {
  const descartes = e.eventos.filter((ev) => ev.tipo === 'descartou')
  const deCima = e.lixo.length === 0 ? undefined : descartes[descartes.length - 1]?.n
  return e.eventos.map(({ cartas, ...resto }) => {
    const coberta = lixoFechado(e.opcoes) && resto.tipo === 'descartou' && resto.n !== deCima
    return cartas === undefined || coberta ? resto : { ...resto, cartas: [...cartas] }
  })
}

function visaoDoLugar(e: EstadoBuraco, lugar: number | null): VisaoBuraco {
  const meu = lugarValido(lugar, e.lugares) ? lugar : null
  return {
    lugar: meu,
    lugares: e.lugares,
    opcoes: { ...e.opcoes },
    minhaMao: meu === null ? null : [...(e.maos[meu] ?? [])],
    novas: meu !== null && meu === e.vez ? e.novas.filter((c) => e.maos[meu]?.includes(c) === true) : [],
    quantidadeNaMao: e.maos.map((m) => m.length),
    monte: e.monte.length,
    noLixo: e.lixo.length,
    lixo: lixoFechado(e.opcoes) ? e.lixo.slice(-1) : [...e.lixo],
    mortos: e.mortos.length,
    pegouMorto: [...e.pegouMorto],
    jogos: copiaDosJogos(e.jogos),
    quemDeu: e.quemDeu,
    vez: vez(e),
    fase: e.fase,
    naoDescarta: meu !== null && meu === e.vez ? e.naoDescarta : null,
    mao: e.mao,
    placar: [...e.placar],
    fimDaMao: e.fimDaMao === null ? null : { bateu: e.fimDaMao.bateu, contas: [{ ...e.fimDaMao.contas[0] }, { ...e.fimDaMao.contas[1] }] },
    eventos: eventosAVista(e),
    lancesFeitos: e.lancesFeitos,
    fim: e.fim,
  }
}

/** Entre uma mão e outra, quem dá as cartas é o próximo; qualquer um pode apertar. */
function vez(e: EstadoBuraco): number | null {
  if (e.fim !== null) return null
  return e.fimDaMao === null ? e.vez : proximo(e, e.quemDeu)
}

function desistir(e: EstadoBuraco, lugar: number): EstadoBuraco {
  if (e.fim !== null || !lugarValido(lugar, e.lugares)) return e
  return { ...e, fim: { vencedores: lugaresDa(e, duplaNoBuraco(lugar) === 0 ? 1 : 0), empate: false, motivo: 'desistência', pontos: pontosPorLugar(e) } }
}

export const buraco: JogoDeMesa<EstadoBuraco, LanceBuraco, VisaoBuraco> = {
  id: 'buraco',
  nome: 'Buraco',
  lugares: { min: 2, max: 4 },
  lugaresPossiveis: LUGARES_POSSIVEIS,
  duplasCom: [4],
  opcoes: OPCOES_DO_BURACO,
  // Entre uma mão e outra, qualquer um da mesa dá as cartas.
  foraDaVez: true,
  roboNoLugarDeQuemSai: true,
  /** Duas pessoas e dois robôs: na mesma dupla (lugares 0 e 2) ou uma contra a outra (0 e 1). */
  ondeSentam: (pessoas, total, opcoes) => (pessoas === 2 && total === 4 && opcoes.lado !== 1 ? [0, 2] : Array.from({ length: pessoas }, (_, i) => i)),
  robo: roboDoBuraco,
  comecar,
  vez,
  lancesValidos: lancesDe,
  jogar,
  visaoDoLugar,
  maosAbertas: (e) => e.maos.map((mao) => [...mao]),
  resultado: (e) => e.fim,
  desistir,
}
