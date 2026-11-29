// JORNADA DO PIANO, só por cliques (pedido de 29/11/2026, item 9 da fila dos
// puzzles).
//
// A FEATURE: a sequência musical vira um teclado de piano de uma oitava (Dó a
// Dó agudo, com os sustenidos), com a nota sintetizada na hora do toque. O
// piano cede quando as últimas notas tocadas são a melodia do mestre; tocar
// outra nota não castiga e não acende nada (o jogador não vê a conta).
//
// O CAMINHO, só por gestos, na vitrine do jogador (o jogo local roda o mesmo
// motor do host), com a melodia que o grupo achou numa partitura do mapa (a
// Canção de ninar: Lá, Mi, Sol, Ré, Mi, Dó, Ré):
//   1. toca uma nota solta (Dó sustenido): nada abre, nada castiga;
//   2. começa a melodia e erra a quarta nota: continua fechado;
//   3. toca a melodia inteira: o piano cede.
//
// O ROBÔ só LÊ a tela (o nome de cada tecla, como o leitor de tela diz) e toca
// como gente: espera ~250 ms com um erro sorteado de semente fixa antes de cada
// toque. MEDIDAS, sempre (sem print): a tecla afundando quadro a quadro depois
// de um toque, o p95 do quadro e as tarefas longas durante a jornada.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1660 npx vite --config vite.recreate.config.ts --port 1660 --strictPort
// e a jornada reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1660 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-piano.spec.ts --workers=1
// Prints de layout: LAB_PRINTS=1 grava docs/qualidade-de-vida/depois/puzzle-piano-0N.png.
// Folha de contato: LAB_FOLHA=1 grava docs/design/puzzles/piano/folha-do-piano.png.
import { test, expect, type Page } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const VITRINE = '/src/player/puzzle/vitrine/vitrine.html'
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS === '1'
const FOLHA = process.env.LAB_FOLHA === '1'
const PASTA_DOS_PRINTS = '../docs/qualidade-de-vida/depois'
const MELODIA = ['Lá', 'Mi', 'Sol', 'Ré', 'Mi', 'Dó', 'Ré']

/** O tempo de reação de gente: 250 ms e um erro de até 90 ms para cada lado, de semente fixa. */
function relogioDeGente(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return 250 + ((s % 181) - 90)
  }
}

const tecla = (page: Page, nome: string) => page.locator('.qpz-pn__tecla').and(page.getByRole('button', { name: nome, exact: true }))
const estado = (page: Page) => page.locator('.tpz__estado')

async function tocar(page: Page, reacao: () => number, nomes: readonly string[]): Promise<void> {
  for (const nome of nomes) {
    await page.waitForTimeout(reacao())
    await tecla(page, nome).click()
  }
}

type JanelaComMedida = Window & { __quadros?: number[]; __longas?: number[]; __parar?: () => void }

test('o piano: a nota solta e a melodia errada não abrem nem castigam; a melodia inteira abre', async ({ page }) => {
  // O primeiro carregamento do vite frio passa dos 30 s numa máquina apertada.
  test.setTimeout(90_000)
  const reacao = relogioDeGente(909)
  await page.goto(`${VITRINE}?puzzle=piano`)
  await expect(page.locator('.qpz-pn')).toBeVisible({ timeout: ESPERA })
  await expect(page.locator('.qpz-pn__tecla')).toHaveCount(13)
  await expect(estado(page)).toContainText('Toque a melodia no piano.')
  if (PRINTS) await page.screenshot({ path: `${PASTA_DOS_PRINTS}/puzzle-piano-01.png` })

  await page.evaluate(() => {
    const janela = window as JanelaComMedida
    const quadros: number[] = []
    const longas: number[] = []
    janela.__quadros = quadros
    janela.__longas = longas
    let anterior = performance.now()
    let quadro = requestAnimationFrame(function contar(agora) {
      quadros.push(agora - anterior)
      anterior = agora
      quadro = requestAnimationFrame(contar)
    })
    const observador = new PerformanceObserver((lista) => {
      for (const tarefa of lista.getEntries()) longas.push(Math.round(tarefa.duration))
    })
    try {
      observador.observe({ type: 'longtask', buffered: false })
    } catch {
      // Sem a API de tarefas longas: fica só a dos quadros.
    }
    janela.__parar = () => {
      cancelAnimationFrame(quadro)
      observador.disconnect()
    }
  })

  // 1. Uma nota solta: a tecla afunda e volta (quadro a quadro), nada abre e nada castiga.
  await page.waitForTimeout(reacao())
  const curva = tecla(page, 'Dó sustenido').evaluate(
    (el) =>
      new Promise<{ t: number; y: number }[]>((pronto) => {
        const amostras: { t: number; y: number }[] = []
        const inicio = performance.now()
        const ler = () => {
          const transformacao = getComputedStyle(el).transform
          amostras.push({ t: Math.round(performance.now() - inicio), y: transformacao === 'none' ? 0 : new DOMMatrixReadOnly(transformacao).m42 })
          if (performance.now() - inicio < 600) requestAnimationFrame(ler)
          else pronto(amostras)
        }
        requestAnimationFrame(ler)
      }),
  )
  await tecla(page, 'Dó sustenido').click()
  const afundou = await curva
  const fundo = Math.max(...afundou.map((amostra) => amostra.y))
  const voltou = afundou.find((amostra) => amostra.t > 0 && amostra.y === 0 && afundou.some((antes) => antes.t < amostra.t && antes.y > 0))
  console.log(`[piano] a tecla afundou ${fundo.toFixed(1)} px e voltou em ${voltou?.t ?? 'nunca'} ms`)
  expect(fundo).toBeGreaterThan(1)
  expect(voltou?.t ?? 9999).toBeLessThan(450)
  await expect(page.locator('.qpz-pn.is-resolvido')).toHaveCount(0)
  await expect(estado(page)).not.toContainText('Resolvido')

  // 2. O começo da melodia com a quarta nota errada (Fá no lugar de Ré): continua fechado.
  await tocar(page, reacao, [...MELODIA.slice(0, 3), 'Fá'])
  await page.waitForTimeout(500)
  await expect(page.locator('.qpz-pn.is-resolvido')).toHaveCount(0)
  await expect(estado(page)).toContainText('Toque a melodia no piano.')

  // 3. A melodia inteira: na última nota o piano cede.
  await tocar(page, reacao, MELODIA)
  await expect(page.locator('.qpz-pn.is-resolvido')).toBeVisible({ timeout: ESPERA })
  await expect(estado(page)).toContainText('Resolvido', { timeout: ESPERA })
  // Resolvido, as teclas param.
  await expect(tecla(page, 'Dó')).toHaveAttribute('aria-disabled', 'true')
  const { quadros, longas } = await page.evaluate(() => {
    const janela = window as JanelaComMedida
    janela.__parar?.()
    return { quadros: janela.__quadros ?? [], longas: janela.__longas ?? [] }
  })
  const ordenados = [...quadros].sort((a, b) => a - b)
  const p95 = ordenados[Math.floor(ordenados.length * 0.95)] ?? 0
  console.log(`[piano] ${quadros.length} quadros, p95 ${p95.toFixed(1)} ms; tarefas longas: ${longas.length === 0 ? 'nenhuma' : longas.join(', ') + ' ms'}`)
  expect(longas.every((duracao) => duracao < 200)).toBe(true)
  expect(p95).toBeLessThan(50)
  if (PRINTS) {
    await page.waitForTimeout(800)
    await page.screenshot({ path: `${PASTA_DOS_PRINTS}/puzzle-piano-02.png` })
  }
})

