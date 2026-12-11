import {
  buildTokenSharedPhoto,
  buildTokenSharedPhotoFromBlob,
  importPinImage,
  importTokenImage,
  importTokenImageFromBlob,
  pickImageFile,
  pinImageFromBlob,
} from '../lib/imageImport'
import { mapDirFor } from '../lib/mapFileIO'
import { useMapStore } from '../stores/mapStore'
import type { MapData } from '../types/map'
import { reportFileError } from './ajudantesDoEditor'

/** O que trocar a imagem do token e do pino lê do App: o mapa aberto (a pasta dele guarda a foto do token). */
export interface ContextoDasImagens {
  map: MapData
}

/** "Trocar imagem...", colar e soltar imagem no token e no pino: o erro vira o aviso de arquivo, nunca silêncio. */
export interface AcoesDasImagens {
  handleChangeTokenImage: (tokenId: string) => Promise<void>
  handleTokenImageBlob: (tokenId: string, blob: Blob) => Promise<void>
  handleChoosePinImage: (pinId: string) => Promise<void>
  handlePinImageBlob: (pinId: string, blob: Blob) => Promise<void>
}

export function acoesDasImagens(ctx: ContextoDasImagens): AcoesDasImagens {
  const { map } = ctx
  const { setTokenImage } = useMapStore.getState()

  const handleChangeTokenImage = async (tokenId: string) => {
    try {
      const sourcePath = await pickImageFile()
      if (!sourcePath) return
      await gravarImagemDoToken(
        tokenId,
        (mapDir) => importTokenImage(sourcePath, mapDir, tokenId),
        () => buildTokenSharedPhoto(sourcePath),
      )
    } catch (err) {
      reportFileError('trocar a imagem do token', err)
    }
  }

  /** Imagem colada (Ctrl+V) ou solta arrastando em "Imagem do token": o mesmo caminho do "Trocar imagem...". */
  const handleTokenImageBlob = async (tokenId: string, blob: Blob) => {
    try {
      await gravarImagemDoToken(
        tokenId,
        (mapDir) => importTokenImageFromBlob(blob, mapDir, tokenId),
        () => buildTokenSharedPhotoFromBlob(blob),
      )
    } catch (err) {
      reportFileError('usar a imagem do token', err)
    }
  }

  /**
   * Grava a imagem do token pela pasta do mapa (`importar`) e a cópia que
   * viaja ao jogador (`compartilhar`), e só então troca a foto (com histórico).
   * Lança o erro de `importar`; o de `compartilhar` vira aviso e não segura a troca.
   */
  const gravarImagemDoToken = async (
    tokenId: string,
    importar: (mapDir: string) => Promise<{ destPath: string }>,
    compartilhar: () => Promise<string>,
  ) => {
    const mapDir = await mapDirFor(map.id)
    const imported = await importar(mapDir)
    // A cópia embutida sai junto: sem ela o jogador receberia o token sem
    // foto nenhuma, porque o caminho do disco do mestre não atravessa o
    // recorte (lib/fogFilter.ts).
    //
    // Melhor esforço, e não parte do gesto: se a redução falhar (formato que
    // o `createImageBitmap` recusa, foto que não cabe no teto), a imagem do
    // mestre entra do mesmo jeito — perder a foto INTEIRA porque a cópia não
    // saiu seria trocar um problema pequeno por um grande. O aviso diz o que
    // ficou faltando.
    let shared: string | null = null
    try {
      shared = await compartilhar()
    } catch (err) {
      reportFileError('preparar a foto do token para os jogadores (o token fica com a imagem só na sua tela)', err)
    }
    setTokenImage(tokenId, imported.destPath, shared)
  }

  /**
   * Imagem do cartão do ponto de interesse. Diferente do token e da Peça, o
   * que entra no mapa é a imagem EMBUTIDA (data URL) e não o caminho do
   * arquivo: é a única forma de ela chegar à tela do jogador sem abrir o disco
   * do mestre (ver `importPinImage` e `lib/fogFilter.ts`).
   */
  const handleChoosePinImage = async (pinId: string) => {
    try {
      const sourcePath = await pickImageFile()
      // `null` é cancelamento: a pessoa fechou o diálogo de propósito.
      if (!sourcePath) return
      useMapStore.getState().updatePin(pinId, { image: await importPinImage(sourcePath) })
    } catch (err) {
      reportFileError('escolher a imagem do pino', err)
    }
  }

  /** Imagem colada (Ctrl+V) ou solta arrastando na área do painel do pino. */
  const handlePinImageBlob = async (pinId: string, blob: Blob) => {
    try {
      useMapStore.getState().updatePin(pinId, { image: await pinImageFromBlob(blob) })
    } catch (err) {
      reportFileError('usar a imagem do pino', err)
    }
  }

  return { handleChangeTokenImage, handleTokenImageBlob, handleChoosePinImage, handlePinImageBlob }
}
