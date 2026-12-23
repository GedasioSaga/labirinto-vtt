import {
  type FurtividadeDaCena,
  furtividadeCompleta,
  LIMITES_DA_FURTIVIDADE,
} from '../../types/mapa/furtividade'
import { isRecord } from '../../lib/fio/validar'
import { alcanceDoPasso } from './passo'

/**
 * A FURTIVIDADE DO JOGADOR (R5.1 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §5 e §7): a regra que o
 * mestre e a tela do jogador calculam igual. Puro (muro `regras-puras`).
 *
 * - FÔLEGO "Sempre: 5 casas a cada 3 s": ela anda no máximo `casas` em qualquer janela de `segundos`. Desligado (ou a
 *   furtividade desligada), sem teto.
 * - ANEL DO PASSO: o passo é um barulho com o alcance do jeito de andar (`regras/vida/passo.ts`: devagar 1, andando 3,
 *   correndo 7). Soa a cada `CASAS_POR_PASSO` casas andadas.
 * - PEDRA: até 6 casas, só onde ela vê, uma a cada 10 s; o barulho sai onde a pedra cai, 0,35 s depois.
 * - MEDIDOR em 4 degraus em volta do guarda que ela vê: o quanto ele desconfia DELA (`grauDoMedidor`).
 * - BORDA vermelha: acende com o perseguidor na tela dela e some `segundos` depois que ele sai.
 *
 * A leitura tolerante do arquivo (`lerFurtividade`) também mora aqui: um valor torto volta ao padrão, os bons ficam.
 */

/** O passo soa a cada tantas casas andadas (o `somDesde >= 3` do protótipo). */
export const CASAS_POR_PASSO = 3
/** A pedra voa isto antes de cair e soar (ms). */
export const VOO_DA_PEDRA_MS = 350

export type Furtividade = Readonly<Required<FurtividadeDaCena>>

/** A furtividade desta cena, com os padrões (ausente = desligada). */
export function furtividadeDe(f: FurtividadeDaCena | undefined): Furtividade {
  return furtividadeCompleta(f)
}

/** O fôlego vale nesta cena. */
export function folegoVale(f: Furtividade): boolean {
  return f.ligada && f.folego.ligado
}

/** Quantas casas ela ainda pode andar agora, tendo andado `casasNaJanela` na janela do fôlego. Sem fôlego: `Infinity`. */
export function folegoQueResta(f: Furtividade, casasNaJanela: number): number {
  if (!folegoVale(f)) return Number.POSITIVE_INFINITY
  return Math.max(0, f.folego.casas - Math.max(0, casasNaJanela))
}

/** O alcance do anel do passo (casas) para quem andou `casasEm3s`; 0 = parado ou anel desligado. */
export function alcanceDoAnel(f: Furtividade, casasEm3s: number): number {
  if (!f.ligada || !f.anel.ligado) return 0
  return alcanceDoPasso(casasEm3s)
}

/** O medidor tem 4 degraus; o guarda com ela na mão (alcançou, prendeu) mostra o cheio. */
export const GRAU_MAXIMO_DO_MEDIDOR = 4
/** A distância do "Te viram" vai no fio presa a isto (casas). */
export const CASAS_NO_FIO_MAXIMAS = 99

/** O degrau do medidor (0 a 4) para uma suspeita de 0 a 100: 0 abaixo de 8, 1 até 30, 2 até 60, 3 até 100, 4 cheio. */
export function grauDoMedidor(suspeita: number): 0 | 1 | 2 | 3 | 4 {
  if (!(suspeita >= 8)) return 0
  if (suspeita < 30) return 1
  if (suspeita < 60) return 2
  if (suspeita < 100) return 3
  return GRAU_MAXIMO_DO_MEDIDOR
}

export type PorQueNaoPedra = 'desligada' | 'espera' | 'longe' | 'naoVe'

export interface PedidoDaPedra {
  /** A distância de quem joga até onde cai (casas). */
  distanciaCasas: number
  /** Ela vê o ponto: nada barra a linha (parede, porta fechada). */
  linhaLivre: boolean
  agora: number
  /** Quando ela pode jogar de novo (ms). */
  pedraEm: number
}

