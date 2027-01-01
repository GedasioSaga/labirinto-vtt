// A primeira obra no rio demorou quase um minuto em tres rodadas: quem segura, a conta, a tela ou o desenho?
import { test } from '@playwright/test'
import { abre, clica, comACidadeNaMao, dizer, foto, naGaveta, px, type P } from './comum'

const [L, A, G] = [110, 62, 50]
/* eslint-disable @typescript-eslint/no-explicit-any */
test('a primeira obra Píer', async ({ page }) => {
  test.setTimeout(1_500_000)
  const pedidos: string[] = []
  page.on('request', (r) => pedidos.push(`${Date.now()} > ${r.url().split('/').slice(-3).join('/').slice(0, 90)}`))
  await comACidadeNaMao(page, 'TESTE-CLAUDE Primeira', 'PRIME1', { largura: L, altura: A, grade: G })
  page.setDefaultTimeout(60_000)
  const cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable')
  await page.evaluate(() => {
    const w = window as any; w.__m = []; w.__longas = []; w.__q = 0
    w.__ctr.subscribe((s: any, a: any) => { if (s.esperando.length !== a.esperando.length) w.__m.push(['esperando', s.esperando.length, Math.round(performance.now())]) })
    w.__mapas.subscribe((s: any, a: any) => { if (s.map !== a.map) w.__m.push(['mapa', Math.round(performance.now())]) })
    for (const t of ['pointerdown', 'pointerup']) window.addEventListener(t, () => w.__m.push([t, Math.round(performance.now())]), true)
    new PerformanceObserver((v) => { for (const e of v.getEntries()) w.__longas.push([Math.round(e.startTime), Math.round(e.duration)]) }).observe({ type: 'longtask', buffered: false })
    let antes = performance.now(); const roda = (): void => { const n = performance.now(); if (n - antes > 400) w.__m.push(['quadro parado', Math.round(n - antes), Math.round(antes)]); antes = n; w.__q += 1; requestAnimationFrame(roda) }; requestAnimationFrame(roda)
    const c = new MessageChannel(); let viva = performance.now(); c.port1.onmessage = () => { const n = performance.now(); if (n - viva > 400) w.__m.push(['fio parado', Math.round(n - viva), Math.round(viva)]); viva = n; setTimeout(() => c.port2.postMessage(0), 50) }; c.port2.postMessage(0)
  })
  const traco = async (pontos: readonly P[]): Promise<void> => { const t: P[] = []; for (const p of pontos) t.push(await px(page, p, G)); await page.mouse.move(...t[0]); await page.mouse.down(); for (const p of t.slice(1)) await page.mouse.move(...p, { steps: 6 }); await page.mouse.up() }
  const gesto = async (nome: string, faz: () => Promise<void>, espera: number): Promise<void> => {
    await page.evaluate(() => { const w = window as any; w.__m = []; w.__longas = []; w.__q = 0; w.__z = performance.now() }); const de = Date.now(); pedidos.length = 0
    await cdp.send('Profiler.start'); await faz(); dizer(nome, 'gesto feito em', Date.now() - de)
    await new Promise((r) => setTimeout(r, espera))
    const lido = await page.evaluate(() => { const w = window as any; const z = Math.round(w.__z); return { quadros: w.__q, marcas: w.__m.map((m: any[]) => [...m.slice(0, -1), m.at(-1) - z]), longas: w.__longas.filter(([, b]: number[]) => b > 150).map(([a, b]: number[]) => [a - z, b]), esperando: w.__ctr.getState().esperando.length, faltam: document.querySelector<HTMLElement>('[data-cidade-faltam]')?.dataset.cidadeFaltam } })
    dizer(nome, 'leu em', Date.now() - de, lido)
    const { profile } = (await cdp.send('Profiler.stop')) as any
    const por = new Map<string, number>(); const nos = new Map<number, any>(profile.nodes.map((n: any) => [n.id, n]))
    profile.samples.forEach((id: number, i: number) => { const c = nos.get(id).callFrame; const k = `${c.functionName || '(anon)'} ${c.url.split('/').slice(-2).join('/').split('?')[0]}:${c.lineNumber}`; por.set(k, (por.get(k) ?? 0) + profile.timeDeltas[i] / 1000) })
    dizer([...por].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${Math.round(v)} ms ${k}`).join(' | '))
    dizer('pedidos', pedidos.length, pedidos.slice(0, 3).map((p) => `${Number(p.split(' ')[0]) - de} ${p.slice(14)}`), pedidos.slice(-2).map((p) => `${Number(p.split(' ')[0]) - de} ${p.slice(14)}`))
  }
  await abre(page, 'Água e muros'); await page.waitForTimeout(300); await naGaveta(page, 'Rio').click(); await naGaveta(page, 'Curva').click()
  await gesto('rio', async () => { for (const p of [[24, 2], [26, 20], [22, 40], [24, 60]] as const) await clica(page, p, G); await page.keyboard.press('Enter') }, 75_000)
  await foto(page, '1-rio')
  dizer('aguas', await page.evaluate(() => (window as any).__mapas.getState().map.cidade?.construtor?.dados.tabelas.aguas.length))
  await naGaveta(page, 'Píer').click(); await naGaveta(page, 'Reta').click(); await page.waitForTimeout(1500)
  await gesto('a primeira', () => traco([[14, 20], [26, 20]]), 70_000); await foto(page, '2-a-primeira')
  await gesto('a segunda', () => traco([[12, 36], [23, 36]]), 30_000); await foto(page, '3-a-segunda')
})
