/**
 * Truco paulista, de 2 pessoas ou de 4 em duplas (0 e 2 contra 1 e 3), até 12
 * tentos. Manilhas fixas, como no mineiro, e carta coberta são opções da casa
 * (`OPCOES_DO_TRUCO`).
 *
 * O lance de jogar diz a POSIÇÃO na mão, nunca a carta: na mão de ferro nem o
 * dono sabe o que tem. Os lances de tento dizem o valor: a resposta que se
 * atrasou não pode valer para o pedido seguinte.
 */

import { darAsCartas, sorteioDaSemente, sortearLugar, type Carta, type EstadoDoSorteio } from './cartas.ts'
import { conferirLugares, lerOpcoes, lugarValido, type JogoDeMesa, type OpcaoDoJogo, type OpcoesDaPartida, type Resultado, type RespostaDoLance } from './contrato.ts'
import { baralhoFrances, lerCartaFrancesa, NAIPES, type Naipe, type ValorDaCarta } from './frances.ts'

export const TENTOS_DA_PARTIDA = 12
export const CARTAS_POR_MAO = 3
/** Com 11, a dupla joga a mão de onze; as duas com 11, a mão de ferro. */
const QUASE = 11
/** Aceitar a mão de onze vale 3; correr dela dá 1 ao outro lado. */
const VALE_NA_MAO_DE_ONZE = 3
/** O que a mão pode valer: cada pedido sobe um degrau (truco, seis, nove, doze). */
const DEGRAUS = [1, 3, 6, 9, 12] as const
const EVENTOS_MAX = 14
const LUGARES_POSSIVEIS: readonly number[] = [2, 4]

/** Da mais fraca à mais forte. */
export const FORCA_DO_TRUCO: readonly ValorDaCarta[] = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3']
/** As manilhas do truco mineiro, da mais fraca à mais forte: 7 de ouros, ás de espadas, 7 de copas, 4 de paus. */
const FIXAS: readonly { naipe: Naipe; valor: ValorDaCarta }[] = [
  { naipe: 'ouros', valor: '7' },
  { naipe: 'espadas', valor: 'A' },
  { naipe: 'copas', valor: '7' },
  { naipe: 'paus', valor: '4' },
]
/** Qualquer manilha passa de qualquer carta comum. */
const ACIMA_DAS_COMUNS = 100
const COBERTA = -1

export const BARALHO_DO_TRUCO: readonly Carta[] = baralhoFrances({ valores: FORCA_DO_TRUCO })

export const OPCOES_DO_TRUCO: readonly OpcaoDoJogo[] = [
  { id: 'manilhas', nome: 'Manilhas', dica: 'Qual carta manda na mão.', escolhas: ['Manilha pela vira', 'Manilhas fixas (as do mineiro; tentos do paulista)'], padrao: 0 },
  { id: 'coberta', nome: 'Carta coberta', dica: 'Da segunda vaza em diante, dá para jogar a carta virada para baixo. Ela não vale nada.', padrao: 0 },
]

/** 0 = os lugares 0 e 2; 1 = os lugares 1 e 3. */
export type Dupla = 0 | 1

export interface JogadaTruco {
  lugar: number
  carta: Carta
  coberta: boolean
}

/** A jogada como a mesa a vê: `null` = coberta, e ninguém fica sabendo qual era. */
export interface JogadaVista {
  lugar: number
  carta: Carta | null
}

export interface VazaFeita<J> {
  cartas: J[]
  /** O lugar que a levou (o primeiro a pôr a maior carta); `null` = empatou. */
  quem: number | null
}

export interface PedidoDeTento {
  lugar: number
  /** Quanto a mão passa a valer se o outro lado aceitar. */
  para: number
}

export interface FimDaMao {
  /** `null` = as três vazas empataram: ninguém ganha. */
  venceu: Dupla | null
  ganhou: number
  motivo: 'vazas' | 'correu'
}

export type LanceTruco =
  | { tipo: 'jogar'; posicao: number; coberta?: true }
  | { tipo: 'pedir'; vale: number }
  | { tipo: 'aceitar'; vale: number }
  | { tipo: 'aumentar'; vale: number }
  | { tipo: 'correr'; vale: number }
  | { tipo: 'continuar' }

/** O que aconteceu, numerado: a tela conta e anima cada um uma vez só. */
export interface EventoTruco {
  n: number
  tipo: 'mao' | 'onze' | 'ferro' | 'jogou' | 'cobriu' | 'vaza' | 'pediu' | 'aceitou' | 'aumentou' | 'correu' | 'fimDaMao'
  /** Quem fez; na vaza, quem levou (ou quem a abriu, se empatou). */
  lugar: number
  carta?: Carta
  /** Os tentos do pedido, da resposta ou da mão. */
  vale?: number
  empatou?: true
}

