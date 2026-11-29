// JORNADA DA CAIXA DE MÚSICA, só por cliques (pedido de 29/11/2026, item 8 da
// fila dos puzzles).
//
// A FEATURE: um tambor de pinos que gira sob um pente de lâminas. Cada coluna
// do tambor é um passo da volta e cada linha uma lâmina; a partitura está na
// tampa. A jogadora põe e tira pinos até o tambor ficar igual à partitura;
// então o tambor dá a volta sozinho com a melodia certa e a gaveta secreta da
// frente abre. A manivela só toca o tambor para ouvir (não vai pelo fio).
//
// O CAMINHO, só por gestos, na vitrine do jogador (o jogo local roda o mesmo
// motor do host), no começo de verdade (`?puzzle=caixaDeMusica`: parte dos
// pinos certos caídos e alguns em furos errados):
//   1. gira a manivela para ouvir o tambor como está e para;
//   2. põe um pino num furo que a partitura não pede: a caixa não abre;
//   3. compara o tambor com a partitura, furo por furo: tira os errados e põe
//      os que faltam;
//   4. a melodia bate: o tambor dá a volta e a gaveta secreta abre.
//
// O ROBÔ só LÊ a tela (a partitura como o leitor de tela a lê, o nome e o
// aria-pressed de cada furo, o título do painel, o texto do estado) e toca como
// gente: espera ~250 ms com um erro sorteado de semente fixa antes de cada toque.
//
// MEDIDAS da volta final, sempre (sem print): o estado amostrado a cada 0,1 s
// (a tira do tambor, a gaveta, o título), o p95 do quadro e as tarefas longas.
//
// COMO RODAR (máquina apertada): o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1660 npx vite --config vite.recreate.config.ts --port 1660 --strictPort
// e a jornada reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1660 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-caixa-de-musica.spec.ts
// Prints de layout: LAB_PRINTS=1 grava docs/qualidade-de-vida/depois/puzzle-caixa-de-musica-0N.png.
// Folha de contato da volta: LAB_FOLHA=1 grava docs/design/puzzles/caixa-de-musica/folha-da-volta.png.
import { test, expect, type Page } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const VITRINE = '/src/player/puzzle/vitrine/vitrine.html'
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS === '1'
const FOLHA = process.env.LAB_FOLHA === '1'
const PASTA_DOS_PRINTS = '../docs/qualidade-de-vida/depois'
/** A volta da Canção de ninar: 8 passos de 300 ms, depois de 320 ms de espera; a gaveta leva 460 ms. */
const VOLTA_MS = 8 * 300
const ATRASO_MS = 320

/** O tempo de reação de gente: 250 ms e um erro de até 90 ms para cada lado, de semente fixa. */
function relogioDeGente(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return 250 + ((s % 181) - 90)
  }
}

async function tocar(page: Page, reacao: () => number, alvo: ReturnType<Page['locator']>): Promise<void> {
  await page.waitForTimeout(reacao())
  await alvo.click()
}

const estado = (page: Page) => page.locator('.tpz__estado')
const titulo = (page: Page) => page.locator('.qpz-cm__titulo')
const painel = (page: Page) => page.locator('.qpz-cm__painel')
const furo = (page: Page, nome: string) => page.locator('.qpz-cm__furo').and(page.getByRole('button', { name: nome, exact: true }))

/** Os furos que a partitura pede, lidos como o leitor de tela lê a tampa ("Partitura: Mi, Ré, pausa, ..."). */
async function furosDaPartitura(page: Page): Promise<Set<string>> {
  const rotulo = (await page.locator('.qpz-cm__pauta').getAttribute('aria-label')) ?? ''
  const notas = rotulo.replace(/^Partitura: /, '').split(', ')
  if (notas.length < 2) throw new Error(`a partitura não diz as notas: "${rotulo}"`)
  return new Set(notas.flatMap((nota, passo) => (nota === 'pausa' ? [] : [`Passo ${passo + 1}, ${nota}`])))
}

/** O tambor como está: o nome de cada furo e se tem pino. */
async function tambor(page: Page): Promise<{ nome: string; comPino: boolean }[]> {
  return page.locator('.qpz-cm__furo').evaluateAll((botoes) => botoes.map((botao) => ({ nome: botao.getAttribute('aria-label') ?? '', comPino: botao.getAttribute('aria-pressed') === 'true' })))
}

