// JORNADA SÓ POR CLIQUES (L4 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, "Ficou da
// 9b-FOR/EMQ/ACU" (g); linha 9b da fila). O "Pega em" do selo no bloco 7 do editor: no livro, o mestre abre a Luz Sagrada da
// Clériga da Luz (a técnica que pega todos), põe outro selo do alvo, escolhe "Só inimigos" no "Pega em" embaixo dele e vê
// o resumo do bloco dizer ", só nos inimigos" junto do selo novo; salva e, reaberta, o selo guarda o lado. Nenhum setState:
// o disco é de mentira (helpers/laboratorio.ts), o resto é clique.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const CLERIGA = 'Clériga da Luz'

test('no editor da técnica que pega todos, o "Pega em: Só inimigos" do selo entra pelo clique, aparece no resumo e fica salvo', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB4G')

  const ficha = await abrirALuzSagrada(page)
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByRole('button', { name: '+ Outro selo' }).click()
  const novo = seloNovo(editor)
  // O selo novo nasce com uma condição de partida (o nome está no botão de tirar: "Tirar o selo Atordoado").
  const rotulo = await novo.getByRole('button', { name: /^Tirar o selo / }).getAttribute('aria-label')
  if (rotulo === null) throw new Error('o selo novo veio sem nome')
  const nome = rotulo.replace('Tirar o selo ', '')
  const comLado = new RegExp(`${nome}[^.]*, só nos inimigos`)
  await expect(editor).not.toContainText(comLado)
  const pegaEm = novo.getByRole('group', { name: 'Pega em' })
  await expect(pegaEm.getByRole('radio', { name: 'Todos' })).toBeChecked()
  await pegaEm.getByText('Só inimigos', { exact: true }).click()
  await expect(pegaEm.getByRole('radio', { name: 'Só inimigos' })).toBeChecked()
  await expect(editor).toContainText(comLado)
  await page.waitForTimeout(400)
  await pegaEm.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/L4-9g-01-pega-em-do-selo-no-editor-1280.png`, animations: 'disabled' })

  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // Reaberta: o selo novo segue com "Só inimigos", e o resumo igual.
  await abrirALuzSagrada(page)
  await expect(seloNovo(editor).getByRole('group', { name: 'Pega em' }).getByRole('radio', { name: 'Só inimigos' })).toBeChecked()
  await expect(editor).toContainText(comLado)
})

/** O 2º selo do bloco 7 (o que o mestre pôs). */
function seloNovo(editor: Locator): Locator {
  return editor.locator('.lb-mec__efeito').filter({ hasText: 'Selo 2' })
}

/** Livro › Jogadores › Clériga da Luz › Abrir ficha › Editar › a Luz Sagrada no editor. Devolve a janela da ficha. */
async function abrirALuzSagrada(page: Page): Promise<Locator> {
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: CLERIGA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: CLERIGA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Luz Sagrada no editor' }).click()
  await expect(page.getByRole('dialog', { name: 'Editor da habilidade' })).toBeVisible()
  return ficha
}
