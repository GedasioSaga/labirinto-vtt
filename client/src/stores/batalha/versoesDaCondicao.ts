import type { CondicaoPropria } from '../../types/map'

/**
 * B36: as versões que cada condição criada já teve desde que o app abriu, da mais nova à mais velha (sem a de agora). O selo
 * congela a regra ao nascer e não guarda de que versão ela veio; sem as versões, não dá para saber que número é dela e que
 * número o mestre digitou. Quem lê: o "Atualizar os que estão em campo" (`condicaoEditada.ts`) e a pilha que entra num selo de
 * antes (`comPilhasDaMesa`). Não vai a arquivo: na batalha de outro dia, o Atualizar troca a regra e deixa os números como estão.
 */
const versoes = new Map<string, readonly CondicaoPropria[]>()
/** Mais que isto de edições da mesma condição na mesma sessão: as mais velhas caem. */
const VERSOES_LEMBRADAS_MAX = 20

/** O mestre vai trocar (ou acabou de trocar) a condição `antes`: os selos que nasceram dela seguem reconhecidos. */
export function lembrarVersaoDeAntes(antes: CondicaoPropria): void {
  versoes.set(antes.id, [antes, ...versoesDeAntes(antes.id)].slice(0, VERSOES_LEMBRADAS_MAX))
}

export function versoesDeAntes(condicaoId: string): readonly CondicaoPropria[] {
  return versoes.get(condicaoId) ?? []
}
