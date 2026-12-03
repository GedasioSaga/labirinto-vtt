// JORNADA SÓ POR CLIQUES DA L10c, o preço da resposta pelo editor (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/
// PLANO.md §6, L10, "Ficou da L10" (b)): no livro, o mestre abre o Pacto Variável da Lyra do Pacto (35 de vida, as respostas
// de graça) no editor da técnica e, na Pergunta (`PecaPergunta.tsx`), põe na resposta Forte "custa HP a mais" e 40. Na Arena
// de testes, na vez da Lyra, a mira do Pacto mostra "Forte (+40 HP)" apagada (a vida dela não paga: zeraria) e o Fraco, de
// graça, aceso. Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO: com o "Custo da resposta" do editor desligado à mão (o `onChange` devolvendo a resposta sem mudar), o Forte segue
// de graça e aceso na mira.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l10c-preco-da-resposta-pelo-editor.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const LYRA = 'Lyra do Pacto'

test('o mestre põe "custa HP a mais" na resposta Forte do Pacto; na Arena a mira a mostra apagada', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB10C')

  // O livro: Jogadores › Lyra do Pacto › Abrir ficha › Editar › Pacto Variável no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: LYRA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: LYRA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Pacto Variável no editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  const custo = editor.getByLabel('Custo da resposta Forte', { exact: true })
  await custo.scrollIntoViewIfNeeded()
  await custo.selectOption({ label: 'custa HP a mais' })
  const quanto = editor.getByLabel('Quanto a resposta Forte custa', { exact: true })
  await expect(quanto).toHaveValue('10')
  await quanto.click()
  await quanto.press('Control+A')
  await quanto.pressSequentially('40', { delay: 60 })
  await expect(quanto).toHaveValue('40')
  await page.screenshot({ path: `${PROVAS}/L10c-01-editor-forte-custa-40-hp-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: a Lyra (1,3) e o Bastião, que o mestre leva para o lado dela (2,3).
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${LYRA} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })
  await vezDe(page, LYRA)
  await page.getByRole('list', { name: `Ações de ${LYRA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Pacto Variável/ }).first().click()

  // A pergunta na mira: o Forte custa 40 de HP e a Lyra tem 35 (zeraria): apagado; o Fraco, de graça, aceso.
  const pergunta = page.getByRole('group', { name: 'Quanto você paga?' })
  await expect(pergunta.getByRole('radio', { name: 'Forte (+40 HP)' })).toBeDisabled()
  await expect(pergunta.getByRole('radio', { name: 'Fraco', exact: true })).toBeEnabled()
  await pergunta.scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${PROVAS}/L10c-02-mira-forte-apagado-1280.png` })
})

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
