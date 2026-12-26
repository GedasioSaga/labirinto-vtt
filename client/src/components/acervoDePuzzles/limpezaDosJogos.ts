import { olharTextosDoPrograma } from '../../lib/textosDoPrograma'
import type { CartaoDoPuzzle } from '../../puzzles/acervo/agrupar'
import { jogosSemUso, pecasCitadas } from '../../puzzles/acervo/limpar'
import type { FichaComMochila } from '../../puzzles/acervo/ondeEsta'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useMeusPuzzlesStore } from '../../stores/meusPuzzlesStore'
import { useToastStore } from '../../stores/toastStore'
import { contar } from './frases'

/** O mesmo prazo do caderno de alquimia: apagar várias peças merece mais que os 4 s de um aviso comum. */
const PRAZO_DO_DESFAZER_MS = 15_000

const idsDas = (jogos: readonly CartaoDoPuzzle[]): string[] => jogos.flatMap(({ pecas }) => pecas.map(({ itemId }) => itemId))

/** O que está na tela e ainda pode não ter ido para o disco: o mapa aberto, as cenas, as fichas, Meus puzzles e os outros itens (uma receita que pede a peça). */
function* textosDaTela(fichas: readonly FichaComMochila[]): Generator<string> {
  const { adventure, cache } = useAdventureStore.getState()
  const outrosItens = useAcervoDeItensStore.getState().itens.map(({ id: _id, ...item }) => item)
  for (const parte of [useMapStore.getState().map, adventure, fichas, useMeusPuzzlesStore.getState().modelos, outrosItens, ...Object.values(cache)]) yield JSON.stringify(parte) ?? ''
}

/** Os jogos da figura que podem sair, depois de olhar tudo o que o programa guarda. Um arquivo que não abre lança: ninguém apaga às cegas. */
export async function jogosQuePodemSair(cartao: CartaoDoPuzzle, fichas: readonly FichaComMochila[]): Promise<CartaoDoPuzzle[]> {
  const ids = idsDas(jogosSemUso(cartao, new Set()))
  const citadas = new Set<string>()
  const olhar = (texto: string) => {
    for (const id of pecasCitadas(ids, [texto])) citadas.add(id)
  }
  for (const texto of textosDaTela(fichas)) {
    olhar(texto)
    // Uma cena grande por vez: escrever todas de uma vez prenderia a tela.
    await new Promise((segue) => window.setTimeout(segue, 0))
  }
  await olharTextosDoPrograma(useAdventureStore.getState().dir, olhar)
  return jogosSemUso(cartao, citadas)
}

/** O aviso de que algo saiu do acervo, com o Desfazer. */
export function avisarSaida(texto: string, desfazer: () => Promise<void>, onErro: (mensagem: string) => void): void {
  const devolver = () => void desfazer().catch((erro: unknown) => onErro(erro instanceof Error ? erro.message : String(erro)))
  useToastStore.getState().push('info', texto, PRAZO_DO_DESFAZER_MS, { actions: [{ label: 'Desfazer', run: devolver }] })
}

/** Apaga os jogos confirmados, com Desfazer. O que entrou em uso enquanto a pergunta esperava fica. */
export async function apagarJogos(cartao: CartaoDoPuzzle, confirmados: readonly CartaoDoPuzzle[], fichas: readonly FichaComMochila[], onErro: (mensagem: string) => void): Promise<void> {
  const querem = new Set(confirmados.map(({ id }) => id))
  const saem = jogosSemUso(cartao, pecasCitadas(idsDas(confirmados), textosDaTela(fichas))).filter(({ id }) => querem.has(id))
  if (saem.length === 0) return
  const ids = new Set(idsDas(saem))
  const desfazer = await useAcervoDeItensStore.getState().apagarItens(ids)
  avisarSaida(`${contar(saem.length, 'jogo saiu', 'jogos saíram')} do acervo (${contar(ids.size, 'peça', 'peças')}).`, desfazer, onErro)
}
