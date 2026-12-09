/**
 * Xadrez, regras FIDE: roque, en passant, promoção com escolha, xeque, xeque-mate,
 * afogamento, regra dos 50 lances, tripla repetição e material insuficiente.
 *
 * Lugar 0 = brancas (começam), lugar 1 = pretas. Nada é escondido: a visão é o
 * estado inteiro mais o aviso de xeque.
 *
 * Empates automáticos (decisão registrada no RELATORIO.md): a tripla repetição e
 * os 50 lances encerram a partida sozinhos, sem pedido do jogador. Numa mesa
 * entre amigos ninguém vai lembrar de "reclamar" o empate.
 */

import type { JogoDeMesa, RespostaDoLance, Resultado } from './contrato.ts'
import { conferirLugares, lugarValido } from './contrato.ts'
import { andar, casaParaIndice, indiceParaCasa } from './coordenadas.ts'

export type PecaXadrez = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K' | 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type PecaPromocao = 'dama' | 'torre' | 'bispo' | 'cavalo'

export interface LanceXadrez {
  de: string
  para: string
  promove?: PecaPromocao
}

export interface LanceFeitoXadrez {
  de: string
  para: string
  promove?: PecaPromocao
  peca: PecaXadrez
  capturada: PecaXadrez | null
  especial: 'roque' | 'enPassant' | null
  /** O lance deu xeque no rei adversário. */
  xeque: boolean
}

export interface EstadoXadrez {
  /** 64 casas, índice 0 = a1, 7 = h1, 56 = a8. Maiúscula = branca, minúscula = preta. */
  casas: (PecaXadrez | null)[]
  /** 0 = brancas, 1 = pretas. */
  vez: 0 | 1
  /** Direitos de roque que restam, como no FEN ('KQkq', '' quando nenhum). */
  roque: string
  /** Casa onde a captura en passant pode cair neste lance, ou null. */
  enPassant: string | null
  /** Meios-lances desde o último movimento de peão ou captura (regra dos 50 = 100). */
  meioLances: number
  /** Número do lance completo; sobe depois de cada lance das pretas. */
  numeroLance: number
  /** Chaves das posições desde o último lance irreversível, incluindo a atual. */
  repeticao: string[]
  ultimo: LanceFeitoXadrez | null
  fim: Resultado | null
}

export interface VisaoXadrez extends EstadoXadrez {
  /** O lado da vez está em xeque. */
  emXeque: boolean
  /** Casa do rei em xeque, para a tela marcar. */
  reiEmXeque: string | null
}

export const POSICAO_INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/** Meios-lances sem peão nem captura que empatam a partida (50 lances de cada lado). */
const LIMITE_MEIOS_LANCES = 100
/** Quantas vezes a mesma posição precisa aparecer para empatar. */
const REPETICOES_PARA_EMPATE = 3

const NOME_DA_COR = ['brancas', 'pretas'] as const

// ---------------------------------------------------------------------------
// Representação interna (geração de lances)
// ---------------------------------------------------------------------------

type Casas = (PecaXadrez | null)[]

interface Posicao {
  casas: Casas
  vez: 0 | 1
  roque: string
  /** Índice da casa en passant, -1 se nenhuma. */
  ep: number
}

interface Mov {
  de: number
  para: number
  promove: PecaPromocao | null
  especial: 'roque' | 'enPassant' | 'duplo' | null
}

const PROMOCOES: readonly PecaPromocao[] = ['dama', 'torre', 'bispo', 'cavalo']
const PECA_DA_PROMOCAO: Record<PecaPromocao, readonly [PecaXadrez, PecaXadrez]> = {
  dama: ['Q', 'q'],
  torre: ['R', 'r'],
  bispo: ['B', 'b'],
  cavalo: ['N', 'n'],
}

const SALTOS_CAVALO: readonly (readonly [number, number])[] = [
  [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2],
]
const VIZINHOS_REI: readonly (readonly [number, number])[] = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
]
const RETAS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const DIAGONAIS: readonly (readonly [number, number])[] = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

