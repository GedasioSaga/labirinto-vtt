// JORNADA SÓ POR CLIQUES DAS PEÇAS P4 A P6 (migração das habilidades, docs/design/migracao-habilidades/PLANO.md §6): no livro, o
// mestre abre o Pacto Variável da Lyra do Pacto (persona inventada do laboratório) no editor da técnica e:
// - P5, em "Pôr peça": põe o "Selo pelas respostas" (`PecaSeloPelasRespostas.tsx`), sobe o máximo de turnos para 5, liga a
//   pergunta do atributo e o reforço do Atacar;
// - P6, em "Pôr peça": põe o Imbuir e marca "Vale sem ligar a técnica" (`PecaImbuir.tsx`);
// salva, reabre e confere que as duas voltaram do disco (o leitor aceitou); depois, em "Efeitos" (`BlocoDosEfeitos.tsx`),
// confere que "Sobe a Parte da forma" fica apagada com o motivo (P4: a técnica com dano não sobe a Parte; desde `7c53e674b`
// o editor apaga a caixa em vez de deixar marcar e recusar no Salvar; o liga e desliga sem dano é do `BlocoDosEfeitos.migracao.test.tsx`).
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO: com o editor de antes (sem a peça nova no catálogo), o botão "Selo pelas respostas" do "Pôr peça" não existe;
// e com o `BlocoDosEfeitos.tsx` sem o motivo do dano (o de antes de `7c53e674b`), a caixa "Sobe a Parte da forma" não apaga.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-p4p6-pelo-editor.spec.ts --workers=1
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

test('o mestre põe o selo pelas respostas, o Imbuir sem ligar e o sobe a Parte no Pacto, pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGP46')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: LYRA }).getByRole('button', { name: 'Abrir ficha' }).first().click()

  // P5: o selo pelas respostas, com o máximo de turnos, o atributo e o reforço do Atacar.
  let { ficha, editor } = await abrirOPactoNoEditor(page)
  const porPeca = editor.getByRole('group', { name: 'Pôr peça' })
  await porPeca.scrollIntoViewIfNeeded()
  await porPeca.getByRole('button', { name: /^Selo pelas respostas/ }).click()
  const maximo = editor.getByLabel('Máximo de turnos', { exact: true })
  await maximo.scrollIntoViewIfNeeded()
  await maximo.click()
  await maximo.press('Control+A')
  await maximo.pressSequentially('5', { delay: 40 })
  await maximo.press('Tab')
  await editor.getByRole('checkbox', { name: 'Pergunta qual atributo ganha' }).check()
  await editor.getByRole('checkbox', { name: 'Reforça o Atacar do dono enquanto o selo está num aliado' }).check()
  await expect(editor.getByLabel('Golpes do Atacar reforçado', { exact: true })).toHaveValue('3')

  // P6: o Imbuir sem ligar.
  await porPeca.scrollIntoViewIfNeeded()
  await porPeca.getByRole('button', { name: /^Imbuir/ }).click()
  const semLigar = editor.getByRole('checkbox', { name: /^Vale sem ligar a técnica/ })
  await semLigar.scrollIntoViewIfNeeded()
  await semLigar.check()
  await page.screenshot({ path: `${PROVAS}/p4p6-01-editor-selo-pelas-respostas-e-imbuir-sem-ligar-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reaberto: as duas voltaram do disco (o leitor aceitou as chaves novas).
  ;({ ficha, editor } = await abrirOPactoNoEditor(page))
  await expect(editor.getByLabel('Máximo de turnos', { exact: true })).toHaveValue('5')
  await expect(editor.getByRole('checkbox', { name: 'Pergunta qual atributo ganha' })).toBeChecked()
  await expect(editor.getByRole('checkbox', { name: 'Reforça o Atacar do dono enquanto o selo está num aliado' })).toBeChecked()
  await expect(editor.getByRole('checkbox', { name: /^Vale sem ligar a técnica/ })).toBeChecked()

  // O Imbuir entrou pedindo "Ligar e manter"; sem ligar, ele vale em qualquer Ação: volta ao Ataque (e os Efeitos aparecem).
  const acao = editor.getByRole('radiogroup', { name: 'Ação' })
  await acao.scrollIntoViewIfNeeded()
  await acao.getByText('Gasta a ação simples da vez.', { exact: true }).click()
  await expect(acao.getByRole('radio', { name: /^Ataque Simples/ })).toBeChecked()

  // P4: com o dano do Pacto, a caixa dos Efeitos fica apagada e diz por quê (a leitura não deixa salvar com ela).
  const sobe = editor.getByRole('checkbox', { name: 'Sobe a Parte da forma: liga a Parte seguinte do grupo' })
  await sobe.scrollIntoViewIfNeeded()
  await expect(sobe).toBeDisabled()
  await expect(sobe).not.toBeChecked()
  await expect(editor.getByText('Liga a Parte seguinte no lugar do golpe: tire o dano antes.', { exact: true })).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/p4p6-02-editor-sobe-a-parte-1280.png` })

  // O Imbuir sem ligar num Ataque volta do disco (fora do "Ligar e manter" só ele entra).
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  ;({ editor } = await abrirOPactoNoEditor(page))
  await expect(editor.getByRole('radiogroup', { name: 'Ação' }).getByRole('radio', { name: /^Ataque Simples/ })).toBeChecked()
  await expect(editor.getByRole('checkbox', { name: /^Vale sem ligar a técnica/ })).toBeChecked()
})
