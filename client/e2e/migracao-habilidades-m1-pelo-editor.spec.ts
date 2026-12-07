// JORNADA SÓ POR CLIQUES DA ETAPA M1 (migração das habilidades, rodada 2, docs/design/migracao-habilidades/PLANO.md): no livro, o
// mestre abre o Pacto Variável da Lyra do Pacto (persona inventada do laboratório) no editor da técnica e:
// - (a) no alvo (`BlocoDoAlvo.tsx`): escolhe "Vários", marca "Dividir o dano entre eles" e a opção nova "Somas inteiras em cada
//   alvo (só a base se divide)";
// - (b) nos efeitos: põe um selo e escolhe, no catálogo, a condição de nome maior que o teto do selo ("Preso no Campo de
//   Contenção", 27 letras), que o Salvar recusava;
// salva, reabre e confere que as duas voltaram do disco (o leitor aceitou a chave nova e o nome inteiro).
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO: com o `BlocoDoAlvo.tsx` de antes, a caixa "Somas inteiras em cada alvo" não existe.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-m1-pelo-editor.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const LYRA = 'Lyra do Pacto'
const SOMA_INTEIRA = 'Somas inteiras em cada alvo (só a base se divide)'
const PRESO = 'Preso no Campo de Contenção'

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

test('o mestre divide o dano com as somas inteiras e põe o selo de nome longo do catálogo no Pacto, pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGM1')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Salvar e sair' }).click()
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: LYRA }).getByRole('button', { name: 'Abrir ficha' }).first().click()

  let { ficha, editor } = await abrirOPactoNoEditor(page)
  // (a) vários alvos, o dano dividido e as somas inteiras em cada alvo.
  // O rádio de verdade fica escondido por baixo do segmento (lb-sr-only): o clique é no rótulo que a pessoa vê.
  const varios = editor.getByRole('radio', { name: 'Vários', exact: true })
  const rotuloDoVarios = editor.locator('label').filter({ has: page.getByRole('radio', { name: 'Vários', exact: true }) })
  await rotuloDoVarios.scrollIntoViewIfNeeded()
  await rotuloDoVarios.click()
  await expect(varios).toBeChecked()
  await marcar(page, 'Dividir o dano entre eles')
  await marcar(page, SOMA_INTEIRA)
  // (b) um selo no alvo com a condição do catálogo de nome longo.
  const maisSelo = editor.getByRole('button', { name: '+ Se acertar, deixa um selo' })
  await maisSelo.scrollIntoViewIfNeeded()
  await maisSelo.click()
  const condicao = editor.getByRole('button', { name: /^Condição/ }).last()
  await condicao.scrollIntoViewIfNeeded()
  await condicao.click()
  const seletor = page.getByRole('dialog', { name: 'Escolher a condição' })
  const busca = seletor.getByRole('combobox', { name: 'Buscar condição' })
  await busca.click()
  await busca.pressSequentially('Preso no Campo', { delay: 30 })
  await seletor.getByRole('option', { name: new RegExp(`^${PRESO}`) }).first().click()
  await page.screenshot({ path: `${PROVAS}/m1-01-editor-somas-inteiras-e-selo-longo-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reaberto: as duas voltaram do disco.
  ;({ ficha, editor } = await abrirOPactoNoEditor(page))
  const soma = editor.getByRole('checkbox', { name: SOMA_INTEIRA, exact: true })
  await soma.scrollIntoViewIfNeeded()
  await expect(soma).toBeChecked()
  const doDisco = editor.getByRole('button', { name: /^Condição/ }).last()
  await doDisco.scrollIntoViewIfNeeded()
  await expect(doDisco).toContainText(PRESO)
  await page.screenshot({ path: `${PROVAS}/m1-02-reaberto-do-disco-1280.png` })
})
