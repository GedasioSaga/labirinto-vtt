// JORNADA SÓ POR CLIQUES DA L10d, o editor da FRM (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6,
// L10, "Ficou da L10b" (2)): no livro, o mestre abre o Urso do Kael Fera no editor da técnica e, na Transformação
// (`PecaTransformacao.tsx`), sobe o "Quanto de Escudo" de 150 para 300 e o "Ao ligar: casas" de 2 para 3. Na Arena de testes,
// com o Recruta a 3 casas, o Kael liga o Urso pelo menu: o Registro diz "Escudo +300" e que o Rugido pegou o Recruta.
// Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO: com o "Quanto de Escudo" do editor desligado à mão (o `onChange` devolvendo a peça sem mudar), o Registro segue
// com "Escudo +150".
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l10d-forma-pelo-editor.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const KAEL = 'Kael Fera'

test('o mestre sobe o Escudo e a área do Urso no editor; na Arena o Urso liga com Escudo +300 e pega o Recruta a 3 casas', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB10D')

  // O livro: Jogadores › Kael Fera › Abrir ficha › Editar › Urso no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Urso no editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await digitar(editor.getByLabel('Quanto de Escudo', { exact: true }), '300')
  await digitar(editor.getByLabel('Ao ligar: casas', { exact: true }), '3')
  await page.screenshot({ path: `${PROVAS}/L10d-01-editor-urso-escudo-300-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: o Kael (1,3) e o Recruta, que o mestre leva para 3 casas dele (4,3).
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${KAEL} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Recruta no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 4, row: 3 })
  await vezDe(page, KAEL)
  await page.getByRole('button', { name: /^Transformação/ }).first().click()
  await page.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: /^Urso/ }).click()
  const painel = page.getByRole('form', { name: 'Urso' })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden()
  await expect(registro.getByRole('listitem').filter({ hasText: /Kael Fera ativa Urso .*Escudo \+300 · Urso \(ao ligar\): Amedrontado em Recruta/ }).first()).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L10d-02-urso-escudo-300-pega-a-3-casas-1280.png` })
})

/** Troca o número do campo como a pessoa faz: clica, seleciona tudo e digita. */
async function digitar(campo: Locator, valor: string): Promise<void> {
  await campo.scrollIntoViewIfNeeded()
  await campo.click()
  await campo.press('Control+A')
  await campo.pressSequentially(valor, { delay: 60 })
  await expect(campo).toHaveValue(valor)
}

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
