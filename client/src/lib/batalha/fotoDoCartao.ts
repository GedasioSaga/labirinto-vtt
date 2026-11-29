import { ehRefDeMidia } from '../midia'
import { urlDaMidiaNoMestre } from '../midiaNoDisco'
import { buildTokenPhotoData, isTokenPhotoData } from '../tokenPhoto'

/**
 * A FOTO DO TOKEN DO INVOCADO a partir da imagem do cartão (ou da peça): a embutida vai como está; a `midia:` passa pela
 * ponte de arquivos do mestre e é reduzida como toda foto de token (`buildTokenPhotoData`). Falhou = `null` (disco de
 * iniciais). Um lugar só: o "Colocar" do mestre no mapa (`InvocacoesDoMestre.tsx`) e a colocação automática da Arena
 * (`colocarPendentesNaArena`, L2 parte 2) leem daqui.
 */
export async function fotoDoCartao(imagem: string | null): Promise<string | null> {
  if (imagem === null) return null
  if (isTokenPhotoData(imagem)) return imagem
  if (!ehRefDeMidia(imagem)) return null
  try {
    const url = await urlDaMidiaNoMestre(imagem)
    if (url === null) return null
    const resposta = await fetch(url)
    if (!resposta.ok) return null
    return await buildTokenPhotoData(await resposta.blob())
  } catch {
    return null
  }
}
