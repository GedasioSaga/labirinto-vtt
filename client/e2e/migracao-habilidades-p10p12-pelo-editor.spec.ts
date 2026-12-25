// JORNADA SÓ POR CLIQUES DAS PEÇAS P10 A P12 (migração das habilidades, docs/design/migracao-habilidades/PLANO.md §6): no livro, o
// mestre abre a ficha da Iris Inventada (ficha inventada, só desta jornada, no disco de mentira) e, no editor de cada técnica:
// - P10, no Revide (`PecaDevolve.tsx`): troca "O que volta" para "o que chegou (rebate)" e marca o "perto" do Overload;
// - P11, na passiva Olhar da Iris (`BlocoDosEfeitos.tsx`): marca "Todo golpe do dono em quem tem o selo soma dano";
// - P12, no Golpe da Iris (`LinhaDaEvolucao.tsx`): escolhe a versão evoluída, marca "Para evoluir, pede o selo da passiva"
//   (a do Olhar) e "Depois da evoluída (Overload) usada, esta volta";
// salva, reabre e confere que as três voltaram do disco (o leitor aceitou as chaves novas).
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts).
//
// A Lyra do Pacto (o rascunho de antes) não servia para a P12: ela só tem uma técnica, e o "Evolui para" lista as OUTRAS.
// VERMELHO (visto no Fechamento, 06/12): com o `PecaDevolve.tsx` de antes da P10-P12 (`f21d988fb^`), o selectOption de
// "o que chegou (rebate)" em "O que volta" para com "did not find some options".
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-p10p12-pelo-editor.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../src/lib/batalha/mecanica/modelo'
import { comAs, comDano, FICHAS_DO_LABORATORIO, revide, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const IRIS = 'Iris Inventada'
const GOLPE = 'Golpe da Iris'
const SUPER = 'Super da Iris'
const OLHAR = 'Olhar da Iris'
const REVIDE = 'Revide'
const PERTO = 'Também quando um golpe Overload cai em alguém perto (o sim anula o golpe nele)'
const REFORCO = 'Todo golpe do dono em quem tem o selo soma dano'
const PEDE = 'Para evoluir, pede o selo da passiva'
const VOLTA = 'Depois da evoluída (Overload) usada, esta volta, sem evoluir de novo'

const irisBase = ficha(IRIS, { forca: 30, espirito: 20 }, { hp: 400, sp: 200, escudo: 0 }, {})
const golpe = (nome: string, dano: number) => tecnica(nome, irisBase, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, dano) }))
const olhar = tecnica(OLHAR, irisBase, (g): MecanicaV1 => ({ ...g, uso: 'passiva', custos: [], efeitos: [{ tipo: 'selo', nome: 'Marcado da Iris', duracao: 'ateTirar', natureza: 'debuff' }] }), 'debuff')
const FICHAS = [...FICHAS_DO_LABORATORIO, comAs(irisBase, [golpe(GOLPE, 30), golpe(SUPER, 60), olhar, revide(irisBase)])]

async function abrirNoEditor(page: Page, aFicha: Locator, nome: string): Promise<Locator> {
  await aFicha.getByRole('button', { name: `Abrir ${nome} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()
  return editor
}

async function salvarNaFicha(editor: Locator): Promise<void> {
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
}

async function marcar(editor: Locator, rotulo: string): Promise<void> {
  const caixa = editor.getByRole('checkbox', { name: rotulo, exact: true })
  await caixa.scrollIntoViewIfNeeded()
  await caixa.check()
  await expect(caixa).toBeChecked()
}

test('o mestre põe o rebate no Revide, o reforço no selo da passiva e a evolução que pede o selo e volta, pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGP12', FICHAS)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: IRIS }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const aFicha = page.getByRole('dialog', { name: IRIS })
  await aFicha.getByRole('button', { name: 'Editar' }).click()

  // P10: o rebate no Revide, com o "perto" do Overload.
  let editor = await abrirNoEditor(page, aFicha, REVIDE)
  const oQueVolta = editor.getByLabel('O que volta', { exact: true })
  await oQueVolta.scrollIntoViewIfNeeded()
  await oQueVolta.selectOption({ label: 'o que chegou (rebate)' })
  await marcar(editor, PERTO)
  await page.screenshot({ path: `${PROVAS}/p10p12-01-editor-rebate-no-revide-1280.png` })
  await salvarNaFicha(editor)

  // P11: o reforço do dono no selo da passiva.
  editor = await abrirNoEditor(page, aFicha, OLHAR)
  await marcar(editor, REFORCO)
  await salvarNaFicha(editor)

  // P12: a evolução do Golpe para a Super, pedindo o selo do Olhar e voltando depois do Overload.
  editor = await abrirNoEditor(page, aFicha, GOLPE)
  const evoluiPara = editor.getByLabel('Evolui para', { exact: true })
  await evoluiPara.scrollIntoViewIfNeeded()
  await evoluiPara.selectOption({ label: SUPER })
  await marcar(editor, PEDE)
  await editor.getByLabel('Passiva cujo selo a evolução pede', { exact: true }).selectOption({ label: OLHAR })
  await marcar(editor, VOLTA)
  await salvarNaFicha(editor)
  await aFicha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reabertas: as três voltaram do disco (o leitor aceitou as chaves novas).
  await aFicha.getByRole('button', { name: 'Editar' }).click()
  editor = await abrirNoEditor(page, aFicha, REVIDE)
  await expect(editor.getByLabel('O que volta', { exact: true })).toHaveValue('chega')
  await expect(editor.getByRole('checkbox', { name: PERTO, exact: true })).toBeChecked()
  await page.keyboard.press('Escape')
  await expect(editor).toBeHidden()
  editor = await abrirNoEditor(page, aFicha, OLHAR)
  await expect(editor.getByRole('checkbox', { name: REFORCO, exact: true })).toBeChecked()
  await expect(editor.getByLabel('Dano a mais do dono', { exact: true })).toHaveValue('20')
  await page.keyboard.press('Escape')
  await expect(editor).toBeHidden()
  editor = await abrirNoEditor(page, aFicha, GOLPE)
  const pedeDoDisco = editor.getByRole('checkbox', { name: PEDE, exact: true })
  await pedeDoDisco.scrollIntoViewIfNeeded()
  await expect(pedeDoDisco).toBeChecked()
  await expect(editor.getByLabel('Passiva cujo selo a evolução pede', { exact: true })).toHaveValue(olhar.id)
  await expect(editor.getByRole('checkbox', { name: VOLTA, exact: true })).toBeChecked()
  await page.screenshot({ path: `${PROVAS}/p10p12-02-reaberto-do-disco-1280.png` })
})
