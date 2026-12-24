/**
 * Uno, de 2 a 8 pessoas, cada um por si: as regras oficiais, e as da casa
 * como opção (`OPCOES_DO_UNO`).
 *
 * - 108 cartas próprias (4 cores, com um símbolo por cor na tela), 7 por pessoa.
 * - O +4 só entra quando a mão não tem carta da cor da vez. O motor confere,
 *   então não existe o blefe nem o desafio do jogo de papel.
 * - Gritar e acusar acontecem FORA da vez: `lancesValidos` vale para todo lugar.
 * - Quem desiste devolve a mão ao monte e os outros seguem.
 * - Depois de cada rodada, qualquer um da mesa dá as cartas de novo.
 *
 * A visão de um lugar traz a mão dele, o topo do descarte e as quantidades.
 * A mão dos outros, a ordem do monte e o sorteio nunca saem daqui, nem no fim:
 * o fim da rodada traz só a soma dos pontos de cada um.
 */

import type { Carta, MesaDeCartas } from './cartas.ts'
import {
  caraDe,
  comprar,
  darAsCartas,
  descartar,
  devolverAMao,
  girarMaos,
  proximoLugar,
  quantidades,
  sortearLugar,
  sorteioDaSemente,
  temOQueComprar,
  trocarMaos,
} from './cartas.ts'
import type { JogoDeMesa, OpcaoDoJogo, RespostaDoLance, Resultado } from './contrato.ts'
import { conferirLugares, lerOpcoes, lugarValido } from './contrato.ts'

export type CorDoUno = 'vermelho' | 'azul' | 'verde' | 'amarelo'
export type FaceDoUno = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'pular' | 'inverter' | 'mais2' | 'coringa' | 'mais4'

export const CORES_DO_UNO: readonly CorDoUno[] = ['vermelho', 'azul', 'verde', 'amarelo']

export type LanceUno =
  /** `cor`: só nos coringas. `com`: só no 7 que troca de mão. */
  | { tipo: 'jogar'; carta: Carta; cor?: CorDoUno; com?: number }
  /** A primeira carta da rodada foi um coringa: quem começa escolhe a cor. */
  | { tipo: 'cor'; cor: CorDoUno }
  | { tipo: 'comprar' }
  | { tipo: 'passar' }
  | { tipo: 'gritar' }
  | { tipo: 'acusar'; lugar: number }
  /** Dar as cartas da próxima rodada. */
  | { tipo: 'continuar' }

/** O que aconteceu na mesa, só com o que todos viram. A tela anima os que ainda não mostrou (`n`). */
export interface EventoUno {
  /** Sobe sempre, a partida inteira. */
  n: number
  tipo: 'rodada' | 'abriu' | 'jogou' | 'cor' | 'comprou' | 'passou' | 'perdeu' | 'inverteu' | 'gritou' | 'acusou' | 'trocou' | 'girou' | 'saiu'
  lugar: number
  carta?: Carta
  cor?: CorDoUno
  quantas?: number
  /** O outro lugar: com quem trocou, ou quem foi acusado. */
  com?: number
}

export interface FimDaRodada {
  /** `null` = trancou e empatou: ninguém pontua. */
  vencedor: number | null
  trancou: boolean
  /** Pontos que o vencedor levou. */
  ganhou: number
  /** Soma das cartas que sobraram na mão de cada lugar. */
  naMao: number[]
}

export interface EstadoUno extends MesaDeCartas {
  lugares: number
  opcoes: Record<string, number>
  sairam: boolean[]
  vez: number
  sentido: 1 | -1
  /** A cor que vale agora. `null` = falta escolher (a rodada abriu com coringa). */
  cor: CorDoUno | null
  /** Cartas a comprar, somadas pelo empilhar; 0 = nada. */
  aPagar: number
  /** A carta que o lugar da vez acabou de comprar e pode jogar agora. */
  comprada: Carta | null
  /** Quem ficou com uma carta e ainda não gritou. O 7 que troca e o 0 que gira podem deixar mais de um. */
  devendo: number[]
  gritou: boolean[]
  /** Voltas seguidas de quem não tinha o que jogar nem comprar. */
  passesPresos: number
  rodada: number
  quemDeu: number
  placar: number[]
  fimDaRodada: FimDaRodada | null
  eventos: EventoUno[]
  contagem: number
  lancesFeitos: number
  fim: Resultado | null
}

