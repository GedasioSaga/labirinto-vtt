// JORNADA SÓ POR CLIQUES DA ETAPA T2 DAS TRANSFORMAÇÕES (docs/design/transformacoes/PLANO.md): o editor da forma em 3 eixos.
// No livro, o mestre abre a ficha do Kael Dragão, cria uma Transformação nova ("+ Transformação"), dá o nome Escamas e
// clica no tipo "Em níveis": o tipo preenche o grupo e o "desce e cobra a Parte de baixo", e a frase do topo ("O que o app
// vai fazer") diz isso. Salva e, na Arena de testes, o Kael liga a Escamas pelo menu; o registro mostra que ligou. Depois o
// mestre volta ao editor, troca o Jeito para "Sozinha, por gatilho" e a Passiva que o app mantém por baixo aparece na
// lista com o chip "da forma Escamas". Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO (visto em 06/12, antes da T2): o grupo "Começar de um tipo" não existe no editor (`element(s) not found` no
// botão "Em níveis").
//
// COMO RODAR: LAB_PORTA=1466 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-editor-da-forma.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/transformacoes/provas'
const KAEL = 'Kael Dragão'
const FORMA = 'Escamas'

test('o mestre cria a Escamas pelo tipo "Em níveis", vê a frase, liga na Arena e, com o gatilho, a Passiva ganha o chip da forma', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABT2')

  // O livro: Jogadores › Kael Dragão › Abrir ficha › Editar › Transformações › + Transformação.
  const ficha = await abrirAFichaEmEdicao(page)
  await ficha.getByRole('tab', { name: /^Transformações/ }).click()
  await ficha.getByRole('button', { name: '+ Transformação' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByLabel('Nome', { exact: true }).fill(FORMA)

  // T2: o tipo "Em níveis" é ponto de partida: preenche o grupo e o "desce e cobra", e a frase diz isso.
  const tipos = editor.getByRole('group', { name: 'Começar de um tipo' })
  await tipos.getByRole('button', { name: 'Em níveis', exact: true }).click()
  await expect(tipos.getByRole('button', { name: 'Em níveis', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(editor.getByRole('radio', { name: 'desce e cobra a Parte de baixo' })).toBeChecked()
  await expect(editor.getByRole('textbox', { name: 'Grupo da forma' })).toHaveValue(FORMA)
  const frase = editor.getByRole('region', { name: 'O que o app vai fazer' })
  await expect(frase).toContainText(`troca com as formas do grupo ${FORMA}`)
  await expect(frase).toContainText('desce para a Parte de baixo e paga o custo dela')
  await tipos.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/T2-01-editor-em-3-eixos-tipo-em-niveis-1280.png` })
  // O selo de navegação leva à parte 'Como acaba' (o grupo e o 'desce e cobra' que o tipo preencheu).
  await editor.getByRole('navigation', { name: 'Partes da forma' }).getByRole('button', { name: 'Acaba' }).click()
  await expect(editor.getByRole('group', { name: 'Como acaba' })).toBeInViewport()
  await page.screenshot({ path: `${PROVAS}/T2-02-editor-parte-como-acaba-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: o Kael Dragão contra o Recruta; o Kael liga a Escamas pelo menu.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${KAEL} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Recruta no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  await vezDe(page, KAEL)
  await page.getByRole('button', { name: /^Transformação/ }).first().click()
  await page.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${FORMA}`) }).click()
  const painel = page.getByRole('form', { name: FORMA })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden()
  await expect(page.getByRole('list', { name: 'Registro da batalha' }).getByRole('listitem').filter({ hasText: new RegExp(`${KAEL} ativa ${FORMA}`) }).first()).toBeVisible()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${PROVAS}/T2-03-arena-escamas-ligada-1280.png` })

  // O Jeito "Sozinha, por gatilho": o Salvar cria a Passiva por baixo, e a lista mostra de que forma ela é.
  await page.getByRole('button', { name: 'Sair da arena' }).click()
  const deNovo = await abrirAFichaEmEdicao(page)
  await deNovo.getByRole('button', { name: `Abrir ${FORMA} no editor` }).click()
  await editor.getByRole('group', { name: 'Jeito' }).locator('label').filter({ hasText: 'Sozinha, por gatilho' }).click()
  await expect(editor.getByRole('radio', { name: 'Sozinha, por gatilho' })).toBeChecked()
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await deNovo.getByRole('tab', { name: /^Habilidades/ }).click()
  const passiva = deNovo.getByRole('listitem').filter({ hasText: `${FORMA}: liga sozinha` }).first()
  await expect(passiva.getByText(`da forma ${FORMA}`, { exact: true })).toBeVisible()
})

/** Jogadores › Kael Dragão › Abrir ficha › Editar: a ficha em edição. */
async function abrirAFichaEmEdicao(page: Page) {
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  return ficha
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
