import { lerRevelado, type DocumentoLido } from '../../lib/preparo/disco'
import { reveladoVazio } from '../../lib/preparo/revelado'
import type { Campanha, Revelado } from '../../lib/preparo/tipos'

/**
 * O REVELADO DE CADA CAMPANHA, como a loja o guarda (`preludio.ts`). A campanha que nasce com o Prelúdio aberto, nesta
 * janela ou na outra, entra aqui junto com o índice: sem o revelado dela na memória, "Mostrar" sairia calado, sem gravar
 * nada nem dizer por quê, até alguém fechar e abrir o Prelúdio.
 */

/** O revelado de uma campanha como abriu. */
export interface RevelacoesDaCampanha {
  /** `null` = o arquivo não abriu: nada é revelado e nada muda. */
  readonly revelado: Revelado | null
  /** Por que não dá para mudar (versão mais nova, arquivo danificado); `null` = dá. */
  readonly soLeitura: string | null
}

type Revelados = ReadonlyMap<string, RevelacoesDaCampanha>

export function revelacoesDe(lido: DocumentoLido<Revelado>): RevelacoesDaCampanha {
  switch (lido.estado) {
    case 'novo':
      return { revelado: reveladoVazio(), soLeitura: null }
    case 'ok':
      return { revelado: lido.valor, soLeitura: null }
    case 'somenteLeitura':
      return { revelado: lido.valor, soLeitura: lido.aviso }
    case 'falhou':
      return { revelado: null, soLeitura: lido.aviso }
  }
}

/** Lê do disco o revelado das campanhas que `revelados` ainda não tem. Devolve só o que leu. */
export async function lerOsQueFaltam(campanhas: readonly Campanha[], revelados: Revelados): Promise<Revelados> {
  const faltam = campanhas.filter(({ id }) => !revelados.has(id))
  return new Map(await Promise.all(faltam.map(async ({ id }): Promise<[string, RevelacoesDaCampanha]> => [id, revelacoesDe(await lerRevelado(id))])))
}

/** Os lidos agora entram ao lado dos que a memória já tem: o que foi revelado durante a leitura vale mais que o disco. */
export function comOsLidos(revelados: Revelados, lidos: Revelados): Revelados {
  return lidos.size === 0 ? revelados : new Map([...lidos, ...revelados])
}