/** Ao sair ou chegar nestas casas, o direito de roque correspondente acaba. */
const ROQUE_POR_CASA: Record<number, string> = { 0: 'Q', 7: 'K', 56: 'q', 63: 'k' }

function corDe(p: PecaXadrez): 0 | 1 {
  return p < 'a' ? 0 : 1
}

function tipoDe(p: PecaXadrez): string {
  return p.toLowerCase()
}

/** A casa `alvo` está atacada por alguma peça da cor `por`? */
function atacada(casas: Casas, alvo: number, por: 0 | 1): boolean {
  const branca = por === 0
  // Peão: um peão branco ataca para cima, então ele estaria uma fileira abaixo do alvo.
  const peao: PecaXadrez = branca ? 'P' : 'p'
  const df = branca ? -1 : 1
  for (const dc of [-1, 1]) {
    const c = andar(alvo, dc, df)
    if (c >= 0 && casas[c] === peao) return true
  }
  const cavalo: PecaXadrez = branca ? 'N' : 'n'
  for (const [dc, dff] of SALTOS_CAVALO) {
    const c = andar(alvo, dc, dff)
    if (c >= 0 && casas[c] === cavalo) return true
  }
  const rei: PecaXadrez = branca ? 'K' : 'k'
  for (const [dc, dff] of VIZINHOS_REI) {
    const c = andar(alvo, dc, dff)
    if (c >= 0 && casas[c] === rei) return true
  }
  const torre: PecaXadrez = branca ? 'R' : 'r'
  const bispo: PecaXadrez = branca ? 'B' : 'b'
  const dama: PecaXadrez = branca ? 'Q' : 'q'
  if (raioEncontra(casas, alvo, RETAS, torre, dama)) return true
  return raioEncontra(casas, alvo, DIAGONAIS, bispo, dama)
}

function raioEncontra(
  casas: Casas,
  origem: number,
  direcoes: readonly (readonly [number, number])[],
  a: PecaXadrez,
  b: PecaXadrez,
): boolean {
  for (const [dc, df] of direcoes) {
    let c = andar(origem, dc, df)
    while (c >= 0) {
      const p = casas[c]
      if (p) {
        if (p === a || p === b) return true
        break
      }
      c = andar(c, dc, df)
    }
  }
  return false
}

function emXeque(pos: Posicao): boolean {
  const rei = pos.casas.indexOf(pos.vez === 0 ? 'K' : 'k')
  return rei >= 0 && atacada(pos.casas, rei, pos.vez === 0 ? 1 : 0)
}

function empurrarPeao(lista: Mov[], de: number, para: number, promove: boolean, especial: Mov['especial']): void {
  if (promove) {
    for (const p of PROMOCOES) lista.push({ de, para, promove: p, especial: null })
  } else {
    lista.push({ de, para, promove: null, especial })
  }
}

/** Lances que respeitam o movimento das peças, sem olhar se deixam o rei em xeque. */
function pseudoLegais(pos: Posicao): Mov[] {
  const { casas, vez } = pos
  const lista: Mov[] = []
  const inimigo: 0 | 1 = vez === 0 ? 1 : 0
  for (let de = 0; de < 64; de++) {
    const p = casas[de]
    if (!p || corDe(p) !== vez) continue
    const tipo = tipoDe(p)
    if (tipo === 'p') {
      const frente = vez === 0 ? 1 : -1
      const inicio = vez === 0 ? 1 : 6
      const ultima = vez === 0 ? 7 : 0
      const um = andar(de, 0, frente)
      if (um >= 0 && !casas[um]) {
        empurrarPeao(lista, de, um, um >> 3 === ultima, null)
        const dois = andar(de, 0, 2 * frente)
        if (de >> 3 === inicio && dois >= 0 && !casas[dois]) {
          lista.push({ de, para: dois, promove: null, especial: 'duplo' })
        }
      }
      for (const dc of [-1, 1]) {
        const alvo = andar(de, dc, frente)
        if (alvo < 0) continue
        const ali = casas[alvo]
        if (ali && corDe(ali) === inimigo) empurrarPeao(lista, de, alvo, alvo >> 3 === ultima, null)
        else if (!ali && alvo === pos.ep) lista.push({ de, para: alvo, promove: null, especial: 'enPassant' })
      }
    } else if (tipo === 'n' || tipo === 'k') {
      for (const [dc, df] of tipo === 'n' ? SALTOS_CAVALO : VIZINHOS_REI) {
        const alvo = andar(de, dc, df)
        if (alvo < 0) continue
        const ali = casas[alvo]
        if (!ali || corDe(ali) === inimigo) lista.push({ de, para: alvo, promove: null, especial: null })
      }
      if (tipo === 'k') gerarRoques(pos, de, lista)
    } else {
      const direcoes = tipo === 'r' ? RETAS : tipo === 'b' ? DIAGONAIS : [...RETAS, ...DIAGONAIS]
      for (const [dc, df] of direcoes) {
        let alvo = andar(de, dc, df)
        while (alvo >= 0) {
          const ali = casas[alvo]
          if (ali) {
            if (corDe(ali) === inimigo) lista.push({ de, para: alvo, promove: null, especial: null })
            break
          }
          lista.push({ de, para: alvo, promove: null, especial: null })
          alvo = andar(alvo, dc, df)
        }
      }
    }
  }
  return lista
}

