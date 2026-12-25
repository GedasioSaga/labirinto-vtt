// JORNADA SÓ POR CLIQUES DA CD DA MARCA (migração das habilidades, rodada 2, M1 (c); docs/design/migracao-habilidades/PLANO.md).
// No livro, o mestre abre a ficha da Iris Inventada (só desta jornada, no disco de mentira) e, no editor do Olhar da Iris (uma
// passiva com a peça Marca que paga SP ou faz um teste de Percepção, sem CD): marca "O teste tem CD (a batalha rola)", a CD de
// partida aparece, salva, reabre e confere que a CD voltou do disco (o leitor aceitou o campo novo).
// Nenhum setState, evaluate, dispatchEvent nem store.
//
// VERMELHO: sem a caixa da CD na peça Marca da passiva (`PecaMarca.tsx`), a caixa não existe.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-m1-cd-da-marca.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../src/lib/batalha/mecanica/modelo'
import type { PecaMarca } from '../src/lib/batalha/mecanica/pecas'
import { comAs, FICHAS_DO_LABORATORIO, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const IRIS = 'Iris Inventada'
const OLHAR = 'Olhar da Iris'
const COM_CD = 'O teste tem CD (a batalha rola)'
const CD = 'CD do teste para marcar'

const irisBase = ficha(IRIS, { percepcao: 10, agilidade: 10 }, { hp: 300, sp: 120, escudo: 0 }, {})
const MARCA: PecaMarca = { tipo: 'marca', quando: 'pergunta', paga: 20, teste: 'percepcao', como: 'ou', nome: 'Marcado', vezes: 2, quem: 'todos', some: true, turnos: 3 }
const olhar = tecnica(OLHAR, irisBase, (g): MecanicaV1 => ({ ...g, uso: 'passiva', acao: 'livre', custos: [], limite: {}, dano: undefined, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas: [MARCA] }))
const FICHAS = [...FICHAS_DO_LABORATORIO, comAs(irisBase, [olhar])]

async function abrirNoEditor(page: Page, aFicha: Locator): Promise<Locator> {
  await aFicha.getByRole('button', { name: `Abrir ${OLHAR} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()
  return editor
}

test('o mestre dá CD ao teste da Marca da passiva, pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGCD', FICHAS)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: IRIS }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const aFicha = page.getByRole('dialog', { name: IRIS })
  await aFicha.getByRole('button', { name: 'Editar' }).click()

  let editor = await abrirNoEditor(page, aFicha)
  const comCd = editor.getByRole('checkbox', { name: COM_CD, exact: true })
  await comCd.scrollIntoViewIfNeeded()
  await comCd.check()
  await expect(editor.getByLabel(CD, { exact: true })).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/m1-03-cd-da-marca-na-passiva-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await aFicha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reaberta: a CD voltou do disco.
  await aFicha.getByRole('button', { name: 'Editar' }).click()
  editor = await abrirNoEditor(page, aFicha)
  const doDisco = editor.getByRole('checkbox', { name: COM_CD, exact: true })
  await doDisco.scrollIntoViewIfNeeded()
  await expect(doDisco).toBeChecked()
  await expect(editor.getByLabel(CD, { exact: true })).toBeVisible()
})
