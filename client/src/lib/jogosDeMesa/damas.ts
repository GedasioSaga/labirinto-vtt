/**
 * Damas, regra brasileira (tabuleiro 8x8, 12 peças de cada lado).
 *
 * - A peça anda uma casa para a frente na diagonal e captura para a frente e para trás.
 * - Captura é obrigatória, e vale a lei da maioria: tem que fazer a sequência que
 *   pega mais peças (conta a quantidade, dama vale o mesmo que peça).
 * - Dama voadora: anda e captura à distância pela diagonal.
 * - As peças capturadas só saem do tabuleiro no fim do lance; ninguém pula a mesma
 *   peça duas vezes e uma peça capturada bloqueia o caminho.
 * - Peça que passa pela última fileira no meio de uma captura só vira dama se
 *   TERMINAR o lance lá.
 * - Empate depois de 20 lances seguidos só de damas, sem captura.
 * - Perde quem fica sem peças ou sem lance possível na sua vez.
 *
 * Lugar 0 = peças claras (creme), começam; lugar 1 = peças escuras (vermelhas).
 * A casa a1 é escura e as peças ficam nas casas escuras.
 */

import type { JogoDeMesa, RespostaDoLance, Resultado } from './contrato.ts'
import { conferirLugares, lugarValido } from './contrato.ts'
import { andar, casaParaIndice, indiceParaCasa } from './coordenadas.ts'

/** c = peça clara, C = dama clara, e = peça escura, E = dama escura. */
export type PecaDamas = 'c' | 'C' | 'e' | 'E'

export interface LanceDamas {
  /** Casa de saída e cada casa onde a peça pousa, em ordem: ['c3', 'e5', 'c7']. */
  caminho: string[]
  /** Casas das peças capturadas, em ordem. Só informativo: `jogar` olha o caminho. */
  capturadas?: string[]
}

export interface LanceFeitoDamas {
  lugar: number
  caminho: string[]
  capturadas: string[]
  /** A peça virou dama neste lance. */
  promoveu: boolean
}

export interface EstadoDamas {
  /** 64 casas, índice 0 = a1. Só as casas escuras são usadas. */
  casas: (PecaDamas | null)[]
  vez: 0 | 1
  /** Lances seguidos feitos só por damas, sem captura (20 = empate). */
  lancesSoDamas: number
  /** Total de lances já feitos na partida (cada jogada de um lado conta 1). */
  lancesFeitos: number
  ultimo: LanceFeitoDamas | null
  fim: Resultado | null
}

export interface VisaoDamas extends EstadoDamas {
  /** O lado da vez tem captura obrigatória. */
  capturaObrigatoria: boolean
  /** Quantas peças a captura obrigatória pega (lei da maioria); 0 se não há captura. */
  maiorCaptura: number
}

/** Lances seguidos só de damas, sem captura, que empatam a partida. */
export const LANCES_SO_DAMAS_PARA_EMPATE = 20

type Casas = (PecaDamas | null)[]

interface Sequencia {
  caminho: number[]
  capturadas: number[]
}

const DIAGONAIS: readonly (readonly [number, number])[] = [[1, 1], [-1, 1], [1, -1], [-1, -1]]

function corDe(p: PecaDamas): 0 | 1 {
  return p === 'c' || p === 'C' ? 0 : 1
}

function ehDama(p: PecaDamas): boolean {
  return p === 'C' || p === 'E'
}

function casaEscura(indice: number): boolean {
  return (((indice >> 3) + (indice & 7)) & 1) === 0
}

/** Todas as sequências de captura completas da peça em `origem` (sem filtrar a maioria). */
function capturasDaPeca(casas: Casas, origem: number): Sequencia[] {
  const peca = casas[origem] as PecaDamas
  const dama = ehDama(peca)
  const minha = corDe(peca)
  const tabuleiro = casas.slice()
  tabuleiro[origem] = null
  const encontradas: Sequencia[] = []
  const caminho = [origem]
  const capturadas: number[] = []

  const seguir = (atual: number): void => {
    let continuou = false
    const pular = (capturada: number, pouso: number): void => {
      continuou = true
      capturadas.push(capturada)
      caminho.push(pouso)
      seguir(pouso)
      capturadas.pop()
      caminho.pop()
    }
    for (const [dc, df] of DIAGONAIS) {
      if (dama) {
        let alvo = andar(atual, dc, df)
        while (alvo >= 0 && tabuleiro[alvo] === null) alvo = andar(alvo, dc, df)
        if (alvo < 0) continue
        const ali = tabuleiro[alvo] as PecaDamas
        if (corDe(ali) === minha || capturadas.includes(alvo)) continue
        let pouso = andar(alvo, dc, df)
        while (pouso >= 0 && tabuleiro[pouso] === null) {
          pular(alvo, pouso)
          pouso = andar(pouso, dc, df)
        }
      } else {
        const meio = andar(atual, dc, df)
        const pouso = andar(atual, 2 * dc, 2 * df)
        if (meio < 0 || pouso < 0 || tabuleiro[pouso] !== null) continue
        const ali = tabuleiro[meio]
        if (!ali || corDe(ali) === minha || capturadas.includes(meio)) continue
        pular(meio, pouso)
      }
    }
    if (!continuou && capturadas.length > 0) {
      encontradas.push({ caminho: caminho.slice(), capturadas: capturadas.slice() })
    }
  }

  seguir(origem)
  return encontradas
}