export interface EstadoTruco {
  lugares: number
  opcoes: OpcoesDaPartida
  maos: Carta[][]
  monte: Carta[]
  sorteio: EstadoDoSorteio
  vira: Carta | null
  /** Quem embaralhou esta mão; quem abre é o próximo, que também embaralha a mão seguinte. */
  quemDeu: number
  /** Quem joga a próxima carta. */
  vez: number
  /** Quem abriu a vaza que está na mesa. */
  abriu: number
  vaza: JogadaTruco[]
  vazas: VazaFeita<JogadaTruco>[]
  vale: number
  pedido: PedidoDeTento | null
  /** Quem pode pedir de novo; `null` = as duas (ninguém pediu ainda). */
  quemPede: Dupla | null
  /** A dupla com 11 que ainda decide se joga. */
  decide: Dupla | null
  ferro: boolean
  mao: number
  /** Tentos de cada dupla. */
  placar: [number, number]
  fimDaMao: FimDaMao | null
  eventos: EventoTruco[]
  contagem: number
  lancesFeitos: number
  fim: Resultado | null
}

export interface VisaoTruco {
  lugar: number | null
  lugares: number
  opcoes: OpcoesDaPartida
  /** A mão deste lugar; `null` no lugar da carta = mão de ferro, nem ele vê. `null` inteiro = quem assiste. */
  minhaMao: (Carta | null)[] | null
  /** Só na decisão da mão de onze, e só para a dupla que decide. */
  maoDoParceiro: Carta[] | null
  quantidadeNaMao: number[]
  vira: Carta | null
  quemDeu: number
  vez: number | null
  vaza: JogadaVista[]
  vazas: VazaFeita<JogadaVista>[]
  vale: number
  pedido: PedidoDeTento | null
  quemPede: Dupla | null
  decide: Dupla | null
  ferro: boolean
  mao: number
  placar: [number, number]
  fimDaMao: FimDaMao | null
  eventos: EventoTruco[]
  lancesFeitos: number
  fim: Resultado | null
}

export const duplaDe = (lugar: number): Dupla => (lugar % 2 === 0 ? 0 : 1)
const outra = (dupla: Dupla): Dupla => (dupla === 0 ? 1 : 0)
const proximo = (e: EstadoTruco, lugar: number): number => (lugar + 1) % e.lugares
const ligada = (e: EstadoTruco, opcao: string): boolean => e.opcoes[opcao] === 1
const degrauAcima = (vale: number): number | null => DEGRAUS.find((d) => d > vale) ?? null

/** O valor das manilhas desta mão: o que vem depois da vira. */
export function valorDaManilha(vira: Carta): ValorDaCarta {
  const { valor } = lerCartaFrancesa(vira)
  const onde = FORCA_DO_TRUCO.findIndex((v) => v === valor)
  return FORCA_DO_TRUCO[(onde + 1) % FORCA_DO_TRUCO.length] as ValorDaCarta // o resto da divisão cai dentro da lista
}

/** Quanto a carta vale contra as outras. `vira` nula = manilhas fixas. */
export function forcaDaCarta(carta: Carta, vira: Carta | null): number {
  const { naipe, valor } = lerCartaFrancesa(carta)
  if (naipe === null) return COBERTA // o Truco não usa curinga
  if (vira === null) {
    const fixa = FIXAS.findIndex((f) => f.naipe === naipe && f.valor === valor)
    if (fixa >= 0) return ACIMA_DAS_COMUNS + fixa
  } else if (valor === valorDaManilha(vira)) return ACIMA_DAS_COMUNS + NAIPES.indexOf(naipe)
  return FORCA_DO_TRUCO.indexOf(valor)
}

/** A carta manda nesta mão? */
export const ehManilha = (carta: Carta, vira: Carta | null): boolean => forcaDaCarta(carta, vira) >= ACIMA_DAS_COMUNS

/** Quem leva a vaza: o primeiro a pôr a maior carta. As duas duplas com a mesma maior = empate. */
function quemLeva(cartas: readonly JogadaTruco[], vira: Carta | null): number | null {
  const forcas = cartas.map((j) => (j.coberta ? COBERTA : forcaDaCarta(j.carta, vira)))
  const maior = Math.max(...forcas)
  const maiores = cartas.filter((_, i) => forcas[i] === maior)
  const [primeiro] = maiores
  if (primeiro === undefined || maiores.some((j) => duplaDe(j.lugar) !== duplaDe(primeiro.lugar))) return null
  return primeiro.lugar
}