/** Ela pode jogar a pedra ali agora? */
export function pedraPode(f: Furtividade, p: PedidoDaPedra): { ok: true } | { ok: false; porque: PorQueNaoPedra } {
  if (!f.ligada || !f.pedra.ligada) return { ok: false, porque: 'desligada' }
  if (p.agora < p.pedraEm) return { ok: false, porque: 'espera' }
  if (!(p.distanciaCasas <= f.pedra.distancia + 0.01)) return { ok: false, porque: 'longe' }
  if (!p.linhaLivre) return { ok: false, porque: 'naoVe' }
  return { ok: true }
}

/** Depois de jogar: quando pode de novo (ms). */
export function proximaPedra(f: Furtividade, agora: number): number {
  return agora + f.pedra.esperaS * 1000
}

/** A borda vermelha está acesa? `perigoAte` = o último instante com o perseguidor na tela dela, mais os segundos. */
export function bordaAcesa(f: Furtividade, perigoAte: number, agora: number): boolean {
  return f.ligada && f.borda.ligada && agora < perigoAte
}

/** Até quando a borda fica acesa, vendo agora o perseguidor. */
export function perigoAteVendo(f: Furtividade, agora: number): number {
  return agora + f.borda.segundos * 1000
}

// ------------------------------------------------------------------------------------------- leitura do arquivo

function numeroEntre(v: unknown, limite: { readonly min: number; readonly max: number }): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= limite.min && v <= limite.max ? v : undefined
}

/** A furtividade lida do disco; `null` = torta. Cada efeito torto sai (volta ao padrão) e os bons ficam. */
export function lerFurtividade(valor: unknown): FurtividadeDaCena | null {
  if (!isRecord(valor) || typeof valor.ligada !== 'boolean') return null
  const f: FurtividadeDaCena = { ligada: valor.ligada }
  const L = LIMITES_DA_FURTIVIDADE
  const folego = valor.folego
  if (isRecord(folego) && typeof folego.ligado === 'boolean') {
    const casas = numeroEntre(folego.casas, L.folegoCasas)
    const segundos = numeroEntre(folego.segundos, L.folegoSegundos)
    if (casas !== undefined && segundos !== undefined) f.folego = { ligado: folego.ligado, casas, segundos }
  }
  const pedra = valor.pedra
  if (isRecord(pedra) && typeof pedra.ligada === 'boolean') {
    const alcance = numeroEntre(pedra.alcance, L.pedraAlcance)
    const distancia = numeroEntre(pedra.distancia, L.pedraDistancia)
    const esperaS = numeroEntre(pedra.esperaS, L.pedraEsperaS)
    if (alcance !== undefined && distancia !== undefined && esperaS !== undefined) f.pedra = { ligada: pedra.ligada, alcance, distancia, esperaS }
  }
  const lanterna = valor.lanterna
  if (isRecord(lanterna) && typeof lanterna.ligada === 'boolean') {
    const raio = numeroEntre(lanterna.raio, L.lanternaRaio)
    if (raio !== undefined) f.lanterna = { ligada: lanterna.ligada, raio }
  }
  const anel = valor.anel
  if (isRecord(anel) && typeof anel.ligado === 'boolean') f.anel = { ligado: anel.ligado }
  const borda = valor.borda
  if (isRecord(borda) && typeof borda.ligada === 'boolean') {
    const segundos = numeroEntre(borda.segundos, L.bordaSegundos)
    if (segundos !== undefined) f.borda = { ligada: borda.ligada, segundos }
  }
  if (typeof valor.contarComoFoiVisto === 'boolean') f.contarComoFoiVisto = valor.contarComoFoiVisto
  return f
}

// ------------------------------------------------------------------------------- a tela dela, no fio (R5.2)

/** O jeito de andar no fio: o índice desta lista. */
export const JEITOS_NO_FIO = ['parado', 'devagar', 'andando', 'correndo'] as const

/**
 * A FURTIVIDADE NA TELA DE UMA JOGADORA (`VidaNoFio.fu`): só o que ela pode saber. Nunca vai o jeito, o dia, a ronda,
 * a fase do guarda, o cone inteiro, o número da suspeita, a gente que existe nem nada de sala secreta.
 */
