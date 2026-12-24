/**
 * Dominó duplo-seis (28 peças), uma mão por partida.
 *
 * - 2 a 4 pessoas, 7 peças cada. Com 4 é em duplas (lugares 0 e 2 contra 1 e 3) e
 *   não há compra. Com 2 ou 3, quem não tem jogada compra do monte, uma peça por
 *   vez, e só passa com o monte vazio.
 * - Começa quem tem a maior carroça, jogando essa carroça. Se ninguém tem carroça
 *   (pode acontecer com 2 ou 3, porque sobra monte), começa quem tem a peça mais
 *   alta, jogando essa peça.
 * - Ganha quem bate (esvazia a mão); com 4, ganha a dupla de quem bateu.
 * - Jogo trancado (todos passaram em seguida): ganha a menor soma de pontos na mão;
 *   em duplas, a menor soma da dupla. Soma igual = empate.
 *
 * A visão de um lugar NUNCA traz as peças da mão dos outros nem o monte: só a
 * quantidade. Nem no fim da partida (o resultado traz só a soma de cada um).
 */

import type { JogoDeMesa, RespostaDoLance, Resultado } from './contrato.ts'
import { conferirLugares, lugarValido } from './contrato.ts'
import { criarSorteio, embaralhar } from './sorteio.ts'

/** Peça como [a, b] com a <= b na mão; na mesa fica orientada (ponta esquerda, ponta direita). */
export type PecaDomino = [number, number]
export type LadoDaMesa = 'esquerda' | 'direita'

export type LanceDomino =
  | { tipo: 'jogar'; peca: PecaDomino; lado: LadoDaMesa }
  | { tipo: 'comprar' }
  | { tipo: 'passar' }

export interface LanceFeitoDomino {
  lugar: number
  tipo: 'jogar' | 'comprar' | 'passar'
  /** Peça jogada já orientada como ficou na mesa (só em 'jogar'). */
  peca?: PecaDomino
  lado?: LadoDaMesa
}

export interface EstadoDomino {
  lugares: number
  /** Com 4 lugares: duplas 0+2 contra 1+3. */
  duplas: boolean
  maos: PecaDomino[][]
  monte: PecaDomino[]
  /** Peças na mesa, da ponta esquerda para a direita, cada uma orientada. */
  mesa: PecaDomino[]
  /** Índice, em `mesa`, da primeira peça jogada (o centro da fila). */
  centro: number
  vez: number
  /** Peça que abre a partida (obrigatória no primeiro lance). */
  abertura: PecaDomino
  /** Passes seguidos; quando chega ao número de lugares, o jogo trancou. */
  passesSeguidos: number
  lancesFeitos: number
  ultimo: LanceFeitoDomino | null
  fim: Resultado | null
}

export interface VisaoDomino {
  lugares: number
  duplas: boolean
  /** Quem assiste (lugar null) não vê mão nenhuma. */
  lugar: number | null
  minhaMao: PecaDomino[] | null
  /** Quantas peças cada lugar tem na mão. */
  quantidadeNaMao: number[]
  /** Quantas peças restam no monte. */
  monte: number
  mesa: PecaDomino[]
  centro: number
  pontas: { esquerda: number; direita: number } | null
  vez: number | null
  /**
   * Peça que abre a partida. Antes do primeiro lance, só quem a tem na mão vê
   * (para os outros é null: seria uma peça da mão alheia). Depois, está na mesa.
   */
  abertura: PecaDomino | null
  passesSeguidos: number
  lancesFeitos: number
  ultimo: LanceFeitoDomino | null
  fim: Resultado | null
}

const MAIOR_NUMERO = 6
const PECAS_POR_MAO = 7

/** As 28 peças do duplo-seis, de [0,0] a [6,6]. */
export function todasAsPecas(): PecaDomino[] {
  const pecas: PecaDomino[] = []
  for (let a = 0; a <= MAIOR_NUMERO; a++) for (let b = a; b <= MAIOR_NUMERO; b++) pecas.push([a, b])
  return pecas
}

