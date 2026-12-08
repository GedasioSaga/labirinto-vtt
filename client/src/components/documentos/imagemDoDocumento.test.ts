/**
 * A FOTO AO LADO, a entrada (`fotoDoArquivo`): o tipo e o teto de 12 MB são
 * conferidos ANTES de decodificar, cada recusa com a sua frase. O caminho
 * (reduzir e guardar) é de mentira: o jsdom não tem canvas.
 */
import { describe, expect, it } from 'vitest'
import type { CaminhoDaImagem } from '../../lib/imagemDoItem'
import { FOTO_GRANDE_DEMAIS, FOTO_MAX_BYTES, FOTO_NAO_E_IMAGEM, fotoDoArquivo } from './imagemDoDocumento'

const REF = `midia:${'f'.repeat(64)}.webp`

function caminhoDeMentira(): CaminhoDaImagem & { reduzidas: Blob[] } {
  const reduzidas: Blob[] = []
  return {
    reduzidas,
    reduzir: async (fonte) => {
      reduzidas.push(fonte)
      return new Blob([Uint8Array.from([1])], { type: 'image/webp' })
    },
    guardar: async () => REF,
  }
}

/** Um arquivo que DIZ ter `tamanho` bytes, sem alocar 12 MB no teste. */
function arquivoDe(tamanho: number, tipo: string): Blob {
  class ArquivoGrande extends Blob {
    override get size(): number {
      return tamanho
    }
  }
  return new ArquivoGrande([Uint8Array.from([1])], { type: tipo })
}

describe('fotoDoArquivo: o que a foto recusa antes de decodificar', () => {
  it('foto acima de 12 MB é recusada com a frase do tamanho; 12 MB exatos passam', async () => {
    const caminho = caminhoDeMentira()
    await expect(fotoDoArquivo(arquivoDe(FOTO_MAX_BYTES + 1, 'image/jpeg'), caminho)).rejects.toThrow(FOTO_GRANDE_DEMAIS)
    expect(caminho.reduzidas).toEqual([])
    expect(await fotoDoArquivo(arquivoDe(FOTO_MAX_BYTES, 'image/jpeg'), caminho)).toBe(REF)
  })

  it('arquivo que não é PNG, JPG, WebP nem GIF é recusado com a frase do tipo', async () => {
    const caminho = caminhoDeMentira()
    await expect(fotoDoArquivo(new Blob(['%PDF-1.7'], { type: 'application/pdf' }), caminho)).rejects.toThrow(FOTO_NAO_E_IMAGEM)
    await expect(fotoDoArquivo(new Blob(['<svg/>'], { type: 'image/svg+xml' }), caminho)).rejects.toThrow(FOTO_NAO_E_IMAGEM)
    expect(caminho.reduzidas).toEqual([])
  })
})
