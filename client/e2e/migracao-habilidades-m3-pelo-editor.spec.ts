// JORNADA SÓ POR CLIQUES DA PEÇA M3 "Reage como sempre" (migração das habilidades, rodada 2, docs/design/migracao-habilidades/PLANO.md).
// VERMELHO: sem a família "reageComoSempre" na lista do "Pôr peça" (`ORDEM_NA_TELA` de `pecas/registro.ts`), o botão não existe.
// No livro, o mestre abre a ficha da Nora Inventada (só desta jornada, no disco de mentira) e, no editor do Golpe da Nora:
// põe o "Reage como sempre" pelo "Pôr peça" (o "Quando usa" vira "Reação (ou na vez)"), marca "esquivar" como a saída que
// já vem marcada, salva, reabre e confere que voltou do disco. Nenhum setState, evaluate, dispatchEvent nem store.
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-m3-pelo-editor.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../src/lib/batalha/mecanica/modelo'
import { comAs, comDano, FICHAS_DO_LABORATORIO, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const NORA = 'Nora Inventada'
const GOLPE = 'Golpe da Nora'
const MARCADA = 'Saída que já vem marcada'

const noraBase = ficha(NORA, { forca: 20, agilidade: 20 }, { hp: 300, sp: 120, escudo: 0 }, {})
const golpe = tecnica(GOLPE, noraBase, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 25) }))
const FICHAS = [...FICHAS_DO_LABORATORIO, comAs(noraBase, [golpe])]

async function abrirNoEditor(page: Page, aFicha: Locator): Promise<Locator> {
  await aFicha.getByRole('button', { name: `Abrir ${GOLPE} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()
  return editor
}

test('o mestre põe o Reage como sempre no golpe, com "esquivar" marcada, pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGM3', FICHAS)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: NORA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const aFicha = page.getByRole('dialog', { name: NORA })
  await aFicha.getByRole('button', { name: 'Editar' }).click()

  let editor = await abrirNoEditor(page, aFicha)
  const porPeca = editor.getByRole('group', { name: 'Pôr peça' })
  await porPeca.scrollIntoViewIfNeeded()
  await porPeca.getByRole('button', { name: /^Reage como sempre/ }).click()
  const marcada = editor.getByLabel(MARCADA, { exact: true })
  await marcada.scrollIntoViewIfNeeded()
  await marcada.selectOption({ label: 'esquivar' })
  await expect(editor.getByText('Reação (ou na vez)').first()).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/m3-01-editor-reage-como-sempre-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await aFicha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reaberta: a peça e a saída marcada voltaram do disco (o leitor aceitou a família nova).
  await aFicha.getByRole('button', { name: 'Editar' }).click()
  editor = await abrirNoEditor(page, aFicha)
  const doDisco = editor.getByLabel(MARCADA, { exact: true })
  await doDisco.scrollIntoViewIfNeeded()
  await expect(doDisco).toHaveValue('esquiva')
  await page.screenshot({ path: `${PROVAS}/m3-02-reaberto-do-disco-1280.png` })
})
