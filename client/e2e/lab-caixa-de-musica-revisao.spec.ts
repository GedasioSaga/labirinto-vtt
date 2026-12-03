// REVISÃO DA CAIXA DE MÚSICA NO NAVEGADOR (29/11, as sobras da leva da caixa):
// o teclado no tambor, o movimento reduzido, a caixa sem partitura, o painel do
// desafio do mestre e a miniatura de Meus puzzles, o Testar como jogador, a casa
// tracejada do fusível e da peça deslizante no quadro do editor, e o print 03
// (a ficha) sem pegar o seletor no meio da troca. Cada teste confere o que dá
// para conferir sozinho e grava o print em tmp/rel-puzzles-2/revisao/ para os
// olhos; o print 03 refeito vai para docs/qualidade-de-vida/depois/.
//
//   LAB_PORTA=1660 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-caixa-de-musica-revisao.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const VITRINE = '/src/player/puzzle/vitrine/vitrine.html'
const EDITOR = '/src/components/puzzles/vitrine/vitrine.html'
const ESPERA = 15_000
const PASTA = '../tmp/rel-puzzles-2/revisao'

const titulo = (page: Page) => page.locator('.qpz-cm__titulo')
const focado = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('aria-label') ?? '')

async function semAnimacao(page: Page): Promise<void> {
  await page.waitForFunction(() => document.getAnimations().every((animacao) => animacao.playState !== 'running'))
}

test('o teclado no tambor: Tab chega a um furo, as setas andam e Espaço e Enter põem e tiram', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${VITRINE}?puzzle=caixaDeMusica`)
  await expect(titulo(page)).toHaveText('Caixa de música', { timeout: ESPERA })
  let nome = ''
  for (let i = 0; i < 40 && !/^Passo \d+, /.test(nome); i++) {
    await page.keyboard.press('Tab')
    nome = await focado(page)
  }
  expect(nome, 'o Tab não chegou a nenhum furo').toMatch(/^Passo 1, /)
  // O foco anda no próximo quadro depois da seta: ler na hora pegava o furo de antes ('Received: "Passo 1, Dó"', F3 (d)).
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => focado(page)).toMatch(/^Passo 2, /)
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => focado(page)).not.toBe(nome.replace('Passo 1', 'Passo 2'))
  await page.keyboard.press('End')
  await expect.poll(() => focado(page)).toMatch(/^Passo 8, /)
  await page.keyboard.press('Home')
  await expect.poll(() => focado(page)).toMatch(/^Passo 1, /)
  const furo = page.locator('.qpz-cm__furo:focus')
  const antes = await furo.getAttribute('aria-pressed')
  await page.keyboard.press('Space')
  await expect(furo).toHaveAttribute('aria-pressed', antes === 'true' ? 'false' : 'true')
  await page.screenshot({ path: `${PASTA}/1-teclado-no-tambor.png` })
  await page.keyboard.press('Enter')
  await expect(furo).toHaveAttribute('aria-pressed', antes ?? 'false')
  await expect(page.locator('.qpz-cm__leitor')).toContainText('Pino')
})

test('movimento reduzido: a manivela não corre o tambor, a coluna lida acende', async ({ page }) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`${VITRINE}?puzzle=caixaDeMusica`)
  await expect(titulo(page)).toHaveText('Caixa de música', { timeout: ESPERA })
  await page.locator('.qpz-cm__painel').getByRole('button', { name: 'Girar a manivela' }).click()
  const amostras = await page.evaluate(
    () =>
      new Promise<{ tira: string; coluna: number }[]>((pronto) => {
        const lidas: { tira: string; coluna: number }[] = []
        const vez = window.setInterval(() => {
          const faixa = document.querySelector('.qpz-cm__faixa')
          const leitura = document.querySelector('.qpz-cm__leitura')
          lidas.push({ tira: faixa === null ? 'sem' : getComputedStyle(faixa).transform, coluna: leitura === null ? -1 : Number(getComputedStyle(leitura).opacity) })
          if (lidas.length >= 20) {
            window.clearInterval(vez)
            pronto(lidas)
          }
        }, 100)
      }),
  )
  expect(amostras.every((amostra) => amostra.tira === 'none' || amostra.tira === 'matrix(1, 0, 0, 1, 0, 0)')).toBe(true)
  expect(amostras.some((amostra) => amostra.coluna > 0.2)).toBe(true)
  await page.screenshot({ path: `${PASTA}/2-movimento-reduzido.png` })
})

test('a caixa sem partitura: a tampa vazia avisa, e não há Ouvir a partitura', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${VITRINE}?puzzle=caixaDeMusicaSemPartitura`)
  await expect(titulo(page)).toHaveText('Caixa de música', { timeout: ESPERA })
  // A linha de estado também diz isso; o aviso que conta é o da tampa.
  await expect(page.locator('.qpz-cm__sem-partitura')).toHaveText('A partitura não está na tampa.')
  await expect(page.getByRole('button', { name: 'Ouvir a partitura' })).toHaveCount(0)
  await expect(page.locator('.qpz-cm__pauta')).toHaveCount(0)
  await page.screenshot({ path: `${PASTA}/3-sem-partitura.png` })
  // A folha do tambor largo (16 passos) cabe dentro do friso da tampa, como a moldura vazia acima.
  await page.goto(`${VITRINE}?puzzle=caixaDeMusicaEbano`)
  await expect(titulo(page)).toHaveText('Caixa de música', { timeout: ESPERA })
  await semAnimacao(page)
  await page.screenshot({ path: `${PASTA}/3b-folha-de-16-passos.png` })
})

