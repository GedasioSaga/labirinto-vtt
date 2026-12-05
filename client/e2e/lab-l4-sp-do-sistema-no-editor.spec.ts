// JORNADA SÓ POR CLIQUES (L4 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L4, "Ficou da
// 9b-FOR/EMQ/ACU" (c), FOR 4; linha 9b da fila): o bloco 6 (o dano) no editor da técnica, num sistema do MESTRE com o
// atributo "SP". O mestre faz o sistema pela tela, como faria: Configurações do mapa › Sistema de RPG › Escolher sistema ›
// Novo sistema › Copiar de One Piece › "Copiar e editar", o nome "Mar do Super Poder" e, em Atributos, "+ Atributo" com o
// Super Poder (SP); salva e escolhe o sistema para a aventura. No mundo do livro dele (Grupo › Jogadores › "Abrir o mundo
// do…"), abre o Golpe Sangrento do Brakka no editor: na fórmula do dano escreve "SP + 10" e o editor avisa que o "SP" é
// atributo do sistema (a fórmula lê o atributo, não o SP da batalha); depois troca para "Pela vida" (antes "Pela vida do alvo", que mentia com o "De quem usa"), "A que falta"
// e "De quem usa", e a dica diz que o app lê a vida de quem usa na hora do golpe. Nenhum setState: o disco é de mentira
// (helpers/laboratorio.ts), o resto é clique e teclado.
//
// VERMELHO: com o aviso das variáveis escondidas desligado (`escondidas` vazio em CampoDeDano.tsx), o editor não diz
// '"SP" é atributo do sistema'. E no app de antes (bloco 18) o clique em "Pela vida" não achava a opção, que se chamava
// "Pela vida do alvo" mesmo com o "De quem usa" marcado.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l4-sp-do-sistema-no-editor.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Page } from '@playwright/test'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const SISTEMA = 'Mar do Super Poder'
const BRAKKA = 'Brakka'

/** O mestre faz o sistema dele pela tela: cópia do One Piece com o atributo novo Super Poder (SP), e o escolhe. */
async function criarOSistemaComSP(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Configurações do mapa' }).click()
  const config = page.getByRole('dialog', { name: 'Configurações do mapa' })
  await config.getByRole('button', { name: 'Sistema de RPG' }).click()
  await config.getByRole('button', { name: /^(Escolher|Trocar) sistema/ }).click()
  await page.getByRole('button', { name: /Novo sistema/ }).click()
  await page.getByLabel('Copiar de…').selectOption({ label: 'One Piece' })
  await page.getByRole('button', { name: 'Copiar e editar' }).click()
  const editor = page.locator('.lb-sistema-editor')
  await editor.getByRole('textbox', { name: 'Nome' }).first().fill(SISTEMA)
  await editor.getByRole('button', { name: /^Atributos/ }).click()
  await editor.getByRole('button', { name: '+ Atributo' }).click()
  const novo = editor.locator('.lb-sistema-editor__linha').last()
  await novo.getByRole('textbox', { name: 'Nome' }).fill('Super Poder')
  await novo.getByRole('textbox', { name: 'Abreviação' }).fill('SP')
  await editor.getByRole('button', { name: 'Salvar', exact: true }).click()
  // Salvo, o rascunho fica igual ao disco: o botão de sair volta a ser "Fechar" (sem pergunta).
  await editor.getByRole('button', { name: 'Fechar', exact: true }).last().click()
  await expect(editor).toHaveCount(0)
  // Na grade, o cartão do sistema novo escolhe ele para a aventura.
  await page.getByRole('button', { name: new RegExp(`^${SISTEMA}`) }).first().click()
  await expect(config.getByText(SISTEMA, { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(config).toHaveCount(0)
}

test('no sistema do mestre com o atributo SP, o editor do dano avisa que o "SP" é o atributo e a vida que falta de quem usa tem a dica', async ({ page }) => {
  test.setTimeout(400_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDoLaboratorio(page, 'LAB4SP')
  await criarOSistemaComSP(page)

  // O mundo do livro do sistema do mestre, pelo editor: Grupo › Jogadores › "Abrir o mundo do…".
  await page.getByRole('tab', { name: 'Grupo' }).click()
  await page.getByRole('button', { name: /^Jogadores/, expanded: false }).click()
  await page.getByRole('button', { name: `Abrir o mundo do ${SISTEMA}` }).click()
  // Jogadores › Brakka › Abrir ficha › Editar › o Golpe Sangrento no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: BRAKKA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: BRAKKA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Golpe Sangrento no editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()

  // A fórmula com o "SP": o sistema tem o atributo Super Poder (SP), e ele vence o SP da batalha.
  const formula = editor.getByRole('textbox', { name: 'Fórmula do dano' })
  await formula.click()
  await formula.press('Control+A')
  await formula.pressSequentially('SP + 10')
  await expect(editor, 'o editor deveria avisar que o "SP" é o atributo do sistema').toContainText('"SP" é atributo do sistema: a fórmula lê o atributo, não a variável da batalha.')
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${PROVAS}/L4-FOR4-01-sp-e-atributo-do-sistema-no-editor-1280.png`, animations: 'disabled' })

  // Pela vida: a que falta, de quem usa.
  await editor.getByText('Pela vida', { exact: true }).click()
  await expect(editor.getByRole('radio', { name: 'Pela vida', exact: true })).toBeChecked()
  await editor.getByText('A que falta', { exact: true }).click()
  await editor.getByText('De quem usa', { exact: true }).click()
  await expect(editor.getByRole('radio', { name: 'A que falta' })).toBeChecked()
  await expect(editor.getByRole('radio', { name: 'De quem usa' })).toBeChecked()
  await expect(editor).toContainText('O app lê a vida de quem usa na hora do golpe.')
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${PROVAS}/L4-FOR4-02-vida-que-falta-de-quem-usa-no-editor-1280.png`, animations: 'disabled' })
})
