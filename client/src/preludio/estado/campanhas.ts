import { comCampanhaNova, comCampanhaRenomeada, idDeCampanhaNova } from '../../lib/preparo/campanhaESistema'
import { mudarOIndice } from './preludio'

/**
 * CRIAR E RENOMEAR CAMPANHA (28/12/2026): antes, campanha só entrava importada do Grimório. Vai pelo caminho de toda
 * mudança do índice: relê o disco sob a trava, grava na hora e avisa a outra janela. Não há apagar: a campanha é o que
 * liga os verbetes ao que foi revelado, e sem ela o grupo perderia o que já leu.
 */

export type CampanhaCriada = { readonly ok: true; readonly id: string } | { readonly ok: false; readonly motivo: string }

export async function criarCampanha(nome: string): Promise<CampanhaCriada> {
  const id = idDeCampanhaNova()
  const motivo = await mudarOIndice('a campanha', (indice) => comCampanhaNova(indice, id, nome))
  return motivo === null ? { ok: true, id } : { ok: false, motivo }
}

/** Devolve o motivo quando não gravou. */
export function renomearCampanha(id: string, nome: string): Promise<string | null> {
  return mudarOIndice('a campanha', (indice) => comCampanhaRenomeada(indice, id, nome))
}