interface Amostra {
  t: number
  tira: number
  aberta: boolean
  titulo: string
}
interface Medida {
  amostras: Amostra[]
  quadros: number[]
  longas: number[]
}
type JanelaComMedida = Window & { __medida?: Medida; __pararMedida?: () => void }

/** Começa a amostrar a caixa a cada 0,1 s (sem print), os quadros e as tarefas longas; t = 0 é agora. */
async function comecarAMedir(page: Page): Promise<void> {
  await page.evaluate(() => {
    const janela = window as JanelaComMedida
    const medida: Medida = { amostras: [], quadros: [], longas: [] }
    janela.__medida = medida
    const inicio = performance.now()
    const tiraAgora = (): number => {
      const faixa = document.querySelector<HTMLElement>('.qpz-cm__faixa')
      const transformacao = faixa === null ? 'none' : getComputedStyle(faixa).transform
      if (faixa === null || faixa.offsetWidth === 0 || transformacao === 'none') return 0
      return new DOMMatrixReadOnly(transformacao).m41 / faixa.offsetWidth
    }
    const amostrar = window.setInterval(() => {
      medida.amostras.push({
        t: Math.round(performance.now() - inicio),
        tira: tiraAgora(),
        aberta: document.querySelector('.qpz-cm.is-destravada') !== null,
        titulo: document.querySelector('.qpz-cm__titulo')?.textContent ?? '',
      })
    }, 100)
    let anterior = performance.now()
    let quadro = requestAnimationFrame(function contar(agora) {
      medida.quadros.push(agora - anterior)
      anterior = agora
      quadro = requestAnimationFrame(contar)
    })
    const observador = new PerformanceObserver((lista) => {
      for (const tarefa of lista.getEntries()) medida.longas.push(Math.round(tarefa.duration))
    })
    try {
      observador.observe({ type: 'longtask', buffered: false })
    } catch {
      // Sem a API de tarefas longas: a medida fica só com os quadros.
    }
    janela.__pararMedida = () => {
      window.clearInterval(amostrar)
      cancelAnimationFrame(quadro)
      observador.disconnect()
    }
  })
}

async function pararDeMedir(page: Page): Promise<Medida> {
  return page.evaluate(() => {
    const janela = window as JanelaComMedida
    janela.__pararMedida?.()
    return janela.__medida ?? { amostras: [], quadros: [], longas: [] }
  })
}

