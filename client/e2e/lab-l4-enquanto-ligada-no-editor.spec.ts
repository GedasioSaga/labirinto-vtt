// JORNADA SÓ POR CLIQUES (L4 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L4, "Ficou da
// 9b-SOS" (c); linha 9 da fila). O "Enquanto…" no editor da passiva com o estado "técnica ligada": no livro, o mestre abre
// a Pele de Pedra do Kael de Pedra (a passiva com o Dispara sozinha), marca "Enquanto…", põe "Técnica ou passiva ligada",
// escolhe a Pedra (a forma da ficha), tira o estado que veio de partida e vê o resumo "enquanto com Pedra ligada" (antes saía "enquanto Com"); salva e,
// reaberta, a passiva guarda o estado. Nenhum setState: o disco é de mentira (helpers/laboratorio.ts), o resto é clique.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const KAEL = 'Kael de Pedra'

test('no editor da passiva, o "Enquanto a Pedra ligada" entra pelo clique, aparece no resumo e fica salvo', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB4E')

  const ficha = await abrirAPeleDePedra(page)
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  const enquanto = editor.getByRole('checkbox', { name: /^Enquanto… / }).first()
  await expect(enquanto).not.toBeChecked()
  await enquanto.check()
  const estados = editor.getByRole('list', { name: /^Enquanto: / }).first()
  await expect(estados.getByRole('listitem')).toHaveCount(1)
  // O estado novo: "Técnica ou passiva ligada", e nele a Pedra.
  await editor.getByLabel('e também').first().selectOption({ label: 'Técnica ou passiva ligada' })
  await expect(estados.getByRole('listitem')).toHaveCount(2)
  await estados.getByRole('listitem').nth(1).getByLabel('Técnica').selectOption({ label: 'Pedra' })
  // O estado de partida sai: fica só a Pedra ligada.
  await estados.getByRole('listitem').first().getByRole('button', { name: /^Tirar: / }).click()
  await expect(estados.getByRole('listitem')).toHaveCount(1)
  await expect(selecionadaEm(estados.getByLabel('Técnica'))).toHaveText('Pedra')
  await expect(editor).toContainText('enquanto com Pedra ligada')
  await page.waitForTimeout(400)
  await estados.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/L4-9c-01-enquanto-pedra-ligada-no-editor-1280.png`, animations: 'disabled' })

  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // Reaberta: o "Enquanto…" segue marcado, com a Pedra ligada, e o resumo igual.
  await abrirAPeleDePedra(page)
  await expect(editor.getByRole('checkbox', { name: /^Enquanto… / }).first()).toBeChecked()
  await expect(selecionadaEm(editor.getByRole('list', { name: /^Enquanto: / }).first().getByLabel('Técnica'))).toHaveText('Pedra')
  await expect(editor).toContainText('enquanto com Pedra ligada')
})

/** Livro › Jogadores › Kael de Pedra › Abrir ficha › Editar › a Pele de Pedra no editor. Devolve a janela da ficha. */
async function abrirAPeleDePedra(page: Page): Promise<Locator> {
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Pele de Pedra no editor' }).click()
  await expect(page.getByRole('dialog', { name: 'Editor da habilidade' })).toBeVisible()
  return ficha
}

/** A opção marcada de um select (o texto que o mestre vê). */
function selecionadaEm(select: Locator): Locator {
  return select.locator('option:checked')
}