function gerarRoques(pos: Posicao, rei: number, lista: Mov[]): void {
  const { casas, vez, roque } = pos
  const base = vez === 0 ? 0 : 56
  if (rei !== base + 4) return
  const inimigo: 0 | 1 = vez === 0 ? 1 : 0
  const curto = vez === 0 ? 'K' : 'k'
  const longo = vez === 0 ? 'Q' : 'q'
  const torre: PecaXadrez = vez === 0 ? 'R' : 'r'
  if (!roque.includes(curto) && !roque.includes(longo)) return
  if (atacada(casas, rei, inimigo)) return
  if (
    roque.includes(curto) &&
    casas[base + 7] === torre &&
    !casas[base + 5] &&
    !casas[base + 6] &&
    !atacada(casas, base + 5, inimigo) &&
    !atacada(casas, base + 6, inimigo)
  ) {
    lista.push({ de: rei, para: base + 6, promove: null, especial: 'roque' })
  }
  if (
    roque.includes(longo) &&
    casas[base] === torre &&
    !casas[base + 1] &&
    !casas[base + 2] &&
    !casas[base + 3] &&
    !atacada(casas, base + 3, inimigo) &&
    !atacada(casas, base + 2, inimigo)
  ) {
    lista.push({ de: rei, para: base + 2, promove: null, especial: 'roque' })
  }
}

/** Aplica o lance e devolve a posição nova (não mexe na antiga). */
function fazer(pos: Posicao, m: Mov): Posicao {
  const casas = pos.casas.slice()
  const peca = casas[m.de] as PecaXadrez
  casas[m.de] = null
  let colocada = peca
  if (m.promove) colocada = PECA_DA_PROMOCAO[m.promove][pos.vez]
  if (m.especial === 'enPassant') casas[m.para + (pos.vez === 0 ? -8 : 8)] = null
  if (m.especial === 'roque') {
    const base = pos.vez === 0 ? 0 : 56
    const curto = m.para === base + 6
    const deTorre = curto ? base + 7 : base
    const paraTorre = curto ? base + 5 : base + 3
    casas[paraTorre] = casas[deTorre] as PecaXadrez
    casas[deTorre] = null
  }
  casas[m.para] = colocada
  let roque = pos.roque
  if (roque) {
    if (peca === 'K') roque = roque.replace('K', '').replace('Q', '')
    else if (peca === 'k') roque = roque.replace('k', '').replace('q', '')
    const saiu = ROQUE_POR_CASA[m.de]
    const chegou = ROQUE_POR_CASA[m.para]
    if (saiu) roque = roque.replace(saiu, '')
    if (chegou) roque = roque.replace(chegou, '')
  }
  return {
    casas,
    vez: pos.vez === 0 ? 1 : 0,
    roque,
    ep: m.especial === 'duplo' ? (m.de + m.para) / 2 : -1,
  }
}

