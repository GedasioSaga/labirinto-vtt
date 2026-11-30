// O COMEÇO MONTADO À MÃO, SÓ POR CLIQUES (29/11, 4ª leva): o mestre monta o
// começo no editor (o medalhão anel por anel, o painel lampião por lampião, a
// sala das estátuas casa por casa e o labirinto da bolinha desenhado na grade),
// abre o Testar como jogador e a tela do jogador começa daquele jeito, e não
// pelo sorteado. Nenhum estado é posto por código: só cliques e teclas.
// As metas, escritas antes do código: cada começo à mão aparece igual na tela
// do jogador; a sala sem solução é recusada com o aviso na ficha; a sala de 2
// empurrões resolve com 2 cliques de seta; o labirinto de 1 inclinação resolve
// com 1 clique; o medalhão com um anel fora resolve em até 3 teclas.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1660 npx vite --config vite.recreate.config.ts --port 1660 --strictPort
// e os testes reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1660 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-comeco-a-mao.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const EDITOR = '/src/components/puzzles/vitrine/vitrine.html'
const ESPERA = 15_000
const DEPOIS = '../docs/qualidade-de-vida/depois'

async function abrirMecanica(page: Page, nome: string): Promise<void> {
  await page.goto(`${EDITOR}?modelo=fonte`)
  await page.getByRole('radio', { name: nome, exact: true }).click()
}

async function testarComoJogador(page: Page) {
  await page.getByRole('button', { name: 'Testar como jogador' }).click()
  const tela = page.locator('.tpz')
  await expect(tela).toBeVisible({ timeout: ESPERA })
  return tela
}

