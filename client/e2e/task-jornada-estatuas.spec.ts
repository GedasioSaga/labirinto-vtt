// EMPURRAR ESTÁTUAS NO NAVEGADOR (29/11, 2ª leva): a jornada só de cliques, com
// um robô que joga como gente (~250 ms de reação, erro pela semente, replaneja
// depois de errar e usa o Recomeçar se a sala travar), o arrasto com a casa de
// destino acesa antes de soltar, o teclado, e a ficha do mestre. As metas,
// escritas antes do código: o robô resolve a Galeria (6 x 6, 2 estátuas) nas 3
// sementes de erro, com empurrões <= 2 x o mínimo + 6, sem tarefa longa >= 200 ms.
// Com LAB_FOLHA=1, grava a folha de contato do empurrão (a 1/5 da velocidade).
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1660 npx vite --config vite.recreate.config.ts --port 1660 --strictPort
// e os testes reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1660 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-estatuas.spec.ts --workers=1
import { test, expect, type BrowserContext, type Page } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const VITRINE = '/src/player/puzzle/vitrine/vitrine.html'
const EDITOR = '/src/components/puzzles/vitrine/vitrine.html'
const ESPERA = 15_000
const DEPOIS = '../docs/qualidade-de-vida/depois'
const FOLHA = process.env.LAB_FOLHA === '1'
const TAXA = 0.2
type Lado = 'cima' | 'direita' | 'baixo' | 'esquerda'
const LADOS: readonly Lado[] = ['cima', 'direita', 'baixo', 'esquerda']
interface Sala {
  lado: number
  casas: number[]
  marcas: number[]
  pilares: number[]
}

/** O relógio de gente e o sorteio do erro, pela semente. */
function sorteio(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return (s % 10_000) / 10_000
  }
}

function vizinha(casa: number, lado: Lado, n: number): number | null {
  const x = (casa % n) + (lado === 'direita' ? 1 : lado === 'esquerda' ? -1 : 0)
  const y = Math.floor(casa / n) + (lado === 'baixo' ? 1 : lado === 'cima' ? -1 : 0)
  return x < 0 || y < 0 || x >= n || y >= n ? null : y * n + x
}
const OPOSTO: Readonly<Record<Lado, Lado>> = { cima: 'baixo', direita: 'esquerda', baixo: 'cima', esquerda: 'direita' }

/** A regra do RE, do lado do robô: a casa da frente e a de trás livres. */
function empurrar(sala: Sala, casas: readonly number[], casa: number, lado: Lado): number[] | null {
  const livre = (c: number | null): c is number => c !== null && !sala.pilares.includes(c) && !casas.includes(c)
  const frente = vizinha(casa, lado, sala.lado)
  if (!livre(frente) || !livre(vizinha(casa, OPOSTO[lado], sala.lado))) return null
  return casas.map((c) => (c === casa ? frente : c)).sort((a, b) => a - b)
}

/** O caminho mais curto (busca em largura) daqui até as marcas; `null` = travou. */
function caminho(sala: Sala, de: readonly number[]): { casa: number; lado: Lado }[] | null {
  const alvo = [...sala.marcas].sort((a, b) => a - b).join(',')
  const inicio = [...de].sort((a, b) => a - b)
  const vindo = new Map<string, { pai: string; casa: number; lado: Lado } | null>([[inicio.join(','), null]])
  let fila = [inicio]
  while (fila.length > 0) {
    const proxima: number[][] = []
    for (const casas of fila) {
      const k = casas.join(',')
      if (k === alvo) {
        const lances: { casa: number; lado: Lado }[] = []
        for (let passo = vindo.get(k); passo; passo = vindo.get(passo.pai)) lances.unshift({ casa: passo.casa, lado: passo.lado })
        return lances
      }
      for (const casa of casas) {
        for (const lado of LADOS) {
          const depois = empurrar(sala, casas, casa, lado)
          if (depois === null || vindo.has(depois.join(','))) continue
          vindo.set(depois.join(','), { pai: k, casa, lado })
          proxima.push(depois)
        }
      }
    }
    fila = proxima
  }
  return null
}

