/**
 * A mesma guarda de `PixiCanvas.desenhosPeloMapa.test.ts` (revisão da fatia 6,
 * item 8), agora onde o código mora: relevo, balde (texturas), nomes dos
 * lugares, textos e a pintura dos desenhos perguntam se o desenho está à vista
 * pelo MAPA, não pela lista `hiddenLayers`. Saíram do `PixiCanvas.tsx` na
 * Fase 3 da arrumação para `montagemDasFormas.ts` e `pinturaDasFormas.ts`. O
 * canvas não monta em teste de unidade (Pixi + WebGL): a guarda é no texto.
 */
import { describe, expect, it, vi } from 'vitest'

/** O fonte dos módulos como está no disco (o jsdom não lê `new URL`). */
async function lerFontes(): Promise<string> {
  const { readFileSync } = await vi.importActual<{ readFileSync(caminho: string, codificacao: 'utf8'): string }>('node:fs')
  const { fileURLToPath } = await vi.importActual<{ fileURLToPath(url: string): string }>('node:url')
  const { dirname, join } = await vi.importActual<{ dirname(caminho: string): string; join(...partes: string[]): string }>('node:path')
  const pasta = dirname(fileURLToPath(import.meta.url))
  return ['montagemDasFormas.ts', 'pinturaDasFormas.ts'].map((arquivo) => readFileSync(join(pasta, arquivo), 'utf8')).join('\n')
}

describe('canvas/desenho: desenhos à vista pelo mapa', () => {
  it('nenhuma chamada de visibleDrawings pela lista hiddenLayers', async () => {
    expect((await lerFontes()).match(/visibleDrawings\([^)]*hiddenLayers\)/g) ?? []).toEqual([])
  })

  it('relevo, texturas, nomes, textos e desenhos chamam visibleDrawings(map.drawings, map)', async () => {
    expect(((await lerFontes()).match(/visibleDrawings\(map\.drawings, map\)/g) ?? []).length).toBeGreaterThanOrEqual(5)
  })
})
