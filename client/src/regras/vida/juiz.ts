/**
 * O JUIZ DA PARTIDA DE UMA FICHA (R4.2 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §5 e §9; o `Robo.juiz`
 * do protótipo). Um juiz só para a mesa (`stores/vidaStore.ts`) e para a prova (`lib/vida/perseguicoes.test.ts`): senão a
 * prova mede uma regra e a mesa joga outra (risco 3 de `ROTINA-ARQUITETURA.md`).
 *
 * Alcançar não decide nada: só espera o mestre. "Pega" só com prisão ou batalha. "Deixar escapar", "Conversar" ou a
 * ficha sair de perto antes: a partida segue (conta uma escapada). Puro: entra o que os guardas fazem com a ficha
 * (`vistaDoJuiz` de `lib/vida/guarda.ts`), sai o juiz de novo.
 */

/** O que o juiz lê da mesa num instante. */
export interface VistaDoJuiz {
  /** O guarda que a alcançou e espera o mestre; `null` = ninguém. */
  alcancadaPor: string | null
  /** O guarda que a prendeu. */
  presaPor: string | null
  /** O guarda que foi à luta com ela ("Abrir batalha"). */
  emLutaCom: string | null
}

export type ComoFoiPega = 'presa' | 'luta'

export interface JuizDaFicha {
  readonly ficha: string
  /** `pega` só depois da decisão do mestre; `null` = a partida segue. */
  readonly fim: 'pega' | null
  readonly como: ComoFoiPega | null
  /** Quem a pegou. */
  readonly por: string | null
  /** O alcance que espera o mestre: quem e desde quando (ms). */
  readonly alcance: { readonly guarda: string; readonly em: number } | null
  /** Quantos alcances acabaram sem "pega" (deixada escapar, conversa, saiu de perto). */
  readonly escapou: number
  readonly alcances: number
}

export function novoJuiz(ficha: string): JuizDaFicha {
  return { ficha, fim: null, como: null, por: null, alcance: null, escapou: 0, alcances: 0 }
}

/** Depois de cada tique e de cada clique do mestre: o juiz lê a mesa. O mesmo juiz, a mesma vista: o mesmo objeto. */
export function juizDepois(q: JuizDaFicha, v: VistaDoJuiz, agora: number): JuizDaFicha {
  if (q.fim !== null) return q
  if (v.presaPor !== null) return { ...q, fim: 'pega', como: 'presa', por: v.presaPor, alcance: null }
  if (v.emLutaCom !== null) return { ...q, fim: 'pega', como: 'luta', por: v.emLutaCom, alcance: null }
  if (q.alcance === null) return v.alcancadaPor === null ? q : { ...q, alcance: { guarda: v.alcancadaPor, em: agora }, alcances: q.alcances + 1 }
  if (v.alcancadaPor !== null) return q
  return { ...q, alcance: null, escapou: q.escapou + 1 }
}

/** A ficha foi pega (presa ou na luta): só agora a jogadora pode saber. */
export function foiPega(q: JuizDaFicha | undefined): boolean {
  return q?.fim === 'pega'
}

/** Um alcance espera a resposta do mestre. */
export function esperaOMestre(q: JuizDaFicha | undefined): boolean {
  return q !== undefined && q.fim === null && q.alcance !== null
}
