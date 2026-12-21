import type { TipoMobilia } from '../../types/map'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { Lado } from './gradeDaSala'
import { COLA, colarAoLado, encostar, type Posta } from './pecasDoBanheiro'
import type { Oficina } from './pecasDaOficina'

/*
 * OS OBJETOS DE IMAGEM DA OFICINA (3ª volta, 21/12/2026; as regras L-1 a L-20, com os números, em
 * `docs/design/referencias-casas/oficina.md`, "Lote 1 e 2: onde cada objeto vai"). Quem chama: `arrumacaoOficina.ts`, só
 * com `OpcoesDaOficina.objetosDeImagem` ligada (ausente = ligada); desligada, nada daqui corre e a oficina sai a de antes.
 *   L-1  as bancas de carpinteiro A e B na B (a linha, a lateral e a do meio), alternadas (`bancaDaVez`);
 *   L-2, L-3 os painéis de parede colados numa ponta da banca (o do ferreiro, sem lugar, na da forja); fora da régua;
 *   L-4  o suporte de tenazes junto da forja (colado nela, ou na água ou no fole colados a ela); fora da régua;
 *   L-5  a morsa de poste colada na forja (ou no fole e na água dela), numa ponta de banca ou na ponta de fora do painel;
 *   L-6  o torno colado numa ponta de banca (B e C);
 *   L-7  a furadeira colada numa ponta da banca da garagem; L-12, L-13 o carrinho e o guincho colados na banca, na
 *        prateleira de peças ou na furadeira (`naGaragem`);
 *   L-8, L-10, L-11 o escaninho de barras (A e C), a estante e a pilha de pneus (D), 1 de cada, de costas perto do resto
 *        (`antesDoCompletar`); L-9 as tábuas no lugar dos troncos da B (`madeiraDaVez`).
 * FORA (L-14 a L-20): o cavalete de couro (pátio), o eixo de transmissão e o suporte de barras do teto (o catálogo não os
 * marca como peça por cima), a fornalha de alquimista, o forno e a roda de oleiro e o tear grande (sem arrumação própria).
 */

/** L-1: as bancas de carpinteiro, na ordem da fila A-B-A. */
export const BANCAS_DE_CARPINTEIRO: readonly TipoMobilia[] = ['bancaDeCarpinteiro', 'bancaDeCarpinteiroB']
/** L-2 a L-13. */
export const PAINEL_DO_CARPINTEIRO: TipoMobilia = 'painelDeCarpinteiro'
export const PAINEL_DO_FERREIRO: TipoMobilia = 'painelDeFerreiro'
export const SUPORTE_DE_TENAZES: TipoMobilia = 'suporteDeTenazes'
export const MORSA_DE_POSTE: TipoMobilia = 'morsaDePoste'
export const TORNO_DE_PEDAL: TipoMobilia = 'tornoDeVolante'
export const FURADEIRA: TipoMobilia = 'furadeiraDeColuna'
export const ESCANINHO: TipoMobilia = 'escaninhoDeBarras'
export const TABUAS: TipoMobilia = 'tabuasEncostadas'
export const ESTANTE_DE_PNEUS: TipoMobilia = 'estanteDePneus'
export const PILHA_DE_PNEUS: TipoMobilia = 'pilhaDePneus'
export const CARRINHO: TipoMobilia = 'carrinhoDeFerramentas'
export const GUINCHO: TipoMobilia = 'guinchoDeMotor'
/** L-9: a madeira da B que as tábuas trocam. */
const MADEIRA_DE_ANTES: TipoMobilia = 'troncos'
/** A frente livre do miúdo de parede (os painéis, o suporte, a morsa, o carrinho, o guincho, a pilha). */
export const FRENTE_DO_MIUDO = 0.5
/** A frente livre do que se abre ou se tira pela frente (o escaninho, a estante de pneus), como a estante de antes. */
const FRENTE_DE_ABRIR = 0.52
/** A régua (§6): as peças de parede (o `.json`: "não ocupa chão", `contaComoPecaDeChao: false`) não contam. */
const FORA_DA_REGUA: ReadonlySet<TipoMobilia> = new Set([PAINEL_DO_CARPINTEIRO, PAINEL_DO_FERREIRO, SUPORTE_DE_TENAZES])

/** O peso da peça na régua; com os tipos de antes, 1 se barra o passo e 0 se não (a conta de antes). */
export function pesoNaRegua(tipo: TipoMobilia): number {
  return ehMovelDoChao(tipo) || ehMovelDeCimaDaMesa(tipo) || FORA_DA_REGUA.has(tipo) ? 0 : 1
}

/** L-1: a k-ésima banca de carpinteiro (A, B, A...: 2 vizinhas nunca iguais). */
export const bancaDaVez = (k: number): TipoMobilia => BANCAS_DE_CARPINTEIRO[k % BANCAS_DE_CARPINTEIRO.length] ?? 'bancaDeCarpinteiro'

/** L-9: o tipo do `completar` da B com as tábuas no lugar dos troncos (a lista sem repetir). */
export function madeiraDaVez(tipos: readonly TipoMobilia[]): TipoMobilia[] {
  const out: TipoMobilia[] = []
  for (const t of tipos) {
    const tipo = t === MADEIRA_DE_ANTES ? TABUAS : t
    if (!out.includes(tipo)) out.push(tipo)
  }
  return out
}

/** O que o lote pede de quem chama: o id da peça (o da variante, senão o nome) e se ainda cabe uma peça na régua. */
export interface PedidoDoLote {
  readonly id: (tipo: TipoMobilia, senao: string) => string
  readonly cabe: () => boolean
}

const aindaPosta = (a: Oficina, p: Posta): boolean => a.s.e.colocadas.includes(p.col)