/** O lance não deixa o próprio rei em xeque. */
function ehLegal(pos: Posicao, m: Mov): boolean {
  const depois = fazer(pos, m)
  const rei = depois.casas.indexOf(pos.vez === 0 ? 'K' : 'k')
  return rei < 0 || !atacada(depois.casas, rei, pos.vez === 0 ? 1 : 0)
}

function legais(pos: Posicao): Mov[] {
  return pseudoLegais(pos).filter((m) => ehLegal(pos, m))
}

/** Para no primeiro lance legal: mais barato que `legais` só para saber se existe um. */
function existeLegal(pos: Posicao): boolean {
  return pseudoLegais(pos).some((m) => ehLegal(pos, m))
}

function posicaoDe(estado: EstadoXadrez): Posicao {
  return { casas: estado.casas, vez: estado.vez, roque: estado.roque, ep: casaParaIndice(estado.enPassant) }
}

/** A casa en passant só conta para a repetição se alguém pode mesmo capturar lá. */
function epEfetivo(pos: Posicao): number {
  if (pos.ep < 0) return -1
  const peao: PecaXadrez = pos.vez === 0 ? 'P' : 'p'
  const df = pos.vez === 0 ? -1 : 1
  for (const dc of [-1, 1]) {
    const c = andar(pos.ep, dc, df)
    if (c >= 0 && pos.casas[c] === peao) return pos.ep
  }
  return -1
}

function chaveDe(pos: Posicao): string {
  let s = ''
  for (const c of pos.casas) s += c ?? '.'
  const ep = epEfetivo(pos)
  return `${s} ${pos.vez} ${pos.roque || '-'} ${ep < 0 ? '-' : indiceParaCasa(ep)}`
}

function materialInsuficiente(casas: Casas): boolean {
  let menores = 0
  let cavalos = 0
  const coresDosBispos = new Set<number>()
  for (let i = 0; i < 64; i++) {
    const p = casas[i]
    if (!p) continue
    const t = tipoDe(p)
    if (t === 'p' || t === 'r' || t === 'q') return false
    if (t === 'n') {
      menores++
      cavalos++
    } else if (t === 'b') {
      menores++
      coresDosBispos.add(((i >> 3) + (i & 7)) & 1)
    }
  }
  if (menores <= 1) return true
  // Só bispos, todos em casas da mesma cor: ninguém consegue dar mate.
  return cavalos === 0 && coresDosBispos.size === 1
}

/** Decide se a posição (com a vez já trocada) encerra a partida. */
function verificarFim(pos: Posicao, meioLances: number, repeticao: string[]): Resultado | null {
  if (!existeLegal(pos)) {
    if (emXeque(pos)) {
      const vencedor = pos.vez === 0 ? 1 : 0
      return { vencedores: [vencedor], empate: false, motivo: `xeque-mate: as ${NOME_DA_COR[vencedor]} venceram` }
    }
    return { vencedores: [], empate: true, motivo: 'afogamento: quem tem a vez não pode se mexer' }
  }
  if (materialInsuficiente(pos.casas)) {
    return { vencedores: [], empate: true, motivo: 'material insuficiente: ninguém consegue dar xeque-mate' }
  }
  if (meioLances >= LIMITE_MEIOS_LANCES) {
    return { vencedores: [], empate: true, motivo: 'regra dos 50 lances sem captura nem movimento de peão' }
  }
  const atual = repeticao[repeticao.length - 1]
  let vezes = 0
  for (const chave of repeticao) if (chave === atual) vezes++
  if (vezes >= REPETICOES_PARA_EMPATE) {
    return { vencedores: [], empate: true, motivo: 'tripla repetição da mesma posição' }
  }
  return null
}

// ---------------------------------------------------------------------------
// FEN (usado pelos testes e útil para depurar)
// ---------------------------------------------------------------------------

