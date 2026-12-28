import type { Editor } from 'tldraw'
import { escolhaDeMovimento, guardar, lerGuardado, ouvirMovimento } from '../../lib/movimento'

/** A velocidade das animações do tldraw: 1 anima, 0 não, e `null` devolve a pergunta a ele, que lê o sistema sozinho. */
const VELOCIDADE = { sistema: null, ligadas: 1, reduzidas: 0 } as const
/** Guardada = a velocidade que está no tldraw foi posta por aqui, e não pelo mestre em Preferências do quadro. */
const CHAVE_DA_VELOCIDADE = 'labirinto.animacoes.quadro'

/**
 * O quadro obedece à opção "Animações" (`lib/movimento.ts`): o tldraw só conhece o sistema, e guarda a velocidade sozinho.
 * Voltar a seguir o sistema, mesmo com o quadro fechado, desfaz só a que foi posta por aqui: a que o mestre marcou em
 * Preferências do quadro continua valendo. Devolve o cancelar.
 */
export function quadroSegueAsAnimacoes(editor: Editor): () => void {
  const aplicar = (): void => {
    const escolha = escolhaDeMovimento()
    if (escolha === 'sistema' && lerGuardado(CHAVE_DA_VELOCIDADE) === null) return
    editor.user.updateUserPreferences({ animationSpeed: VELOCIDADE[escolha] })
    guardar(CHAVE_DA_VELOCIDADE, escolha === 'sistema' ? null : '1')
  }
  aplicar()
  return ouvirMovimento(aplicar)
}
