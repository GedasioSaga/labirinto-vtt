// XADREZ COM REGRAS NO NAVEGADOR (29/11, 4ª leva): a jornada só de cliques, com
// um robô que joga como gente (~250 ms de reação, 12% de lance ao acaso pela
// semente, replaneja depois de errar e usa o Recomeçar quando a busca não acha
// mais caminho), o arrasto com a casa acesa antes de soltar, o teclado, a casa
// guardada das marcas e a ficha do mestre.
//
// AS METAS, escritas antes de rodar: o robô resolve 3 de 3 sementes em cada
// tabuleiro (Escada, mate em 2; Emboscada, mate em 3; Ronda, marcas em 7), com
// lances <= 2 x o mínimo + 2; nenhuma tarefa longa >= 200 ms e o p95 do quadro
// <= 34 ms durante a jogada (dois quadros de 60 Hz).
// 30/11, escritas antes de codar: as mesmas metas nas 4 posições novas (O rei
// que se esconde, mate em 3 com o roque; A escolha do peão, mate em 2 com a
// promoção a torre; Quatro passos, mate em 4; Patrulha, marcas em 6 com as
// sentinelas andando), 3 de 3 sementes, lances <= 2 x o mínimo + 2.
// Com LAB_FOLHA=1, grava a folha de contato do lance e da resposta (a 1/5 da
// velocidade) e a da coluna da promoção.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1660 npx vite --config vite.recreate.config.ts --port 1660 --strictPort
// e os testes reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1660 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-xadrez.spec.ts --workers=1
import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { destinosDaPeca, faltaNaMesa, melhorLance } from '../src/puzzles/xadrez/xadrez'
import type { MarcaDoXadrez, ObjetivoDoXadrez, PecaDoXadrez, RegrasDoXadrez, TipoDaPeca } from '../src/puzzles/tipos'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const VITRINE = '/src/player/puzzle/vitrine/vitrine.html'
const EDITOR = '/src/components/puzzles/vitrine/vitrine.html'
const ESPERA = 15_000
const DEPOIS = '../docs/qualidade-de-vida/depois'
const FOLHA = process.env.LAB_FOLHA === '1'
const TAXA = 0.2

/** O relógio de gente e o sorteio do erro, pela semente. */
function sorteio(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return (s % 10_000) / 10_000
  }
}

interface Mesa {
  lado: number
  objetivo: ObjetivoDoXadrez
  pecas: PecaDoXadrez[]
  marcas: MarcaDoXadrez[]
  /** As regras, os direitos de roque e o en passant de agora (30/11), como a tela os recebeu do host. */
  regras: RegrasDoXadrez
  direitos: number
  enPassant: number | null
  mateAte?: number
}

const lerMesa = (page: Page) => lerMesaDe(page)

async function lerMesaDe(page: Page, mateAte?: number): Promise<Mesa> {
  const bruto = await page.evaluate(() => {
    const raiz = document.querySelector('.qpz-xz')
    const rotulo = document.querySelector('.qpz-xz__mesa')?.getAttribute('aria-label') ?? ''
    const pecas = [...document.querySelectorAll('[data-peca]')].map((el) => {
      const [cor, tipo] = (el.getAttribute('data-peca') ?? '-').split('-')
      return { casa: Number(el.getAttribute('data-casa-da-peca')), cor, tipo }
    })
    const marcas = [...document.querySelectorAll('[data-marca]')].map((el) => ({ casa: Number(el.getAttribute('data-marca')), tipo: el.getAttribute('data-tipo') ?? '' }))
    return { lado: Number(/(\d+) por/.exec(rotulo)?.[1] ?? 0), objetivo: raiz?.getAttribute('data-objetivo') ?? 'mate', pecas, marcas, regras: raiz?.getAttribute('data-regras') ?? '{}', direitos: Number(raiz?.getAttribute('data-direitos') ?? 0), enPassant: Number(raiz?.getAttribute('data-en-passant') ?? -1) }
  })
  return {
    lado: bruto.lado,
    objetivo: bruto.objetivo as ObjetivoDoXadrez,
    pecas: bruto.pecas.map((p) => ({ casa: p.casa, cor: p.cor as PecaDoXadrez['cor'], tipo: p.tipo as TipoDaPeca })).sort((a, b) => a.casa - b.casa),
    marcas: bruto.marcas.map((m) => ({ casa: m.casa, tipo: m.tipo as TipoDaPeca })),
    regras: JSON.parse(bruto.regras) as RegrasDoXadrez,
    direitos: bruto.direitos,
    enPassant: bruto.enPassant >= 0 ? bruto.enPassant : null,
    ...(mateAte !== undefined ? { mateAte } : {}),
  }
}

