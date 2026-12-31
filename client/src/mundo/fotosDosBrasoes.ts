import type { FotosDosReinos } from './pintor/pintor'

/** As imagens dos brasões do mestre, prontas para os pintores. A que não abre fica de fora, e o reino volta ao brasão do programa. */
export async function fotosDosBrasoes(brasoes: Readonly<Record<string, string>> = {}): Promise<FotosDosReinos> {
  const fotos: FotosDosReinos = {}
  await Promise.all(Object.entries(brasoes).map(async ([id, dado]) => {
    const img = new Image()
    img.src = dado
    try {
      await img.decode()
      fotos[Number(id)] = await createImageBitmap(img)
    } catch {
      // Imagem estragada no arquivo: o mapa continua, com o desenho de fábrica.
    }
  }))
  return fotos
}