export interface VisaoUno {
  lugares: number
  lugar: number | null
  /** Quem assiste não vê mão nenhuma. */
  minhaMao: Carta[] | null
  quantidadeNaMao: number[]
  monte: number
  descarte: number
  /** As últimas do descarte, já vistas por todos; a última é o topo. */
  pilha: Carta[]
  cor: CorDoUno | null
  sentido: 1 | -1
  vez: number | null
  aPagar: number
  /** Só para o dono dela. */
  comprada: Carta | null
  devendo: number[]
  gritou: boolean[]
  sairam: boolean[]
  rodada: number
  placar: number[]
  opcoes: Record<string, number>
  fimDaRodada: FimDaRodada | null
  eventos: EventoUno[]
  lancesFeitos: number
  fim: Resultado | null
}

const CARTAS_POR_MAO = 7
const PONTOS_DA_PARTIDA = 500
const COMPRA_DA_ACUSACAO = 2
const PONTOS_DA_ACAO = 20
const PONTOS_DO_CORINGA = 50
/** Uma jogada com 8 na mesa dá no máximo 4 eventos; sobra para quem perdeu uma mensagem. */
const EVENTOS_MAX = 12
const PILHA_VISIVEL = 4

export const OPCOES_DO_UNO: readonly OpcaoDoJogo[] = [
  { id: 'ate', nome: 'Partida', dica: 'Quem bate leva os pontos das mãos dos outros.', escolhas: ['Até 500 pontos', 'Uma rodada só'], padrao: 0 },
  { id: 'comprada', nome: 'Jogar a carta comprada', dica: 'Comprou uma que serve? Pode jogar na hora.', padrao: 1 },
  { id: 'gritar', nome: 'Gritar na última carta', dica: 'Ficou com uma carta e não gritou? Quem acusar primeiro faz você comprar 2.', padrao: 1 },
  { id: 'empilhar', nome: 'Empilhar +2 e +4', dica: 'Responda a um +2 com outro +2 ou +4, e a um +4 com outro +4. Quem não responder compra a soma.', padrao: 0 },
  { id: 'seteZero', nome: '7 troca, 0 gira', dica: 'O 7 troca a sua mão com a de alguém. O 0 passa todas as mãos adiante.', padrao: 0 },
]

interface Cara {
  cor: CorDoUno | null
  face: FaceDoUno
}