test('a caixa de música: o furo errado não abre, o tambor igual à partitura dá a volta e a gaveta secreta abre', async ({ page }) => {
  // O primeiro carregamento do vite frio passa dos 30 s numa máquina apertada.
  test.setTimeout(90_000)
  const reacao = relogioDeGente(2911)
  await page.goto(`${VITRINE}?puzzle=caixaDeMusica`)
  await expect(titulo(page)).toHaveText('Caixa de música', { timeout: ESPERA })
  await expect(estado(page)).not.toContainText('Resolvido')
  const pedidos = await furosDaPartitura(page)
  if (PRINTS) await page.screenshot({ path: `${PASTA_DOS_PRINTS}/puzzle-caixa-de-musica-01.png` })

  // 1. A manivela toca o tambor como está e para quando ela pede.
  await tocar(page, reacao, painel(page).getByRole('button', { name: 'Girar a manivela' }))
  await expect(page.locator('.qpz-cm.is-girando')).toBeVisible()
  await tocar(page, reacao, painel(page).getByRole('button', { name: 'Parar' }))
  await expect(page.locator('.qpz-cm.is-girando')).toHaveCount(0)

  // 2. Um pino num furo que a partitura não pede: entra, e a caixa continua fechada.
  const antes = await tambor(page)
  const errado = antes.find((casa) => !casa.comPino && !pedidos.has(casa.nome))
  if (errado === undefined) throw new Error('não sobrou furo vazio fora da partitura')
  await tocar(page, reacao, furo(page, errado.nome))
  await expect(furo(page, errado.nome)).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(600)
  await expect(titulo(page)).toHaveText('Caixa de música')
  await expect(estado(page)).not.toContainText('Resolvido')

  // 3. Furo por furo, como a partitura pede: tira os errados, põe os que faltam (o último fica para a medida).
  const consertos = (await tambor(page)).filter((casa) => casa.comPino !== pedidos.has(casa.nome))
  expect(consertos.length).toBeGreaterThan(1)
  const ultimo = consertos[consertos.length - 1]
  for (const casa of consertos.slice(0, -1)) {
    await tocar(page, reacao, furo(page, casa.nome))
    await expect(furo(page, casa.nome)).toHaveAttribute('aria-pressed', String(!casa.comPino))
  }
  await expect(titulo(page)).toHaveText('Caixa de música')

  // 4. O último furo: a melodia bate, o tambor dá a volta e só depois a gaveta abre.
  await page.waitForTimeout(reacao())
  await comecarAMedir(page)
  if (ultimo === undefined) throw new Error('sem o último conserto')
  await furo(page, ultimo.nome).click()
  await expect(titulo(page)).toHaveText('A melodia bateu.', { timeout: ESPERA })
  await expect(titulo(page)).toHaveText('A gaveta secreta abriu.', { timeout: ESPERA })
  await page.waitForTimeout(700)
  const medida = await pararDeMedir(page)
  await expect(estado(page)).toContainText('Resolvido', { timeout: ESPERA })
  if (PRINTS) await page.screenshot({ path: `${PASTA_DOS_PRINTS}/puzzle-caixa-de-musica-02.png` })

  // O gráfico do movimento, lido como teste: parada antes, corre só para um lado durante a volta, a gaveta só no fim.
  const { amostras, quadros, longas } = medida
  const abertura = amostras.find((amostra) => amostra.aberta)
  expect(abertura, 'a gaveta não abriu durante a medida').toBeDefined()
  const abriuEm = abertura?.t ?? 0
  expect(abriuEm).toBeGreaterThanOrEqual(ATRASO_MS + VOLTA_MS - 150)
  expect(abriuEm).toBeLessThanOrEqual(ATRASO_MS + VOLTA_MS + 900)
  const naVolta = amostras.filter((amostra) => amostra.t > ATRASO_MS + 150 && amostra.t < abriuEm - 150)
  expect(naVolta.length).toBeGreaterThan(10)
  for (let i = 1; i < naVolta.length; i++) expect(naVolta[i]?.tira ?? 0).toBeLessThanOrEqual((naVolta[i - 1]?.tira ?? 0) + 0.002)
  expect(Math.min(...naVolta.map((amostra) => amostra.tira))).toBeLessThan(-0.35)
  expect(amostras.filter((amostra) => amostra.t < ATRASO_MS - 50).every((amostra) => Math.abs(amostra.tira) < 0.002)).toBe(true)
  expect(amostras.filter((amostra) => amostra.t < abriuEm).every((amostra) => !amostra.aberta && amostra.titulo !== 'A gaveta secreta abriu.')).toBe(true)
  // Depois da volta a tira volta ao começo (a volta termina alinhada como começou).
  expect(Math.abs(amostras[amostras.length - 1]?.tira ?? 1)).toBeLessThan(0.002)
  const ordenados = [...quadros].sort((a, b) => a - b)
  const p95 = ordenados[Math.floor(ordenados.length * 0.95)] ?? 0
  console.log(`[caixa de música] gaveta abriu em ${abriuEm} ms; ${quadros.length} quadros, p95 ${p95.toFixed(1)} ms; tarefas longas: ${longas.length === 0 ? 'nenhuma' : longas.join(', ') + ' ms'}`)
  expect(longas.every((duracao) => duracao < 200)).toBe(true)
  expect(p95).toBeLessThan(50)
})

test('a caixa do faroleiro: 16 passos no ébano, sem os nomes das notas', async ({ page }) => {
  test.skip(!PRINTS, 'só para o print de layout (LAB_PRINTS=1)')
  await page.goto(`${VITRINE}?puzzle=caixaDeMusicaEbano`)
  await expect(titulo(page)).toHaveText('Caixa de música', { timeout: ESPERA })
  await expect(page.locator('.qpz-cm__nome-na-pauta')).toHaveCount(0)
  await expect(page.locator('.qpz-cm__furo')).toHaveCount(16 * 5)
  await page.screenshot({ path: '../tmp/rel-puzzles-2/caixa-ebano-16-passos.png' })
})