export interface FurtividadeNoFio {
  /** O anel do passo, em casas (0 = parada); ausente = anel desligado. */
  a?: number
  /** O medidor: `[id do guarda que ela vê, degrau 1 a 4]`. */
  m?: [string, number][]
  /** "Te viram": 1 = a frase curta; `[casas, 1 no claro | 0 no escuro, jeito de andar]` = como foi vista. */
  v?: 1 | [number, number, number]
  /** A borda vermelha acesa. */
  b?: 1
  /** O nome do guarda que a alcançou, até o mestre decidir. */
  al?: string
  /** Presa por um guarda: só o mestre solta. */
  p?: 1
  /** A PEDRA liberada nesta cena (23/12/2026): `[até quantas casas vai, espera em s, casas do som]`. Ausente = sem botão. */
  pd?: [distancia: number, esperaS: number, som: number]
  /** O FÔLEGO desta cena: `[casas, a cada quantos s]`. Ausente = ela anda livre. A conta é `regras/vida/folego.ts`. */
  fo?: [casas: number, segundos: number]
  /** A LANTERNA liberada nesta cena: 1 acesa, 0 apagada. Ausente = sem botão. */
  la?: 0 | 1
  /** A ficha DELA que joga a pedra, acende a lanterna e gasta o fôlego (o id que ela já recebe no mapa). Vai com `pd`, `la` ou `fo`. */
  t?: string
}

/** Teto do medidor no leitor do jogador: os guardas que ela vê de uma vez. */
export const MEDIDOR_NO_FIO_MAX = 40

const inteiroEntre = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

/** O leitor da página: torto = `null` (a tela fica sem a furtividade). Ausente = `undefined`. */
export function lerFurtividadeNoFio(valor: unknown): FurtividadeNoFio | null | undefined {
  if (valor === undefined) return undefined
  if (!isRecord(valor) || Array.isArray(valor)) return null
  const { a, m, v, b, al, p, pd, la, fo, t } = valor
  const lido: FurtividadeNoFio = {}
  if (a !== undefined) { if (!inteiroEntre(a, 0, 30)) return null; lido.a = a }
  if (m !== undefined) {
    if (!Array.isArray(m) || m.length > MEDIDOR_NO_FIO_MAX) return null
    const medidor: [string, number][] = []
    for (const item of m) {
      if (!Array.isArray(item) || item.length !== 2 || typeof item[0] !== 'string' || !inteiroEntre(item[1], 1, GRAU_MAXIMO_DO_MEDIDOR)) return null
      medidor.push([item[0], item[1]])
    }
    lido.m = medidor
  }
  if (v !== undefined) {
    if (v === 1) lido.v = 1
    else if (Array.isArray(v) && v.length === 3 && inteiroEntre(v[0], 0, CASAS_NO_FIO_MAXIMAS) && inteiroEntre(v[1], 0, 1) && inteiroEntre(v[2], 0, JEITOS_NO_FIO.length - 1)) lido.v = [v[0], v[1], v[2]]
    else return null
  }
  if (b !== undefined) { if (b !== 1) return null; lido.b = 1 }
  if (al !== undefined) { if (typeof al !== 'string' || al.length > 80) return null; lido.al = al }
  if (p !== undefined) { if (p !== 1) return null; lido.p = 1 }
  // Campos novos: torto, só o botão some (o resto da tela continua).
  const L = LIMITES_DA_FURTIVIDADE
  if (Array.isArray(pd) && pd.length === 3) {
    const distancia = numeroEntre(pd[0], L.pedraDistancia)
    const esperaS = numeroEntre(pd[1], L.pedraEsperaS)
    const som = numeroEntre(pd[2], L.pedraAlcance)
    if (distancia !== undefined && esperaS !== undefined && som !== undefined) lido.pd = [distancia, esperaS, som]
  }
  if (Array.isArray(fo) && fo.length === 2) {
    const casas = numeroEntre(fo[0], L.folegoCasas)
    const segundos = numeroEntre(fo[1], L.folegoSegundos)
    if (casas !== undefined && segundos !== undefined) lido.fo = [casas, segundos]
  }
  if (la === 0 || la === 1) lido.la = la
  if (typeof t === 'string' && t !== '') lido.t = t
  return lido
}
