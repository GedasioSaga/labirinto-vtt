import { useEffect } from 'react'
import { UnsavedChangesDialog } from '../../doApp/UnsavedChangesDialog'
import { EscolherMapa } from './EscolherMapa'
import { desistirDaPergunta, usePerguntaDaMesa } from './perguntas'

/** Onde as perguntas da mesa aparecem (`perguntas.ts`): um lugar só, na tela do Prelúdio, nas duas formas dela. */
export function PerguntasDaMesa() {
  const pergunta = usePerguntaDaMesa((estado) => estado.pergunta)
  // Sair do Prelúdio com a pergunta aberta é desistir dela: quem esperava a resposta não fica preso.
  useEffect(() => desistirDaPergunta, [])
  if (pergunta === null) return null
  if (pergunta.t === 'nao-salvo') {
    return (
      <UnsavedChangesDialog
        mapa={pergunta.mapa}
        onSaveAndContinue={() => pergunta.responder('salvar')}
        onDiscardAndContinue={() => pergunta.responder('descartar')}
        onCancel={() => pergunta.responder(null)}
      />
    )
  }
  return <EscolherMapa pedido={pergunta} aoEscolher={pergunta.responder} aoFechar={() => pergunta.responder(null)} />
}
