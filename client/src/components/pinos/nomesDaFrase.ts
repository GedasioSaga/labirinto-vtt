/** OS NOMES QUE A FRASE DO PINO DIZ e que moram fora do mapa: os da automação, mais as coisas do Acervo e os sons da biblioteca do mestre. */
import { useEffect, useMemo } from 'react'
import type { NomesDaFrase } from '../../regras/pinos/frases'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useBibliotecaDeSonsStore } from '../../stores/bibliotecaDeSonsStore'
import { useNomesDeFora } from '../aoAcionar/nomesDeFora'
import { gruposDaBiblioteca, nomeNaLista } from '../livro/BrilhoESomDoObjetoFicha'

type NomesDoPino = NomesDaFrase & Required<Pick<NomesDaFrase, 'itens' | 'sons'>>

export function useNomesDaFrase(): NomesDoPino {
  const fora = useNomesDeFora()
  const acervo = useAcervoDeItensStore((s) => s.itens)
  const biblioteca = useBibliotecaDeSonsStore((s) => s.biblioteca)
  // As duas são lidas do disco uma vez só, pela primeira tela que precisa delas.
  useEffect(() => {
    void useBibliotecaDeSonsStore.getState().carregar()
  }, [])
  return useMemo(
    () => ({
      ...fora,
      itens: acervo.map(({ id, nome }) => ({ id, nome })),
      sons: gruposDaBiblioteca(biblioteca).flatMap(({ sons }) => sons.map((som) => ({ id: som.id, nome: nomeNaLista(som) }))),
    }),
    [fora, acervo, biblioteca],
  )
}