/** Quem ganhou a mão pelas vazas; `undefined` = ainda não acabou, `null` = as três empataram. */
function donoDaMao(vazas: readonly VazaFeita<JogadaTruco>[]): Dupla | null | undefined {
  const [primeira, segunda, terceira] = vazas.map((v) => (v.quem === null ? null : duplaDe(v.quem)))
  if (primeira === undefined || segunda === undefined) return undefined
  // Primeira empatada: a segunda decide, e se ela empatar também, a terceira.
  if (primeira === null) return segunda ?? terceira
  if (segunda === null || segunda === primeira) return primeira
  // Uma para cada lado: a terceira decide, e empatada fica com quem levou a primeira.
  return terceira === undefined ? undefined : (terceira ?? primeira)
}

function anotar(e: EstadoTruco, evento: Omit<EventoTruco, 'n'>): EstadoTruco {
  const n = e.contagem + 1
  return { ...e, contagem: n, eventos: [...e.eventos, { n, ...evento }].slice(-EVENTOS_MAX) }
}

function novaMao(e: EstadoTruco, quemDeu: number): EstadoTruco {
  const { maos, monte, sorteio } = darAsCartas(BARALHO_DO_TRUCO, Array.from({ length: e.lugares }, () => false), CARTAS_POR_MAO, e.sorteio)
  const vira = ligada(e, 'manilhas') ? null : (monte.pop() ?? null)
  const abre = (quemDeu + 1) % e.lugares
  const [zero, um] = e.placar
  const ferro = zero === QUASE && um === QUASE
  const decide = ferro ? null : zero === QUASE ? 0 : um === QUASE ? 1 : null
  const nova: EstadoTruco = {
    ...e,
    maos,
    monte,
    sorteio,
    vira,
    quemDeu,
    vez: abre,
    abriu: abre,
    vaza: [],
    vazas: [],
    vale: 1,
    pedido: null,
    quemPede: null,
    decide,
    ferro,
    mao: e.mao + 1,
    fimDaMao: null,
  }
  const dada = anotar(nova, { tipo: 'mao', lugar: quemDeu })
  if (ferro) return anotar(dada, { tipo: 'ferro', lugar: abre })
  return decide === null ? dada : anotar(dada, { tipo: 'onze', lugar: quemDecide(dada, decide) })
}

/** O primeiro da dupla na ordem da mesa: é o nome que aparece, mas os dois decidem. */
function quemDecide(e: EstadoTruco, dupla: Dupla): number {
  const abre = proximo(e, e.quemDeu)
  return duplaDe(abre) === dupla ? abre : proximo(e, abre)
}

const lugaresDa = (e: EstadoTruco, dupla: Dupla): number[] => Array.from({ length: e.lugares }, (_, l) => l).filter((l) => duplaDe(l) === dupla)
const pontosPorLugar = (e: EstadoTruco): number[] => Array.from({ length: e.lugares }, (_, l) => e.placar[duplaDe(l)])

function encerrarMao(e: EstadoTruco, venceu: Dupla | null, ganhou: number, motivo: FimDaMao['motivo']): EstadoTruco {
  const somar = (d: Dupla): number => (d === venceu ? Math.min(TENTOS_DA_PARTIDA, e.placar[d] + ganhou) : e.placar[d])
  const placar: [number, number] = [somar(0), somar(1)]
  const lugar = venceu === null ? proximo(e, e.quemDeu) : quemDecide(e, venceu)
  const depois = anotar({ ...e, placar, pedido: null, decide: null, fimDaMao: { venceu, ganhou, motivo } }, { tipo: 'fimDaMao', lugar, vale: ganhou, ...(venceu === null ? { empatou: true as const } : {}) })
  if (venceu === null || placar[venceu] < TENTOS_DA_PARTIDA) return depois
  const como = e.ferro ? 'ganhou a mão de ferro' : `chegou aos ${TENTOS_DA_PARTIDA} tentos`
  return { ...depois, fim: { vencedores: lugaresDa(e, venceu), empate: false, motivo: como, pontos: pontosPorLugar(depois) } }
}

function podePedir(e: EstadoTruco, lugar: number): boolean {
  if (e.ferro || e.placar.includes(QUASE)) return false
  return degrauAcima(e.vale) !== null && (e.quemPede === null || e.quemPede === duplaDe(lugar))
}

