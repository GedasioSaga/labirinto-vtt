// JORNADA SÓ POR CLIQUES DA PEÇA M2 "Liga à mão" (migração das habilidades, rodada 2, docs/design/migracao-habilidades/PLANO.md).
// No livro, o mestre abre a ficha da Lia Inventada (só desta jornada, no disco de mentira) e, no editor do Canto da Lia:
// põe o "Liga à mão" pelo "Pôr peça" (a Ação troca sozinha para Passiva, a única em que a peça vale), liga "Opções no Ativar"
// (a 1ª opção vem com nome e atributo), salva, reabre e confere que a peça e a opção voltaram do disco (o leitor aceitou a
// família nova). Nenhum setState, evaluate, dispatchEvent nem store.
//
// VERMELHO: sem a família "ligada" na lista do "Pôr peça" (`ORDEM_NA_TELA` de `pecas/registro.ts`), o botão não existe.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-m2-pelo-editor.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../src/lib/batalha/mecanica/modelo'
import { comAs, comDano, FICHAS_DO_LABORATORIO, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const LIA = 'Lia Inventada'
const CANTO = 'Canto da Lia'
const OPCOES = 'Opções no Ativar'
const NOTA_DA_PECA = 'O Ativar vale em qualquer rodada; o selo da passiva fica até desligar.'

const liaBase = ficha(LIA, { espirito: 20, agilidade: 10 }, { hp: 300, sp: 120, escudo: 0 }, {})
const canto = tecnica(CANTO, liaBase, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 20) }))
const FICHAS = [...FICHAS_DO_LABORATORIO, comAs(liaBase, [canto])]

async function abrirNoEditor(page: Page, aFicha: Locator): Promise<Locator> {
  await aFicha.getByRole('button', { name: `Abrir ${CANTO} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()
  return editor
}

test('o mestre põe o Liga à mão no Canto, com uma opção no Ativar, pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGM2', FICHAS)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: LIA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const aFicha = page.getByRole('dialog', { name: LIA })
  await aFicha.getByRole('button', { name: 'Editar' }).click()

  let editor = await abrirNoEditor(page, aFicha)
  const porPeca = editor.getByRole('group', { name: 'Pôr peça' })
  await porPeca.scrollIntoViewIfNeeded()
  await porPeca.getByRole('button', { name: /^Liga à mão/ }).click()
  await expect(editor.getByText(NOTA_DA_PECA, { exact: false })).toBeVisible()
  const opcoes = editor.getByRole('checkbox', { name: OPCOES, exact: true })
  await opcoes.scrollIntoViewIfNeeded()
  await opcoes.check()
  await expect(editor.getByRole('textbox', { name: 'Nome da opção 1', exact: true })).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/m2-01-editor-liga-a-mao-com-opcao-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await aFicha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reaberta: a peça e a opção voltaram do disco.
  await aFicha.getByRole('button', { name: 'Editar' }).click()
  editor = await abrirNoEditor(page, aFicha)
  const doDisco = editor.getByRole('checkbox', { name: OPCOES, exact: true })
  await doDisco.scrollIntoViewIfNeeded()
  await expect(doDisco).toBeChecked()
  await expect(editor.getByText(NOTA_DA_PECA, { exact: false })).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/m2-02-reaberto-do-disco-1280.png` })
})
