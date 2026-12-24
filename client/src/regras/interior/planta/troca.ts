import type { PadraoDaZona } from '../../../types/mapa/epoca'
import { violacoesDeAcesso, type LigacaoDaPlanta } from './acesso'
import { vizinhanca } from './corredor'
import type { OpcoesResolvidas } from './limitesDaPlanta'
import type { ComodoDoPrograma } from './programa'
import { casasDaAresta, type ComodoPosto, type Rascunho } from './rascunho'
import { cabeNoRet } from './treemap'

/*
 * A TROCA PARA O ACESSO (P3a.1): o treemap acerta os retângulos e a área, mas não sabe quem dá porta para quem. Depois
 * dele, os cômodos trocam de retângulo dois a dois (os retângulos ficam; só o uso muda de lugar) enquanto a troca baixa
 * as violações da hierarquia de acesso (`acesso.ts`): a despensa vai para o retângulo colado à cozinha, o escritório
 * para o colado à sala. A troca só vale se cada cômodo cabe no retângulo novo (mínimo, teto, proporção, lado). A sala,
 * o hall e o corredor não trocam (a entrada e a circulação são da estratégia). Sem violação no fim, o rascunho sai
 * trocado; com violação, `null`, e a estratégia passa ao próximo molde.
 */

/** Rodadas da subida, no máximo (cada uma aplica a melhor troca). */
const RODADAS = 24
/** Trocas de lado (sem baixar nem subir as violações) aceitas, para sair do platô; a mesma troca não volta. */
const TROCAS_DE_LADO = 8

const fixo = (c: ComodoDoPrograma): boolean => c.uso === 'salaDeEstar' || c.uso === 'hall' || c.uso === 'corredor'

/** As ligações possíveis: as passagens e todo par com um trecho de parede comum que comporta porta longe do canto. */
function ligacoesPossiveis(r: Rascunho, trecho: number): LigacaoDaPlanta[] {
  const saida: LigacaoDaPlanta[] = []
  for (const ts of vizinhanca(r).values()) if (ts.some((t) => t.arestas.length >= trecho)) saida.push({ a: ts[0].a, b: ts[0].b, passagem: false })
  for (const p of r.passagens) {
    const [i, j] = casasDaAresta(r.W, p)
    saida.push({ a: r.dono[i], b: r.dono[j], passagem: true })
  }
  return saida
}

function cabe(c: ComodoDoPrograma, p: ComodoPosto, o: OpcoesResolvidas): boolean {
  if (p.partes.length !== 1) return false
  const q = p.partes[0]
  return cabeNoRet({ alvo: 0, curto: c.minimo[0], longo: c.minimo[1], teto: c.teto, proporcao: o.proporcaoMaxima, ladoMaximo: o.vazioMaximo }, q.w, q.h)
}

/** O rascunho com os cômodos trocados até a hierarquia de acesso fechar; sem saída, `null`. */
export function trocarParaOAcesso(r: Rascunho, o: OpcoesResolvidas, padrao: PadraoDaZona, trecho: number): Rascunho | null {
  if (!o.hierarquiaDeAcesso.ligado) return r
  const ligacoes = ligacoesPossiveis(r, trecho)
  const entrada = r.dono[r.ex]
  const usos = r.comodos.map((p) => p.comodo)
  const violacoes = (): number => violacoesDeAcesso(usos, ligacoes, entrada, padrao, o.hierarquiaDeAcesso).length
  let atual = violacoes()
  if (atual === 0) return comODepositoNaLoja(r, o, ligacoes, usos, violacoes)
  const trocaveis = r.comodos.map((_, k) => k).filter((k) => !fixo(usos[k]) && r.comodos[k].partes.length === 1)
  let deLado = 0
  const feitas = new Set<number>()
  for (let rodada = 0; rodada < RODADAS && atual > 0; rodada += 1) {
    let melhor: { i: number; j: number; v: number } | null = null
    for (let a = 0; a < trocaveis.length; a += 1) {
      for (let b = a + 1; b < trocaveis.length; b += 1) {
        const i = trocaveis[a]
        const j = trocaveis[b]
        if (usos[i] === usos[j] || !cabe(usos[i], r.comodos[j], o) || !cabe(usos[j], r.comodos[i], o)) continue
        ;[usos[i], usos[j]] = [usos[j], usos[i]]
        const v = violacoes()
        ;[usos[i], usos[j]] = [usos[j], usos[i]]
        const nova = !feitas.has(i * 1024 + j)
        if (v <= atual && (v < atual || (deLado < TROCAS_DE_LADO && nova)) && (melhor === null || v < melhor.v)) melhor = { i, j, v }
      }
    }
    if (melhor === null) break
    if (melhor.v === atual) deLado += 1
    feitas.add(melhor.i * 1024 + melhor.j)
    ;[usos[melhor.i], usos[melhor.j]] = [usos[melhor.j], usos[melhor.i]]
    atual = melhor.v
  }
  if (atual > 0) return null
  return comODepositoNaLoja(r, o, ligacoes, usos, violacoes)
}

/**
 * O rascunho com os usos trocados, e o depósito no retângulo colado à loja quando há um que serve aos dois e a hierarquia
 * segue fechada (24/12/2026): a mercadoria atravessava a casa. Sem troca que sirva, o depósito fica onde estava.
 */
function comODepositoNaLoja(r: Rascunho, o: OpcoesResolvidas, ligacoes: readonly LigacaoDaPlanta[], usos: ComodoDoPrograma[], violacoes: () => number): Rascunho {
  const loja = usos.findIndex((u) => u.uso === 'loja')
  const i = usos.findIndex((u) => u.uso === 'deposito')
  const naLoja = (k: number): boolean => ligacoes.some((l) => (l.a === loja && l.b === k) || (l.b === loja && l.a === k))
  if (loja >= 0 && i >= 0 && r.comodos[i].partes.length === 1 && !naLoja(i)) {
    for (let j = 0; j < usos.length; j += 1) {
      if (j === i || j === loja || fixo(usos[j]) || !naLoja(j) || !cabe(usos[i], r.comodos[j], o) || !cabe(usos[j], r.comodos[i], o)) continue
      ;[usos[i], usos[j]] = [usos[j], usos[i]]
      if (violacoes() === 0) break
      ;[usos[i], usos[j]] = [usos[j], usos[i]]
    }
  }
  return usos.every((u, k) => u === r.comodos[k].comodo) ? r : { ...r, comodos: r.comodos.map((p, k) => (p.comodo === usos[k] ? p : { comodo: usos[k], partes: p.partes })) }
}
