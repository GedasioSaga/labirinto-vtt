import { MOVEIS_DE_IMAGEM, type TipoDeImagem } from '../../lib/mobilia/moveisDeImagem'
import type { PinturaDoObjeto } from '../../lib/mobilia/pinturaDoObjeto'
import { tentarDeNovo } from '../../lib/tentarDeNovo'
import { avisarMoveisDesenhados, decodificar } from '../desenhado/moveis'
import type { ImagemDoPacote } from '../desenhado/movel'
import { tingirImagem } from './tingir'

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
 * - Falhou (a rede do jogador, arquivo faltando): fica o desenho de linhas e o pedido se repete sozinho, cada vez mais
 *   espaçado (`tentarDeNovo`). Antes o aviso da falha repintava, a pintura pedia de novo na hora, e as 3 tentativas
 *   acabavam em milissegundos: um soluço da rede deixava o móvel em linhas até o fim da sessão (25/12/2026).
 * - A COR À ESCOLHA (25/12/2026, `lib/mobilia/pinturaDoObjeto.ts`): a imagem neutra e a máscara (`pintura/`) viram uma
 *   imagem por par de tintas, feita uma vez; as `TINGIDAS` mais usadas ficam. As outras versões moram também em `pintura/`.
 */

const URLS = {
  ...import.meta.glob<string>('./imagens/*.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob<string>('./pintura/*.png', { eager: true, query: '?url', import: 'default' }),
}

/** Quantas imagens já tingidas ficam prontas (a maior tem 0,9 MB e a média 0,2; um salão do Cassino tem umas 40). */
const TINGIDAS = 96

type Estado = { readonly tipo: 'carregando' } | { readonly tipo: 'pronto'; readonly img: ImagemDoPacote } | { readonly tipo: 'falhou' }
type Pedido = ImagemDoPacote | 'esperando' | null

/** O estado de cada arquivo (`./imagens/x.png`). */
const estados = new Map<string, Estado>()
const tingidas = new Map<string, ImagemDoPacote>()

function pedirArquivo(caminho: string): Pedido {
  const antes = estados.get(caminho)
  if (antes?.tipo === 'pronto') return antes.img
  if (antes?.tipo === 'carregando') return 'esperando'
  if (antes?.tipo === 'falhou') return null
  const url = URLS[caminho]
  if (url === undefined) {
    estados.set(caminho, { tipo: 'falhou' })
    return null
  }
  estados.set(caminho, { tipo: 'carregando' })
  tentarDeNovo(async () => {
    const img = await decodificar(url)
    if (img === null) throw new Error(`a imagem ${caminho} não veio`)
    return img
  })
    .then(
      (img) => {
        estados.set(caminho, { tipo: 'pronto', img })
      },
      (erro: unknown) => {
        estados.set(caminho, { tipo: 'falhou' })
        console.warn('[móveis] a imagem não carregou; fica o desenho de linhas', erro)
      },
    )
    .finally(avisarMoveisDesenhados)
  return 'esperando'
}

/** O arquivo da versão: a 1ª (sem `versao`) mora com as imagens, as outras em `pintura/`. */
const arquivoDaVersao = (tipo: TipoDeImagem, versao: string | undefined): string => (versao === undefined ? `./imagens/${MOVEIS_DE_IMAGEM[tipo].arquivo}` : `./pintura/${tipo}.${versao}.png`)

/** A imagem decodificada do tipo, ou `'esperando'` (o dono repinta no aviso), ou `null` (sem imagem: desenho de linhas). */
export function pedirImagemDoMovel(tipo: TipoDeImagem, versao?: string): Pedido {
  return pedirArquivo(arquivoDaVersao(tipo, versao))
}

/** A imagem com as duas tintas. Sem a máscara (não chegou nunca), sai a neutra: melhor cinza que o desenho de linhas. */
export function pedirImagemPintada(tipo: TipoDeImagem, versao: string | undefined, pintura: PinturaDoObjeto): Pedido {
  const chave = [tipo, versao ?? '', pintura.corpo, pintura.faixa].join('|')
  const pronta = tingidas.get(chave)
  if (pronta !== undefined) {
    tingidas.delete(chave)
    tingidas.set(chave, pronta)
    return pronta
  }
  const neutra = pedirImagemDoMovel(tipo, versao)
  const mascara = pedirArquivo(`./pintura/${tipo}${versao === undefined ? '' : `.${versao}`}.mascara.png`)
  if (neutra === null || neutra === 'esperando') return neutra
  if (mascara === 'esperando') return mascara
  if (mascara === null) return neutra
  const tingida = tingirImagem(neutra, mascara, pintura)
  tingidas.set(chave, tingida)
  const [maisVelha] = tingidas.keys()
  if (tingidas.size > TINGIDAS && maisVelha !== undefined) tingidas.delete(maisVelha)
  return tingida
}
