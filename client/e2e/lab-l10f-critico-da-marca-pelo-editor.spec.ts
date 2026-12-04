// JORNADA SÓ POR CLIQUES DA L10f, o CRI no navegador (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/
// PLANO.md §6, L10, "Ficou da L10e" (a); nº 19c da fila): no livro, o mestre abre o Provocar do Bastião Provocador no editor
// da técnica, troca a condição para o Marcado e, no "Ajustar só nesta habilidade", liga "O alvo crita com o d20 de 1 a" na
// Marca (começa em 3) e põe 4 em "Crita até". Na Arena de testes, o Bastião usa o Provocar na Rosa: a marca cai nela, e o
// selo dela, aberto pelo menu da carta, diz "Neste selo: o alvo crita com o d20 de 1 a 4." (o `SeloDialog` lê as regras do
// próprio selo, `textoDoCriticoDoSelo`). Nenhum setState nem evaluate: o disco é de mentira (helpers/laboratorio.ts).
//
// O 4, e não o 3 do plano: ligar a caixa já põe 3 ("CRITA_ATE_DE_PARTIDA"), então só um número diferente prova que o
// "Crita até" digitado chega ao selo (decisão do Claude, §9 do plano).
//
// VERMELHO: com o `onChange` do "Crita até" desligado à mão (`CriticoDaPeca.tsx`, devolvendo a peça sem mudar), o selo diz
// "de 1 a 3".
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l10f-critico-da-marca-pelo-editor.spec.ts --workers=1
// (com LAB_PRINTS=<pasta> grava os 2 prints de layout).
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Onde a jornada guarda os prints de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''
const BASTIAO = 'Bastião Provocador'
const ROSA = 'Rosa'

test('o mestre põe "crita com 1 a 4" na Marca do Provocar só nesta habilidade; na Arena o selo da Rosa mostra a faixa', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirArenaDoLaboratorio(page, 'LAB10F')

  // O livro: Jogadores › Bastião Provocador › Abrir ficha › Editar › Provocar no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: BASTIAO }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: BASTIAO })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Provocar no editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })

  // A condição do Provocar vira o Marcado (a Marca de fábrica) e é ajustada só nesta habilidade.
  await editor.getByRole('button', { name: /^Condição/ }).first().click()
  const seletor = page.getByRole('dialog', { name: 'Escolher a condição' })
  await seletor.getByRole('combobox', { name: 'Buscar condição' }).fill('Marcado')
  await seletor.getByRole('option', { name: /^Marcado/ }).first().click()
  await editor.getByRole('button', { name: 'Ajustar só nesta habilidade' }).click()
  const condicao = page.getByRole('dialog', { name: /^Marcado \(Provocar\)/ })
  const marca = condicao.getByRole('region', { name: /^Marca/ }).first()
  await marca.getByRole('checkbox', { name: 'O alvo crita com o d20 de 1 a' }).check()
  const critaAte = marca.getByRole('spinbutton', { name: 'Crita até', exact: true })
  await expect(critaAte).toHaveValue('3')
  await digitar(critaAte, '4')
  if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/L10f-01-marca-crita-ate-4-so-no-provocar-1280.png` })
  await condicao.getByRole('button', { name: 'Salvar só nesta habilidade' }).click()
  await condicao.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(condicao).toBeHidden()
  await expect(editor).toContainText('Na carta: Marcado (Provoc')
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: o Bastião (Lado A) e a Rosa (Lado B); o Provocar não erra e alcança 12 casas.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${BASTIAO} no Lado A` }).click()
  await page.getByRole('button', { name: `Pôr ${ROSA} no Lado B` }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  await vezDe(page, BASTIAO)
  await page.getByRole('list', { name: `Ações de ${BASTIAO}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Provocar/ }).first().click()
  const naRosa = page.getByRole('checkbox', { name: new RegExp(ROSA) })
  if (!(await naRosa.isChecked())) await naRosa.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Provocar/ }).filter({ hasText: ROSA }).first()).toBeVisible()

  // O selo da Rosa, pelo menu da carta dela: a faixa do "Crita até" no próprio selo.
  await cartaDe(page, ROSA).click()
  await page.getByRole('menu').getByRole('menuitem', { name: /^Marcado/ }).first().click()
  const janela = page.getByRole('dialog', { name: `Selo em ${ROSA}` })
  await expect(janela.getByText(/^Neste selo:/)).toHaveText('Neste selo: o alvo crita com o d20 de 1 a 4.')
  // O print depois da entrada da janela (no meio dela, a janela ainda translúcida).
  if (PROVAS !== '') await page.waitForTimeout(1000)
  if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/L10f-02-selo-da-rosa-crita-de-1-a-4-1280.png` })
})

/** Troca o número do campo como a pessoa faz: clica, seleciona tudo e digita. */
async function digitar(campo: Locator, valor: string): Promise<void> {
  await campo.scrollIntoViewIfNeeded()
  await campo.click()
  await campo.press('Control+A')
  await campo.pressSequentially(valor, { delay: 60 })
  await expect(campo).toHaveValue(valor)
}

function cartaDe(page: Page, nome: string): Locator {
  return page.getByRole('list', { name: 'Ordem dos turnos' }).getByRole('button', { name: new RegExp(`º ${nome},`) }).first()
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
