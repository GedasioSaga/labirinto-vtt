// A PROVA AMPLIADA DAS MANCHAS DO CARTAZ (volta 5 do conselho, 14/12/2026).
// A vitrine do cartaz (src/documentos/cartaz/vitrine) mostra o cartaz com uma
// semente fixa, no papel creme (Areia) e no verde (Sálvia), nos níveis 1 e 3.
// Cada lado com borrão vira um print com zoom 3x (a página desenhada em 3x, não
// a foto esticada), com a semente e o nível no nome: dá para contar o pedaço
// grande, os menores e o pingo.
import { test, expect } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off', deviceScaleFactor: 3, viewport: { width: 520, height: 720 } })

const VITRINE = '/src/documentos/cartaz/vitrine/vitrine.html'
const PROVAS = '../docs/design/mecanicas/cartaz'
const DOC = 'doc_prova_das_manchas'
/** O recorte de cada lado: a faixa da beirada até o começo do título, do topo até abaixo da dobra. */
const FAIXA = { largura: 0.2, altura: 0.66 }

const CASOS = [
  { cor: 'Areia', arquivo: 'creme' },
  { cor: 'Sálvia', arquivo: 'verde' },
] as const

for (const { cor, arquivo } of CASOS) {
  for (const nivel of [1, 3] as const) {
    test(`manchas ampliadas: papel ${arquivo}, nível ${nivel}`, async ({ page }) => {
      // A primeira abertura da vitrine compila os módulos no servidor de desenvolvimento.
      test.setTimeout(120_000)
      await page.goto(`${VITRINE}?doc=${DOC}&nivel=${nivel}&cor=${encodeURIComponent(cor)}`)
      const vitrine = page.locator('[data-semente]')
      const cartaz = page.locator('.cartaz')
      await expect(cartaz).toBeVisible()
      await expect(cartaz.locator('.papel__manchas'), 'o cartaz tem a camada das manchas').toHaveCount(1)
      const semente = await vitrine.getAttribute('data-semente')
      const lados = (await vitrine.getAttribute('data-lados'))?.split(',') ?? []
      expect(lados.length, 'pelo menos um lado tem borrão').toBeGreaterThan(0)
      const caixa = await cartaz.boundingBox()
      if (caixa === null) throw new Error('o cartaz não tem caixa na tela')
      const largura = caixa.width * FAIXA.largura
      for (const lado of lados) {
        await page.screenshot({
          path: `${PROVAS}/zoom-${arquivo}-semente-${semente}-nivel-${nivel}-${lado}.png`,
          animations: 'disabled',
          clip: { x: lado === 'esquerda' ? caixa.x : caixa.x + caixa.width - largura, y: caixa.y, width: largura, height: caixa.height * FAIXA.altura },
        })
      }
    })
  }
}
