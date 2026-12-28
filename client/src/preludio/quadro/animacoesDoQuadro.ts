import type { Editor } from 'tldraw'
import { escolhaDeMovimento, ouvirMovimento } from '../../lib/movimento'

/** A velocidade das animações do tldraw: 1 anima, 0 não, e `null` devolve a pergunta a ele, que lê o sistema sozinho. */
const VELOCIDADE = { sistema: null, ligadas: 1, reduzidas: 0 } as const

/**
 * O quadro obedece à opção "Animações" (`lib/movimento.ts`): o tldraw só conhece o sistema. Seguindo o sistema, o que o mestre
 * marcou em Preferências do quadro continua valendo ao abrir. Devolve o cancelar.
 */
export function quadroSegueAsAnimacoes(editor: Editor): () => void {
  const aplicar = (): void => {
    editor.user.updateUserPreferences({ animationSpeed: VELOCIDADE[escolhaDeMovimento()] })
  }
  if (escolhaDeMovimento() !== 'sistema') aplicar()
  return ouvirMovimento(aplicar)
}
