import { ErroDaImagem, reduzirImagemDoChat, type ImagemReduzida } from '../../lib/imagem/oficinaDaImagemDoChat'
import { MESA_FECHADA } from '../../lib/preparo/imagemDoQuadro'
import { fraseDaRecusa, type RecusaDaImagem } from '../../regras/imagemDoChat'
import { useImagemAosJogadores } from '../../stores/imagemAosJogadoresStore'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import type { ImagemAMostrar } from '../janela/protocolo'
import { blobDaMidia } from '../janela/verbeteNaMesa'

/**
 * "MOSTRAR ESTA IMAGEM" (28/12/2026), do lado da janela principal, que é quem fala com os jogadores: lê a imagem da pasta do
 * Prelúdio, corta como no quadro, desenha de novo menor (sai sem nome de arquivo nem metadados) e entrega à sala, que a põe no
 * chat e a abre na tela de quem está na mesa. `null` = saiu; senão, o motivo, e nada foi mandado.
 */

const JOGADOR_SAIU = 'Esse jogador não está mais na mesa. Nada foi mandado.'
const SUMIU_DA_PASTA = 'Esta imagem não está mais na pasta do Prelúdio. Nada foi mandado.'
const NAO_SAIU = 'A imagem não saiu: a mesa fechou, ou não deu para guardar no disco. Tente de novo.'

const frase = (recusa: RecusaDaImagem): string => (recusa === 'falhou' ? NAO_SAIU : fraseDaRecusa(recusa))

export async function mostrarImagemNaMesa({ midia, recorte, para }: ImagemAMostrar): Promise<string | null> {
  const { mandar, jogadores } = useImagemAosJogadores.getState()
  if (mandar === null || !usePreludioNaMesa.getState().sala) return MESA_FECHADA
  if (para !== 'todos' && !jogadores.some(({ id }) => id === para.so)) return JOGADOR_SAIU
  const arquivo = await blobDaMidia(midia)
  if (arquivo === null) return SUMIU_DA_PASTA
  let pronta: ImagemReduzida
  try {
    pronta = await reduzirImagemDoChat(arquivo, recorte)
  } catch (erro) {
    return frase(erro instanceof ErroDaImagem ? erro.recusa : 'estragada')
  }
  const recusa = await mandar(pronta, para)
  return recusa === null ? null : frase(recusa)
}
