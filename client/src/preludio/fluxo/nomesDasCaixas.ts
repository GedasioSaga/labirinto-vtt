import { useMemo } from 'react'
import type { AlvoNaMesa } from '../../lib/preparo/sessoes'
import type { CaixaDoFluxo } from '../../lib/preparo/tipos'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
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
  /** Por que a ligação não vale agora; `null` = está boa. */
  readonly quebrada: string | null
  /** Vale de novo assim que o verbete voltar da Lixeira. */
  readonly naLixeira: boolean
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
          return [caixa.id, { nome: escrito || (link.t === 'ok' ? link.nome : ''), quebrada: link.t === 'quebrado' ? link.aviso : null, naLixeira: false }]
        }
        const ligados = (caixa.verbetes ?? []).map((id) => verbetes.get(id))
        const nomes = ligados.flatMap((verbete) => (verbete === undefined ? [] : [verbete.titulo || SEM_NOME]))
        const guardados = ligados.flatMap((verbete) => (verbete !== undefined && estaNaLixeira(verbete) ? [verbete.titulo || SEM_NOME] : []))
        const aviso = ligados.includes(undefined)
          ? { quebrada: 'O verbete ligado a esta caixa não existe mais.', naLixeira: false }
          : { quebrada: guardados.length === 0 ? null : `Na Lixeira: ${guardados.join(', ')}.`, naLixeira: guardados.length > 0 }
        return [caixa.id, { nome: escrito || nomes.join(', '), ...aviso }]
      }),
    )
  }, [caixas, mapas, pastas, pinos, fichas, naMemoria, editor, verbetes])
}
