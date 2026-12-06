// JORNADA SÓ POR CLIQUES DO FECHAMENTO DA RODADA 2 DAS TRANSFORMAÇÕES (docs/design/transformacoes/PLANO.md, pendência 29): a
// forma Carregada ligada na Arena. No livro, o mestre abre a ficha do Kael Dragão, cria a Transformação "Modo Sábio" pelo tipo
// Carregada ("Para ligar, precisa: Concentração 2", gasta ao ligar) e salva. Na Arena de testes, contra a Rosa: sem carga, o
// Ativar da Modo Sábio fica apagado e diz o que falta; o Kael Concentra em duas vezes dele e, na 3ª, liga a forma pelo menu.
//
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts), o resto é clique e tecla.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacao-carregada-arena.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/transformacoes/provas'
const KAEL = 'Kael Dragão'
const FORMA = 'Modo Sábio'

test('na Arena, a Modo Sábio (Carregada, Concentração 2) fica apagada sem carga e liga depois de o Kael Concentrar duas vezes', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABF3C')

  // O livro: a Modo Sábio pelo tipo Carregada (2 cargas, gasta ao ligar).
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('tab', { name: /^Transformações/ }).click()
  await ficha.getByRole('button', { name: '+ Transformação' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByLabel('Nome', { exact: true }).fill(FORMA)
  const carregada = editor.getByRole('group', { name: 'Começar de um tipo' }).getByRole('button', { name: 'Carregada', exact: true })
  await carregada.click()
  await expect(carregada).toHaveAttribute('aria-pressed', 'true')
  await expect(editor.getByRole('spinbutton', { name: 'Cargas de Concentração' })).toHaveValue('2')
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: o Kael Dragão contra a Rosa.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${KAEL} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // Sem carga: o Ativar apagado, com o que falta.
  await vezDe(page, KAEL)
  const painel = await abrirAForma(page)
  await expect(painel.getByRole('button', { name: /^Ativar/ })).toBeDisabled()
  await expect(painel).toContainText(/concentração 2/i)
  await page.screenshot({ path: `${PROVAS}/F3-01-arena-carregada-sem-carga-1280.png` })
  // Voltar do painel à lista das formas, e Voltar de novo ao menu da vez.
  await painel.getByRole('button', { name: /^Voltar/ }).click()
  await expect(page.getByRole('list', { name: 'Transformações' })).toBeVisible()
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()

  // Concentrar em duas vezes do Kael.
  for (let vez = 1; vez <= 2; vez += 1) {
    if (vez > 1) await vezDe(page, KAEL)
    await page.getByRole('list', { name: `Ações de ${KAEL}` }).getByRole('button', { name: /^Concentrar/ }).click()
    await expect(registro.getByRole('listitem').filter({ hasText: new RegExp(`${KAEL}.*[Cc]oncentr`) })).toHaveCount(vez)
    await passarAVez(page)
  }

  // Na 3ª vez, a forma liga pelo menu e gasta as 2 cargas.
  await vezDe(page, KAEL)
  const pronta = await abrirAForma(page)
  const livre = pronta.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  const ativar = pronta.getByRole('button', { name: /^Ativar/ })
  await expect(ativar).toBeEnabled()
  await ativar.click()
  await expect(pronta).toBeHidden()
  await expect(registro.getByRole('listitem').filter({ hasText: KAEL }).filter({ hasText: FORMA })).toHaveCount(1)
  await page.screenshot({ path: `${PROVAS}/F3-02-arena-carregada-ligada-1280.png` })
  // Ligada: o mesmo painel agora oferece o Desfazer.
  const ligada = await abrirAForma(page)
  await expect(ligada.getByRole('button', { name: /^Desfazer a forma/ })).toBeVisible()
})

/** Abre o painel da Modo Sábio pelo menu Transformação. */
async function abrirAForma(page: Page) {
  await page.getByRole('button', { name: /^Transformação/ }).first().click()
  await page.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${FORMA}`) }).click()
  const painel = page.getByRole('form', { name: FORMA })
  await expect(painel).toBeVisible()
  return painel
}

/** O "Passar a vez" do mestre, esperando a vez mudar. */
async function passarAVez(page: Page): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  const agora = (await quem.textContent()) ?? ''
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await expect(quem).not.toHaveText(agora)
}

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passarAVez(page)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