const PREFIXO: Record<CorDoUno, string> = { vermelho: 'vm', azul: 'az', verde: 'vd', amarelo: 'am' }
const NUMEROS: readonly FaceDoUno[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
const LETRA_DA_ACAO: Partial<Record<FaceDoUno, string>> = { pular: 'P', inverter: 'I', mais2: 'D' }

/** Cara de cada carta, pelo texto antes do ponto. */
const CARAS: ReadonlyMap<string, Cara> = new Map<string, Cara>([
  ...CORES_DO_UNO.flatMap((cor) =>
    [...NUMEROS, 'pular' as const, 'inverter' as const, 'mais2' as const].map((face): [string, Cara] => [`${PREFIXO[cor]}${LETRA_DA_ACAO[face] ?? face}`, { cor, face }]),
  ),
  ['cg', { cor: null, face: 'coringa' }],
  ['cq', { cor: null, face: 'mais4' }],
])

const copiasDe = (cara: Cara): number => (cara.cor === null ? 4 : cara.face === '0' ? 1 : 2)

/** As 108 cartas, cada uma com o seu texto único. */
export const BARALHO_DO_UNO: readonly Carta[] = [...CARAS].flatMap(([texto, cara]) => Array.from({ length: copiasDe(cara) }, (_, i) => `${texto}.${i + 1}`))
const CARTAS_DO_UNO: ReadonlySet<string> = new Set(BARALHO_DO_UNO)

/** O texto é uma das 108 cartas. */
export function ehCartaDoUno(valor: unknown): valor is Carta {
  return typeof valor === 'string' && CARTAS_DO_UNO.has(valor)
}

/** Cor e face da carta. Só para carta do baralho (confira com `ehCartaDoUno` o que vem de fora). */
export function lerCartaDoUno(carta: Carta): Cara {
  const cara = CARAS.get(caraDe(carta))
  if (cara === undefined) throw new RangeError(`Carta desconhecida: ${carta}`)
  return cara
}

export function pontosDaCarta(carta: Carta): number {
  const { cor, face } = lerCartaDoUno(carta)
  if (cor === null) return PONTOS_DO_CORINGA
  return LETRA_DA_ACAO[face] === undefined ? Number(face) : PONTOS_DA_ACAO
}

const cartasDaFace = (face: FaceDoUno): number => (face === 'mais2' ? 2 : face === 'mais4' ? 4 : 0)
const topoDe = (e: EstadoUno): Carta => e.descarte[e.descarte.length - 1] as Carta // a rodada abre com uma carta no descarte, e a última nunca sai
const maoDe = (e: EstadoUno, lugar: number): Carta[] => e.maos[lugar] ?? []
const naMesa = (e: EstadoUno): number[] => e.sairam.flatMap((saiu, lugar) => (saiu ? [] : [lugar]))
const proximo = (e: EstadoUno, lugar: number): number => proximoLugar(lugar, e.sentido, e.sairam)
const ligada = (e: EstadoUno, opcao: string): boolean => e.opcoes[opcao] === 1

function anotar(e: EstadoUno, evento: Omit<EventoUno, 'n'>): EstadoUno {
  const n = e.contagem + 1
  return { ...e, contagem: n, eventos: [...e.eventos, { n, ...evento }].slice(-EVENTOS_MAX) }
}

/** A carta pode ir para o descarte agora? */
function serve(e: EstadoUno, lugar: number, carta: Carta): boolean {
  const { cor, face } = lerCartaDoUno(carta)
  const topo = lerCartaDoUno(topoDe(e))
  if (e.aPagar > 0) return face === 'mais4' || (face === 'mais2' && topo.face === 'mais2')
  if (face === 'coringa') return true
  if (face === 'mais4') return !maoDe(e, lugar).some((c) => lerCartaDoUno(c).cor === e.cor)
  return cor === e.cor || face === topo.face
}

/** Os jeitos de jogar uma carta: um por cor no coringa, um por pessoa no 7 que troca. */
function jeitosDeJogar(e: EstadoUno, lugar: number, carta: Carta): LanceUno[] {
  const { cor, face } = lerCartaDoUno(carta)
  // Última carta: a rodada acaba ali, não há cor nem troca a escolher.
  if (maoDe(e, lugar).length === 1) return cor === null ? [{ tipo: 'jogar', carta, cor: e.cor ?? 'vermelho' }] : [{ tipo: 'jogar', carta }]
  if (cor === null) return CORES_DO_UNO.map((escolhida) => ({ tipo: 'jogar', carta, cor: escolhida }))
  if (face === '7' && ligada(e, 'seteZero')) return naMesa(e).flatMap((com) => (com === lugar ? [] : [{ tipo: 'jogar', carta, com }]))
  return [{ tipo: 'jogar', carta }]
}

function lancesDaVez(e: EstadoUno): LanceUno[] {
  const lugar = e.vez
  if (e.cor === null) return CORES_DO_UNO.map((cor) => ({ tipo: 'cor', cor }))
  if (e.comprada !== null) return [...jeitosDeJogar(e, lugar, e.comprada), { tipo: 'passar' }]
  const jogadas = maoDe(e, lugar).flatMap((carta) => (serve(e, lugar, carta) ? jeitosDeJogar(e, lugar, carta) : []))
  if (e.aPagar > 0 || temOQueComprar(e)) return [...jogadas, { tipo: 'comprar' }]
  return jogadas.length > 0 ? jogadas : [{ tipo: 'passar' }]
}

function lancesDe(e: EstadoUno, lugar: number): LanceUno[] {
  if (e.fim !== null || !lugarValido(lugar, e.lugares) || e.sairam[lugar]) return []
  if (e.fimDaRodada !== null) return [{ tipo: 'continuar' }]
  const daVez = e.vez === lugar ? lancesDaVez(e) : []
  const antesDeJogar = maoDe(e, lugar).length === 2 && !e.gritou[lugar] && daVez.some((l) => l.tipo === 'jogar')
  if (e.devendo.includes(lugar) || (ligada(e, 'gritar') && antesDeJogar)) daVez.push({ tipo: 'gritar' })
  for (const outro of e.devendo) if (outro !== lugar) daVez.push({ tipo: 'acusar', lugar: outro })
  return daVez
}

/** Quem gritou segue valendo só com uma carta na mão, ou com duas na própria vez (gritou antes de jogar). */
function gritosQueValem(e: EstadoUno): EstadoUno {
  const gritou = e.gritou.map((sim, lugar) => {
    const cartas = maoDe(e, lugar).length
    return sim && (cartas === 1 || (cartas === 2 && e.vez === lugar))
  })
  return { ...e, gritou }
}

/** O lugar compra; a mesa só fica sabendo quantas. O grito de antes era da carta que ele tinha: não vale para a próxima vez que ficar com uma. */
function fazerComprar(e: EstadoUno, lugar: number, quantas: number): { estado: EstadoUno; compradas: Carta[] } {
  const { mesa, compradas } = comprar(e, lugar, quantas)
  const gritou = mesa.gritou.map((sim, i) => sim && (i !== lugar || compradas.length === 0))
  return { estado: anotar({ ...mesa, gritou }, { tipo: 'comprou', lugar, quantas: compradas.length }), compradas }
}

function encerrarRodada(e: EstadoUno, bateu: number | null): EstadoUno {
  const naMao = e.maos.map((mao) => mao.reduce((soma, carta) => soma + pontosDaCarta(carta), 0))
  const trancou = bateu === null
  let vencedor = bateu
  if (vencedor === null) {
    const menor = Math.min(...naMesa(e).map((lugar) => naMao[lugar] ?? 0))
    const menores = naMesa(e).filter((lugar) => naMao[lugar] === menor)
    vencedor = menores.length === 1 ? (menores[0] ?? null) : null
  }
  const ganhou = vencedor === null ? 0 : naMao.reduce((soma, pontos, lugar) => (lugar === vencedor ? soma : soma + pontos), 0)
  const placar = e.placar.map((pontos, lugar) => (lugar === vencedor ? pontos + ganhou : pontos))
  const depois: EstadoUno = {
    ...e,
    placar,
    vez: vencedor ?? e.vez,
    aPagar: 0,
    comprada: null,
    devendo: [],
    gritou: e.gritou.map(() => false),
    fimDaRodada: { vencedor, trancou, ganhou, naMao },
  }
  if (ligada(e, 'ate')) {
    if (vencedor === null) return { ...depois, fim: { vencedores: [], empate: true, motivo: 'a rodada trancou e os pontos empataram', pontos: placar } }
    return { ...depois, fim: { vencedores: [vencedor], empate: false, motivo: trancou ? 'a rodada trancou: menos pontos na mão' : 'ficou sem cartas', pontos: placar } }
  }
  if (vencedor !== null && (placar[vencedor] ?? 0) >= PONTOS_DA_PARTIDA) {
    return { ...depois, fim: { vencedores: [vencedor], empate: false, motivo: `passou dos ${PONTOS_DA_PARTIDA} pontos`, pontos: placar } }
  }
  return depois
}

/** De quem é a vez depois de `autor` pôr esta face na mesa, com o que ela faz com o próximo. */
function aplicarFace(e: EstadoUno, autor: number, face: FaceDoUno): EstadoUno {
  const vitima = proximo(e, autor)
  const quantas = cartasDaFace(face)
  if (quantas > 0) {
    if (ligada(e, 'empilhar')) return { ...e, aPagar: e.aPagar + quantas, vez: vitima }
    const { estado } = fazerComprar(e, vitima, quantas)
    return { ...estado, vez: proximo(estado, vitima) }
  }
  // Com duas pessoas, inverter vale pular: a vez volta para quem jogou.
  if (face === 'pular' || (face === 'inverter' && naMesa(e).length === 2)) {
    return { ...anotar(e, { tipo: 'perdeu', lugar: vitima }), vez: proximo(e, vitima) }
  }
  if (face === 'inverter') {
    const virado = anotar({ ...e, sentido: e.sentido === 1 ? -1 : 1 }, { tipo: 'inverteu', lugar: autor })
    return { ...virado, vez: proximo(virado, autor) }
  }
  return { ...e, vez: vitima }
}

function jogarCarta(e: EstadoUno, lugar: number, lance: LanceUno & { tipo: 'jogar' }): EstadoUno {
  const { cor, face } = lerCartaDoUno(lance.carta)
  const escolhida = cor ?? lance.cor ?? e.cor
  let depois: EstadoUno = { ...descartar(e, lugar, lance.carta), cor: escolhida, comprada: null, passesPresos: 0, devendo: [] }
  depois = anotar(depois, { tipo: 'jogou', lugar, carta: lance.carta, ...(cor === null && escolhida !== null ? { cor: escolhida } : {}) })
  if (maoDe(depois, lugar).length === 0) {
    // A última carta com +2 ou +4 ainda faz o próximo comprar, e esses pontos contam.
    const quantas = cartasDaFace(face)
    if (quantas > 0) depois = fazerComprar(depois, proximo(depois, lugar), depois.aPagar + quantas).estado
    return encerrarRodada(depois, lugar)
  }
  /** Os outros que ficaram com a mão de alguém: quem recebe uma carta só passa a dever o grito, tenha gritado a dele ou não. */
  let receberam: number[] = []
  if (lance.com !== undefined) {
    depois = anotar(trocarMaos(depois, lugar, lance.com), { tipo: 'trocou', lugar, com: lance.com })
    receberam = [lance.com]
  } else if (face === '0' && ligada(e, 'seteZero')) {
    depois = anotar(girarMaos(depois, e.sentido, e.sairam), { tipo: 'girou', lugar })
    receberam = naMesa(e).filter((l) => l !== lugar)
  }
  depois = aplicarFace(depois, lugar, face)
  if (!ligada(e, 'gritar')) return depois
  const devendo = naMesa(depois).filter((l) => maoDe(depois, l).length === 1 && (l === lugar ? !e.gritou[l] : receberam.includes(l)))
  return { ...depois, devendo, gritou: depois.gritou.map((sim, l) => sim && !devendo.includes(l)) }
}

function comprarNaVez(e: EstadoUno, lugar: number): EstadoUno {
  const base: EstadoUno = { ...e, devendo: [], passesPresos: 0 }
  if (e.aPagar > 0) {
    const { estado } = fazerComprar(base, lugar, e.aPagar)
    return { ...estado, aPagar: 0, vez: proximo(estado, lugar) }
  }
  const { estado, compradas } = fazerComprar(base, lugar, 1)
  const [carta] = compradas
  if (ligada(e, 'comprada') && carta !== undefined && serve(estado, lugar, carta)) return { ...estado, comprada: carta }
  return { ...estado, vez: proximo(estado, lugar) }
}

function passar(e: EstadoUno, lugar: number): EstadoUno {
  const preso = e.comprada === null
  const depois = anotar({ ...e, comprada: null, devendo: [], vez: proximo(e, lugar), passesPresos: preso ? e.passesPresos + 1 : 0 }, { tipo: 'passou', lugar })
  return depois.passesPresos >= naMesa(e).length ? encerrarRodada(depois, null) : depois
}

/** Dá as cartas e vira a primeira, que já vale (o +4 fica no monte). */
function abrirRodada(e: EstadoUno): EstadoUno {
  const dadas = darAsCartas(BARALHO_DO_UNO, e.sairam, CARTAS_POR_MAO, e.sorteio)
  let onde = dadas.monte.length - 1
  while (onde > 0 && lerCartaDoUno(dadas.monte[onde] as Carta).face === 'mais4') onde -= 1 // 0 < onde < tamanho do monte
  const primeira = dadas.monte[onde] as Carta // sobram ao menos 52 cartas depois de dar 7 a 8 pessoas
  const { cor, face } = lerCartaDoUno(primeira)
  let aberta: EstadoUno = {
    ...e,
    ...dadas,
    monte: dadas.monte.filter((c) => c !== primeira),
    descarte: [primeira],
    sentido: 1,
    cor,
    aPagar: 0,
    comprada: null,
    devendo: [],
    gritou: e.sairam.map(() => false),
    passesPresos: 0,
    fimDaRodada: null,
    // As cartas da rodada passada voltaram ao monte: o que se contava delas não vale mais.
    eventos: [],
  }
  aberta = anotar(aberta, { tipo: 'rodada', lugar: e.quemDeu })
  aberta = anotar(aberta, { tipo: 'abriu', lugar: e.quemDeu, carta: primeira })
  // Inverter na abertura: começa quem deu as cartas, já no outro sentido.
  if (face === 'inverter') return anotar({ ...aberta, sentido: -1, vez: e.quemDeu }, { tipo: 'inverteu', lugar: e.quemDeu })
  return aplicarFace(aberta, e.quemDeu, face)
}

/** O lance pedido é um dos da lista? Compara campo a campo: o pedido pode ser lixo vindo da rede. */
function naLista(lista: readonly LanceUno[], pedido: unknown): LanceUno | undefined {
  if (typeof pedido !== 'object' || pedido === null) return undefined
  const campos = pedido as Record<string, unknown> // objeto não nulo: a linha de cima conferiu
  return lista.find((lance) => {
    const valido = lance as Record<string, unknown> // só leitura, para comparar campo a campo
    return ['tipo', 'carta', 'cor', 'com', 'lugar'].every((campo) => (campos[campo] ?? undefined) === valido[campo])
  })
}

function executar(e: EstadoUno, lugar: number, lance: LanceUno): EstadoUno {
  switch (lance.tipo) {
    case 'jogar':
      return jogarCarta(e, lugar, lance)
    case 'cor':
      return anotar({ ...e, cor: lance.cor }, { tipo: 'cor', lugar, cor: lance.cor })
    case 'comprar':
      return comprarNaVez(e, lugar)
    case 'passar':
      return passar(e, lugar)
    case 'gritar':
      return anotar({ ...e, devendo: e.devendo.filter((l) => l !== lugar), gritou: e.gritou.map((sim, i) => sim || i === lugar) }, { tipo: 'gritou', lugar })
    case 'acusar': {
      const { mesa, compradas } = comprar(e, lance.lugar, COMPRA_DA_ACUSACAO)
      return anotar({ ...mesa, devendo: e.devendo.filter((l) => l !== lance.lugar) }, { tipo: 'acusou', lugar, com: lance.lugar, quantas: compradas.length })
    }
    case 'continuar':
      return abrirRodada({ ...e, rodada: e.rodada + 1, quemDeu: proximoLugar(e.quemDeu, 1, e.sairam) })
  }
}

function jogar(e: EstadoUno, lugar: number, pedido: LanceUno): RespostaDoLance<EstadoUno> {
  if (e.fim !== null) return { ok: false, motivo: 'A partida já acabou.' }
  if (!lugarValido(lugar, e.lugares) || e.sairam[lugar]) return { ok: false, motivo: 'Lugar inválido.' }
  const lista = lancesDe(e, lugar)
  const lance = naLista(lista, pedido)
  if (lance === undefined) return { ok: false, motivo: e.vez === lugar ? 'Esse lance não vale agora.' : 'Não é a sua vez.' }
  return { ok: true, estado: { ...gritosQueValem(executar(e, lugar, lance)), lancesFeitos: e.lancesFeitos + 1 } }
}

function sair(e: EstadoUno, lugar: number): EstadoUno {
  if (e.fim !== null || !lugarValido(lugar, e.lugares) || e.sairam[lugar]) return e
  const eraDele = e.vez === lugar
  const sairam = e.sairam.map((saiu, i) => saiu || i === lugar)
  const depois: EstadoUno = {
    ...anotar(devolverAMao(e, lugar), { tipo: 'saiu', lugar }),
    sairam,
    vez: eraDele ? proximoLugar(lugar, e.sentido, sairam) : e.vez,
    // O que era só dele sai com ele: a carta comprada e a soma do empilhar.
    comprada: eraDele ? null : e.comprada,
    aPagar: eraDele ? 0 : e.aPagar,
    devendo: e.devendo.filter((l) => l !== lugar),
    passesPresos: 0,
  }
  const restam = naMesa(depois)
  if (restam.length > 1) return gritosQueValem(depois)
  return { ...depois, comprada: null, aPagar: 0, devendo: [], fim: { vencedores: restam, empate: false, motivo: 'todos os outros saíram', pontos: e.placar } }
}

export const uno: JogoDeMesa<EstadoUno, LanceUno, VisaoUno> = {
  id: 'uno',
  nome: 'Uno',
  lugares: { min: 2, max: 8 },
  opcoes: OPCOES_DO_UNO,
  foraDaVez: true,
  naoGastaAVez: (lance) => lance.tipo === 'gritar' || lance.tipo === 'acusar',
  segueSemQuemSaiu: true,

  comecar(lugares, semente, opcoes) {
    conferirLugares('Uno', lugares, 2, 8)
    const sairam = Array.from({ length: lugares }, () => false)
    // Quem dá as cartas primeiro sai no sorteio: ninguém ganha por ter desafiado.
    const { lugar: quemDeu, sorteio } = sortearLugar(lugares, sorteioDaSemente(semente))
    return abrirRodada({
      maos: [],
      monte: [],
      descarte: [],
      sorteio,
      lugares,
      opcoes: lerOpcoes(OPCOES_DO_UNO, opcoes),
      sairam,
      vez: 0,
      sentido: 1,
      cor: null,
      aPagar: 0,
      comprada: null,
      devendo: [],
      gritou: sairam,
      passesPresos: 0,
      rodada: 1,
      quemDeu,
      placar: sairam.map(() => 0),
      fimDaRodada: null,
      eventos: [],
      contagem: 0,
      lancesFeitos: 0,
      fim: null,
    })
  },

  vez(estado) {
    return estado.fim ? null : estado.vez
  },

  lancesValidos: lancesDe,

  jogar,

  visaoDoLugar(e, lugar) {
    const dono = lugar !== null && lugarValido(lugar, e.lugares) && !e.sairam[lugar] ? lugar : null
    return {
      lugares: e.lugares,
      lugar: dono,
      minhaMao: dono === null ? null : [...maoDe(e, dono)],
      quantidadeNaMao: quantidades(e),
      monte: e.monte.length,
      descarte: e.descarte.length,
      pilha: e.descarte.slice(-PILHA_VISIVEL),
      cor: e.cor,
      sentido: e.sentido,
      vez: e.fim ? null : e.vez,
      aPagar: e.aPagar,
      comprada: dono !== null && dono === e.vez ? e.comprada : null,
      devendo: [...e.devendo],
      gritou: [...e.gritou],
      sairam: [...e.sairam],
      rodada: e.rodada,
      placar: [...e.placar],
      opcoes: { ...e.opcoes },
      fimDaRodada: e.fimDaRodada,
      // Carta jogada que já voltou ao monte sai do relato: o que está no monte não aparece em lugar nenhum.
      eventos: e.eventos.map(({ carta, ...resto }) => (carta !== undefined && e.descarte.includes(carta) ? { ...resto, carta } : resto)),
      lancesFeitos: e.lancesFeitos,
      fim: e.fim,
    }
  },

  maosAbertas(e) {
    return e.maos.map((mao) => [...mao])
  },

  resultado(estado) {
    return estado.fim
  },

  desistir: sair,
}
