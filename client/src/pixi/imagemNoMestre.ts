import { Assets, type Texture } from 'pixi.js'
import { urlDaMidiaNoMestre } from '../lib/midiaNoDisco'

/** A imagem `midia:<id>` da mesa, no app do mestre: sai do disco pela ponte do Tauri. Rejeita quando a mídia não existe ou não abre. */
export async function texturaDaMidiaNoMestre(midia: string): Promise<Texture> {
  const endereco = await urlDaMidiaNoMestre(midia)
  if (endereco === null) throw new Error('sem mídia')
  return Assets.load<Texture>(endereco)
}
