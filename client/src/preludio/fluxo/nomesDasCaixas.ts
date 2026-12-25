import { useMemo } from 'react'
import type { AlvoNaMesa } from '../../lib/preparo/sessoes'
import type { CaixaDoFluxo } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { estadoDoLink, pedirLeitura, useCatalogoDaMesa, useMapaNaMemoria } from '../mesa/catalogo'
import { useMapaNaTela } from '../mesa/mapaNaTela'

/**
 * COMO CADA CAIXA SE CHAMA. O que o mestre escreveu nela, ou o nome do que está
 * ligado (o mapa, o verbete), sempre o de agora: renomear lá muda aqui.
 */

export interface NomeDaCaixa {
  /** Vazio = nada escrito e nada ligado. */
  readonly nome: string
  /** Por que a ligação não abre mais; `null` = está boa. */
  readonly quebrada: string | null
}

export type NomesDasCaixas = ReadonlyMap<string, NomeDaCaixa>

export const SEM_NOME = 'Sem nome'

export function useNomesDasCaixas(caixas: readonly CaixaDoFluxo[]): NomesDasCaixas {
  const mapas = useCatalogoDaMesa((estado) => estado.mapas)
  const pastas = useCatalogoDaMesa((estado) => estado.pastas)
  const pinos = useCatalogoDaMesa((estado) => estado.pinos)
  const fichas = useCatalogoDaMesa((estado) => estado.fichas)
  const naMemoria = useMapaNaMemoria()
  const editor = useMapaNaTela((tela) => tela.editor)
  const verbetes = usePreludio((estado) => estado.verbetes)
  return useMemo(() => {
    const catalogo = { mapas, pastas, pinos, fichas }
    return new Map(
      caixas.map((caixa): [string, NomeDaCaixa] => {
        const escrito = caixa.texto.trim()
        if (caixa.cena !== undefined) {
          const alvo: AlvoNaMesa = { tipo: 'cena', ...caixa.cena }
          const link = estadoDoLink(alvo, catalogo, editor ? naMemoria : null)
          if (link.t === 'lendo') pedirLeitura(alvo)
          return [caixa.id, { nome: escrito || (link.t === 'ok' ? link.nome : ''), quebrada: link.t === 'quebrado' ? link.aviso : null }]
        }
        const ligados = (caixa.verbetes ?? []).map((id) => verbetes.get(id))
        const nomes = ligados.flatMap((verbete) => (verbete === undefined ? [] : [verbete.titulo || SEM_NOME]))
        return [caixa.id, { nome: escrito || nomes.join(', '), quebrada: ligados.includes(undefined) ? 'O verbete ligado a esta caixa não existe mais.' : null }]
      }),
    )
  }, [caixas, mapas, pastas, pinos, fichas, naMemoria, editor, verbetes])
}