/** De quem se espera algo: quem joga, quem responde ao pedido, quem decide a mão de onze ou quem dá as cartas. */
function daVez(e: EstadoTruco): number | null {
  if (e.fim !== null) return null
  if (e.fimDaMao !== null) return proximo(e, e.quemDeu)
  if (e.decide !== null) return quemDecide(e, e.decide)
  return e.pedido === null ? e.vez : proximo(e, e.pedido.lugar)
}

function lancesDe(e: EstadoTruco, lugar: number): LanceTruco[] {
  if (e.fim !== null || !lugarValido(lugar, e.lugares)) return []
  if (e.fimDaMao !== null) return lugar === daVez(e) ? [{ tipo: 'continuar' }] : []
  const minha = duplaDe(lugar)
  if (e.decide !== null) return e.decide === minha ? [{ tipo: 'aceitar', vale: VALE_NA_MAO_DE_ONZE }, { tipo: 'correr', vale: e.vale }] : []
  if (e.pedido !== null) {
    if (duplaDe(e.pedido.lugar) === minha) return []
    const acima = degrauAcima(e.pedido.para)
    return [{ tipo: 'aceitar', vale: e.pedido.para }, { tipo: 'correr', vale: e.vale }, ...(acima === null ? [] : [{ tipo: 'aumentar' as const, vale: acima }])]
  }
  if (e.vez !== lugar) return []
  const posicoes = (e.maos[lugar] ?? []).map((_, i) => i)
  const cobre = ligada(e, 'coberta') && e.vazas.length > 0 && !e.ferro
  const acima = podePedir(e, lugar) ? degrauAcima(e.vale) : null
  return [
    ...posicoes.map((posicao): LanceTruco => ({ tipo: 'jogar', posicao })),
    ...(cobre ? posicoes.map((posicao): LanceTruco => ({ tipo: 'jogar', posicao, coberta: true })) : []),
    ...(acima === null ? [] : [{ tipo: 'pedir' as const, vale: acima }]),
  ]
}

function jogarCarta(e: EstadoTruco, lugar: number, posicao: number, coberta: boolean): EstadoTruco {
  const mao = e.maos[lugar] ?? []
  const carta = mao[posicao] as Carta // a posição saiu da lista de lances, feita desta mão
  const vaza = [...e.vaza, { lugar, carta, coberta }]
  const posta = anotar(
    { ...e, maos: e.maos.map((m, l) => (l === lugar ? m.filter((_, i) => i !== posicao) : m)), vaza },
    coberta ? { tipo: 'cobriu', lugar } : { tipo: 'jogou', lugar, carta },
  )
  if (vaza.length < e.lugares) return { ...posta, vez: proximo(e, lugar) }
  const quem = quemLeva(vaza, e.vira)
  // Empatou: quem a abriu abre a próxima.
  const abre = quem ?? e.abriu
  const feita = anotar({ ...posta, vazas: [...e.vazas, { cartas: vaza, quem }], vaza: [], vez: abre, abriu: abre }, { tipo: 'vaza', lugar: abre, ...(quem === null ? { empatou: true as const } : {}) })
  const dono = donoDaMao(feita.vazas)
  return dono === undefined ? feita : encerrarMao(feita, dono, dono === null ? 0 : e.vale, 'vazas')
}

function aplicar(e: EstadoTruco, lugar: number, lance: LanceTruco): EstadoTruco {
  switch (lance.tipo) {
    case 'jogar':
      return jogarCarta(e, lugar, lance.posicao, lance.coberta === true)
    case 'pedir':
      return anotar({ ...e, pedido: { lugar, para: lance.vale } }, { tipo: 'pediu', lugar, vale: lance.vale })
    case 'aumentar':
      // Quem aumenta aceita o de antes: correr daqui em diante já custa aquele valor.
      return anotar({ ...e, vale: e.pedido?.para ?? e.vale, pedido: { lugar, para: lance.vale } }, { tipo: 'aumentou', lugar, vale: lance.vale })
    case 'aceitar':
      return anotar({ ...e, vale: lance.vale, pedido: null, decide: null, quemPede: duplaDe(lugar) }, { tipo: 'aceitou', lugar, vale: lance.vale })
    case 'correr': {
      const correu = anotar(e, { tipo: 'correu', lugar, vale: e.vale })
      return encerrarMao(correu, outra(duplaDe(lugar)), e.vale, 'correu')
    }
    case 'continuar':
      return novaMao(e, proximo(e, e.quemDeu))
  }
}