/** Quanto falta daqui (a busca do motor, com as regras e o estado da mesa): o mínimo de lances; Infinity = sem caminho. */
function falta(mesa: Mesa): number {
  const d = faltaNaMesa(mesa.pecas, mesa)
  return typeof d === 'number' ? d : Number.POSITIVE_INFINITY
}

/** Guarda a maior tarefa longa e os intervalos entre quadros (o p95 da regra dos jogos). */
async function vigiar(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Reflect.set(window, '__maiorTarefa', 0)
    const quadros: number[] = []
    Reflect.set(window, '__quadros', quadros)
    let antes = 0
    const passo = (agora: number) => {
      if (antes > 0) quadros.push(agora - antes)
      antes = agora
      requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
    try {
      new PerformanceObserver((lista) => {
        for (const tarefa of lista.getEntries()) Reflect.set(window, '__maiorTarefa', Math.max(Number(Reflect.get(window, '__maiorTarefa')), tarefa.duration))
      }).observe({ type: 'longtask', buffered: true })
    } catch {
      // Sem o observador de tarefas longas, a medida fica em 0 e o relatório diz isso.
    }
  })
}

async function suaVez(page: Page): Promise<void> {
  await expect(page.locator('.qpz-xz.is-pensando')).toHaveCount(0, { timeout: ESPERA })
}

// As posições de 30/11 entram com a mesma meta (3 de 3 sementes, lances <= 2 x o mínimo + 2).
const TABULEIROS = [
  { exemplo: 'xadrez', minimo: 2 },
  { exemplo: 'xadrezEmboscada', minimo: 3 },
  { exemplo: 'xadrezRonda', minimo: 7 },
  { exemplo: 'xadrezRoque', minimo: 3 },
  { exemplo: 'xadrezPromocao', minimo: 2 },
  { exemplo: 'xadrezQuatro', minimo: 4, mateAte: 4 },
  { exemplo: 'xadrezPatrulha', minimo: 6 },
] as const

