// JORNADA SÓ POR CLIQUES (L6g do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou
// da L6f" (a)): no livro, o mestre abre a ficha do Morvath Erguedor, desliga no editor o "Entra no bando de quem ergueu"
// da peça Reviver do Erguer e salva. Na Arena, o Morvath ergue o Brakka caído: o Brakka NÃO entra no bando (não aparece a
// carta "Brakka de Morvath Erguedor"); segue com a carta própria, de pé e do lado do Morvath (Lado A), pelo "Luta por quem
// pôs", como antes da L6f. Nenhum setState nem evaluate: o disco é de mentira (helpers/laboratorio.ts).
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const OPCAO_DO_BANDO = 'Entra no bando de quem ergueu (se a técnica põe o "Luta por quem pôs")'

test('o mestre desliga o "Entra no bando de quem ergueu" no editor e, na Arena, o Brakka erguido luta pela carta própria', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB6G')

  // O livro: Jogadores › Morvath Erguedor › Abrir ficha › Editar › Erguer no editor; a opção nasce ligada (o padrão).
  const editor = await abrirNoEditor(page, 'Morvath Erguedor', 'Erguer')
  const opcao = editor.getByRole('checkbox', { name: OPCAO_DO_BANDO })
  await expect(opcao).toBeChecked()
  await opcao.uncheck()
  await expect(editor.getByRole('checkbox', { name: /^Anda um número fixo de casas no bando/ })).toHaveCount(0)
  await expect(editor.getByText('não entra no bando de quem ergueu: luta pela carta própria', { exact: false }).first()).toBeVisible()
  await opcao.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/L6-08-editor-do-erguer-sem-o-bando-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  const ficha = page.getByRole('dialog', { name: 'Morvath Erguedor' })
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(ficha).toBeHidden()

  // A Arena: o Morvath contra a Rosa e o Brakka; o mestre derruba o Brakka pelo "Dar dano…" da carta.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: 'Pôr Morvath Erguedor no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Pôr Brakka no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  await cartaDe(page, 'Brakka').click()
  await page.getByRole('menu').getByRole('menuitem', { name: /^Dar dano/ }).click()
  const janela = page.getByRole('dialog', { name: 'Dar dano' })
  await expect(janela.getByRole('combobox', { name: 'Em quem' }).locator('option:checked')).toHaveText('Brakka')
  await janela.getByRole('textbox', { name: 'Dano' }).fill('9999')
  await janela.getByRole('button', { name: /^Dar 9999 de dano/ }).click()
  await expect(cartaDe(page, 'Brakka')).toHaveAccessibleName(/HP 0 de/)

  // O Erguer: o Brakka levanta e fica na carta própria, do lado do Morvath; o bando não nasce.
  await vezDe(page, 'Morvath Erguedor')
  await page.getByRole('list', { name: 'Ações de Morvath Erguedor' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Erguer/ }).first().click()
  const noBrakka = page.getByRole('checkbox', { name: /Brakka/ })
  if (!(await noBrakka.isChecked())) await noBrakka.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Erguer/ }).filter({ hasText: /levantou com/ }).first()).toBeVisible()
  const ordem = page.getByRole('list', { name: 'Ordem dos turnos' })
  await expect(ordem.getByRole('button', { name: /º Brakka de Morvath Erguedor,/ })).toHaveCount(0)
  await expect(ordem.getByRole('button', { name: /º Brakka,/ })).toHaveCount(1)
  await expect(cartaDe(page, 'Brakka')).toHaveAccessibleName(/equipe Lado A/)
  await expect(cartaDe(page, 'Brakka')).not.toHaveAccessibleName(/HP 0 de/)
})

/** Jogadores › `quem` › Abrir ficha › Editar › `tecnica` no editor (o mesmo caminho da lab-l5g-revide-pelo-editor). */
async function abrirNoEditor(page: Page, quem: string, tecnica: string): Promise<Locator> {
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: quem }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: quem })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: `Abrir ${tecnica} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()
  return editor
}

/** A carta de `nome` na ordem dos turnos ("1º Brakka, equipe Lado B, …. Abre o menu da carta"). */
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
