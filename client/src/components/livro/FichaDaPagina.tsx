import { useEffect, type ReactNode } from 'react'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useAbertaGuardada } from '../CollapsibleSection'
import { Ficha } from '../grimorio/Ficha'
import { IconeDoLivro, type NomeDoIcone } from './icones'
import './paginas.css'

export interface FichaDaPaginaProps {
  /** Vira a chave `lb-section:<id>` e o `data-secao`: as mesmas da seção recolhível de antes. */
  id: string
  titulo: string
  icone: NomeDoIcone
  /** Aberta enquanto o mestre nunca abriu nem fechou esta ficha. */
  padrao: boolean
  /** O que há dentro, à vista com a ficha fechada ("3 pinos"). Fica fora do nome do cabeçalho. */
  resumo?: string
  /** Fechada, o miolo nem existe: lista longa (pinos, locais) fechada não custa nada a cada render do App. */
  lazy?: boolean
  children: ReactNode
}

/**
 * Ficha recolhível das páginas Cena e Aventura do livro do mestre (fatia 18):
 * o cartão do Grimório com a medalha e o resumo, no lugar da
 * `CollapsibleSection`, lembrando aberta/fechada na mesma chave de antes.
 */
export function FichaDaPagina({ id, titulo, icone, padrao, resumo, lazy = false, children }: FichaDaPaginaProps) {
  const [aberta, setAberta] = useAbertaGuardada(id, padrao)
  const pedida = useLivroDoMestreStore((s) => s.fichaPedida === id)
  useEffect(() => {
    if (!pedida) return
    // Primeiro abre; com o miolo já na página, vem à vista: antes dele não haveria para onde rolar.
    if (!aberta) return setAberta(true)
    const ficha = document.querySelector(`[data-secao="${id}"]`)
    const folha = ficha?.closest('.lb-scroll')
    // Só a folha rola: o `scrollIntoView` levava junto a coluna inteira, e o topo do livro sumia.
    if (ficha && folha) folha.scrollTop += ficha.getBoundingClientRect().top - folha.getBoundingClientRect().top
    useLivroDoMestreStore.getState().fichaAtendida()
  })
  return (
    <Ficha titulo={titulo} icone={<IconeDoLivro nome={icone} />} resumo={resumo} resumoForaDoNome secao={id} aberta={aberta} onAlternar={setAberta}>
      {lazy && !aberta ? null : children}
    </Ficha>
  )
}