async function lerSala(page: Page): Promise<Sala> {
  return page.evaluate(() => {
    const numeros = (seletor: string, atributo: string) => [...document.querySelectorAll(seletor)].map((el) => Number(el.getAttribute(atributo)))
    const rotulo = document.querySelector('.qpz-es__sala')?.getAttribute('aria-label') ?? ''
    return { lado: Number(/(\d+) por/.exec(rotulo)?.[1] ?? 0), casas: numeros('[data-estatua]', 'data-estatua').sort((a, b) => a - b), marcas: numeros('[data-marca]', 'data-marca'), pilares: numeros('[data-pilar]', 'data-pilar') }
  })
}

/** Guarda a maior tarefa longa da página (a "travada" da regra dos jogos). */
async function vigiarTravadas(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Reflect.set(window, '__maiorTarefa', 0)
    try {
      new PerformanceObserver((lista) => {
        for (const tarefa of lista.getEntries()) Reflect.set(window, '__maiorTarefa', Math.max(Number(Reflect.get(window, '__maiorTarefa')), tarefa.duration))
      }).observe({ type: 'longtask', buffered: true })
    } catch {
      // Sem o observador de tarefas longas, a medida fica em 0 e o teste diz isso.
    }
  })
}

for (const semente of [1, 2, 3]) {
  test(`jornada só de cliques: o robô de gente resolve a galeria (erro pela semente ${semente})`, async ({ page }) => {
    test.setTimeout(180_000)
    const proximo = sorteio(semente * 7919)
    const reacao = () => 250 + Math.round((proximo() - 0.5) * 180)
    await vigiarTravadas(page)
    await page.goto(`${VITRINE}?puzzle=estatuas`)
    await expect(page.locator('[data-estatua]').first()).toBeVisible({ timeout: ESPERA })
    const inicio = await lerSala(page)
    const minimo = caminho(inicio, inicio.casas)?.length
    expect(minimo, 'a sala da vitrine tem solução').toBeGreaterThan(0)
    let empurroes = 0
    let recomecos = 0
    for (let volta = 0; volta < 90; volta++) {
      if (await page.locator('.qpz-es.is-resolvido').isVisible()) break
      const sala = await lerSala(page)
      const plano = caminho(sala, sala.casas)
      if (plano === null) {
        // A sala travou (o erro do robô): o Recomeçar põe como estava.
        await page.waitForTimeout(reacao())
        await page.getByRole('button', { name: 'Recomeçar a sala' }).click()
        await expect.poll(() => lerSala(page).then((agora) => agora.casas.join(',')), { timeout: ESPERA }).toBe(inicio.casas.join(','))
        recomecos += 1
        continue
      }
      // De vez em quando a pessoa erra: um empurrão que vale, mas não é o melhor.
      const validos = sala.casas.flatMap((casa) => LADOS.map((lado) => ({ casa, lado }))).filter(({ casa, lado }) => empurrar(sala, sala.casas, casa, lado) !== null)
      const lance = proximo() < 0.12 && validos.length > 1 ? (validos[Math.floor(proximo() * validos.length)] ?? plano[0]) : plano[0]
      if (lance === undefined) break
      const para = vizinha(lance.casa, lance.lado, sala.lado)
      // A estátua que acabou de andar já fica escolhida; clicar de novo nela a soltaria.
      if ((await page.locator(`[data-estatua="${lance.casa}"]`).getAttribute('aria-pressed')) !== 'true') {
        await page.waitForTimeout(reacao())
        await page.locator(`[data-estatua="${lance.casa}"]`).click()
      }
      await page.waitForTimeout(reacao())
      await page.locator(`.qpz-es__seta--${lance.lado}`).click()
      await expect(page.locator(`[data-estatua="${para}"]`)).toBeAttached({ timeout: ESPERA })
      empurroes += 1
    }
    await expect(page.locator('.qpz-es.is-resolvido')).toBeVisible({ timeout: ESPERA })
    await expect(page.locator('.tpz__estado')).toContainText('Resolvido')
    expect(empurroes, `empurrões (mínimo ${minimo}, ${recomecos} recomeços)`).toBeLessThanOrEqual(2 * (minimo ?? 0) + 6 + recomecos * (minimo ?? 0))
    const maior = Number(await page.evaluate(() => Reflect.get(window, '__maiorTarefa')))
    expect(maior, 'a maior tarefa longa durante a jogada (ms)').toBeLessThan(200)
    // A medida vai para o relatório da leva (a linha do Playwright mostra a saída do teste).
    console.log(`robô ${semente}: ${empurroes} empurrões (mínimo ${minimo}), ${recomecos} recomeços, maior tarefa ${Math.round(maior)} ms`)
    if (semente === 1) {
      await page.waitForTimeout(400)
      await page.screenshot({ path: `${DEPOIS}/puzzle-estatuas-03.png` })
    }
  })
}

