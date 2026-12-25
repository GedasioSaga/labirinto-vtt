import type { Editor, TLImageShape } from 'tldraw'
import { useEscolhaNoQuadro } from './quadroAtivo'

/** Com uma imagem solta escolhida, o que o Espaço faz também está na barra. */
export function TransformarAImagem({ editor, aoPedir }: { editor: Editor; aoPedir: (editor: Editor, imagem: TLImageShape) => void }) {
  const temImagem = useEscolhaNoQuadro((estado) => estado.escolha.t === 'imagem')
  if (!temImagem) return null
  return (
    <button
      type="button"
      className="gr-bt gr-bt--p gr-bt--latao"
      title="Faz da imagem um personagem, um lugar, um item ou uma facção (Espaço)"
      onClick={() => {
        const escolhida = editor.getOnlySelectedShape()
        if (escolhida?.type === 'image') aoPedir(editor, escolhida)
      }}
    >
      Transformar em verbete
    </button>
  )
}
