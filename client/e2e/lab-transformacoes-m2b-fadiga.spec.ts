// JORNADA SÓ POR CLIQUES DA ETAPA M2b DAS TRANSFORMAÇÕES (docs/design/transformacoes/PLANO.md, pendências 1 e 2): a Fadiga
// em % e o atributo que multiplica, montados no editor e vistos na batalha. No livro, o mestre abre a ficha do Kael Dragão
// (HP 500, SP 200, Agilidade 20, Espírito 50), cria a Transformação "Exaustão", põe a Agilidade em "Multiplica" 150%, e em
// "Depois" liga a Fadiga com "Perde uma parte de todos os atributos" (50%) e "Também o máximo de HP e SP". A frase do topo
// diz isso. Na Arena de testes, o Kael liga a Exaustão e a desfaz: a Fadiga chega com a metade de cada atributo contada SEM
// a forma (Agilidade -10, e não -15) e a metade dos máximos (HP máx. -250, SP máx. -100), e a carta do Kael fica com
// "HP 250 de 250". Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO (visto em 06/12, com o editor de antes da M2b): a caixa "Também o máximo de HP e SP" não existe
// (`locator.click: Timeout 15000ms exceeded` no checkbox).
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacoes-m2b-fadiga.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/transformacoes/provas'
const KAEL = 'Kael Dragão'
const FORMA = 'Exaustão'

test('o mestre monta a Exaustão (Agilidade x1,5 e Fadiga de 50% também nos máximos) e, na Arena, a Fadiga tira a metade sem a forma', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABM2B')

  // O livro: Jogadores › Kael Dragão › Abrir ficha › Editar › Transformações › + Transformação.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('tab', { name: /^Transformações/ }).click()
  await ficha.getByRole('button', { name: '+ Transformação' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByLabel('Nome', { exact: true }).fill(FORMA)

  // Status temporário: a forma nova já vem com "Agilidade, Soma, +20"; a linha passa de Soma a Multiplica, 150%.
  const linhaDaAgilidade = editor.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Tirar Agilidade' }) })
  await linhaDaAgilidade.getByRole('combobox', { name: 'Muda: como muda' }).selectOption({ label: 'Multiplica' })
  const quantos = linhaDaAgilidade.getByRole('spinbutton', { name: 'Muda: quantos %' })
  await quantos.fill('150')
  await quantos.press('Tab')

  // Depois: a Fadiga (a forma nova já pode vir com ela: o check só clica se estiver desmarcada), a parte de todos os
  // atributos (50% de partida) e também os máximos.
  await editor.getByRole('navigation', { name: 'Partes da forma' }).getByRole('button', { name: 'Depois', exact: true }).click()
  await editor.getByRole('checkbox', { name: 'Quando acaba, vem' }).check()
  await editor.getByRole('checkbox', { name: 'Perde uma parte de todos os atributos' }).check()
  await expect(editor.getByRole('spinbutton', { name: 'Quanto a Fadiga tira, em %' })).toHaveValue('50')
  await editor.getByRole('checkbox', { name: 'Também o máximo de HP e SP' }).check()
  const frase = editor.getByRole('region', { name: 'O que o app vai fazer' })
  await expect(frase).toContainText('perde 50% de todos os atributos e do máximo de HP e SP')
  await expect(frase).toContainText('x1,5 de Agilidade')
  await editor.getByRole('group', { name: 'Depois', exact: true }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/M2b-01-editor-fadiga-nos-maximos-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: o Kael Dragão contra o Recruta; o Kael liga a Exaustão e a desfaz.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${KAEL} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Recruta no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  await vezDe(page, KAEL)
  await abrirAForma(page)
  const painel = page.getByRole('form', { name: FORMA })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden()
  await abrirAForma(page)
  await painel.getByRole('button', { name: /^Desfazer a forma/ }).click()

  // A Fadiga: a metade de cada atributo sem a forma (Agilidade 20 -> -10, Espírito 50 -> -25) e a metade dos máximos.
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  const linha = registro.getByRole('listitem').filter({ hasText: 'HP máx. -250' }).first()
  await expect(linha).toContainText(/AGI -10/i)
  await expect(linha).toContainText(/ESP -25/i)
  await expect(linha).toContainText('SP máx. -100')
  await expect(page.locator(`[aria-label*="${KAEL}"][aria-label*="HP 250 de 250"][aria-label*="Fadiga"]`).first()).toBeAttached()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${PROVAS}/M2b-02-arena-fadiga-com-a-metade-1280.png` })
})

/** Abre o painel da forma pelo menu Transformação. */
async function abrirAForma(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Transformação/ }).first().click()
  await page.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${FORMA}`) }).click()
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