test('o painel do desafio do mestre e a miniatura de Meus puzzles', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${EDITOR}?mestre=1`)
  const amostra = (nome: string) => page.locator(`[data-amostra="${nome}"]`)
  await expect(amostra('Caixa da Bailarina').locator('.qpz-cm')).toBeVisible({ timeout: ESPERA })
  await expect(amostra('Caixa da Bailarina')).toContainText('Canção de ninar')
  await expect(amostra('Caixa do Relojoeiro')).toContainText('Valsa do relojoeiro')
  await expect(amostra('Piano da Sala de Música')).toContainText('Piano, a melodia: Lá, Mi, Sol, Ré, Mi, Dó, Ré')
  await semAnimacao(page)
  await page.screenshot({ path: `${PASTA}/4-mestre-e-miniaturas.png`, fullPage: true })
})

test('Testar como jogador: a caixa abre por cima do editor e o furo responde', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${EDITOR}?modelo=fonte`)
  await page.getByRole('radio', { name: 'Caixa de música', exact: true }).click()
  await expect(page.locator('.qpz-cm')).toBeVisible({ timeout: ESPERA })
  await page.getByRole('button', { name: 'Testar como jogador' }).click()
  const furos = page.locator('.qpz-cm__furo')
  await expect(furos.first()).toBeVisible({ timeout: ESPERA })
  const primeiro = furos.first()
  const antes = await primeiro.getAttribute('aria-pressed')
  await primeiro.click()
  await expect(primeiro).toHaveAttribute('aria-pressed', antes === 'true' ? 'false' : 'true')
  await semAnimacao(page)
  await page.screenshot({ path: `${PASTA}/5-testar-como-jogador.png` })
})

test('a casa tracejada do fusível e da peça deslizante no quadro do editor', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${EDITOR}?modelo=fonte`)
  const escolher = (nome: string) => page.getByRole('radio', { name: nome, exact: true }).click()
  await escolher('Fios e conexões')
  await escolher('Está fora: vira um item')
  await expect(page.locator('.qpz-fi__peca.is-fusivel.is-vazio')).toBeVisible({ timeout: ESPERA })
  // A corrente dos fios corre sem parar (de propósito): espera só a troca da ficha assentar.
  await page.waitForTimeout(600)
  await page.locator('.pze-palco').screenshot({ path: `${PASTA}/6-editor-fusivel.png` })
  await escolher('Peças deslizantes')
  await escolher('Está fora: vira um item')
  await expect(page.locator('.qpz-dz__falta')).toBeVisible({ timeout: ESPERA })
  await page.waitForTimeout(600)
  await page.locator('.pze-palco').screenshot({ path: `${PASTA}/7-editor-deslizante.png` })
})

test('o nome de quem mexeu: o furo que o Bento mexeu fica marcado com o nome', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${VITRINE}?puzzle=caixaDeMusica&outro=1`)
  await expect(titulo(page)).toHaveText('Caixa de música', { timeout: ESPERA })
  const marca = page.locator('.qpz-cm__quem')
  await expect(marca).toHaveCount(1)
  await expect(marca).toHaveText('Bento')
  // A marca fica dentro do quadro (não vaza pela borda) e o leitor de tela diz quem mexeu.
  const quadro = await page.locator('.qpz-cm').boundingBox()
  const caixa = await marca.boundingBox()
  expect(quadro !== null && caixa !== null && caixa.x >= quadro.x && caixa.x + caixa.width <= quadro.x + quadro.width).toBe(true)
  await expect(page.locator('.qpz-cm__furo[aria-label*="Bento"]')).toHaveCount(1)
  await semAnimacao(page)
  await page.screenshot({ path: `${PASTA}/8-nome-de-quem-mexeu.png` })
})

test('o print 03: a ficha da caixa depois da troca de melodia assentar', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${EDITOR}?modelo=fonte`)
  const escolher = (nome: string) => page.getByRole('radio', { name: nome, exact: true }).click()
  await escolher('Caixa de música')
  await expect(page.locator('.qpz-cm')).toBeVisible({ timeout: ESPERA })
  await semAnimacao(page)
  await escolher('Minha melodia')
  // O que corre logo depois do clique: se o seletor anima, é uma transição curta, e o print espera ela acabar.
  const correndo = await page.evaluate(() =>
    document.getAnimations().map((animacao) => {
      const efeito = animacao.effect as KeyframeEffect | null
      const alvo = efeito?.target as Element | null | undefined
      return `${animacao.constructor.name} ${(animacao as CSSTransition).transitionProperty ?? (animacao as CSSAnimation).animationName ?? ''} ${Math.round(Number(efeito?.getComputedTiming().duration ?? 0))}ms em .${alvo?.className.toString().split(' ').join('.') ?? '?'}`
    }),
  )
  console.log(`[print 03] logo depois do clique: ${correndo.length === 0 ? 'nada animando' : correndo.join(' | ')}`)
  await expect(page.locator('.pze-cm-grade__casa[aria-pressed="true"]')).toHaveCount(7)
  await semAnimacao(page)
  await page.waitForTimeout(150)
  await page.screenshot({ path: '../docs/qualidade-de-vida/depois/puzzle-caixa-de-musica-03.png' })
})