test('a sala das estátuas montada à mão: sem solução é recusada; a de 2 empurrões vai igual para o jogador e resolve', async ({ page }) => {
  test.setTimeout(90_000)
  await abrirMecanica(page, 'Empurrar estátuas')
  await page.getByRole('radio', { name: '5 x 5', exact: true }).click()
  await page.getByRole('radio', { name: 'Montado à mão', exact: true }).click()
  const grade = page.locator('.pze-es')
  await expect(grade).toBeVisible({ timeout: ESPERA })
  // Apaga o que veio da sala sorteada, casa por casa.
  await page.getByRole('radio', { name: 'Apagar', exact: true }).click()
  const pintadas = grade.locator('[data-estatua], [data-marca], [data-pilar]')
  for (let vez = 0; vez < 60 && (await pintadas.count()) > 0; vez++) await pintadas.first().click()
  await expect(pintadas).toHaveCount(0)
  const casa = (coluna: number, linha: number) => grade.getByRole('button', { name: new RegExp(`^Casa ${coluna}, ${linha}:`) })
  // A marca e a estátua no canto: só empurrando, ela não sai dali.
  await page.getByRole('radio', { name: 'Marca', exact: true }).click()
  await casa(4, 3).click()
  await page.getByRole('radio', { name: 'Estátua', exact: true }).click()
  await casa(5, 5).click()
  await expect(page.getByText(/esta sala não tem solução, e o jogador começa pela sorteada/)).toBeVisible()
  // Tira a do canto e põe duas casas à esquerda da marca (longe da parede, onde a pessoa fica): dois empurrões para a direita.
  await casa(5, 5).click()
  await casa(2, 3).click()
  await expect(page.getByText('Resolve em 2 movimentos, no mínimo. Sem pilares nesta sala.', { exact: true })).toBeVisible()
  // O quadro do editor já mostra a sala montada.
  await expect(page.locator('.pze-palco [data-estatua="11"]')).toBeAttached()
  await page.waitForTimeout(400)
  await grade.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${DEPOIS}/puzzle-estatuas-a-mao-01.png` })

  const tela = await testarComoJogador(page)
  await expect(tela.locator('[data-estatua="11"]')).toBeVisible({ timeout: ESPERA })
  await expect(tela.locator('[data-marca]')).toHaveCount(1)
  await expect(tela.locator('[data-marca="13"]')).toBeAttached()
  await expect(tela.locator('[data-pilar]')).toHaveCount(0)
  await tela.locator('[data-estatua="11"]').click()
  await tela.locator('.qpz-es__seta--direita').click()
  await expect(tela.locator('[data-estatua="12"]')).toBeAttached({ timeout: ESPERA })
  await tela.locator('.qpz-es__seta--direita').click()
  await expect(tela.locator('.qpz-es.is-resolvido')).toBeVisible({ timeout: ESPERA })
})

test('o painel com o começo montado à mão: os lampiões do jogador acendem como o mestre deixou', async ({ page }) => {
  test.setTimeout(90_000)
  await abrirMecanica(page, 'Interruptores com estado')
  await page.getByRole('radio', { name: 'Montado à mão', exact: true }).click()
  const lampioes = page.getByRole('button', { name: /^Lampião \d+ (aceso|apagado) no começo$/ })
  await expect(lampioes.first()).toBeVisible({ timeout: ESPERA })
  // Troca o primeiro lampião; se o começo ficar resolvido ou sem volta, troca o seguinte também.
  const total = await lampioes.count()
  for (let i = 0; i < total; i++) {
    await lampioes.nth(i).click()
    if (!(await page.locator('.pze-nota--perigo').filter({ hasText: /começo/ }).isVisible())) break
  }
  await expect(page.locator('.pze-nota--perigo').filter({ hasText: /começo/ })).toHaveCount(0)
  const doMestre = await lampioes.evaluateAll((botoes) => botoes.map((botao) => / aceso /.test(botao.getAttribute('aria-label') ?? '')))
  const tela = await testarComoJogador(page)
  const doJogador = tela.locator('[data-alavanca]')
  await expect(doJogador).toHaveCount(total, { timeout: ESPERA })
  expect(await doJogador.evaluateAll((botoes) => botoes.map((botao) => /lampião aceso$/.test(botao.getAttribute('aria-label') ?? '')))).toEqual(doMestre)
})

test('o medalhão com o começo montado à mão: um anel fora, e o jogador o põe no lugar pelo teclado', async ({ page }) => {
  test.setTimeout(90_000)
  await abrirMecanica(page, 'Peças giratórias')
  await page.getByRole('radio', { name: 'Montado à mão', exact: true }).click()
  const valores = page.locator('.pze-comeco-anel__valor')
  await expect(valores.first()).toBeVisible({ timeout: ESPERA })
  // Todos os anéis no lugar, menos o de fora, um dente à direita.
  const aneis = await valores.count()
  for (let anel = 0; anel < aneis; anel++) {
    const grupo = page.locator('.pze-comeco-anel').nth(anel)
    for (let volta = 0; volta < 8 && (await grupo.locator('.pze-comeco-anel__valor').textContent()) !== 'no lugar'; volta++) {
      await grupo.getByRole('button', { name: /girar o começo para a direita/ }).click()
    }
  }
  await page.locator('.pze-comeco-anel').first().getByRole('button', { name: /girar o começo para a direita/ }).click()
  await expect(valores.first()).toHaveText('45°')
  await expect(page.locator('.pze-nota--perigo').filter({ hasText: /começo|lugar/ })).toHaveCount(0)

  const tela = await testarComoJogador(page)
  const anel = tela.locator('[data-anel="0"]')
  await expect(anel).toBeVisible({ timeout: ESPERA })
  await anel.focus()
  await page.keyboard.press('ArrowLeft')
  // O sentido do giro da tela pode ser o contrário do da ficha: então mais dois para o outro lado.
  if (!(await tela.locator('.tpz__estado').filter({ hasText: 'Resolvido' }).isVisible())) {
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
  }
  await expect(tela.locator('.tpz__estado')).toContainText('Resolvido', { timeout: ESPERA })
})

test('o labirinto da bolinha desenhado à mão: sem paredes de dentro, a saída a uma inclinação, e o jogador resolve num clique', async ({ page }) => {
  test.setTimeout(90_000)
  await abrirMecanica(page, 'Labirinto da bolinha')
  await page.getByRole('button', { name: 'Labirinto desenhado à mão' }).click()
  const desenho = page.locator('.pze-lb')
  await expect(desenho).toBeVisible({ timeout: ESPERA })
  const lado = Number(/(\d+) por/.exec((await desenho.getAttribute('aria-label')) ?? '')?.[1] ?? 0)
  expect(lado).toBeGreaterThan(2)
  await page.getByRole('button', { name: 'Tirar as paredes de dentro' }).click()
  const casa = (x: number, y: number) => desenho.getByRole('button', { name: new RegExp(`^Casa ${x}, ${y}:`) })
  // A primeira linha sem buracos; o começo no canto de cima à esquerda e a saída no da direita.
  await page.getByRole('radio', { name: 'Apagar', exact: true }).click()
  for (let x = 1; x <= lado; x++) await casa(x, 1).click()
  await page.getByRole('radio', { name: 'Começo', exact: true }).click()
  await casa(1, 1).click()
  await page.getByRole('radio', { name: 'Saída', exact: true }).click()
  await casa(lado, 1).click()
  await expect(casa(1, 1)).toHaveAccessibleName(/começo/)
  await expect(casa(lado, 1)).toHaveAccessibleName(/saída/)
  await expect(page.getByText(/A saída se alcança em 1 inclinaç/)).toBeVisible()

  const tela = await testarComoJogador(page)
  await tela.getByRole('button', { name: 'Inclinar para a direita' }).click()
  await expect(tela.locator('.qpz-bl.is-resolvido')).toBeVisible({ timeout: ESPERA })
})

test('a recusa "Não encaixa aqui." some na hora em que o fusível certo entra, e não segundos depois', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/src/player/puzzle/vitrine/vitrine.html?puzzle=luzesFusivelFora')
  const caixa = page.locator('.qpz-int__fusivel[data-alvo="encaixe"]')
  const aviso = page.locator('.tpz-aviso')
  const daMochila = (nome: string) => page.locator('.tpz-mochila').getByRole('button', { name: nome, exact: true })
  await expect(caixa).toBeVisible({ timeout: ESPERA })
  // A corda não é o fusível: a recusa aparece.
  await daMochila('Corda de cânhamo').click()
  await caixa.click()
  await expect(aviso).toContainText(/não encaixa/i, { timeout: ESPERA })
  await expect(aviso).toHaveAttribute('data-visivel', 'true')
  // O fusível certo, no tempo de gente (~250 ms por clique): bem antes dos 2,6 s do aviso.
  await page.waitForTimeout(250)
  await daMochila('Fusível de rosca de latão').click()
  await page.waitForTimeout(250)
  await caixa.click()
  await expect(caixa).toHaveCount(0, { timeout: ESPERA })
  await expect(aviso).not.toHaveAttribute('data-visivel', 'true', { timeout: 500 })
})