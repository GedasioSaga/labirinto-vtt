// JORNADA SÓ POR CLIQUES DA MARCA QUE DURA ATÉ SER USADA (migração das habilidades, rodada 3; docs/design/migracao-habilidades/PLANO.md).
// No livro, o mestre abre a ficha da Nina Inventada (só desta jornada, no disco de mentira) e, no editor do Olho da Nina (uma
// passiva com a peça Marca que paga SP, com 3 turnos de prazo): marca "Dura até ser usada (sem prazo de turnos)", o número de
// turnos sai da frase, salva, reabre e confere que a opção voltou do disco (o leitor aceitou o campo novo).
// Nenhum setState, evaluate, dispatchEvent nem store.
//
// VERMELHO: sem a caixa "Dura até ser usada" na peça Marca (`PecaMarca.tsx`), a caixa não existe.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-r3-marca-ate-usada.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../src/lib/batalha/mecanica/modelo'
import type { PecaMarca } from '../src/lib/batalha/mecanica/pecas'
import { comAs, FICHAS_DO_LABORATORIO, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const NINA = 'Nina Inventada'
const OLHO = 'Olho da Nina'
const ATE_USADA = 'Dura até ser usada (sem prazo de turnos)'
const TURNOS = 'Turnos da marca'

const ninaBase = ficha(NINA, { percepcao: 10, agilidade: 10 }, { hp: 300, sp: 120, escudo: 0 }, {})
const MARCA: PecaMarca = { tipo: 'marca', quando: 'pergunta', paga: 20, teste: '', nome: 'Marcado', vezes: 2, quem: 'todos', some: true, turnos: 3 }
const olho = tecnica(OLHO, ninaBase, (g): MecanicaV1 => ({ ...g, uso: 'passiva', acao: 'livre', custos: [], limite: {}, dano: undefined, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas: [MARCA] }))
const FICHAS = [...FICHAS_DO_LABORATORIO, comAs(ninaBase, [olho])]

async function abrirNoEditor(page: Page, aFicha: Locator): Promise<Locator> {
  await aFicha.getByRole('button', { name: `Abrir ${OLHO} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()
  return editor
}

test('o mestre faz a Marca da passiva durar até ser usada, pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGAU', FICHAS)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: NINA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const aFicha = page.getByRole('dialog', { name: NINA })
  await aFicha.getByRole('button', { name: 'Editar' }).click()

  let editor = await abrirNoEditor(page, aFicha)
  await expect(editor.getByLabel(TURNOS, { exact: true })).toBeVisible()
  const ateUsada = editor.getByRole('checkbox', { name: ATE_USADA, exact: true })
  await ateUsada.scrollIntoViewIfNeeded()
  await ateUsada.check()
  await expect(editor.getByLabel(TURNOS, { exact: true })).toBeHidden()
  await page.screenshot({ path: `${PROVAS}/r3-01-marca-ate-ser-usada-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await aFicha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reaberta: a opção voltou do disco.
  await aFicha.getByRole('button', { name: 'Editar' }).click()
  editor = await abrirNoEditor(page, aFicha)
  const doDisco = editor.getByRole('checkbox', { name: ATE_USADA, exact: true })
  await doDisco.scrollIntoViewIfNeeded()
  await expect(doDisco).toBeChecked()
  await expect(editor.getByLabel(TURNOS, { exact: true })).toBeHidden()
})
