import { useEffect } from 'react'
import { useValue, type Editor } from 'tldraw'
import { usePreludio } from '../estado/preludio'
import { cartaoEscolhido } from './atalhosDoQuadro'
import { NADA_ESCOLHIDO, useEscolhaNoQuadro } from './quadroAtivo'

/** Conta para fora do quadro o que está escolhido nele, sem redesenhar o editor a cada clique. */
export function ContarAEscolha({ editor }: { editor: Editor }) {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const verbeteId = useValue('cartão escolhido', () => cartaoEscolhido(editor)?.verbete?.id ?? null, [editor, verbetes])
  const imagem = useValue('imagem escolhida', () => editor.getOnlySelectedShape()?.type === 'image', [editor])
  useEffect(() => {
    useEscolhaNoQuadro.setState({ escolha: verbeteId !== null ? { t: 'cartao', verbeteId } : imagem ? { t: 'imagem' } : NADA_ESCOLHIDO })
    return () => useEscolhaNoQuadro.setState({ escolha: NADA_ESCOLHIDO })
  }, [verbeteId, imagem])
  return null
}