test('jornada só de cliques: o robô de gente resolve os 7 tabuleiros nas 3 sementes', async ({ page }) => {
  test.setTimeout(1_200_000)
  await vigiar(page)
  const linhas: string[] = []
  const serie: { tabuleiro: string; semente: number; lance: number; falta: number; erro: boolean }[] = []
  for (const tabuleiro of TABULEIROS) {
    const { exemplo, minimo } = tabuleiro
    const mateAte = 'mateAte' in tabuleiro ? tabuleiro.mateAte : undefined
    const lerMesa = (p: Page) => lerMesaDe(p, mateAte)
    for (const semente of [1, 2, 3]) {
      const proximo = sorteio(semente * 7919 + minimo)
      const reacao = () => 250 + Math.round((proximo() - 0.5) * 180)
      await page.goto(`${VITRINE}?puzzle=${exemplo}`)
      await expect(page.locator('[data-peca]').first()).toBeVisible({ timeout: ESPERA })
      const inicio = await lerMesa(page)
      expect(falta(inicio), `${exemplo}: o mínimo da vitrine`).toBe(minimo)
      let lances = 0
      let recomecos = 0
      for (let volta = 0; volta < 60; volta++) {
        if (await page.locator('.qpz-xz.is-resolvido').isVisible()) break
        await suaVez(page)
        const mesa = await lerMesa(page)
        const melhor = melhorLance(mesa.pecas, mesa)
        if (melhor === null) {
          await page.waitForTimeout(reacao())
          await page.getByRole('button', { name: 'Recomeçar o tabuleiro' }).click()
          await expect.poll(() => lerMesa(page).then((m) => JSON.stringify(m.pecas)), { timeout: ESPERA }).toBe(JSON.stringify(inicio.pecas))
          recomecos += 1
          continue
        }
        // De vez em quando a pessoa erra: um lance que vale, mas não é o melhor.
        const validos = mesa.pecas.filter((p) => p.cor === 'branca').flatMap((p) => destinosDaPeca(mesa.pecas, mesa, p.casa).map((para) => ({ de: p.casa, para })))
        const errou = proximo() < 0.12 && validos.length > 1
        const lance: { de: number; para: number; promove?: TipoDaPeca } = errou ? (validos[Math.floor(proximo() * validos.length)] ?? melhor) : melhor
        await page.waitForTimeout(reacao())
        await page.locator(`[data-casa="${lance.de}"]`).click()
        await page.waitForTimeout(reacao())
        await page.locator(`[data-casa="${lance.para}"]`).click()
        // A promoção à escolha: a coluna das peças abre na casa de chegada e a pessoa escolhe (o lance ao acaso fica com a dama).
        if (await page.locator('.qpz-xz__promo').isVisible()) {
          await page.waitForTimeout(reacao())
          await page.locator(`[data-promove="${lance.promove ?? 'dama'}"]`).click()
        }
        lances += 1
        await expect(page.locator(`[data-casa-da-peca="${lance.para}"]`)).toBeAttached({ timeout: ESPERA })
        await suaVez(page)
        serie.push({ tabuleiro: exemplo, semente, lance: lances, falta: await page.locator('.qpz-xz.is-resolvido').isVisible() ? 0 : falta(await lerMesa(page)), erro: errou })
      }
      await expect(page.locator('.qpz-xz.is-resolvido')).toBeVisible({ timeout: ESPERA })
      await expect(page.locator('.tpz__estado')).toContainText('Resolvido')
      expect(lances, `${exemplo}, semente ${semente}: lances (mínimo ${minimo}, ${recomecos} recomeços)`).toBeLessThanOrEqual(2 * minimo + 2)
      linhas.push(`${exemplo} semente ${semente}: ${lances} lances (mínimo ${minimo}), ${recomecos} recomeços`)
      if (exemplo === 'xadrez' && semente === 1) {
        await page.waitForTimeout(700)
        await page.screenshot({ path: `${DEPOIS}/puzzle-xadrez-03.png` })
      }
    }
  }
  const maior = Number(await page.evaluate(() => Reflect.get(window, '__maiorTarefa')))
  const quadros = (await page.evaluate(() => Reflect.get(window, '__quadros') as number[])).slice(5).sort((a, b) => a - b)
  const p95 = quadros[Math.floor(quadros.length * 0.95)] ?? 0
  expect(maior, 'a maior tarefa longa durante a jogada (ms)').toBeLessThan(200)
  expect(p95, 'o p95 do quadro (ms)').toBeLessThanOrEqual(34)
  // O gráfico do estado por lance: o que falta (a busca do motor) depois de cada lance do robô.
  writeFileSync('../docs/design/puzzles/xadrez/estado-do-robo.json', JSON.stringify({ maiorTarefaMs: Math.round(maior), p95QuadroMs: +p95.toFixed(1), quadros: quadros.length, serie }, null, 1))
  // A propriedade do gráfico: lance certo sempre encurta 1 (nunca fica igual nem cresce).
  for (let i = 0; i < serie.length; i++) {
    const agora = serie[i]
    const antes = i > 0 && serie[i - 1]?.tabuleiro === agora?.tabuleiro && serie[i - 1]?.semente === agora?.semente ? serie[i - 1] : undefined
    if (agora === undefined || antes === undefined || agora.erro || !Number.isFinite(antes.falta)) continue
    expect(agora.falta, `${agora.tabuleiro} ${agora.semente}, lance ${agora.lance}`).toBe(antes.falta - 1)
  }
  console.log(`${linhas.join('\n')}\nmaior tarefa ${Math.round(maior)} ms, p95 do quadro ${p95.toFixed(1)} ms em ${quadros.length} quadros`)
})