/**
 * O editor (LAB_PRINTS=1), na vitrine do editor: a caixa de música com a
 * melodia do mestre na grade, e a casa tracejada da peça que falta no quadro do
 * editor (espelho, fusível e peça deslizante), como o jogador a encontra.
 */
test('o editor: a caixa na ficha e no quadro, e a casa tracejada da peça que falta', async ({ page }) => {
  test.skip(!PRINTS, 'só para o print de layout (LAB_PRINTS=1)')
  await page.goto('/src/components/puzzles/vitrine/vitrine.html?modelo=fonte')
  const escolher = (nome: string) => page.getByRole('radio', { name: nome, exact: true }).click()
  await escolher('Caixa de música')
  await expect(page.locator('.qpz-cm')).toBeVisible({ timeout: ESPERA })
  await escolher('Minha melodia')
  await expect(page.locator('.pze-cm-grade__casa[aria-pressed="true"]')).toHaveCount(7)
  await page.screenshot({ path: `${PASTA_DOS_PRINTS}/puzzle-caixa-de-musica-03.png` })
  await page.locator('.pze-cm-grade').screenshot({ path: '../tmp/rel-puzzles-2/editor-grade-da-melodia.png' })

  await escolher('Espelhos e feixe de luz')
  await escolher('Está fora: vira um item')
  await expect(page.locator('.qpz-ep__falta')).toBeVisible({ timeout: ESPERA })
  await page.screenshot({ path: '../tmp/rel-puzzles-2/editor-espelho-que-falta.png' })
  await escolher('Fios e conexões')
  await escolher('Está fora: vira um item')
  // Sem o toque do jogador, o soquete vazio é desenho (o botão .qpz-fi__falta só existe na tela de quem joga).
  await expect(page.locator('.qpz-fi__peca.is-fusivel.is-vazio')).toBeVisible({ timeout: ESPERA })
  await escolher('Peças deslizantes')
  await escolher('Está fora: vira um item')
  await expect(page.locator('.qpz-dz__falta')).toBeVisible({ timeout: ESPERA })
})

/**
 * A folha de contato da volta final (LAB_FOLHA=1): a caixa quase certa, o
 * último pino, e um quadro da caixa a cada ~0,22 s até a gaveta abrir, com o
 * tempo real embaixo de cada um (o print custa tempo, então o tempo é o medido,
 * não o pedido). Substitui uma dúzia de prints para conferir o ritmo.
 */
test('folha de contato da volta final', async ({ page, context }) => {
  test.skip(!FOLHA, 'só com LAB_FOLHA=1')
  await page.goto(`${VITRINE}?puzzle=caixaDeMusica&quase=1`)
  await expect(titulo(page)).toHaveText('Caixa de música', { timeout: ESPERA })
  const pedidos = await furosDaPartitura(page)
  const falta = (await tambor(page)).find((casa) => !casa.comPino && pedidos.has(casa.nome))
  if (falta === undefined) throw new Error('a caixa quase certa não tem o furo que falta')
  const quadro = page.locator('.qpz-cm')
  const quadros: { t: number; png: string }[] = []
  const inicio = Date.now()
  await furo(page, falta.nome).click()
  while (quadros.length < 16 && Date.now() - inicio < 6000) {
    const t = Date.now() - inicio
    const foto = await quadro.screenshot({ type: 'jpeg', quality: 72 })
    quadros.push({ t, png: foto.toString('base64') })
    await page.waitForTimeout(Math.max(0, 205 - (Date.now() - inicio - t)))
  }
  await expect(titulo(page)).toHaveText('A gaveta secreta abriu.', { timeout: ESPERA })
  const folha = await context.newPage()
  await folha.setViewportSize({ width: 1400, height: 900 })
  const celulas = quadros.map((q) => `<figure><img src="data:image/jpeg;base64,${q.png}" alt=""><figcaption>${q.t} ms</figcaption></figure>`).join('')
  await folha.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#14100c;color:#f3e6c8;font:14px system-ui}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:14px}figure{margin:0;display:grid;gap:4px;justify-items:center}img{width:100%;border-radius:4px}figcaption{font-variant-numeric:tabular-nums}</style><main>${celulas}</main>`)
  await folha.locator('main').screenshot({ path: '../docs/design/puzzles/caixa-de-musica/folha-da-volta.png' })
  await folha.close()
})
