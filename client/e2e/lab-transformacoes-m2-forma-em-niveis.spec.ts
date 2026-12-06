// JORNADA SÓ POR CLIQUES DAS TRANSFORMAÇÕES, etapas M1 e M2 (docs/design/transformacoes/PLANO.md; pendência 2 do M1): no
// livro, o mestre abre o Fogo 1 do Kael Dragão no editor e, na Transformação (`PecaTransformacao.tsx`), marca "Não deixa
// desligar antes do fim da batalha" (M1, D12), escolhe "desce e cobra a Parte de baixo" (M2, D5), marca "As mesmas técnicas
// valem em todos os níveis do grupo" (M2, D5: o Sopro passa a valer no Fogo 2 também) e tranca a Patada enquanto dura (M2).
// Na Arena de testes, o Kael liga o Fogo 1 pelo menu: o Desfazer fica apagado com "Fogo 1 só desliga no fim da batalha" e a
// Patada fica apagada nas Habilidades com "fora da forma Fogo 1". Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO (visto em 06/12): com o "Tranca enquanto dura" do editor desligado à mão (o `onPor` gravando `false`), o chip
// "Destrancar Patada" não aparece no editor (`element(s) not found`); os outros três controles já passavam por cliques.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacoes-m2-forma-em-niveis.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/transformacoes/provas'
const KAEL = 'Kael Dragão'

test('o mestre trava o Fogo 1, liga o "desce e cobra", põe o Sopro no grupo e tranca a Patada; na Arena o Desfazer e a Patada ficam apagados com o motivo', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABTM2')

  // O livro: Jogadores › Kael Dragão › Abrir ficha › Editar › Fogo 1 no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Fogo 1 no editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  const travada = editor.getByRole('checkbox', { name: 'Não deixa desligar antes do fim da batalha' })
  await travada.click()
  await expect(travada).toBeChecked()
  await editor.getByRole('group', { name: 'Sem recurso para pagar a vez' }).locator('label').filter({ hasText: 'desce e cobra' }).click()
  await expect(editor.getByRole('radio', { name: 'desce e cobra a Parte de baixo' })).toBeChecked()
  const noGrupo = editor.getByRole('checkbox', { name: 'As mesmas técnicas valem em todos os níveis do grupo' })
  await noGrupo.click()
  await expect(noGrupo).toBeChecked()
  await editor.getByRole('combobox', { name: 'Técnica trancada' }).selectOption({ label: 'Patada' })
  await expect(editor.getByRole('button', { name: 'Destrancar Patada' })).toBeVisible()
  await editor.getByRole('button', { name: 'Destrancar Patada' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/M2-01-editor-fogo-1-travada-niveis-e-tranca-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: o Kael Dragão contra o Recruta; o Kael liga o Fogo 1 pelo menu (ação livre).
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${KAEL} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Recruta no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await vezDe(page, KAEL)
  await abrirAForma(page, 'Fogo 1')
  const painel = page.getByRole('form', { name: 'Fogo 1' })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  // Sem motivo para não ligar (o texto aparece na falha, se houver).
  await expect(painel.locator('.bt-forma__motivo')).toHaveText([])
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden()

  // M1 (D12): o Desfazer apagado com o motivo.
  await abrirAForma(page, 'Fogo 1')
  await expect(painel.getByRole('button', { name: /^Desfazer a forma/ })).toBeDisabled()
  await expect(painel.getByText('Fogo 1 só desliga no fim da batalha')).toBeVisible()
  await painel.getByRole('button', { name: /^Voltar/ }).click()
  await voltarAsAcoes(page)

  // M2: a Patada trancada pelo Fogo 1, apagada com o motivo; o Sopro (da forma) segue clicável.
  await page.getByRole('list', { name: `Ações de ${KAEL}` }).getByRole('button', { name: /^Habilidades/ }).click()
  const patada = page.getByRole('button', { name: /^Patada/ }).first()
  await expect(patada).toHaveAttribute('aria-disabled', 'true')
  await expect(patada).toContainText('fora da forma Fogo 1')
  await expect(page.getByRole('button', { name: /^Sopro/ }).first()).not.toHaveAttribute('aria-disabled', 'true')
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${PROVAS}/M2-02-arena-patada-trancada-pelo-fogo-1-1280.png` })
})

/** Abre o painel da forma pelo menu Transformação. */
async function abrirAForma(page: Page, nome: string): Promise<void> {
  await page.getByRole('button', { name: /^Transformação/ }).first().click()
  await page.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${nome}`) }).click()
}

/** Volta do painel da forma às ações da vez, como a pessoa: o Voltar de cada tela (ou o Esc), até a lista aparecer. */
async function voltarAsAcoes(page: Page): Promise<void> {
  const acoes = page.getByRole('list', { name: `Ações de ${KAEL}` })
  for (let passo = 0; passo < 3 && !(await acoes.isVisible()); passo += 1) {
    const voltar = page.getByRole('button', { name: 'Voltar', exact: true }).first()
    if (await voltar.isVisible()) await voltar.click()
    else await page.keyboard.press('Escape')
  }
  await expect(acoes).toBeVisible()
}

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