function mesmaPeca(x: readonly number[], y: readonly number[]): boolean {
  return (x[0] === y[0] && x[1] === y[1]) || (x[0] === y[1] && x[1] === y[0])
}

function soma(p: readonly number[]): number {
  return (p[0] as number) + (p[1] as number)
}

function somaDaMao(mao: readonly PecaDomino[]): number {
  let total = 0
  for (const p of mao) total += soma(p)
  return total
}

/** Força da peça para decidir quem abre: carroça ganha de tudo, depois a soma, depois o maior número. */
function forcaDeAbertura(p: PecaDomino): number {
  const carroca = p[0] === p[1] ? 1000 : 0
  return carroca + soma(p) * 10 + Math.max(p[0], p[1])
}

function pontas(mesa: readonly PecaDomino[]): { esquerda: number; direita: number } | null {
  if (mesa.length === 0) return null
  return { esquerda: (mesa[0] as PecaDomino)[0], direita: (mesa[mesa.length - 1] as PecaDomino)[1] }
}

function lancesDe(estado: EstadoDomino, lugar: number): LanceDomino[] {
  const mao = estado.maos[lugar] as PecaDomino[]
  if (estado.mesa.length === 0) {
    // Primeiro lance: só a peça de abertura.
    return mao.some((p) => mesmaPeca(p, estado.abertura))
      ? [{ tipo: 'jogar', peca: [estado.abertura[0], estado.abertura[1]], lado: 'direita' }]
      : []
  }
  const ponta = pontas(estado.mesa) as { esquerda: number; direita: number }
  const lista: LanceDomino[] = []
  for (const p of mao) {
    if (p[0] === ponta.esquerda || p[1] === ponta.esquerda) lista.push({ tipo: 'jogar', peca: [p[0], p[1]], lado: 'esquerda' })
    if (p[0] === ponta.direita || p[1] === ponta.direita) lista.push({ tipo: 'jogar', peca: [p[0], p[1]], lado: 'direita' })
  }
  if (lista.length > 0) return lista
  if (!estado.duplas && estado.monte.length > 0) return [{ tipo: 'comprar' }]
  return [{ tipo: 'passar' }]
}

function dupla(estado: EstadoDomino, lugar: number): number[] {
  return estado.duplas ? [lugar % 2, (lugar % 2) + 2] : [lugar]
}

function pontosPorLugar(estado: EstadoDomino): number[] {
  return estado.maos.map(somaDaMao)
}

function resultadoTrancado(estado: EstadoDomino): Resultado {
  const pontos = pontosPorLugar(estado)
  const grupos = estado.duplas ? [[0, 2], [1, 3]] : pontos.map((_, i) => [i])
  const somas = grupos.map((g) => g.reduce((t, i) => t + (pontos[i] as number), 0))
  const menor = Math.min(...somas)
  const ganhadores = grupos.filter((_, i) => somas[i] === menor)
  if (ganhadores.length > 1) {
    return { vencedores: [], empate: true, motivo: 'jogo trancado, empate na soma dos pontos', pontos }
  }
  return {
    vencedores: (ganhadores[0] as number[]).slice(),
    empate: false,
    motivo: estado.duplas ? 'jogo trancado: a dupla com menos pontos na mão venceu' : 'jogo trancado: menos pontos na mão venceu',
    pontos,
  }
}

function lerLance(lance: unknown): LanceDomino | null {
  if (typeof lance !== 'object' || lance === null) return null
  const l = lance as { tipo?: unknown; peca?: unknown; lado?: unknown }
  if (l.tipo === 'comprar' || l.tipo === 'passar') return { tipo: l.tipo }
  if (l.tipo !== 'jogar') return null
  const p = l.peca
  if (!Array.isArray(p) || p.length !== 2) return null
  const [a, b] = p as unknown[]
  const numeroValido = (n: unknown): n is number =>
    typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAIOR_NUMERO
  if (!numeroValido(a) || !numeroValido(b)) return null
  if (l.lado !== 'esquerda' && l.lado !== 'direita') return null
  return { tipo: 'jogar', peca: [a, b], lado: l.lado }
}

