import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import { TituloDaPagina } from '../livro/FolhaDoLivro'
import { CartaoDoLugar } from './CartaoDoLugar'
import { CartaoDoReino } from './CartaoDoReino'

/** A página Ficha de um mapa do mundo: a cidade ou o reino que ele escolheu no mapa. */
export function CartaoDoMundo({ aoAbrirLugar, aoLevarGrupo }: { aoAbrirLugar: (id: string) => void; aoLevarGrupo?: (id: string) => void }) {
  const mundo = useTelaDoMundo((s) => s.mundo), escolhido = useTelaDoMundo((s) => s.escolhido)
  const lugar = escolhido?.lugar === undefined ? undefined : mundo?.lugares.find((l) => l.id === escolhido.lugar)
  const reino = escolhido?.reino === undefined ? undefined : mundo?.reinos.lista.find((r) => r.id === escolhido.reino)
  if (mundo && lugar) return <CartaoDoLugar key={lugar.id} mundo={mundo} lugar={lugar} aoAbrir={() => aoAbrirLugar(lugar.id)} aoLevar={aoLevarGrupo && (() => aoLevarGrupo(lugar.id))} />
  if (mundo && reino) return <CartaoDoReino key={reino.id} mundo={mundo} reino={reino} />
  return <TituloDaPagina titulo="Nada escolhido" sub="Clique numa cidade ou no nome de um reino para abrir." />
}
