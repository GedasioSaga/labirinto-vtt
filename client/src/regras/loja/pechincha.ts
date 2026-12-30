import type { JeitoDaLoja } from '../../types/mapa/loja'
import { JEITOS } from './jeitos'
import { chance, entre, limitar, type Sorte } from './sorteio'

/**
 * A PECHINCHA. Um valor na mesa, um segredo (até onde a loja vai) e uma vela que encurta. Serve para os dois lados: quando ela compra, o
 * pedido da loja desce; quando ela vende, a oferta da loja sobe. Aqui tudo se mede em "quanto falta até o segredo", e os dois lados viram um.
 */

/** Abaixo disto o humor da loja não aguenta mais nada. */
const NO_LIMITE = 12

/** Acima disto ela lê "vários": a conta exata do estoque é da loja. O sem conta de estoque lê igual. */
export const CONTA_ATE = 5

export type Fala = 'elogio' | 'defeito' | 'lote' | 'blefe'
export type LadoDaPechincha = 'compra' | 'venda'
export type FimDaPechincha = 'aceito' | 'perdeu' | 'largou'
/** O que a loja sentiu com uma oferta ou uma fala. */
export type Sentiu = 'aceita' | 'contra' | 'insulto' | 'forca' | 'ultima' | 'perdeu' | 'repetiu' | 'elogio' | 'elogioFrio' | 'defeito' | 'defeitoFalso' | 'lote' | 'loteFalso' | 'blefe' | 'blefeFalso'

export interface PechinchaAberta {
  lado: LadoDaPechincha
  /** Por onde a loja começa. */
  etiqueta: number
  /** O último valor que aceita. */
  segredo: number
  jeito: JeitoDaLoja
  humor: number
  /** Quantas unidades estão em jogo. */
  quantas: number
  /** A mercadoria em que ela já achou defeito olhando de perto. */
  defeito: string | null
  pacienciaMax: number | null
  paciencia: number | null
  pedido: number
  oferta: number | null
  rodada: number
  usou: Partial<Record<Fala, number>>
  marcas: { de: 'ela' | 'loja'; valor: number }[]
  insultos: number
  forcou: number
  ultima: boolean
  fim: FimDaPechincha | null
  valor: number | null
}

export function abrirPechincha({ lado, etiqueta, segredo, jeito, humor, vela, quantas, defeito }: Pick<PechinchaAberta, 'lado' | 'etiqueta' | 'segredo' | 'jeito' | 'humor' | 'quantas' | 'defeito'> & { vela: number | null }): PechinchaAberta {
  const pacienciaMax = vela === null ? null : Math.max(2, vela + JEITOS[jeito].paciencia)
  return {
    lado, etiqueta, segredo, jeito, humor, quantas, defeito, pacienciaMax, paciencia: pacienciaMax,
    pedido: etiqueta, oferta: null, rodada: 0, usou: {}, marcas: [], insultos: 0, forcou: 0, ultima: false, fim: null, valor: null,
  }
}

const melhorParaLoja = (n: PechinchaAberta, a: number, b: number): boolean => (n.lado === 'compra' ? a >= b : a <= b)
const distancia = (n: Pick<PechinchaAberta, 'lado'>, a: number, b: number): number => (n.lado === 'compra' ? a - b : b - a)

function gastar(n: PechinchaAberta, quanto: number): void {
  if (n.paciencia === null) return
  n.paciencia = Math.max(0, n.paciencia - quanto)
  if (n.paciencia === 0) n.ultima = true
}
const magoar = (n: PechinchaAberta, quanto: number): void => {
  n.humor = limitar(n.humor - quanto, 0, 100)
}
function fechar(n: PechinchaAberta, fim: FimDaPechincha, valor: number | null = null): void {
  n.fim = fim
  n.valor = valor
}
/** Anda o pedido da loja na direção dela, sem passar do segredo e sempre em moeda inteira. */
function andar(n: PechinchaAberta, quanto: number): void {
  const passo = Math.max(0, Math.round(quanto))
  n.pedido = n.lado === 'compra' ? Math.max(n.segredo, n.pedido - passo) : Math.min(n.segredo, n.pedido + passo)
}