function proximo(estado: EstadoDomino, lugar: number): number {
  return (lugar + 1) % estado.lugares
}

function jogar(estado: EstadoDomino, lugar: number, lanceBruto: LanceDomino): RespostaDoLance<EstadoDomino> {
  if (estado.fim) return { ok: false, motivo: 'A partida já acabou.' }
  if (!lugarValido(lugar, estado.lugares)) return { ok: false, motivo: 'Lugar inválido.' }
  if (lugar !== estado.vez) return { ok: false, motivo: 'Não é a sua vez.' }
  const lance = lerLance(lanceBruto)
  if (!lance) return { ok: false, motivo: 'Lance inválido.' }
  const validos = lancesDe(estado, lugar)
  const mao = estado.maos[lugar] as PecaDomino[]

  if (lance.tipo === 'comprar') {
    if (estado.duplas) return { ok: false, motivo: 'Em duplas não tem compra.' }
    if (!validos.some((v) => v.tipo === 'comprar')) {
      return {
        ok: false,
        motivo: estado.monte.length === 0 ? 'O monte acabou.' : 'Você tem peça que serve: não pode comprar.',
      }
    }
    const comprada = estado.monte[estado.monte.length - 1] as PecaDomino
    const maos = estado.maos.map((m, i) => (i === lugar ? [...m, comprada] : m))
    return {
      ok: true,
      estado: {
        ...estado,
        maos,
        monte: estado.monte.slice(0, -1),
        lancesFeitos: estado.lancesFeitos + 1,
        ultimo: { lugar, tipo: 'comprar' },
      },
    }
  }

  if (lance.tipo === 'passar') {
    if (!validos.some((v) => v.tipo === 'passar')) {
      return {
        ok: false,
        motivo: validos.some((v) => v.tipo === 'comprar')
          ? 'Ainda tem monte: compre até achar uma peça que sirva.'
          : 'Você tem peça que serve: não pode passar.',
      }
    }
    const passesSeguidos = estado.passesSeguidos + 1
    const depois: EstadoDomino = {
      ...estado,
      vez: proximo(estado, lugar),
      passesSeguidos,
      lancesFeitos: estado.lancesFeitos + 1,
      ultimo: { lugar, tipo: 'passar' },
    }
    if (passesSeguidos >= estado.lugares) depois.fim = resultadoTrancado(depois)
    return { ok: true, estado: depois }
  }

  // Jogar uma peça.
  const naMao = mao.findIndex((p) => mesmaPeca(p, lance.peca))
  if (naMao < 0) return { ok: false, motivo: 'Essa peça não está na sua mão.' }
  const peca = mao[naMao] as PecaDomino
  if (estado.mesa.length === 0) {
    if (!mesmaPeca(peca, estado.abertura)) {
      return { ok: false, motivo: `A partida abre com a peça ${estado.abertura[0]}|${estado.abertura[1]}.` }
    }
  }
  const ponta = pontas(estado.mesa)
  let orientada: PecaDomino
  let mesa: PecaDomino[]
  let centro = estado.centro
  if (!ponta) {
    orientada = [peca[0], peca[1]]
    mesa = [orientada]
    centro = 0
  } else if (lance.lado === 'esquerda') {
    const alvo = ponta.esquerda
    if (peca[0] !== alvo && peca[1] !== alvo) return { ok: false, motivo: `Essa peça não encaixa na ponta ${alvo}.` }
    orientada = peca[1] === alvo ? [peca[0], peca[1]] : [peca[1], peca[0]]
    mesa = [orientada, ...estado.mesa]
    centro = estado.centro + 1
  } else {
    const alvo = ponta.direita
    if (peca[0] !== alvo && peca[1] !== alvo) return { ok: false, motivo: `Essa peça não encaixa na ponta ${alvo}.` }
    orientada = peca[0] === alvo ? [peca[0], peca[1]] : [peca[1], peca[0]]
    mesa = [...estado.mesa, orientada]
  }
  const novaMao = mao.filter((_, i) => i !== naMao)
  const maos = estado.maos.map((m, i) => (i === lugar ? novaMao : m))
  const depois: EstadoDomino = {
    ...estado,
    maos,
    mesa,
    centro,
    vez: proximo(estado, lugar),
    passesSeguidos: 0,
    lancesFeitos: estado.lancesFeitos + 1,
    ultimo: { lugar, tipo: 'jogar', peca: orientada, lado: ponta ? lance.lado : 'direita' },
  }
  if (novaMao.length === 0) {
    depois.fim = {
      vencedores: dupla(estado, lugar),
      empate: false,
      motivo: estado.duplas ? 'bateu: a dupla de quem esvaziou a mão venceu' : 'bateu: esvaziou a mão',
      pontos: pontosPorLugar(depois),
    }
  }
  return { ok: true, estado: depois }
}

