import { type Renderer, type Texture, TexturePool } from 'pixi.js'

/**
 * AS SOBRAS DO RESERVATÓRIO DO PIXI (23/12/2026). Cada filtro e cada máscara pede uma textura emprestada ao `TexturePool`,
 * que nunca a devolve à placa. Pintar o andar de baixo pede as grandes, e só de vez em quando: sem isto elas ficariam
 * presas até o programa fechar, mesmo em "Não ver".
 *
 * `TexturePool.clear()` não serve: ele esquece também as que estão EM USO, e a volta delas derruba o Pixi 8.20 (o Text de
 * outro app vivo). Aqui só saem as livres, pela porta de quem as pega: o palco que precisar de uma cria outra no próximo
 * quadro.
 */
const LADOS = [512, 1024, 2048, 4096] as const
/** Menor que isto (2 MB) não pesa. */
const PIXELS_QUE_PESAM = 512 * 1024
/** Um filtro usa 2 de cada tamanho, e raramente há dois juntos. */
const LIVRES_POR_TAMANHO = 4

export function devolverSobrasDoPool(renderer: Renderer): void {
  const { texture } = renderer
  // O Pixi em canvas não tem placa: não há o que devolver.
  if (!('managedTextures' in texture)) return
  const naPlaca = new Set(texture.managedTextures)
  for (const largura of LADOS) {
    for (const altura of LADOS) {
      if (largura * altura < PIXELS_QUE_PESAM) continue
      for (const antialias of [false, true]) {
        const livres: Texture[] = Array.from({ length: LIVRES_POR_TAMANHO }, () => TexturePool.getOptimalTexture(largura, altura, 1, antialias))
        for (const textura of livres) {
          if (naPlaca.has(textura.source)) textura.destroy(true)
          else TexturePool.returnTexture(textura)
        }
      }
    }
  }
}