function movimentosSimples(casas: Casas, origem: number): Sequencia[] {
  const peca = casas[origem] as PecaDamas
  const lista: Sequencia[] = []
  if (ehDama(peca)) {
    for (const [dc, df] of DIAGONAIS) {
      let c = andar(origem, dc, df)
      while (c >= 0 && casas[c] === null) {
        lista.push({ caminho: [origem, c], capturadas: [] })
        c = andar(c, dc, df)
      }
    }
  } else {
    const frente = corDe(peca) === 0 ? 1 : -1
    for (const dc of [-1, 1]) {
      const c = andar(origem, dc, frente)
      if (c >= 0 && casas[c] === null) lista.push({ caminho: [origem, c], capturadas: [] })
    }
  }
  return lista
}

function todasAsCapturas(casas: Casas, vez: 0 | 1): Sequencia[] {
  const lista: Sequencia[] = []
  for (let i = 0; i < 64; i++) {
    const p = casas[i]
    if (p && corDe(p) === vez) lista.push(...capturasDaPeca(casas, i))
  }
  return lista
}

/** Lances legais do lado da vez, já com captura obrigatória e lei da maioria. */
function legais(casas: Casas, vez: 0 | 1): Sequencia[] {
  const capturas = todasAsCapturas(casas, vez)
  if (capturas.length > 0) {
    let maior = 0
    for (const s of capturas) maior = Math.max(maior, s.capturadas.length)
    return unicos(capturas.filter((s) => s.capturadas.length === maior))
  }
  const lista: Sequencia[] = []
  for (let i = 0; i < 64; i++) {
    const p = casas[i]
    if (p && corDe(p) === vez) lista.push(...movimentosSimples(casas, i))
  }
  return lista
}

function chaveDoCaminho(caminho: readonly number[]): string {
  return caminho.join(',')
}

function unicos(lista: Sequencia[]): Sequencia[] {
  const vistos = new Set<string>()
  return lista.filter((s) => {
    const chave = chaveDoCaminho(s.caminho)
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  })
}

function paraLance(s: Sequencia): LanceDamas {
  return { caminho: s.caminho.map(indiceParaCasa), capturadas: s.capturadas.map(indiceParaCasa) }
}

function tabuleiroInicial(): Casas {
  const casas: Casas = new Array<PecaDamas | null>(64).fill(null)
  for (let i = 0; i < 64; i++) {
    if (!casaEscura(i)) continue
    const fileira = i >> 3
    if (fileira <= 2) casas[i] = 'c'
    else if (fileira >= 5) casas[i] = 'e'
  }
  return casas
}

/** Monta um estado a partir de listas de casas. Usado pelos testes e para montar problemas. */
export function estadoDePosicao(posicao: {
  claras?: string[]
  damasClaras?: string[]
  escuras?: string[]
  damasEscuras?: string[]
  vez?: 0 | 1
  lancesSoDamas?: number
}): EstadoDamas {
  const casas: Casas = new Array<PecaDamas | null>(64).fill(null)
  const por = (lista: string[] | undefined, peca: PecaDamas): void => {
    for (const casa of lista ?? []) {
      const i = casaParaIndice(casa)
      if (i < 0 || !casaEscura(i)) throw new Error(`Casa inválida para damas: ${casa}`)
      casas[i] = peca
    }
  }
  por(posicao.claras, 'c')
  por(posicao.damasClaras, 'C')
  por(posicao.escuras, 'e')
  por(posicao.damasEscuras, 'E')
  const vez = posicao.vez ?? 0
  return {
    casas,
    vez,
    lancesSoDamas: posicao.lancesSoDamas ?? 0,
    lancesFeitos: 0,
    ultimo: null,
    fim: verificarFim(casas, vez, posicao.lancesSoDamas ?? 0),
  }
}

/** Decide se a posição (com a vez já trocada) encerra a partida. */
function verificarFim(casas: Casas, vez: 0 | 1, lancesSoDamas: number): Resultado | null {
  const outro = vez === 0 ? 1 : 0
  if (!casas.some((p) => p !== null && corDe(p) === vez)) {
    return { vencedores: [outro], empate: false, motivo: 'o adversário ficou sem peças' }
  }
  if (legais(casas, vez).length === 0) {
    return { vencedores: [outro], empate: false, motivo: 'o adversário ficou sem lance possível' }
  }
  if (lancesSoDamas >= LANCES_SO_DAMAS_PARA_EMPATE) {
    return {
      vencedores: [],
      empate: true,
      motivo: `${LANCES_SO_DAMAS_PARA_EMPATE} lances seguidos só de damas, sem captura`,
    }
  }
  return null
}