/** Monta um estado a partir de um FEN. Lança `Error` se o FEN for malformado. */
export function estadoDeFen(fen: string): EstadoXadrez {
  const partes = fen.trim().split(/\s+/)
  const [arranjo, lado, roque, ep, meio, numero] = partes
  if (!arranjo || !lado) throw new Error(`FEN inválido: ${fen}`)
  const casas: Casas = new Array<PecaXadrez | null>(64).fill(null)
  const fileiras = arranjo.split('/')
  if (fileiras.length !== 8) throw new Error(`FEN inválido: ${fen}`)
  fileiras.forEach((linha, i) => {
    const fileira = 7 - i
    let coluna = 0
    for (const ch of linha) {
      if (ch >= '1' && ch <= '8') {
        coluna += Number(ch)
      } else {
        if (!'PNBRQKpnbrqk'.includes(ch) || coluna > 7) throw new Error(`FEN inválido: ${fen}`)
        casas[fileira * 8 + coluna] = ch as PecaXadrez
        coluna++
      }
    }
    if (coluna !== 8) throw new Error(`FEN inválido: ${fen}`)
  })
  const vez: 0 | 1 = lado === 'b' ? 1 : 0
  const roqueLimpo = roque && roque !== '-' ? roque : ''
  const enPassant = ep && ep !== '-' ? ep : null
  const meioLances = Number(meio ?? 0) || 0
  const numeroLance = Number(numero ?? 1) || 1
  const pos: Posicao = { casas, vez, roque: roqueLimpo, ep: casaParaIndice(enPassant) }
  const repeticao = [chaveDe(pos)]
  return {
    casas,
    vez,
    roque: roqueLimpo,
    enPassant,
    meioLances,
    numeroLance,
    repeticao,
    ultimo: null,
    fim: verificarFim(pos, meioLances, repeticao),
  }
}

/** Estado para FEN (sem o histórico de repetição). */
export function fenDoEstado(estado: EstadoXadrez): string {
  const linhas: string[] = []
  for (let fileira = 7; fileira >= 0; fileira--) {
    let linha = ''
    let vazias = 0
    for (let coluna = 0; coluna < 8; coluna++) {
      const p = estado.casas[fileira * 8 + coluna]
      if (!p) {
        vazias++
        continue
      }
      if (vazias) linha += String(vazias)
      vazias = 0
      linha += p
    }
    if (vazias) linha += String(vazias)
    linhas.push(linha)
  }
  return [
    linhas.join('/'),
    estado.vez === 0 ? 'w' : 'b',
    estado.roque || '-',
    estado.enPassant ?? '-',
    String(estado.meioLances),
    String(estado.numeroLance),
  ].join(' ')
}

/** Conta as folhas da árvore de lances legais (teste padrão de gerador de lances). */
export function perft(estado: EstadoXadrez, profundidade: number): number {
  return perftDe(posicaoDe(estado), profundidade)
}

function perftDe(pos: Posicao, profundidade: number): number {
  if (profundidade <= 0) return 1
  const lances = legais(pos)
  if (profundidade === 1) return lances.length
  let total = 0
  for (const m of lances) total += perftDe(fazer(pos, m), profundidade - 1)
  return total
}

// ---------------------------------------------------------------------------
// Contrato
// ---------------------------------------------------------------------------

function paraLance(m: Mov): LanceXadrez {
  const lance: LanceXadrez = { de: indiceParaCasa(m.de), para: indiceParaCasa(m.para) }
  if (m.promove) lance.promove = m.promove
  return lance
}

function explicarRecusa(pos: Posicao, de: number, para: number, promove: unknown): string {
  const peca = pos.casas[de]
  if (!peca) return `Não há peça em ${indiceParaCasa(de)}.`
  if (corDe(peca) !== pos.vez) return 'Essa peça não é sua.'
  const candidatos = pseudoLegais(pos).filter((m) => m.de === de && m.para === para)
  if (candidatos.length === 0) return 'Essa peça não anda assim.'
  if (candidatos.some((m) => m.promove) && promove === undefined) {
    return 'Escolha a peça da promoção: dama, torre, bispo ou cavalo.'
  }
  if (promove !== undefined && !candidatos.some((m) => m.promove === promove)) {
    return candidatos.some((m) => m.promove)
      ? 'A promoção tem que ser dama, torre, bispo ou cavalo.'
      : 'Só o peão que chega na última fileira é promovido.'
  }
  return 'Esse lance deixa o seu rei em xeque.'
}

