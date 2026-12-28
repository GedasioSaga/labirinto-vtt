/**
 * A lista dos golpes que esperam reação na cena e os saltos que param com eles (saiu de `batalha/golpe.ts`, Fase 3).
 * Funções puras: a reação, o golpe lançado, os sem resposta e o `reagir` da store leem daqui.
 */
import type { GolpeDaBatalha } from '../../../lib/batalha/combate'
import { golpePendente } from '../../../lib/batalha/golpe'
import { saltosParados, semOsSaltosParados } from '../../../lib/batalha/salto'
import { linhaAtualizada } from '../cena'
import type { BatalhaDaCena } from '../tipos'

/** A lista com o golpe trocado (ou tirado, se não espera mais ninguém). */
export function comGolpe(golpes: readonly GolpeDaBatalha[] | undefined, golpe: GolpeDaBatalha): GolpeDaBatalha[] {
  // L8 (SAL): o salto com "para se errar" sai junto quando este golpe errou o alvo de onde ele salta (e os que saltariam dele).
  const outros = semOsSaltosParados((golpes ?? []).filter((candidato) => candidato.id !== golpe.id), golpe)
  return golpePendente(golpe) ? [...outros, golpe] : [...outros]
}

/** L8c (b): os saltos que `resolvido` para, como esperavam, para a reversão da reação (o Desfazer dela os devolve). */
export function comOsSaltosQueParam(pendentes: readonly GolpeDaBatalha[] | undefined, resolvido: GolpeDaBatalha): { saltosParados?: GolpeDaBatalha[] } {
  const parados = saltosParados(pendentes ?? [], resolvido)
  return parados.length === 0 ? {} : { saltosParados: parados }
}

/** L8 (SAL): a linha de cada salto que parou porque `resolvido` errou diz que ele não saiu (o resto do registro igual). */
export function comOsSaltosParados(registro: BatalhaDaCena['registro'], pendentes: readonly GolpeDaBatalha[] | undefined, resolvido: GolpeDaBatalha, nomeDoToken: (tokenId: string) => string): BatalhaDaCena['registro'] {
  return saltosParados(pendentes ?? [], resolvido).reduce((linhas, parado) => linhaAtualizada(linhas, parado.linhaId, { texto: `${parado.nome}: não saiu (${nomeDoToken(parado.salto?.alvo ?? '')} não foi acertado)` }, []), registro)
}
