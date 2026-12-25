// JORNADA SÓ POR CLIQUES DAS PEÇAS P1 A P3 (migração das habilidades, docs/design/migracao-habilidades/PLANO.md §6): no livro, o
// mestre abre o Pacto Variável da Lyra do Pacto (persona inventada do laboratório) no editor da técnica e:
// - P1, na Pergunta (`PecaPergunta.tsx`): marca "A pergunta 1 é escolha de quem usa" e troca a fórmula do dano da resposta Forte;
// - P3, em "Em quem pega" (`BlocoDoAlvo.tsx`): marca "Sem alvo";
// salva, reabre e confere que as três voltaram do disco (o leitor aceitou); depois tira o "Sem alvo" e, em "Como acerta"
// (`BlocoDoTeste.tsx`), põe o teste contra uma CD "Depois do acerto, o alvo reage antes" (P2), e a frase do bloco diz isso.
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO: com os três arquivos do editor de antes (sem os controles), "A pergunta 1 é escolha de quem usa" não existe.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-p1p3-pelo-editor.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const LYRA = 'Lyra do Pacto'

async function abrirOPactoNoEditor(page: Page) {
  const ficha = page.getByRole('dialog', { name: LYRA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Pacto Variável no editor' }).click()
  return { ficha, editor: page.getByRole('dialog', { name: 'Editor da habilidade' }) }
}

test('o mestre põe a fórmula, a escolha, o sem alvo e o teste depois do acerto no Pacto, pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGP13')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: LYRA }).getByRole('button', { name: 'Abrir ficha' }).first().click()

  // P1 e P3 pelo editor.
  let { ficha, editor } = await abrirOPactoNoEditor(page)
  const escolha = editor.getByRole('checkbox', { name: 'A pergunta 1 é escolha de quem usa' })
  await escolha.scrollIntoViewIfNeeded()
  await escolha.check()
  await editor.getByLabel('Fórmula do dano na resposta Forte', { exact: true }).selectOption({ label: 'troca a fórmula do dano' })
  const formula = editor.getByLabel('Fórmula nova do dano na resposta Forte', { exact: true })
  await expect(formula).toHaveValue('30')
  await formula.click()
  await formula.press('Control+A')
  await formula.pressSequentially('Espírito + 40', { delay: 40 })
  await formula.press('Tab')
  const semAlvo = editor.getByRole('checkbox', { name: 'Sem alvo', exact: true })
  await semAlvo.scrollIntoViewIfNeeded()
  await semAlvo.check()
  await expect(editor.getByText('Sem alvo: sai sem ninguém marcado.').first()).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/p1p3-01-editor-escolha-formula-sem-alvo-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reaberto: as três voltaram do disco (o leitor aceitou as chaves novas).
  ;({ ficha, editor } = await abrirOPactoNoEditor(page))
  await expect(editor.getByRole('checkbox', { name: 'A pergunta 1 é escolha de quem usa' })).toBeChecked()
  await expect(editor.getByLabel('Fórmula nova do dano na resposta Forte', { exact: true })).toHaveValue('Espírito + 40')
  await expect(editor.getByRole('checkbox', { name: 'Sem alvo', exact: true })).toBeChecked()

  // P2: sem o "Sem alvo" (sem alvo não há quem teste), o teste contra uma CD depois do acerto, com a reação antes.
  await editor.getByRole('checkbox', { name: 'Sem alvo', exact: true }).uncheck()
  const oTeste = editor.getByRole('group', { name: 'O teste' })
  await oTeste.scrollIntoViewIfNeeded()
  // As opções são rótulos sobre o rádio escondido (lb-sr-only): o clique é no texto, como a pessoa faz.
  await oTeste.getByText('O alvo testa contra uma CD', { exact: true }).click()
  await editor.getByRole('group', { name: 'Quando testa' }).getByText('Depois do acerto, o alvo reage antes', { exact: true }).click()
  await expect(editor.getByText(/O alvo reage normal \(o d20 de sempre\); quem é acertado testa/).first()).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/p1p3-02-editor-teste-depois-do-acerto-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  ;({ editor } = await abrirOPactoNoEditor(page))
  await expect(editor.getByRole('group', { name: 'Quando testa' }).getByRole('radio', { name: 'Depois do acerto, o alvo reage antes' })).toBeChecked()
})