/** O lance pedido é um dos válidos? Compara campo a campo: o pedido vem da rede. */
function naLista(lista: readonly LanceTruco[], lance: unknown): LanceTruco | undefined {
  if (typeof lance !== 'object' || lance === null) return undefined
  return lista.find((l) => ['tipo', 'posicao', 'vale', 'coberta'].every((campo) => Reflect.get(l, campo) === Reflect.get(lance, campo)))
}

function vistaDaJogada(j: JogadaTruco): JogadaVista {
  return { lugar: j.lugar, carta: j.coberta ? null : j.carta }
}

function comecar(lugares: number, semente: number, opcoes?: OpcoesDaPartida): EstadoTruco {
  conferirLugares('Truco', lugares, 2, 4)
  if (!LUGARES_POSSIVEIS.includes(lugares)) throw new RangeError('Truco é para 2 ou 4 pessoas (pedido: 3).')
  const quem = sortearLugar(lugares, sorteioDaSemente(semente))
  const vazio: EstadoTruco = {
    lugares,
    opcoes: lerOpcoes(OPCOES_DO_TRUCO, opcoes),
    maos: [],
    monte: [],
    sorteio: quem.sorteio,
    vira: null,
    quemDeu: quem.lugar,
    vez: 0,
    abriu: 0,
    vaza: [],
    vazas: [],
    vale: 1,
    pedido: null,
    quemPede: null,
    decide: null,
    ferro: false,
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

function jogar(e: EstadoTruco, lugar: number, lance: LanceTruco): RespostaDoLance<EstadoTruco> {
  if (e.fim !== null) return { ok: false, motivo: 'A partida acabou.' }
  const valido = naLista(lancesDe(e, lugar), lance)
  if (valido === undefined) return { ok: false, motivo: 'Esse lance não vale agora.' }
  return { ok: true, estado: { ...aplicar(e, lugar, valido), lancesFeitos: e.lancesFeitos + 1 } }
}

function visaoDoLugar(e: EstadoTruco, lugar: number | null): VisaoTruco {
  const meu = lugarValido(lugar, e.lugares) ? lugar : null
  const mao = meu === null ? null : (e.maos[meu] ?? [])
  const parceiro = meu !== null && e.lugares === 4 && e.decide === duplaDe(meu) ? (meu + 2) % e.lugares : null
  return {
    lugar: meu,
    lugares: e.lugares,
    opcoes: { ...e.opcoes },
    minhaMao: mao === null ? null : e.ferro ? mao.map(() => null) : [...mao],
    maoDoParceiro: parceiro === null ? null : [...(e.maos[parceiro] ?? [])],
    quantidadeNaMao: e.maos.map((m) => m.length),
    vira: e.vira,
    quemDeu: e.quemDeu,
    vez: daVez(e),
    vaza: e.vaza.map(vistaDaJogada),
    vazas: e.vazas.map((v) => ({ cartas: v.cartas.map(vistaDaJogada), quem: v.quem })),
    vale: e.vale,
    pedido: e.pedido === null ? null : { ...e.pedido },
    quemPede: e.quemPede,
    decide: e.decide,
    ferro: e.ferro,
    mao: e.mao,
    placar: [...e.placar],
    fimDaMao: e.fimDaMao === null ? null : { ...e.fimDaMao },
    eventos: e.eventos.map((ev) => ({ ...ev })),
    lancesFeitos: e.lancesFeitos,
    fim: e.fim,
  }
}

function desistir(e: EstadoTruco, lugar: number): EstadoTruco {
  if (e.fim !== null || !lugarValido(lugar, e.lugares)) return e
  return { ...e, pedido: null, decide: null, fim: { vencedores: lugaresDa(e, outra(duplaDe(lugar))), empate: false, motivo: 'desistência', pontos: pontosPorLugar(e) } }
}

export const truco: JogoDeMesa<EstadoTruco, LanceTruco, VisaoTruco> = {
  id: 'truco',
  nome: 'Truco',
  lugares: { min: 2, max: 4 },
  lugaresPossiveis: LUGARES_POSSIVEIS,
  duplasCom: [4],
  opcoes: OPCOES_DO_TRUCO,
  // A dupla desafiada inteira pode responder, e a dupla com 11 inteira decide.
  foraDaVez: true,
  comecar,
  vez: daVez,
  lancesValidos: lancesDe,
  jogar,
  visaoDoLugar,
  maosAbertas: (e) => e.maos.map((mao) => [...mao]),
  resultado: (e) => e.fim,
  desistir,
}