/** O mestre escreve a melodia na ficha, tocando (LAB_PRINTS=1). */
test('o editor: a melodia do piano escrita no teclado da ficha', async ({ page }) => {
  test.skip(!PRINTS, 'só para o print de layout (LAB_PRINTS=1)')
  test.setTimeout(90_000)
  await page.goto('/src/components/puzzles/vitrine/vitrine.html?modelo=fonte')
  await page.getByRole('radio', { name: 'Piano', exact: true }).click()
  const ficha = page.locator('.qpz-pn--ficha')
  await expect(ficha).toBeVisible({ timeout: ESPERA })
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page.getByText('Vazia: toque as notas abaixo, na ordem.')).toBeVisible()
  for (const nome of ['Mi', 'Ré', 'Dó', 'Ré', 'Mi', 'Mi', 'Mi']) await ficha.getByRole('button', { name: nome, exact: true }).click()
  await expect(page.getByLabel('Melodia: Mi, Ré, Dó, Ré, Mi, Mi, Mi')).toBeVisible()
  await expect(page.locator('.qpz-controle .qpz-pn')).toBeVisible()
  // A ficha inteira do piano à vista (as teclas, os botões e os nomes), e a última tecla já de volta em cima.
  await page.getByText('Nomes das notas nas teclas').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.waitForFunction(() => document.getAnimations().every((animacao) => animacao.playState !== 'running'))
  await page.screenshot({ path: `${PASTA_DOS_PRINTS}/puzzle-piano-03.png` })
})

/**
 * A folha de contato (LAB_FOLHA=1): as três últimas notas da melodia e o
 * piano cedendo, um quadro a cada ~0,12 s, com o tempo medido embaixo.
 */
test('folha de contato das últimas notas', async ({ page, context }) => {
  test.skip(!FOLHA, 'só com LAB_FOLHA=1')
  test.setTimeout(90_000)
  await page.goto(`${VITRINE}?puzzle=piano`)
  await expect(page.locator('.qpz-pn')).toBeVisible({ timeout: ESPERA })
  const reacao = relogioDeGente(4242)
  await tocar(page, reacao, MELODIA.slice(0, -3))
  const piano = page.locator('.qpz-controle')
  const quadros: { t: number; png: string }[] = []
  const inicio = Date.now()
  const finais = MELODIA.slice(-3)
  let proxima = 0
  while (quadros.length < 16 && Date.now() - inicio < 5000) {
    const t = Date.now() - inicio
    if (proxima < finais.length && t >= proxima * 300) {
      await tecla(page, finais[proxima] ?? 'Ré').click({ noWaitAfter: true })
      proxima += 1
    }
    const foto = await piano.screenshot({ type: 'jpeg', quality: 75 })
    quadros.push({ t: Date.now() - inicio, png: foto.toString('base64') })
    await page.waitForTimeout(Math.max(0, 120 - (Date.now() - inicio - t)))
  }
  await expect(page.locator('.qpz-pn.is-resolvido')).toBeVisible({ timeout: ESPERA })
  const folha = await context.newPage()
  await folha.setViewportSize({ width: 1400, height: 900 })
  const celulas = quadros.map((q) => `<figure><img src="data:image/jpeg;base64,${q.png}" alt=""><figcaption>${q.t} ms</figcaption></figure>`).join('')
  await folha.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#14100c;color:#f3e6c8;font:14px system-ui}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:14px}figure{margin:0;display:grid;gap:4px;justify-items:center}img{width:100%;border-radius:4px}figcaption{font-variant-numeric:tabular-nums}</style><main>${celulas}</main>`)
  await folha.locator('main').screenshot({ path: '../docs/design/puzzles/piano/folha-do-piano.png' })
  await folha.close()
})