export const domino: JogoDeMesa<EstadoDomino, LanceDomino, VisaoDomino> = {
  id: 'domino',
  nome: 'Dominó',
  lugares: { min: 2, max: 4 },
  duplasCom: [4],

  comecar(lugares, semente) {
    conferirLugares('Dominó', lugares, 2, 4)
    const pecas = embaralhar(todasAsPecas(), criarSorteio(semente))
    const maos: PecaDomino[][] = []
    for (let i = 0; i < lugares; i++) maos.push(pecas.slice(i * PECAS_POR_MAO, (i + 1) * PECAS_POR_MAO))
    const monte = pecas.slice(lugares * PECAS_POR_MAO)
    let vez = 0
    let abertura = maos[0]?.[0] as PecaDomino
    let melhor = -1
    maos.forEach((mao, lugar) => {
      for (const p of mao) {
        const forca = forcaDeAbertura(p)
        if (forca > melhor) {
          melhor = forca
          vez = lugar
          abertura = p
        }
      }
    })
    return {
      lugares,
      duplas: lugares === 4,
      maos,
      monte,
      mesa: [],
      centro: 0,
      vez,
      abertura: [abertura[0], abertura[1]],
      passesSeguidos: 0,
      lancesFeitos: 0,
      ultimo: null,
      fim: null,
    }
  },

  vez(estado) {
    return estado.fim ? null : estado.vez
  },

  lancesValidos(estado, lugar) {
    if (estado.fim || lugar !== estado.vez) return []
    return lancesDe(estado, lugar)
  },

  jogar,

  visaoDoLugar(estado, lugar) {
    const dono = lugar !== null && lugarValido(lugar, estado.lugares) ? lugar : null
    const minha = dono === null ? null : (estado.maos[dono] as PecaDomino[])
    const aberturaVisivel = estado.mesa.length > 0 || (minha !== null && minha.some((p) => mesmaPeca(p, estado.abertura)))
    return {
      lugares: estado.lugares,
      duplas: estado.duplas,
      lugar: dono,
      minhaMao: minha ? minha.map((p): PecaDomino => [p[0], p[1]]) : null,
      quantidadeNaMao: estado.maos.map((m) => m.length),
      monte: estado.monte.length,
      mesa: estado.mesa.map((p): PecaDomino => [p[0], p[1]]),
      centro: estado.centro,
      pontas: pontas(estado.mesa),
      vez: estado.fim ? null : estado.vez,
      abertura: aberturaVisivel ? [estado.abertura[0], estado.abertura[1]] : null,
      passesSeguidos: estado.passesSeguidos,
      lancesFeitos: estado.lancesFeitos,
      ultimo: estado.ultimo ? { ...estado.ultimo } : null,
      fim: estado.fim,
    }
  },

  resultado(estado) {
    return estado.fim
  },

  desistir(estado, lugar) {
    if (estado.fim || !lugarValido(lugar, estado.lugares)) return estado
    const perdedores = dupla(estado, lugar)
    const vencedores: number[] = []
    for (let i = 0; i < estado.lugares; i++) if (!perdedores.includes(i)) vencedores.push(i)
    return {
      ...estado,
      fim: {
        vencedores,
        empate: false,
        motivo: estado.duplas ? 'desistência: a outra dupla venceu' : 'desistência',
        pontos: pontosPorLugar(estado),
      },
    }
  },
}