function jogar(estado: EstadoXadrez, lugar: number, lance: LanceXadrez): RespostaDoLance<EstadoXadrez> {
  if (estado.fim) return { ok: false, motivo: 'A partida já acabou.' }
  if (!lugarValido(lugar, 2)) return { ok: false, motivo: 'Lugar inválido.' }
  if (lugar !== estado.vez) return { ok: false, motivo: 'Não é a sua vez.' }
  if (typeof lance !== 'object' || lance === null) return { ok: false, motivo: 'Lance inválido.' }
  const de = casaParaIndice(lance.de)
  const para = casaParaIndice(lance.para)
  if (de < 0 || para < 0) return { ok: false, motivo: 'Casa inválida: use de "a1" a "h8".' }
  // null vindo da rede vale o mesmo que ausente.
  const promove = lance.promove ?? undefined
  const pos = posicaoDe(estado)
  const escolhido = pseudoLegais(pos).find(
    (m) => m.de === de && m.para === para && (m.promove ?? undefined) === promove && ehLegal(pos, m),
  )
  if (!escolhido) return { ok: false, motivo: explicarRecusa(pos, de, para, promove) }

  const peca = pos.casas[de] as PecaXadrez
  const capturada =
    escolhido.especial === 'enPassant'
      ? (pos.casas[para + (pos.vez === 0 ? -8 : 8)] ?? null)
      : (pos.casas[para] ?? null)
  const depois = fazer(pos, escolhido)
  const irreversivel = tipoDe(peca) === 'p' || capturada !== null
  const meioLances = irreversivel ? 0 : estado.meioLances + 1
  const chave = chaveDe(depois)
  const repeticao = irreversivel ? [chave] : [...estado.repeticao, chave]
  const ultimo: LanceFeitoXadrez = {
    de: indiceParaCasa(de),
    para: indiceParaCasa(para),
    peca,
    capturada,
    especial: escolhido.especial === 'roque' || escolhido.especial === 'enPassant' ? escolhido.especial : null,
    xeque: emXeque(depois),
  }
  if (escolhido.promove) ultimo.promove = escolhido.promove
  return {
    ok: true,
    estado: {
      casas: depois.casas,
      vez: depois.vez,
      roque: depois.roque,
      enPassant: depois.ep < 0 ? null : indiceParaCasa(depois.ep),
      meioLances,
      numeroLance: estado.numeroLance + (estado.vez === 1 ? 1 : 0),
      repeticao,
      ultimo,
      fim: verificarFim(depois, meioLances, repeticao),
    },
  }
}

export const xadrez: JogoDeMesa<EstadoXadrez, LanceXadrez, VisaoXadrez> = {
  id: 'xadrez',
  nome: 'Xadrez',
  lugares: { min: 2, max: 2 },

  comecar(lugares) {
    conferirLugares('Xadrez', lugares, 2, 2)
    return estadoDeFen(POSICAO_INICIAL)
  },

  vez(estado) {
    return estado.fim ? null : estado.vez
  },

  lancesValidos(estado, lugar) {
    if (estado.fim || lugar !== estado.vez) return []
    return legais(posicaoDe(estado)).map(paraLance)
  },

  jogar,

  visaoDoLugar(estado) {
    const pos = posicaoDe(estado)
    const xeque = emXeque(pos)
    const rei = pos.casas.indexOf(estado.vez === 0 ? 'K' : 'k')
    return {
      ...estado,
      casas: estado.casas.slice(),
      repeticao: estado.repeticao.slice(),
      emXeque: xeque,
      reiEmXeque: xeque && rei >= 0 ? indiceParaCasa(rei) : null,
    }
  },

  resultado(estado) {
    return estado.fim
  },

  desistir(estado, lugar) {
    if (estado.fim || !lugarValido(lugar, 2)) return estado
    const vencedor = lugar === 0 ? 1 : 0
    return {
      ...estado,
      fim: { vencedores: [vencedor], empate: false, motivo: `as ${NOME_DA_COR[lugar]} desistiram` },
    }
  },
}
