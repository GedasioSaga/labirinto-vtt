import { expect, test } from '@playwright/test'
import { enterEditor } from './helpers/enterEditor'

/* Notebook de 1366 x 768 (caça a bugs de 26/12/2026): "População", "Aventura" e "Cutscenes" vazavam da fita. */
test.use({ viewport: { width: 1366, height: 768 } })

test('os nomes das páginas cabem nos marcadores dos dois livros', async ({ page }) => {
  await enterEditor(page)
  const vazam = await page.evaluate(() =>
    [...document.querySelectorAll('.gr-marcador')].flatMap((marcador) => {
      const nome = document.createRange()
      nome.selectNodeContents(marcador)
      return nome.getBoundingClientRect().width > marcador.getBoundingClientRect().width ? [marcador.textContent] : []
    }),
  )
  expect(vazam, 'nomes mais largos que o marcador').toEqual([])
})
