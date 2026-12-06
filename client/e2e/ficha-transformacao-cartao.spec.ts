// JORNADA SÓ POR CLIQUES DA T1 (docs/design/transformacoes/PLANO.md, D9, o cartão único): o mestre abre a ficha do Kael
// de Pedra no livro e, na lista Habilidades, a técnica (Pele de Pedra) e a forma (Pedra) começam o texto no mesmo x: a
// forma sem imagem não desenha o quadrado com a inicial. Depois abre a ficha do Kael Fera na aba Transformações: o Urso
// montado diz o que faz no quadro MECÂNICA, como a técnica. A coluna dos rótulos de largura fixa fica só no print: nenhuma
// ficha do laboratório tem dois cartões com linhas "Rótulo: valor" (as técnicas montadas trocam o texto pelo quadro).
// Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO (antes do D9): a Pedra tinha o quadrado "P" de 64 px ("expect(locator).toHaveCount(expected) failed ...
// Expected: 0, Received: 1"), e o cartão do Urso não tinha o quadro MECÂNICA.
//
// COMO RODAR: LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/ficha-transformacao-cartao.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/transformacoes/provas'

/** O livro: Jogadores › a ficha › Abrir ficha (fora da edição). */
async function abrirFicha(page: Page, nome: string): Promise<Locator> {
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: nome }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: nome })
  await expect(ficha).toBeVisible()
  return ficha
}

/** O cartão lido pelo nome exato (o título do cartão). */
function cartao(ficha: Locator, nome: string): Locator {
  return ficha.locator('li.lb-cartao').filter({ has: ficha.page().getByRole('heading', { name: nome, exact: true }) })
}

/** O x, na tela, de onde o texto do cartão começa (o nome, no alto). */
async function xDoNome(umCartao: Locator): Promise<number> {
  const caixa = await umCartao.locator('.lb-cartao__nome').boundingBox()
  if (caixa === null) throw new Error('o nome do cartão não está na tela')
  return caixa.x
}

test('a técnica e a forma leem no mesmo esqueleto, e a forma montada mostra o quadro MECÂNICA', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'FICT1')

  // Kael de Pedra › Habilidades: a Pele de Pedra (técnica) e a Pedra (forma) lado a lado.
  const pedra = await abrirFicha(page, 'Kael de Pedra')
  await pedra.getByRole('tab', { name: /^Habilidades/ }).click()
  const tecnica = cartao(pedra, 'Pele de Pedra')
  const forma = cartao(pedra, 'Pedra')
  await expect(tecnica).toBeVisible()
  await expect(forma).toBeVisible()
  const xTecnica = await xDoNome(tecnica)
  const xForma = await xDoNome(forma)
  expect(Math.abs(xTecnica - xForma), `o texto começa em ${xTecnica} na técnica e em ${xForma} na forma`).toBeLessThan(1)
  await expect(forma.locator('.lb-cartao__imagem')).toHaveCount(0)
  // O tipo embaixo do nome separa a técnica da forma na lista misturada.
  await expect(tecnica.locator('.lb-cartao__tipo')).toHaveText('Habilidade')
  await expect(forma.locator('.lb-cartao__tipo')).toHaveText('Transformação')
  await tecnica.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/T1-01-tecnica-e-forma-mesmo-esqueleto-1280.png` })
  await pedra.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(pedra).toBeHidden()

  // Kael Fera › Transformações: o Urso montado com o quadro MECÂNICA, sem o quadrado da inicial.
  const fera = await abrirFicha(page, 'Kael Fera')
  await fera.getByRole('tab', { name: /^Transformações/ }).click()
  const urso = cartao(fera, 'Urso')
  await expect(urso).toBeVisible()
  await expect(urso.locator('.lb-mec__resumo-titulo')).toHaveText('Mecânica')
  await expect(urso.locator('.lb-cartao__imagem')).toHaveCount(0)
  await urso.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/T1-02-forma-montada-com-mecanica-1280.png` })
})
