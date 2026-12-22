/**
 * O ARQUIVO DO OBJETO NOVO (22/12/2026, item 29): o seletor da aba Imagem da ferramenta Objeto. Hoje só imagem, como sempre
 * foi; a frente E2 faz o mesmo seletor aceitar vídeo, e quem chama não muda.
 */
import type { Prop } from '../types/map'
import { importPropImage, pickImageFile } from './imageImport'
import { mapDirFor } from './mapFileIO'

/** O que o arquivo escolhido dá ao objeto. */
export type PecaDoArquivo = Pick<Prop, 'src' | 'width' | 'height' | 'video'>

/** Abre o seletor e traz o arquivo para a pasta do mapa. `null` = a pessoa fechou o seletor. Erro com texto pronto para o aviso. */
export async function trazerPecaDoArquivo(mapaId: string, propId: string): Promise<PecaDoArquivo | null> {
  const caminho = await pickImageFile()
  if (!caminho) return null
  const imagem = await importPropImage(caminho, await mapDirFor(mapaId), propId)
  return { src: imagem.destPath, width: imagem.width, height: imagem.height }
}