/**
 * A peça colada (0,03) numa ponta da primeira ref ainda posta que a aceita (na mesma parede ou dobrando o canto). Com o
 * bloco colado (`Sala.colada`, como os objetos de imagem da sala): as medidas quebradas (0,5, 0,3, o balde de 0,5)
 * dividem com a vizinha a casa da divisa; sem isso a casa já era dela e a peça não entrava.
 */
export function juntoDe(a: Oficina, peca: string, tipo: TipoMobilia, refs: readonly (Posta | null)[], frente: number, blocoColado = true): Posta | null {
  const onde: Oficina = blocoColado ? { ...a, colada: true } : a
  for (const ref of refs) {
    if (ref === null || !aindaPosta(a, ref)) continue
    const posta = colarAoLado(onde, peca, tipo, ref, COLA, frente)
    if (posta !== null) return posta
  }
  return null
}

/**
 * A e C (L-3 a L-5): o suporte de tenazes junto da forja (colado nela, ou na água ou no fole que já estão colados a ela),
 * o painel do ferreiro colado numa ponta de banca ou da forja e a morsa colada na forja ou numa ponta de banca (cabe na
 * régua; como o suporte, também colada no fole ou na água da forja). O painel antes da morsa: ele pede 2 casas de parede,
 * e a morsa de 0,5 tomava a ponta livre da banca (medido: o painel de 153 para 707 de 2.039). `junto` são as peças
 * coladas à forja (o fole, a água).
 */
export function juntoDoFogo(a: Oficina, l: PedidoDoLote, forja: Posta, junto: readonly (Posta | null)[], bancas: readonly Posta[]): void {
  juntoDe(a, l.id(SUPORTE_DE_TENAZES, 'tenazes'), SUPORTE_DE_TENAZES, [forja, ...junto], FRENTE_DO_MIUDO)
  const painel = juntoDe(a, l.id(PAINEL_DO_FERREIRO, 'painel'), PAINEL_DO_FERREIRO, [...bancas, forja], FRENTE_DO_MIUDO)
  // A morsa, sem a forja nem a ponta da banca, na ponta de fora do painel (o canto de trabalho da banca).
  if (l.cabe()) juntoDe(a, l.id(MORSA_DE_POSTE, 'morsa'), MORSA_DE_POSTE, [forja, ...junto, ...bancas, painel], FRENTE_DO_MIUDO)
}

/** L-6: o torno de pedal colado numa ponta de banca, com a frente de quem torneia (`frente`, O-12). */
export function tornoNaBanca(a: Oficina, l: PedidoDoLote, bancas: readonly Posta[], frente: number): Posta | null {
  return l.cabe() ? juntoDe(a, l.id(TORNO_DE_PEDAL, 'torno'), TORNO_DE_PEDAL, bancas, frente) : null
}

/**
 * B (L-2 e L-6): o painel do carpinteiro e o torno colados numa ponta de banca. O painel primeiro: medido nas 40 primeiras
 * sementes, o torno primeiro tomava a ponta da banca de 10x8 e o painel saía de 8 de 8 para 0.
 */
export function naCarpintaria(a: Oficina, l: PedidoDoLote, bancas: readonly Posta[], frente: number): void {
  juntoDe(a, l.id(PAINEL_DO_CARPINTEIRO, 'painel'), PAINEL_DO_CARPINTEIRO, bancas, FRENTE_DO_MIUDO)
  tornoNaBanca(a, l, bancas, frente)
}

/**
 * D (L-7, L-12, L-13): a furadeira colada na banca, o carrinho e o guincho colados na banca, na prateleira ou na
 * furadeira. Sem o bloco colado: medido, com ele o carrinho tomava a casa do guincho (o guincho de 495 para 261 de 1.200).
 */
export function naGaragem(a: Oficina, l: PedidoDoLote, banca: Posta, prateleira: Posta | null, frente: number): void {
  const furadeira = l.cabe() ? juntoDe(a, l.id(FURADEIRA, 'furadeira'), FURADEIRA, [banca], frente, false) : null
  const carrinho = l.cabe() ? juntoDe(a, l.id(CARRINHO, 'carrinho'), CARRINHO, [banca, prateleira, furadeira], FRENTE_DO_MIUDO, false) : null
  if (l.cabe()) juntoDe(a, l.id(GUINCHO, 'guincho'), GUINCHO, [banca, prateleira, furadeira, carrinho], FRENTE_DO_MIUDO, false)
}

/**
 * L-8, L-10 e L-11: antes do `completar`, 1 de cada, de costas numa parede, perto do que já está posto (a `nota` dele): o
 * escaninho de barras na A e na C; a estante e a pilha de pneus (num canto, senão na parede) na D.
 */
export function antesDoCompletar(a: Oficina, l: PedidoDoLote, garagem: boolean, nota: (lado: Lado, ao: number) => number): void {
  if (!garagem) {
    if (l.cabe()) encostar(a, l.id(ESCANINHO, 'escaninho'), ESCANINHO, { frente: FRENTE_DE_ABRIR, nota })
    return
  }
  if (l.cabe()) encostar(a, l.id(ESTANTE_DE_PNEUS, 'pneus'), ESTANTE_DE_PNEUS, { frente: FRENTE_DE_ABRIR, nota })
  if (l.cabe() && encostar(a, l.id(PILHA_DE_PNEUS, 'pneus'), PILHA_DE_PNEUS, { frente: FRENTE_DO_MIUDO, canto: true, nota }) === null)
    encostar(a, l.id(PILHA_DE_PNEUS, 'pneus'), PILHA_DE_PNEUS, { frente: FRENTE_DO_MIUDO, nota })
}