/** Quanto a oferta dela ofende: 1 ou mais é insulto. Só usa o que ela também vê (o primeiro preço), e o jeito da loja. */
const audacia = (n: PechinchaAberta, valor: number): number => Math.max(0, distancia(n, n.etiqueta, valor) / Math.max(1, n.etiqueta)) / JEITOS[n.jeito].aguenta

/** Uma oferta dela. Devolve o que a loja sentiu e muda o próprio `n`. */
export function oferecer(n: PechinchaAberta, valor: number, r: Sorte): Sentiu {
  const j = JEITOS[n.jeito]
  n.marcas.push({ de: 'ela', valor })
  if (melhorParaLoja(n, valor, n.pedido)) {
    n.oferta = valor
    fechar(n, 'aceito', n.pedido)
    return 'aceita'
  }
  if (n.ultima) {
    // A palavra final já foi dita: insistir encerra.
    n.oferta = valor
    if (melhorParaLoja(n, valor, n.segredo) && distancia(n, n.pedido, valor) <= Math.max(1, n.etiqueta * 0.02)) {
      fechar(n, 'aceito', valor)
      return 'aceita'
    }
    fechar(n, 'perdeu')
    return 'perdeu'
  }
  const repetiu = n.oferta !== null && !melhorParaLoja(n, valor, n.oferta + (n.lado === 'compra' ? 1 : -1))
  n.rodada++
  if (audacia(n, valor) >= 1) {
    n.oferta = valor
    n.insultos++
    magoar(n, j.magoa)
    gastar(n, 2)
    // O insulto faz o preço voltar atrás: metade do que ela já tinha cedido.
    n.pedido = Math.round((n.pedido + n.etiqueta) / 2)
    if (n.insultos >= 2 || n.humor <= NO_LIMITE || !chance(r, j.perdoa + 0.25)) {
      fechar(n, 'perdeu')
      return 'perdeu'
    }
    n.marcas.push({ de: 'loja', valor: n.pedido })
    return 'insulto'
  }
  if (repetiu) {
    n.oferta = valor
    n.forcou++
    magoar(n, j.magoa * 0.55)
    gastar(n, 2)
    if (n.humor <= NO_LIMITE || (n.forcou >= 2 && !chance(r, j.perdoa * 0.5))) {
      fechar(n, 'perdeu')
      return 'perdeu'
    }
    return n.ultima ? 'ultima' : 'forca'
  }
  n.oferta = valor
  const falta = distancia(n, n.pedido, n.segredo)
  // Perto do segredo a loja aceita na hora; com o humor bom e a conversa andada, aceita mais longe.
  const aceita = falta * (0.12 + 0.1 * Math.min(3, n.rodada) + 0.25 * (n.humor / 100))
  if (melhorParaLoja(n, valor, n.segredo) && distancia(n, n.pedido, valor) <= aceita) {
    fechar(n, 'aceito', valor)
    return 'aceita'
  }
  const alvo = melhorParaLoja(n, valor, n.segredo) ? valor : n.segredo
  const cede = j.cede * (0.7 + 0.6 * (n.humor / 100)) * entre(r, 0.88, 1.12)
  andar(n, Math.max(1, distancia(n, n.pedido, alvo) * cede))
  magoar(n, 7 * audacia(n, valor))
  gastar(n, 1)
  if (melhorParaLoja(n, valor, n.pedido)) {
    fechar(n, 'aceito', valor)
    return 'aceita'
  }
  n.marcas.push({ de: 'loja', valor: n.pedido })
  if (n.ultima && n.humor <= NO_LIMITE + 10) {
    fechar(n, 'perdeu')
    return 'perdeu'
  }
  return n.ultima ? 'ultima' : 'contra'
}

