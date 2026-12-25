import type { CarriedItem } from '../../types/map'
import { mochilaSemUmDaVaga, vagaDoItem } from '../fechaduras/lockPick'
import { quantidadeDe } from '../items'

/**
 * A MUNIÇÃO DO CANHÃO NA MOCHILA (25/12/2026): reconhecida pelo NOME, como o Lock pick. Puro: quem grava é o app, com a
 * mudança que a sessão manda (`net/sessao/canhaoNaSessao.ts`), e a bala sai só quando o tiro sai.
 */

/** Quantas há, somando as vagas com o mesmo nome. */
export function quantasBalas(mochila: readonly CarriedItem[], nome: string): number {
  const vaga = vagaDoItem(mochila, nome)
  return vaga === undefined ? 0 : quantidadeDe(vaga) + quantasBalas(mochila.filter((outra) => outra !== vaga), nome)
}

/** Um tiro: a mochila com uma a menos, e a vaga de onde ela saiu. `null` = não tem. */
export function gastarBala(mochila: readonly CarriedItem[], nome: string): { readonly mochila: CarriedItem[]; readonly vaga: CarriedItem } | null {
  const vaga = vagaDoItem(mochila, nome)
  return vaga === undefined ? null : { mochila: mochilaSemUmDaVaga(mochila, vaga), vaga }
}

/** "Desfazer o tiro": uma volta à mochila de AGORA, na mesma vaga; a vaga que tinha acabado volta com uma. */
export function devolverBala(mochila: readonly CarriedItem[], vaga: CarriedItem): CarriedItem[] {
  if (!mochila.some((v) => v.id === vaga.id)) return [...mochila, { ...vaga, quantidade: 1 }]
  return mochila.map((v) => (v.id === vaga.id ? { ...v, quantidade: quantidadeDe(v) + 1 } : v))
}
