// JORNADA SÓ POR CLIQUES (L5i (a) do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5,
// "Ficou da L5h"; a linha 72 do rework das habilidades): no livro, o mestre abre a ficha do Brakka, abre o Revide no
// editor, liga "Guardar também no catálogo do livro" e salva. A linha do Revide na lista da ficha ganha o selo "também no
// catálogo"; a do Golpe Sangrento, que não foi guardada, não. Nenhum setState nem evaluate: o disco é de mentira
// (helpers/laboratorio.ts, as personas do laboratório); o resto é clique.
import { test, expect } from '@playwright/test'
import { abrirArenaDoLaboratorio } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Onde a jornada guarda o print de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''

test('o mestre guarda o Revide também no catálogo do livro e a linha dele na ficha mostra o selo', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirArenaDoLaboratorio(page, 'LAB5I')

  // O livro: Jogadores › Brakka › Abrir ficha › Editar.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: 'Brakka' }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: 'Brakka' })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  const linhaDoRevide = ficha.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Abrir Revide no editor' }) })
  const linhaDoGolpe = ficha.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Abrir Golpe Sangrento no editor' }) })
  await expect(linhaDoRevide).toBeVisible()
  // Antes de guardar, nenhuma das duas está no catálogo.
  await expect(linhaDoRevide.getByText('também no catálogo')).toHaveCount(0)

  // O editor do Revide: liga a caixa do catálogo e salva.
  await ficha.getByRole('button', { name: 'Abrir Revide no editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()
  await editor.getByRole('checkbox', { name: 'Guardar também no catálogo do livro' }).check()
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()

  // A linha do Revide ganha o selo; a do Golpe Sangrento, não.
  await expect(linhaDoRevide.getByText('também no catálogo', { exact: true })).toBeVisible()
  await expect(linhaDoGolpe.getByText('também no catálogo')).toHaveCount(0)
  if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/L5I-01-revide-tambem-no-catalogo-1280.png` })
})
