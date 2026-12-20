import { MOVEIS_DE_IMAGEM, type TipoDeImagem } from '../../lib/mobilia/moveisDeImagem'
import { avisarMoveisDesenhados, decodificar } from '../desenhado/moveis'
import type { ImagemDoPacote } from '../desenhado/movel'

/**
 * O CARREGADOR DOS MÓVEIS DE IMAGEM (20/12/2026, lote 1 da taverna): baixa e decodifica o PNG do tipo na primeira vez
 * que um móvel dele aparece, em qualquer estilo do mapa.
 *
 * - Os PNG vão dentro do app pelo Vite, como as folhas das paredes (`texturas/paredes/materiais.ts`): arquivo próprio em
 *   `assets/` com hash no nome; o jogador recebe pela mesma rota do servidor do app.
 * - Enquanto não chega, o móvel sai no desenho de linhas; quando chega, os ouvintes do raster são avisados pelo mesmo
 *   aviso das plantas do Desenhado (`avisarMoveisDesenhados`) e repintam.
 * - Decodificadas, as 6 da taverna somam cerca de 2 MB: ficam a sessão inteira, sem teto nem LRU (o raster dos móveis
 *   tem o teto dele para as imagens na escala da tela).
 * - Falhou (a rede do jogador, arquivo faltando): fica o desenho de linhas; tenta de novo até `TENTATIVAS` vezes na
 *   sessão, nunca a cada quadro.
 */

const URLS = import.meta.glob<string>('./imagens/*.png', { eager: true, query: '?url', import: 'default' })

/** Quantas vezes um tipo tenta baixar a imagem na sessão antes de desistir (fica o desenho de linhas). */
const TENTATIVAS = 3

type Estado = { readonly tipo: 'carregando' } | { readonly tipo: 'pronto'; readonly img: ImagemDoPacote } | { readonly tipo: 'falhou'; readonly vezes: number }

const estados = new Map<TipoDeImagem, Estado>()

/** A imagem decodificada do tipo, ou `'esperando'` (o dono repinta no aviso), ou `null` (sem imagem: desenho de linhas). */
export function pedirImagemDoMovel(tipo: TipoDeImagem): ImagemDoPacote | 'esperando' | null {
  const antes = estados.get(tipo)
  if (antes?.tipo === 'pronto') return antes.img
  if (antes?.tipo === 'carregando') return 'esperando'
  const vezes = antes?.tipo === 'falhou' ? antes.vezes : 0
  if (vezes >= TENTATIVAS) return null
  const url = URLS[`./imagens/${MOVEIS_DE_IMAGEM[tipo].arquivo}`]
  if (url === undefined) {
    estados.set(tipo, { tipo: 'falhou', vezes: TENTATIVAS })
    return null
  }
  estados.set(tipo, { tipo: 'carregando' })
  const falhou = (): void => {
    estados.set(tipo, { tipo: 'falhou', vezes: vezes + 1 })
  }
  decodificar(url)
    .then((img) => {
      if (img === null) falhou()
      else estados.set(tipo, { tipo: 'pronto', img })
    }, falhou)
    .finally(avisarMoveisDesenhados)
  return 'esperando'
}
