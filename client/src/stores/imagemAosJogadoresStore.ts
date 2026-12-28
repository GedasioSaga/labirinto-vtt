import { create } from 'zustand'
import type { ImagemReduzida } from '../lib/imagem/oficinaDaImagemDoChat'
import type { RecusaDaImagem } from '../regras/imagemDoChat'

/**
 * MOSTRAR UMA IMAGEM DO PRELÚDIO AOS JOGADORES (28/12/2026), no pacote principal e pequeno de propósito: quem está na mesa,
 * e a porta por onde a imagem sai. Quem escreve é `doApp/useImagemAosJogadoresNoApp.ts`, com a ponte da sala na mão; quem lê
 * é o Prelúdio (`preludio/mesa/mostrarImagem.ts`), que não importa a rede. Só desta sessão: não vai ao arquivo.
 */

export interface JogadorNaMesa {
  readonly id: string
  readonly nome: string
  /** Conectado, com ficha e sem "Volto já": a imagem abre na tela dele na hora. Fora disso, ele a vê no chat quando voltar. */
  readonly agora: boolean
}

export type ParaQuemVaiAImagem = 'todos' | { readonly so: string }

interface EstadoDaImagemAosJogadores {
  jogadores: readonly JogadorNaMesa[]
  /** Guarda no chat e abre na tela de quem está na mesa. `null` = saiu. Nula fora do editor. */
  mandar: ((imagem: ImagemReduzida, para: ParaQuemVaiAImagem) => Promise<RecusaDaImagem | null>) | null
}

export const useImagemAosJogadores = create<EstadoDaImagemAosJogadores>()(() => ({ jogadores: [], mandar: null }))

/** A sala conta de novo a cada passo de uma ficha: a lista só troca quando muda quem está, ou se está agora. */
export function guardarJogadoresNaMesa(jogadores: readonly JogadorNaMesa[]): void {
  const antes = useImagemAosJogadores.getState().jogadores
  const igual = antes.length === jogadores.length && antes.every((um, i) => um.id === jogadores[i].id && um.nome === jogadores[i].nome && um.agora === jogadores[i].agora)
  if (!igual) useImagemAosJogadores.setState({ jogadores })
}
