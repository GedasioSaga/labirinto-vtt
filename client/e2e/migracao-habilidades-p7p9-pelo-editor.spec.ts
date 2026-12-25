// JORNADA SÓ POR CLIQUES DAS PEÇAS P7 A P9 (migração das habilidades, docs/design/migracao-habilidades/PLANO.md §6): no livro, o
// mestre abre o Pacto Variável da Lyra do Pacto (persona inventada do laboratório) no editor da técnica e:
// - P7, no alvo (`BlocoDoAlvo.tsx`): marca "Golpe corpo a corpo" e a opção dela "Sem somar o corpo a corpo da raça";
// - P8, no custo (`BlocosDoComeco.tsx`): marca "Técnica mantida" e a opção "Cada vez mantida dá +1 de Concentração";
// - P9, nos efeitos (`BlocoDosEfeitos.tsx`): põe um selo, marca o dreno no fim da vez e escreve 2% do HP máximo de quem pôs;
// salva, reabre e confere que as três voltaram do disco (o leitor aceitou as chaves novas).
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO: com os blocos do editor de antes, a caixa "Sem somar o corpo a corpo da raça" não existe.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-p7p9-pelo-editor.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const LYRA = 'Lyra do Pacto'
const SEM_RACA = 'Sem somar o corpo a corpo da raça'
const CARGA = 'Cada vez mantida dá +1 de Concentração (até 3); usar não gasta a guardada'
const DRENO = 'Dreno no fim de cada vez de quem tem o selo'

async function abrirOPactoNoEditor(page: Page) {
  const ficha = page.getByRole('dialog', { name: LYRA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Pacto Variável no editor' }).click()
  return { ficha, editor: page.getByRole('dialog', { name: 'Editor da habilidade' }) }
}

async function marcar(page: Page, rotulo: string) {
  const caixa = page.getByRole('dialog', { name: 'Editor da habilidade' }).getByRole('checkbox', { name: rotulo, exact: true })
  await caixa.scrollIntoViewIfNeeded()
  await caixa.check()
  await expect(caixa).toBeChecked()
}

test('o mestre põe o corpo a corpo sem a raça, a mantida que dá carga e o dreno no fim da vez no Pacto, pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGP79')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: LYRA }).getByRole('button', { name: 'Abrir ficha' }).first().click()

  let { ficha, editor } = await abrirOPactoNoEditor(page)
  // P7: o golpe corpo a corpo que não soma a raça.
  await marcar(page, 'Golpe corpo a corpo')
  await marcar(page, SEM_RACA)
  // P8: a técnica mantida que dá carga.
  await marcar(page, 'Técnica mantida: cobra a cada vez (o mestre aplica ou pula)')
  await marcar(page, CARGA)
  // P9: um selo no alvo, com o dreno no fim da vez e 2% do HP máximo de quem pôs.
  const maisSelo = editor.getByRole('button', { name: '+ Se acertar, deixa um selo' })
  await maisSelo.scrollIntoViewIfNeeded()
  await maisSelo.click()
  await marcar(page, DRENO)
  const perde = editor.getByLabel('Quem pôs perde', { exact: true })
  await perde.scrollIntoViewIfNeeded()
  await perde.click()
  await perde.press('Control+A')
  await perde.pressSequentially('2', { delay: 40 })
  await perde.press('Tab')
  await page.screenshot({ path: `${PROVAS}/p7p9-01-editor-corpo-a-corpo-carga-e-dreno-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reaberto: as três voltaram do disco (o leitor aceitou as chaves novas).
  ;({ ficha, editor } = await abrirOPactoNoEditor(page))
  await expect(editor.getByRole('checkbox', { name: SEM_RACA, exact: true })).toBeChecked()
  await expect(editor.getByRole('checkbox', { name: CARGA, exact: true })).toBeChecked()
  await expect(editor.getByRole('checkbox', { name: DRENO, exact: true })).toBeChecked()
  const perdeDoDisco = editor.getByLabel('Quem pôs perde', { exact: true })
  await perdeDoDisco.scrollIntoViewIfNeeded()
  await expect(perdeDoDisco).toHaveValue('2')
  await page.screenshot({ path: `${PROVAS}/p7p9-02-reaberto-do-disco-1280.png` })
})
