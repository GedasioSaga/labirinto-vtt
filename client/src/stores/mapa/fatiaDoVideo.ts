/** Fatia da store do mapa: o VÍDEO de um objeto (`types/mapa/video.ts`) e o fundo que o jogador vê, com desfazer. */
import { comForcaDoFundo, comFundoDoJogador } from '../../lib/fundoDoJogador'
import { comVideo, type MudancaDoVideo } from '../../lib/videoDoObjeto'
import type { ContextoDaStore } from './contexto'

export interface AcoesDoVideo {
  /** Tocar, pausar, trocar e a opacidade (o arrasto dela é um passo só do Ctrl+Z). */
  mudarVideoDoObjeto: (id: string, mudanca: MudancaDoVideo) => void
  definirFundoDoJogador: (ligado: boolean) => void
  /** Em %. O arrasto da régua é um passo só do Ctrl+Z. */
  definirForcaDoFundo: (forca: number) => void
}

export function criarFatiaDoVideo({ passoSeMudou }: ContextoDaStore): AcoesDoVideo {
  return {
    mudarVideoDoObjeto: (id, mudanca) =>
      passoSeMudou(
        (m) => {
          const antes = m.props.find((p) => p.id === id)
          if (antes === undefined) return m
          const depois = comVideo(antes, mudanca)
          return depois === antes ? m : { ...m, props: m.props.map((p) => (p.id === id ? depois : p)) }
        },
        mudanca.opacidade === undefined ? undefined : `video-opacidade:${id}`,
      ),
    definirFundoDoJogador: (ligado) => passoSeMudou((m) => comFundoDoJogador(m, ligado)),
    definirForcaDoFundo: (forca) => passoSeMudou((m) => comForcaDoFundo(m, forca), 'fundo-do-jogador-forca'),
  }
}
