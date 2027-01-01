// A cidade grande: o que segura a tela enquanto ele puxa a agua e o muro, e ao soltar.
import { test } from '@playwright/test'
import { mapaDaCidadeGrande } from '../../src/regras/cidade/cidadeGrande.testkit'
import { construtorNoMapa } from '../../src/regras/construtor/cidadeNaMao.testkit'
import { abre, clica, comACidadeNaMao, dizer, foto, le, passo, pronto, px, registro, solta, type P } from './comum'

const CHAVE = 'TESTE-CLAUDE Grande'
/* eslint-disable @typescript-eslint/no-explicit-any */
test('peso', async ({ page }) => {
  test.setTimeout(1_500_000)
  const mesa = construtorNoMapa(mapaDaCidadeGrande())
  const { width: L, height: A, grid: G } = mesa.map()
  mesa.faz({ tipo: 'desenharAgua', qual: 'rio', linha: [[L * 0.5, 2], [L * 0.48, A * 0.3], [L * 0.52, A * 0.6], [L * 0.5, A - 2]], jeito: { raio: 3 } })
  const map = mesa.faz({ tipo: 'porMuro', linha: [[L * 0.1, A * 0.1], [L * 0.9, A * 0.1], [L * 0.9, A * 0.9], [L * 0.1, A * 0.9]], jeito: { fechada: true } })
  dizer('casas', map.cidade?.casas.length, L, A)
  await comACidadeNaMao(page, CHAVE, 'GRAND1', { largura: L, altura: A, grade: G }, map)
  await pronto(page, 120_000); await foto(page, '0-grande')
  await page.evaluate(() => {
    const w = window as any
    w.__longas = []
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__longas.push(Math.round(e.duration)) }).observe({ type: 'longtask' })
  })
  const zera = (): Promise<void> => page.evaluate(() => { const w = window as any; w.__longas = []; w.__q = []; let a = performance.now(); w.__anda = true; const f = (t: number): void => { w.__q.push(t - a); a = t; if (w.__anda) requestAnimationFrame(f) }; requestAnimationFrame(f) })
  const conta = (): Promise<unknown> => page.evaluate(() => { const w = window as any; w.__anda = false; const q = [...w.__q].sort((x: number, y: number) => x - y); return { longas: w.__longas.filter((d: number) => d >= 50), maior: Math.max(0, ...w.__longas), p50: Math.round(q[Math.floor(q.length * 0.5)] ?? 0), p95: Math.round(q[Math.floor(q.length * 0.95)] ?? 0), quadros: q.length } })
  const mede = async (nome: string, de: P, para: P): Promise<void> => {
    const [a, b] = [await px(page, de, G), await px(page, para, G)]
    await zera(); await page.mouse.move(a[0] - 60, a[1] - 60); await page.mouse.move(a[0] - 4, a[1], { steps: 40 }); dizer(nome, 'so o mouse', await conta())
    await page.mouse.move(...a); await page.waitForTimeout(150)
    await zera(); await page.mouse.down(); for (let v = 0; v < 3; v += 1) { await page.mouse.move(...b, { steps: 30 }); await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 15 }) } await page.mouse.move(...b, { steps: 10 }); dizer(nome, 'puxando', await conta())
    await foto(page, `${nome}-puxando`)
    await zera(); const t = Date.now(); await page.mouse.up(); await le(page); const ms = Date.now() - t; await pronto(page, 60_000); await page.waitForTimeout(600); dizer(nome, 'soltou', ms, 'ms ate o mapa', await conta())
    await foto(page, `${nome}-solto`)
  }
  for (const volta of [1, 2]) {
    await passo(`rio ${volta}`, page, async () => {
      await abre(page, 'Selecionar'); await solta(page)
      const [rio] = await registro(page, 'aguas')
      await clica(page, rio.p[1], G); await page.waitForTimeout(400)
      await mede(`rio-${volta}`, rio.p[1], [rio.p[1][0] + 8, rio.p[1][1]])
    })
    await passo(`muro ${volta}`, page, async () => {
      await solta(page)
      const [muro] = await registro(page, 'muros')
      await clica(page, [(muro.p[0][0] + muro.p[1][0]) / 2 + 3, muro.p[0][1]], G); await page.waitForTimeout(400)
      await mede(`muro-${volta}`, muro.p[1], [muro.p[1][0] - 6, muro.p[1][1] + 6])
    })
  }
})
