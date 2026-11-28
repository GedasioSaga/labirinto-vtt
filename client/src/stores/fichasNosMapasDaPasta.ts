import { isTauri } from '@tauri-apps/api/core'
import { motivoDaFalhaDeDisco } from '../lib/foraDoApp'
import { lerIndiceDasPastas } from '../lib/pastasDeMapas'
import { discoDoApp, lerCenasDoMapa, PASTA_DOS_MAPAS, type CenasLidas } from '../net/nuvem/migracaoDaMochila'
import { trabalhoDoMapaAberto } from '../net/nuvem/mochilaPendenteNoApp'
import { useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'

/**
 * QUAIS FICHAS TÊM TOKEN NOS MAPAS DA PASTA (pedido de 28/11/2026: "Apagar
 * cópias que não estão em nenhum mapa", no bestiário do livro). Lê TODAS as
 * cenas de todos os mapas que o índice põe na pasta, pelo mesmo leitor da
 * mochila (`lerCenasDoMapa`): o mapa aberto entra pelo trabalho dele agora,
 * inclusive o não salvo, e não pelo disco. Mapa "Configurar só neste mapa"
 * conta também: na dúvida, a ficha fica.
 *
 * Quando não dá para saber de todos (fora do app, índice danificado, cena que
 * não abre), a resposta é `falhou`: quem chama não apaga nada.
 */

export type UsoNosMapas = { tipo: 'lido'; usadas: ReadonlySet<string>; mapas: number } | { tipo: 'falhou'; motivo: string }

/** Os `characterId` dos tokens das cenas lidas, mais os do mapa aberto no editor. */
function idsDosTokens(lidas: CenasLidas): Set<string> {
  const usadas = new Set<string>()
  for (const { bonecos } of lidas.cenas) for (const { characterId } of bonecos) if (characterId !== null) usadas.add(characterId)
  // O editor aberto conta sempre, seja de que pasta for: um token posto agora ainda não está em disco nenhum.
  for (const { characterId } of useMapStore.getState().map.tokens) if (characterId !== null) usadas.add(characterId)
  return usadas
}

/** Nunca lança: a falha vira `{ tipo: 'falhou' }` com a frase pronta. */
export async function fichasNosMapasDaPasta(pastaId: string): Promise<UsoNosMapas> {
  if (!isTauri()) return { tipo: 'falhou', motivo: 'só o app no computador lê os mapas da pasta' }
  try {
    const { indice, aviso } = await lerIndiceDasPastas()
    // Índice que voltou da cópia anterior (ou não abriu) pode não ter todos os mapas: não dá para garantir "nenhum".
    if (aviso !== null) return { tipo: 'falhou', motivo: aviso.replace(/[.\s]+$/, '') }
    const chaves = indice.mapas.filter((lugar) => lugar.pastaId === pastaId).map((lugar) => lugar.chave)
    const aberto = useAdventureStore.getState().pasta
    const trabalho = aberto !== null && aberto.pastaId === pastaId ? await trabalhoDoMapaAberto(aberto.chave) : null
    const pastaDosMapas = await discoDoApp.juntar(await discoDoApp.pastaDoApp(), PASTA_DOS_MAPAS)
    const lidas: CenasLidas = { cenas: [], naoAbriram: [] }
    for (const chave of chaves) {
      await lerCenasDoMapa(discoDoApp, await discoDoApp.juntar(pastaDosMapas, chave), trabalho?.chave === chave ? trabalho.copia : null, lidas)
    }
    const [primeira] = lidas.naoAbriram
    if (primeira !== undefined) {
      const outras = lidas.naoAbriram.length - 1
      return { tipo: 'falhou', motivo: `não abriu a cena ${primeira}${outras > 0 ? ` e mais ${outras}` : ''}` }
    }
    return { tipo: 'lido', usadas: idsDosTokens(lidas), mapas: chaves.length }
  } catch (erro) {
    return { tipo: 'falhou', motivo: motivoDaFalhaDeDisco(erro) }
  }
}