test('o arrasto acende a casa de destino antes de soltar; o teclado empurra; a estátua que não anda emperra', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${VITRINE}?puzzle=estatuas`)
  await expect(page.locator('[data-estatua]').first()).toBeVisible({ timeout: ESPERA })
  const sala = await lerSala(page)
  const lances = sala.casas.flatMap((casa) => LADOS.map((lado) => ({ casa, lado }))).filter(({ casa, lado }) => empurrar(sala, sala.casas, casa, lado) !== null)
  const lance = lances[0]
  if (lance === undefined) throw new Error('nenhuma estátua anda no começo')
  // Clicar na estátua mostra só as setas que dão; o print do começo, com uma escolhida.
  await page.locator(`[data-estatua="${lance.casa}"]`).click()
  const setas = await page.locator('.qpz-es__seta').count()
  expect(setas).toBe(LADOS.filter((lado) => empurrar(sala, sala.casas, lance.casa, lado) !== null).length)
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${DEPOIS}/puzzle-estatuas-01.png` })
  await page.keyboard.press('Escape')
  await expect(page.locator('.qpz-es__seta')).toHaveCount(0)

  // O arrasto: no meio do gesto, a casa de destino acende; soltar empurra.
  const caixa = await page.locator(`[data-estatua="${lance.casa}"]`).boundingBox()
  if (caixa === null) throw new Error('a estátua sem caixa')
  const passo = { cima: [0, -1], direita: [1, 0], baixo: [0, 1], esquerda: [-1, 0] }[lance.lado]
  const meio = { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 }
  await page.mouse.move(meio.x, meio.y)
  await page.mouse.down()
  await page.mouse.move(meio.x + (passo[0] ?? 0) * 20, meio.y + (passo[1] ?? 0) * 20, { steps: 4 })
  await page.mouse.move(meio.x + (passo[0] ?? 0) * 60, meio.y + (passo[1] ?? 0) * 60, { steps: 6 })
  await page.waitForTimeout(350)
  await expect(page.locator('.qpz-es__destino')).toBeVisible()
  await page.mouse.up()
  const para = vizinha(lance.casa, lance.lado, sala.lado)
  await expect(page.locator(`[data-estatua="${para}"]`)).toBeAttached({ timeout: ESPERA })

  // O teclado: a estátua com foco anda com as setas.
  const agora = await lerSala(page)
  const doTeclado = agora.casas.flatMap((casa) => LADOS.map((lado) => ({ casa, lado }))).find(({ casa, lado }) => empurrar(agora, agora.casas, casa, lado) !== null)
  if (doTeclado === undefined) throw new Error('nenhuma estátua anda depois do arrasto')
  await page.locator(`[data-estatua="${doTeclado.casa}"]`).focus()
  await page.keyboard.press({ cima: 'ArrowUp', direita: 'ArrowRight', baixo: 'ArrowDown', esquerda: 'ArrowLeft' }[doTeclado.lado])
  await expect(page.locator(`[data-estatua="${vizinha(doTeclado.casa, doTeclado.lado, agora.lado)}"]`)).toBeAttached({ timeout: ESPERA })

  // O lado que não dá: a estátua emperra e o leitor de tela ouve o porquê.
  const depois = await lerSala(page)
  const preso = depois.casas.flatMap((casa) => LADOS.map((lado) => ({ casa, lado }))).find(({ casa, lado }) => empurrar(depois, depois.casas, casa, lado) === null)
  if (preso === undefined) return
  await page.locator(`[data-estatua="${preso.casa}"]`).focus()
  await page.keyboard.press({ cima: 'ArrowUp', direita: 'ArrowRight', baixo: 'ArrowDown', esquerda: 'ArrowLeft' }[preso.lado])
  await expect(page.locator('.qpz-es__leitor')).toContainText('não anda')
})