function lerCaminho(lance: unknown): number[] | null {
  if (typeof lance !== 'object' || lance === null) return null
  const caminho = (lance as { caminho?: unknown }).caminho
  if (!Array.isArray(caminho) || caminho.length < 2 || caminho.length > 64) return null
  const indices = caminho.map(casaParaIndice)
  return indices.every((i) => i >= 0) ? indices : null
}

function explicarRecusa(casas: Casas, vez: 0 | 1, caminho: number[], validos: Sequencia[]): string {
  const origem = caminho[0] as number
  const peca = casas[origem]
  if (!peca) return `Não há peça em ${indiceParaCasa(origem)}.`
  if (corDe(peca) !== vez) return 'Essa peça não é sua.'
  const chave = chaveDoCaminho(caminho)
  if (validos.some((s) => chaveDoCaminho(s.caminho).startsWith(`${chave},`))) {
    return 'A captura continua: leve a peça até o fim do caminho.'
  }
  const maior = validos[0]?.capturadas.length ?? 0
  if (maior > 0) {
    const todas = todasAsCapturas(casas, vez)
    if (todas.some((s) => chaveDoCaminho(s.caminho) === chave)) {
      return `Lei da maioria: você tem que capturar ${maior} ${maior === 1 ? 'peça' : 'peças'}.`
    }
    return 'A captura é obrigatória.'
  }
  return 'Essa peça não anda assim.'
}

function jogar(estado: EstadoDamas, lugar: number, lance: LanceDamas): RespostaDoLance<EstadoDamas> {
  if (estado.fim) return { ok: false, motivo: 'A partida já acabou.' }
  if (!lugarValido(lugar, 2)) return { ok: false, motivo: 'Lugar inválido.' }
  if (lugar !== estado.vez) return { ok: false, motivo: 'Não é a sua vez.' }
  const caminho = lerCaminho(lance)
  if (!caminho) return { ok: false, motivo: 'Lance inválido: mande o caminho, como ["c3", "d4"].' }
  const validos = legais(estado.casas, estado.vez)
  const chave = chaveDoCaminho(caminho)
  const escolhido = validos.find((s) => chaveDoCaminho(s.caminho) === chave)
  if (!escolhido) return { ok: false, motivo: explicarRecusa(estado.casas, estado.vez, caminho, validos) }

  const casas = estado.casas.slice()
  const origem = escolhido.caminho[0] as number
  const destino = escolhido.caminho[escolhido.caminho.length - 1] as number
  const peca = casas[origem] as PecaDamas
  casas[origem] = null
  for (const c of escolhido.capturadas) casas[c] = null
  const ultimaFileira = estado.vez === 0 ? 7 : 0
  const promoveu = !ehDama(peca) && destino >> 3 === ultimaFileira
  casas[destino] = promoveu ? (estado.vez === 0 ? 'C' : 'E') : peca

  const soDama = ehDama(peca) && escolhido.capturadas.length === 0
  const lancesSoDamas = soDama ? estado.lancesSoDamas + 1 : 0
  const vez: 0 | 1 = estado.vez === 0 ? 1 : 0
  return {
    ok: true,
    estado: {
      casas,
      vez,
      lancesSoDamas,
      lancesFeitos: estado.lancesFeitos + 1,
      ultimo: {
        lugar,
        caminho: escolhido.caminho.map(indiceParaCasa),
        capturadas: escolhido.capturadas.map(indiceParaCasa),
        promoveu,
      },
      fim: verificarFim(casas, vez, lancesSoDamas),
    },
  }
}

export const damas: JogoDeMesa<EstadoDamas, LanceDamas, VisaoDamas> = {
  id: 'damas',
  nome: 'Damas',
  lugares: { min: 2, max: 2 },

  comecar(lugares) {
    conferirLugares('Damas', lugares, 2, 2)
    const casas = tabuleiroInicial()
    return { casas, vez: 0, lancesSoDamas: 0, lancesFeitos: 0, ultimo: null, fim: null }
  },

  vez(estado) {
    return estado.fim ? null : estado.vez
  },

  lancesValidos(estado, lugar) {
    if (estado.fim || lugar !== estado.vez) return []
    return legais(estado.casas, estado.vez).map(paraLance)
  },

  jogar,

  visaoDoLugar(estado) {
    const validos = estado.fim ? [] : legais(estado.casas, estado.vez)
    const maiorCaptura = validos[0]?.capturadas.length ?? 0
    return {
      ...estado,
      casas: estado.casas.slice(),
      capturaObrigatoria: maiorCaptura > 0,
      maiorCaptura,
    }
  },

  resultado(estado) {
    return estado.fim
  },

  desistir(estado, lugar) {
    if (estado.fim || !lugarValido(lugar, 2)) return estado
    return { ...estado, fim: { vencedores: [lugar === 0 ? 1 : 0], empate: false, motivo: 'desistência' } }
  },
}