/** Afrouxa o segredo, sem nunca passar do limite que os preços da loja contam. */
function afrouxar(n: PechinchaAberta, fracao: number, limite: number): void {
  n.segredo = n.lado === 'compra' ? Math.max(limite, Math.ceil(n.segredo - n.etiqueta * fracao)) : Math.min(limite, Math.floor(n.segredo + n.etiqueta * fracao))
}

/** O que ela diz. `limite`: até onde o segredo pode ir. Cada fala vale uma vez. */
export function dizer(n: PechinchaAberta, fala: Fala, limite: number, r: Sorte): Sentiu {
  const j = JEITOS[n.jeito]
  const vez = (n.usou[fala] ?? 0) + 1
  n.usou[fala] = vez
  if (vez > 1 && fala !== 'blefe') {
    magoar(n, 8)
    return 'repetiu'
  }
  if (fala === 'elogio') {
    n.humor = limitar(n.humor + j.elogio, 0, 100)
    afrouxar(n, j.elogio / 600, limite)
    if (j.elogio < 10) return 'elogioFrio'
    andar(n, distancia(n, n.pedido, n.segredo) * 0.12)
    return 'elogio'
  }
  if (fala === 'defeito') {
    if (n.defeito === null) {
      magoar(n, 20)
      gastar(n, 1)
      return 'defeitoFalso'
    }
    magoar(n, n.jeito === 'orgulhoso' ? 10 : 2)
    afrouxar(n, 0.05, limite)
    andar(n, n.etiqueta * 0.05)
    return 'defeito'
  }
  if (fala === 'lote') {
    if (n.quantas < 2) return 'loteFalso'
    afrouxar(n, 0.015 * Math.min(4, n.quantas), limite)
    andar(n, n.etiqueta * 0.012 * Math.min(4, n.quantas))
    n.humor = limitar(n.humor + 5, 0, 100)
    return 'lote'
  }
  // Ameaçar ir embora: cedo demais, a loja não acredita.
  if (vez > 1) {
    fechar(n, 'perdeu')
    return 'perdeu'
  }
  if (chance(r, limitar(j.blefe + (n.rodada === 0 ? -0.25 : 0.1), 0, 0.95))) {
    andar(n, distancia(n, n.pedido, n.segredo) * 0.45)
    return 'blefe'
  }
  magoar(n, 8)
  gastar(n, 1)
  return 'blefeFalso'
}

/** Ela pega o preço que a loja pediu. */
export const aceitarPedido = (n: PechinchaAberta): void => fechar(n, 'aceito', n.pedido)
/** Ela larga a conversa: a etiqueta continua valendo. */
export const largar = (n: PechinchaAberta): void => fechar(n, 'largou')

export type AnimoDaLoja = 'boa' | 'calma' | 'fria' | 'azeda'
/** O ânimo da loja em uma palavra. É tudo o que sai para ela: o número do humor fica com o mestre. */
export function animoDe(humor: number): AnimoDaLoja {
  if (humor >= 72) return 'boa'
  if (humor >= 44) return 'calma'
  return humor >= 24 ? 'fria' : 'azeda'
}

/** Onde a balança encosta no fundo: uma oferta esta fração abaixo do pedido já pende tudo. */
const PENDE_TUDO = 0.36
/** As faixas do mostrador, do meio para fora: perto, longe, e onde quase sempre ofende. */
export const FAIXAS_DA_BALANCA: readonly [number, number] = [0.3, 0.62]
/**
 * O quanto a balança pende, de 0 (equilibrada, dá negócio) a 1 (a coisa pesa muito mais que a oferta). Só com o que está à vista: o preço
 * que a loja pede e o da etiqueta. Até onde ela vai de verdade continua com o mestre.
 */
export const pesoDaOferta = (n: Pick<PechinchaAberta, 'lado' | 'pedido' | 'etiqueta'>, valor: number): number => limitar(distancia(n, n.pedido, valor) / Math.max(1, n.etiqueta) / PENDE_TUDO, 0, 1)
