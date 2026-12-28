import { useEffect } from 'react'
import { useValue, type Editor } from 'tldraw'
import { imagemDoRegistro } from '../../lib/preparo/imagemDoQuadro'
import { ehRegistro } from '../../lib/preparo/molde'
import { usePreludio } from '../estado/preludio'
import { cartaoEscolhido } from './atalhosDoQuadro'
import { NADA_ESCOLHIDO, useEscolhaNoQuadro, type EscolhaNoQuadro } from './quadroAtivo'

function imagemEscolhida(editor: Editor): Extract<EscolhaNoQuadro, { t: 'imagem' }> | null {
  const forma = editor.getOnlySelectedShape()
  if (forma?.type !== 'image') return null
  const { id, type, props } = forma
  const asset: unknown = props.assetId === null ? undefined : editor.getAsset(props.assetId)
  return { t: 'imagem', formaId: id, imagem: imagemDoRegistro({ id, type, props }, ehRegistro(asset) ? asset : undefined) }
}

/** O que muda a oferta de mostrar. A proporção vai arredondada: esticar a imagem não pode redesenhar o painel a cada quadro. */
function chaveDaImagem(editor: Editor): string | null {
  const escolha = imagemEscolhida(editor)
  return escolha === null ? null : JSON.stringify([escolha.formaId, escolha.imagem.midia, escolha.imagem.recorte ?? null, escolha.imagem.proporcao.toFixed(2)])
}

/** Conta para fora do quadro o que está escolhido nele, sem redesenhar o editor a cada clique. */
export function ContarAEscolha({ editor }: { editor: Editor }) {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const verbeteId = useValue('cartão escolhido', () => cartaoEscolhido(editor)?.verbete?.id ?? null, [editor, verbetes])
  const chave = useValue('imagem escolhida', () => chaveDaImagem(editor), [editor])
  useEffect(() => {
    const imagem = chave === null ? null : imagemEscolhida(editor)
    useEscolhaNoQuadro.setState({ escolha: verbeteId !== null ? { t: 'cartao', verbeteId } : (imagem ?? NADA_ESCOLHIDO) })
    return () => useEscolhaNoQuadro.setState({ escolha: NADA_ESCOLHIDO })
  }, [editor, verbeteId, chave])
  return null
}