test('a ficha do mestre: tamanho, estátuas, pilares, puxar, castigo e Ver resolvido', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${EDITOR}?modelo=fonte`)
  const radio = (nome: string) => page.getByRole('radio', { name: nome, exact: true })
  await radio('Empurrar estátuas').click()
  await expect(page.locator('.qpz-es__sala')).toHaveAttribute('aria-label', /^Galeria, 6 por 6/, { timeout: ESPERA })
  await radio('7 x 7').click()
  await expect(page.locator('.qpz-es__sala')).toHaveAttribute('aria-label', /^Galeria, 7 por 7/)
  await radio('3').click()
  await expect(page.locator('[data-marca]')).toHaveCount(3)
  await radio('Bronze').click()
  await expect(page.locator('.qpz-es')).toHaveAttribute('data-material', 'bronze')
  await page.getByRole('switch', { name: 'Também dá para puxar', exact: true }).click()
  await page.getByRole('switch', { name: 'Castigo a cada tantos empurrões', exact: true }).click()
  await expect(page.getByText('Castigar a cada quantos empurrões (mínimo 3)', { exact: true })).toBeVisible()
  await expect(page.getByText(/Resolve em \d+ movimentos?, no mínimo/)).toBeVisible()
  await page.getByRole('button', { name: 'Ver resolvido', exact: true }).click()
  await expect(page.locator('.qpz-es__estatua.is-na-marca')).toHaveCount(3)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${DEPOIS}/puzzle-estatuas-02.png` })
})

/** A folha de contato: quadros do recorte com o tempo da animação embaixo, em 4 colunas. */
async function gravarFolha(context: BrowserContext, quadros: readonly { t: number; png: string }[], caminhoDaFolha: string): Promise<void> {
  const folha = await context.newPage()
  await folha.setViewportSize({ width: 1200, height: 900 })
  const celulas = quadros.map((q) => `<figure><img src="data:image/png;base64,${q.png}" alt=""><figcaption>${q.t} ms</figcaption></figure>`).join('')
  await folha.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#14100c;color:#f3e6c8;font:14px system-ui}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:14px}figure{margin:0;display:grid;gap:4px;justify-items:center}img{max-width:100%;border-radius:4px}figcaption{font-variant-numeric:tabular-nums}</style><main>${celulas}</main>`)
  await folha.locator('main').screenshot({ path: caminhoDaFolha })
  await folha.close()
}

test('folha de contato: a estátua arrasta uma casa e assenta na marca', async ({ page, context }) => {
  test.skip(!FOLHA, 'só com LAB_FOLHA=1')
  test.setTimeout(90_000)
  await page.goto(`${VITRINE}?puzzle=estatuas&quase=1`)
  await expect(page.locator('[data-estatua]').first()).toBeVisible({ timeout: ESPERA })
  const sala = await lerSala(page)
  const fim = caminho(sala, sala.casas)?.[0]
  if (fim === undefined) throw new Error('a sala quase pronta sem o último empurrão')
  await page.locator(`[data-estatua="${fim.casa}"]`).click()
  const de = await page.locator(`[data-estatua="${fim.casa}"]`).boundingBox()
  if (de === null) throw new Error('a estátua sem caixa')
  const recorte = { x: Math.max(0, de.x - de.width * 1.2), y: Math.max(0, de.y - de.height * 1.8), width: de.width * 3.4, height: de.height * 4 }
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: TAXA })
  const quadros: { t: number; png: string }[] = []
  await page.locator(`.qpz-es__seta--${fim.lado}`).click()
  const comeco = Date.now()
  for (let i = 0; i < 16; i += 1) {
    const foto = await page.screenshot({ clip: recorte })
    quadros.push({ t: Math.round((Date.now() - comeco) * TAXA), png: foto.toString('base64') })
    await page.waitForTimeout(110)
  }
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 })
  await gravarFolha(context, quadros, '../docs/design/puzzles/estatuas/folha-do-empurrao.png')
})
