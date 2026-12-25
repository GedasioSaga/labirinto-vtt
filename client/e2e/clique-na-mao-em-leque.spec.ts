/**
 * UNO E TRUCO: O CLIQUE É DA CARTA QUE SE VÊ. A carta que serve fica erguida, mas a caixa do botão dela não sobe: a
 * parte de baixo, invisível, ficava por cima da vizinha e roubava o clique dela. Aqui a janela de verdade, sem rede, é
 * varrida ponto a ponto: quem está pintado ali tem de ser quem recebe o clique.
 */
import { expect, test, type Page } from '@playwright/test'

test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 }, contextOptions: { reducedMotion: 'reduce' } })

interface Ponto {
  x: number
  y: number
  pintada: string
  recebe: string | null
}

/** Um ponto a cada 3 px da mão, onde há carta pintada: qual é e quem recebe o clique. */
function varrer(page: Page): Promise<Ponto[]> {
  return page.evaluate(() => {
    const caixa = document.querySelector('.un-mao')?.getBoundingClientRect()
    if (caixa === undefined) return []
    const pontos: Ponto[] = []
    for (let y = Math.ceil(caixa.top) - 30; y < Math.min(caixa.bottom + 10, innerHeight); y += 3) {
      for (let x = Math.ceil(caixa.left); x < caixa.right; x += 3) {
        const pilha = document.elementsFromPoint(x, y)
        const pintada = pilha.find((el) => el.closest('.un-carta-corpo') !== null)?.closest('[data-carta]')?.getAttribute('data-carta')
        if (pintada == null) continue
        pontos.push({ x, y, pintada, recebe: pilha[0].closest('[data-carta]')?.getAttribute('data-carta') ?? null })
      }
    }
    return pontos
  })
}

for (const jogo of ['uno', 'truco'] as const) {
  test(`${jogo}: a carta pintada debaixo do ponteiro é a que recebe o clique, também embaixo da vizinha erguida`, async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto('/player.html')
    await page.evaluate(async ({ caminho, qual }) => {
      const m = (await import(/* @vite-ignore */ caminho)) as typeof import('./helpers/mesaDeCartas') // cast seguro: o caminho é este mesmo módulo servido pelo Vite, e import por string não traz tipo
      m.porMesa(qual)
    }, { caminho: '/e2e/helpers/mesaDeCartas.tsx', qual: jogo })
    await expect(page.locator('.un-mao [data-carta]').first()).toBeVisible()
    await page.mouse.move(5, 5)
    await page.waitForTimeout(400)

    const pontos = await varrer(page)
    const roubados = pontos.filter((p) => p.recebe !== p.pintada)
    console.log(`[medida] ${jogo}: ${pontos.length} pontos com carta, ${roubados.length} roubados`)
    expect(pontos.length).toBeGreaterThan(500)
    expect(roubados.slice(0, 5)).toEqual([])

    // Vindo da vizinha com o mouse: a faixa que segura a carta erguida tem os cantos redondos da carta, e no canto vale a de baixo.
    const cantos = [...new Map(pontos.map((p) => [p.x, p])).values()].flatMap((p) =>
      [-9, 9].flatMap((dx) => {
        const de = pontos.find((q) => q.x === p.x + dx && q.y === p.y - 12)
        return de === undefined || de.pintada === p.pintada ? [] : [{ p, de }]
      }),
    )
    const trocados: string[] = []
    for (const { p, de } of cantos) {
      await page.mouse.move(5, 5)
      await page.mouse.move(de.x, de.y)
      await page.waitForTimeout(200)
      await page.mouse.move(p.x, p.y)
      await page.waitForTimeout(200)
      const recebe = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-carta]')?.getAttribute('data-carta') ?? null, p)
      if (recebe !== p.pintada) trocados.push(`${p.x},${p.y}: ${p.pintada} deu ${recebe}`)
    }
    console.log(`[medida] ${jogo}: ${cantos.length} cantos, ${trocados.length} trocados`)
    expect(cantos.length).toBeGreaterThan(5)
    expect(trocados).toEqual([])

    // De verdade, com o mouse: a carta erguida debaixo do ponteiro não treme na beira de baixo, e o clique é dela.
    const cartas = await page.locator('.un-mao .un-carta--serve').evaluateAll((els) => els.map((el) => el.getAttribute('data-carta') ?? ''))
    const alvo = pontos.filter((p) => p.pintada === cartas[1]).sort((a, b) => b.y - a.y)[0]
    await page.mouse.move(alvo.x, alvo.y - 1, { steps: 4 })
    await page.waitForTimeout(400)
    const debaixo = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-carta]')?.getAttribute('data-carta') ?? null, { x: alvo.x, y: alvo.y - 1 })
    expect(debaixo).toBe(cartas[1])
  })
}