test('o arrasto acende a casa antes de soltar e devolve a peça fora de casa boa; o teclado joga; a casa guardada explica', async ({ page }) => {
  test.setTimeout(120_000)
  await vigiar(page)
  await page.goto(`${VITRINE}?puzzle=xadrezRonda`)
  await expect(page.locator('[data-peca]').first()).toBeVisible({ timeout: ESPERA })
  let mesa = await lerMesa(page)
  const cavalo = mesa.pecas.find((p) => p.cor === 'branca' && p.tipo === 'cavalo')
  if (cavalo === undefined) throw new Error('a Ronda sem o cavalo')
  // Clicar escolhe: os pontos são as casas que dão; as hachuradas são as guardadas (o print das marcas).
  await page.locator(`[data-casa="${cavalo.casa}"]`).click()
  const destinos = destinosDaPeca(mesa.pecas, mesa, cavalo.casa)
  await expect(page.locator('.qpz-xz__ponto')).toHaveCount(destinos.length)
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${DEPOIS}/puzzle-xadrez-04.png` })
  const guardada = await page.locator('.qpz-xz__guardada').count()
  if (guardada > 0) {
    const casa = await page.evaluate(() => {
      const g = document.querySelector('.qpz-xz__guardada') as HTMLElement | null
      const mesaEl = document.querySelector('.qpz-xz__mesa') as HTMLElement | null
      if (g === null || mesaEl === null) return -1
      const a = g.getBoundingClientRect()
      const b = mesaEl.getBoundingClientRect()
      const lado = Number(/(\d+) por/.exec(mesaEl.getAttribute('aria-label') ?? '')?.[1] ?? 0)
      return Math.round(((a.top - b.top) / b.height) * lado) * lado + Math.round(((a.left - b.left) / b.width) * lado)
    })
    await page.locator(`[data-casa="${casa}"]`).click()
    await expect(page.locator('.qpz-xz__aviso')).toContainText('guardada')
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('.qpz-xz__ponto')).toHaveCount(0)

  // O arrasto: no meio do gesto, a casa de baixo acende; soltar numa casa ruim devolve a peça; numa boa, joga.
  const caixa = async (casa: number) => {
    const b = await page.locator(`[data-casa="${casa}"]`).boundingBox()
    if (b === null) throw new Error(`a casa ${casa} sem caixa`)
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }
  const de = await caixa(cavalo.casa)
  const ruim = mesa.pecas.find((p) => p.cor === 'preta')?.casa ?? 0
  const longe = await caixa(ruim)
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  await page.mouse.move(longe.x, longe.y, { steps: 10 })
  await page.waitForTimeout(400)
  await expect(page.locator('.qpz-xz__alvo.is-ruim')).toBeVisible()
  await page.mouse.up()
  await expect(page.locator(`[data-casa-da-peca="${cavalo.casa}"][data-peca="branca-cavalo"]`)).toBeAttached()
  const boa = destinos[0]
  if (boa === undefined) throw new Error('o cavalo sem lance')
  const ate = await caixa(boa)
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  await page.mouse.move(ate.x, ate.y, { steps: 10 })
  await page.waitForTimeout(400)
  await expect(page.locator('.qpz-xz__alvo:not(.is-ruim)')).toBeVisible()
  await page.mouse.up()
  await expect(page.locator(`[data-casa-da-peca="${boa}"][data-peca="branca-cavalo"]`)).toBeAttached({ timeout: ESPERA })

  // O teclado: o foco anda pelas setas; Enter escolhe e Enter joga; o leitor de tela ouve o lance.
  mesa = await lerMesa(page)
  const torre = mesa.pecas.find((p) => p.cor === 'branca' && p.tipo === 'torre')
  const lanceDaTorre = torre === undefined ? undefined : destinosDaPeca(mesa.pecas, mesa, torre.casa)[0]
  if (torre === undefined || lanceDaTorre === undefined) throw new Error('a torre sem lance')
  await page.locator(`[data-casa="${boa}"]`).focus()
  const andar = async (de0: number, para0: number) => {
    const dx = (para0 % mesa.lado) - (de0 % mesa.lado)
    const dy = Math.floor(para0 / mesa.lado) - Math.floor(de0 / mesa.lado)
    for (let i = 0; i < Math.abs(dx); i++) await page.keyboard.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
    for (let i = 0; i < Math.abs(dy); i++) await page.keyboard.press(dy > 0 ? 'ArrowDown' : 'ArrowUp')
  }
  await andar(boa, torre.casa)
  await expect(page.locator(`[data-casa="${torre.casa}"]`)).toBeFocused()
  await page.keyboard.press('Enter')
  await andar(torre.casa, lanceDaTorre)
  await page.keyboard.press('Enter')
  await expect(page.locator(`[data-casa-da-peca="${lanceDaTorre}"][data-peca="branca-torre"]`)).toBeAttached({ timeout: ESPERA })
  await expect(page.locator('.qpz-xz__leitor')).toContainText('torre para')
  const maior = Number(await page.evaluate(() => Reflect.get(window, '__maiorTarefa')))
  expect(maior, 'a maior tarefa longa (ms)').toBeLessThan(200)
})

test('a ficha do mestre: objetivo, pronta, montar à mão, posição que não vale e Ver resolvido', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${EDITOR}?modelo=fonte`)
  const radio = (nome: string) => page.getByRole('radio', { name: nome, exact: true })
  await radio('Xadrez com regras').click()
  await expect(page.locator('.qpz-xz__mesa')).toHaveAttribute('aria-label', /^Tabuleiro 6 por 6/, { timeout: ESPERA })
  await expect(page.getByText('Mate em 2 lances, no mínimo, com as pretas na melhor defesa.', { exact: true })).toBeVisible()
  await radio('Emboscada').click()
  await expect(page.locator('.qpz-xz__mesa')).toHaveAttribute('aria-label', /^Tabuleiro 5 por 5/)
  await expect(page.getByText(/^Mate em 3 lances/)).toBeVisible()
  // Apagar o rei preto: a posição não vale e o jogo usa a pronta da reserva; a ficha diz isso.
  await radio('Apagar').click()
  await page.locator('.pze-xz__casa[aria-label^="a3, rei preto"]').click()
  await expect(page.getByText(/^Falta o rei preto: é nele que se dá o mate\. Até valer, o jogo usa a pronta “Escada de torres”\./)).toBeVisible()
  await expect(page.getByText('Montada à mão. Escolha uma pronta acima para partir dela.', { exact: true })).toBeVisible()
  // Pôr o rei de volta com o pincel: vale de novo.
  await radio('Peça preta').click()
  await radio('Rei').click()
  await page.locator('.pze-xz__casa[aria-label^="a3, vazia"]').click()
  await expect(page.getByText(/^Mate em 3 lances/)).toBeVisible()
  await radio('Levar às marcas').click()
  await expect(page.locator('[data-marca]')).toHaveCount(1)
  await radio('Ônix e alabastro').click()
  await expect(page.locator('.qpz-xz')).toHaveAttribute('data-acabamento', 'pedra')
  await page.getByRole('switch', { name: 'Castigo a cada tantos lances', exact: true }).click()
  await expect(page.getByText('Castigar a cada quantos lances (mínimo 3)', { exact: true })).toBeVisible()
  // As regras de 30/11 na ficha: cada uma liga e desliga (o en passant apagado sem o passo duplo, com o porquê).
  const sentinelas = page.getByRole('switch', { name: 'As sentinelas andam', exact: true })
  await expect(sentinelas).toHaveAttribute('aria-checked', 'false')
  await sentinelas.click()
  await expect(sentinelas).toHaveAttribute('aria-checked', 'true')
  await sentinelas.click()
  await expect(sentinelas).toHaveAttribute('aria-checked', 'false')
  const duplo = page.getByRole('switch', { name: 'Passo duplo do peão', exact: true })
  await duplo.click()
  await expect(page.getByRole('switch', { name: 'En passant', exact: true })).toBeDisabled()
  await duplo.click()
  await expect(page.getByRole('switch', { name: 'En passant', exact: true })).toBeEnabled()
  // O print da ficha mostra as regras novas (30/11).
  await duplo.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${DEPOIS}/puzzle-xadrez-02.png` })
  await page.getByRole('button', { name: 'Ver resolvido', exact: true }).click()
  await expect(page.locator('[data-casa-da-peca="14"][data-peca="branca-cavalo"]')).toBeAttached({ timeout: ESPERA })
})

// 30/11: a promoção à escolha só pelo teclado (a coluna abre, as setas andam,
// Esc desiste, Enter escolhe, o leitor de tela fala) e o roque pelo clique (a
// torre pula para a casa que o rei cruzou). Metas: a torre aparece na casa de
// chegada, o leitor diz "vira torre", nenhuma tarefa longa >= 200 ms.
test('a promoção à escolha pelo teclado e o roque pelo clique', async ({ page }) => {
  test.setTimeout(120_000)
  await vigiar(page)
  await page.goto(`${VITRINE}?puzzle=xadrezPromocao`)
  await expect(page.locator('[data-peca]').first()).toBeVisible({ timeout: ESPERA })
  const mesa = await lerMesa(page)
  const chave = melhorLance(mesa.pecas, mesa)
  if (chave === null || chave.promove === undefined) throw new Error('a Escolha do peão sem a chave da promoção')
  // O foco entra numa casa e anda pelas setas até o peão; Enter escolhe, setas até a casa de chegada, Enter.
  const irPara = async (de: number, para: number) => {
    const dx = (para % mesa.lado) - (de % mesa.lado)
    const dy = Math.floor(para / mesa.lado) - Math.floor(de / mesa.lado)
    for (let i = 0; i < Math.abs(dx); i++) await page.keyboard.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
    for (let i = 0; i < Math.abs(dy); i++) await page.keyboard.press(dy > 0 ? 'ArrowDown' : 'ArrowUp')
  }
  await page.locator(`[data-casa="${chave.de}"]`).focus()
  await page.keyboard.press('Enter')
  await irPara(chave.de, chave.para)
  await expect(page.locator(`[data-casa="${chave.para}"]`)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.qpz-xz__promo')).toBeVisible()
  await expect(page.locator('[data-promove="dama"]')).toBeFocused()
  await expect(page.locator('.qpz-xz__leitor')).toContainText('escolha a peça')
  await page.screenshot({ path: `${DEPOIS}/puzzle-xadrez-05.png` })
  // Esc desiste: a coluna some, o peão fica escolhido e o foco volta à casa dele.
  await page.keyboard.press('Escape')
  await expect(page.locator('.qpz-xz__promo')).toHaveCount(0)
  await expect(page.locator(`[data-casa="${chave.de}"]`)).toBeFocused()
  await irPara(chave.de, chave.para)
  await page.keyboard.press('Enter')
  const ordem = ['dama', 'torre', 'bispo', 'cavalo']
  for (let i = 0; i < ordem.indexOf(chave.promove); i++) await page.keyboard.press('ArrowDown')
  await expect(page.locator(`[data-promove="${chave.promove}"]`)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator(`[data-casa-da-peca="${chave.para}"][data-peca="branca-${chave.promove}"]`)).toBeAttached({ timeout: ESPERA })
  await expect(page.locator('.qpz-xz__leitor')).toContainText(`vira ${chave.promove}`, { timeout: ESPERA })
  // O roque pelo clique: o rei anda duas casas e a torre do canto pula para a casa que ele cruzou.
  await page.goto(`${VITRINE}?puzzle=xadrezRoque`)
  await expect(page.locator('[data-peca]').first()).toBeVisible({ timeout: ESPERA })
  const doRoque = await lerMesa(page)
  const rei = doRoque.pecas.find((p) => p.cor === 'branca' && p.tipo === 'rei')
  if (rei === undefined) throw new Error('o Rei que se esconde sem o rei')
  await page.locator(`[data-casa="${rei.casa}"]`).click()
  await expect(page.locator(`[data-casa="${rei.casa + 2}"]`)).toHaveAttribute('aria-label', /roque pequeno aqui/)
  await page.locator(`[data-casa="${rei.casa + 2}"]`).click()
  await expect(page.locator(`[data-casa-da-peca="${rei.casa + 1}"][data-peca="branca-torre"]`)).toBeAttached({ timeout: ESPERA })
  await expect(page.locator('.qpz-xz__leitor')).toContainText('roque pequeno', { timeout: ESPERA })
  const maior = Number(await page.evaluate(() => Reflect.get(window, '__maiorTarefa')))
  expect(maior, 'a maior tarefa longa (ms)').toBeLessThan(200)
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

test('folha de contato: o lance-chave anda, as pretas pensam e respondem', async ({ page, context }) => {
  test.skip(!FOLHA, 'só com LAB_FOLHA=1')
  test.setTimeout(90_000)
  // O relógio de mentira segura a pausa da resposta no mesmo passo da animação lenta.
  await page.clock.install()
  await page.goto(`${VITRINE}?puzzle=xadrez`)
  await expect(page.locator('[data-peca]').first()).toBeVisible({ timeout: ESPERA })
  const mesa = await lerMesa(page)
  const lance = melhorLance(mesa.pecas, mesa)
  if (lance === null) throw new Error('a Escada sem lance')
  await page.locator(`[data-casa="${lance.de}"]`).click()
  await page.screenshot({ path: `${DEPOIS}/puzzle-xadrez-01.png` })
  // Parado, o relógio só anda no runFor: senão ele corre junto com o real e a pausa das pretas encolhe 6 vezes na folha.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200)
  const caixa = await page.locator('.qpz-xz__mesa').boundingBox()
  if (caixa === null) throw new Error('a mesa sem caixa')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: TAXA })
  const quadros: { t: number; png: string }[] = []
  await page.locator(`[data-casa="${lance.para}"]`).click()
  let t = 0
  for (let i = 0; i < 16; i += 1) {
    const antes = Date.now()
    const foto = await page.screenshot({ clip: caixa })
    quadros.push({ t: Math.round(t), png: foto.toString('base64') })
    // ~55 ms de animação por quadro: os 16 cobrem o lance (260 ms), a pausa das pretas (420 ms) e a resposta.
    await page.waitForTimeout(230)
    const passou = (Date.now() - antes) * TAXA
    t += passou
    await page.clock.runFor(Math.round(passou))
  }
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 })
  await gravarFolha(context, quadros, '../docs/design/puzzles/xadrez/folha-do-lance.png')
})

test('folha de contato: a coluna da promoção abre da casa e a peça escolhida entra', async ({ page, context }) => {
  test.skip(!FOLHA, 'só com LAB_FOLHA=1')
  test.setTimeout(90_000)
  await page.clock.install()
  await page.goto(`${VITRINE}?puzzle=xadrezPromocao`)
  await expect(page.locator('[data-peca]').first()).toBeVisible({ timeout: ESPERA })
  const mesa = await lerMesa(page)
  const chave = melhorLance(mesa.pecas, mesa)
  if (chave === null || chave.promove === undefined) throw new Error('a Escolha do peão sem a chave')
  await page.locator(`[data-casa="${chave.de}"]`).click()
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200)
  const caixa = await page.locator('.qpz-xz__mesa').boundingBox()
  if (caixa === null) throw new Error('a mesa sem caixa')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: TAXA })
  const quadros: { t: number; png: string }[] = []
  const fotografar = async (n: number, t0: number): Promise<number> => {
    let t = t0
    for (let i = 0; i < n; i += 1) {
      const antes = Date.now()
      quadros.push({ t: Math.round(t), png: (await page.screenshot({ clip: caixa })).toString('base64') })
      await page.waitForTimeout(150)
      const passou = (Date.now() - antes) * TAXA
      t += passou
      await page.clock.runFor(Math.round(passou))
    }
    return t
  }
  // A coluna abre (160 ms) e, escolhida a peça, o peão anda e vira (260 ms).
  await page.locator(`[data-casa="${chave.para}"]`).click()
  const depois = await fotografar(6, 0)
  await page.locator(`[data-promove="${chave.promove}"]`).click()
  await fotografar(10, depois)
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 })
  await gravarFolha(context, quadros, '../docs/design/puzzles/xadrez/folha-da-promocao.png')
})

// 30/11, 2ª leva: a conferência longa da ficha, num Web Worker. Metas escritas
// antes de codar: o mate em 5 num 8 x 8 cheio (12 peças), que a busca curta
// chama de complexa, conferido sem tarefa longa >= 200 ms na tela e em menos de
// 10 s no worker; a ficha diz "Conferindo...", o Cancelar para e o "Conferir de
// novo" fecha; com o selo, a prévia sai da reserva e o Ver resolvido dá o mate.
const CHEIA: readonly [number, 'Peça branca' | 'Peça preta', string][] = [
  [27, 'Peça preta', 'Rei'], [60, 'Peça branca', 'Rei'], [56, 'Peça branca', 'Torre'], [63, 'Peça branca', 'Torre'], [48, 'Peça branca', 'Cavalo'], [61, 'Peça branca', 'Bispo'],
  [49, 'Peça branca', 'Peão'], [51, 'Peça branca', 'Peão'], [53, 'Peça branca', 'Peão'], [41, 'Peça preta', 'Peão'], [43, 'Peça preta', 'Peão'], [45, 'Peça preta', 'Peão'],
]

test('a conferência longa: o mate em 5 num 8 x 8 cheio, fora da tela, com o Cancelar', async ({ page }) => {
  test.setTimeout(120_000)
  await vigiar(page)
  await page.goto(`${EDITOR}?modelo=fonte`)
  const radio = (nome: string) => page.getByRole('radio', { name: nome, exact: true })
  await radio('Xadrez com regras').click()
  await radio('Cerco da dama').click()
  await expect(page.locator('.qpz-xz__mesa')).toHaveAttribute('aria-label', /^Tabuleiro 8 por 8/, { timeout: ESPERA })
  await radio('Apagar').click()
  const ocupadas = await page.locator('.pze-xz__casa:not([aria-label*="vazia"])').evaluateAll((casas) => casas.map((c) => Number((c as HTMLElement).dataset.casa)))
  for (const casa of ocupadas) await page.locator(`.pze-xz__casa[data-casa="${casa}"]`).click()
  for (const [casa, cor, tipo] of CHEIA) {
    await radio(cor).click()
    await radio(tipo).click()
    await page.locator(`.pze-xz__casa[data-casa="${casa}"]`).click()
  }
  await radio('5 lances').click()
  // A curta bate no teto: a longa roda fora da tela e o Cancelar para.
  await expect(page.getByText(/^Conferindo o mate em até 5 fora da tela/)).toBeVisible({ timeout: ESPERA })
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(page.getByText(/^Conferência cancelada: a posição ficou sem conferir\. Até valer, o jogo usa a pronta “Escada de torres”\./)).toBeVisible()
  const inicio = Date.now()
  await page.getByRole('button', { name: 'Conferir de novo', exact: true }).click()
  await expect(page.getByText(/^Mate em 5 lances, no mínimo, com as pretas na melhor defesa\. Conferido pela busca longa/)).toBeVisible({ timeout: 15_000 })
  const segundos = (Date.now() - inicio) / 1000
  expect(segundos, 'a conferência longa no worker (s)').toBeLessThan(10)
  // Com o selo, a prévia joga a posição do mestre (não a reserva de 6 x 6), e o Ver resolvido dá o mate.
  await expect(page.locator('.qpz-xz__mesa')).toHaveAttribute('aria-label', /^Tabuleiro 8 por 8/)
  await page.getByRole('button', { name: 'Ver resolvido', exact: true }).click()
  await expect(page.locator('[data-peca="preta-rei"].is-em-xeque')).toBeAttached({ timeout: ESPERA })
  const maior = Number(await page.evaluate(() => Reflect.get(window, '__maiorTarefa')))
  const quadros = ((await page.evaluate(() => Reflect.get(window, '__quadros'))) as number[]).slice().sort((a, b) => a - b)
  const p95 = quadros[Math.floor(quadros.length * 0.95)] ?? 0
  console.log(`conferência longa: ${segundos.toFixed(2)} s até a nota; maior tarefa ${Math.round(maior)} ms; p95 do quadro ${p95.toFixed(1)} ms em ${quadros.length} quadros`)
  await page.waitForTimeout(500)
  await page.locator('.pze-nota[role="status"]').last().scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${DEPOIS}/puzzle-xadrez-06.png` })
  expect(maior, 'a maior tarefa longa (ms)').toBeLessThan(200)
})
