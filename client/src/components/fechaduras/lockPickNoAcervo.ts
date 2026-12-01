import { ACERVO_DE_ITENS_NAO_LIDO } from '../../lib/acervoDeItens'
import { lockPickNoAcervo, lockPickProntoNoAcervo } from '../../lib/fechaduras/lockPick'
import { ARTE_DO_LOCK_PICK } from '../../puzzles/arte/ferramentas'
import { guardarArteNaMidia } from '../../puzzles/arte/rasterizar'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'

/**
 * O LOCK PICK NO ACERVO, SOZINHO (pedido de 01/12/2026): o desenho vira PNG
 * pelo rasterizador das peças de puzzle, vai à mídia da mesa e o item entra
 * (ou ganha a imagem) pela regra pura `lockPickNoAcervo`. Duas portas de Lock
 * pick abertas juntas (ou o efeito que roda duas vezes) fazem UMA gravação só.
 */
let emAndamento: Promise<void> | null = null

export function garantirLockPickNoAcervo(): Promise<void> {
  if (emAndamento !== null) return emAndamento
  const gravacao = (async () => {
    const loja = useAcervoDeItensStore.getState()
    if (!loja.podeGravar) throw new Error(loja.aviso ?? ACERVO_DE_ITENS_NAO_LIDO)
    if (lockPickProntoNoAcervo(loja.itens)) return
    const imagem = await guardarArteNaMidia(ARTE_DO_LOCK_PICK)
    // O Acervo de depois do desenho: o mestre pode ter mexido nele enquanto o PNG saía.
    const agora = useAcervoDeItensStore.getState()
    const gravar = lockPickNoAcervo(agora.itens, agora.pastas, imagem)
    if (gravar !== null) await agora.salvarItem(gravar.item, gravar.pastas)
  })()
  emAndamento = gravacao.finally(() => {
    emAndamento = null
  })
  return emAndamento
}
