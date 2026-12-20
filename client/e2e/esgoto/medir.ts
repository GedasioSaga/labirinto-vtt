/**
 * Medida do esgoto grande no app (aceite a e f da T1): o trabalho do quadro pela sonda `lab-quadro`
 * (VITE_LAB_SONDA=1), os quadros por segundo e a maior tarefa longa, no mestre e na jogadora.
 */
import type { Page } from '@playwright/test'

export interface Medida {
  p95: number
  fps: number
  maiorTarefa: number
  quadros: number
}

/** Liga o coletor de tarefas longas (antes de medir). */
export async function ligarColetor(page: Page): Promise<void> {
  await page.evaluate(() => {
    const janela = window as unknown as { __longas?: number[]; __trabalho?: number[] }
    if (janela.__longas) return
    const longas: number[] = []
    const trabalho: number[] = []
    janela.__longas = longas
    janela.__trabalho = trabalho
    try {
      new PerformanceObserver((lista) => {
        for (const e of lista.getEntries()) longas.push(e.duration)
      }).observe({ type: 'longtask', buffered: false })
      // A sonda grava e apaga a medida a cada quadro: só um observador a vê.
      new PerformanceObserver((lista) => {
        for (const e of lista.getEntries()) if (e.name === 'lab-quadro') trabalho.push(e.duration)
      }).observe({ type: 'measure', buffered: false })
    } catch {
      // sem a API: a maior tarefa sai 0
    }
  })
}

/** Mede por `ms`, enquanto `acao` roda (ou parado, se não houver ação). */
export async function medir(page: Page, ms: number, acao?: () => Promise<void>): Promise<Medida> {
  await ligarColetor(page)
  await page.evaluate(() => {
    const janela = window as unknown as { __longas: number[]; __trabalho: number[]; __quadros: number[]; __medindo: boolean }
    janela.__longas.length = 0
    janela.__trabalho.length = 0
    janela.__quadros = []
    janela.__medindo = true
    const laco = (t: number): void => {
      if (!janela.__medindo) return
      janela.__quadros.push(t)
      requestAnimationFrame(laco)
    }
    requestAnimationFrame(laco)
  })
  const inicio = Date.now()
  if (acao) await acao()
  const falta = ms - (Date.now() - inicio)
  if (falta > 0) await page.waitForTimeout(falta)
  return page.evaluate(() => {
    const janela = window as unknown as { __longas: number[]; __trabalho: number[]; __quadros: number[]; __medindo: boolean }
    janela.__medindo = false
    const trabalho = [...janela.__trabalho].sort((a, b) => a - b)
    const q = janela.__quadros
    const segundos = q.length > 1 ? (q[q.length - 1] - q[0]) / 1000 : 1
    const p95 = trabalho.length === 0 ? -1 : trabalho[Math.floor(0.95 * (trabalho.length - 1))]
    return { p95: Math.round(p95 * 100) / 100, fps: Math.round((q.length - 1) / segundos), maiorTarefa: Math.round(Math.max(0, ...janela.__longas)), quadros: trabalho.length }
  })
}

/** Onde um ponto do mundo (px) está na tela, pelo Application do Pixi que a sonda pendura. */
export async function naTela(page: Page, chave: 'appMestre' | 'appJogador', x: number, y: number): Promise<{ x: number; y: number; escala: number }> {
  return page.evaluate(
    ({ k, x, y }) => {
      type Mundo = { toGlobal: (p: { x: number; y: number }) => { x: number; y: number }; scale: { x: number } }
      const sonda = (window as unknown as { __labSonda?: Record<string, unknown> }).__labSonda
      const app = sonda?.[k] as { stage: { children: Mundo[] }; canvas: HTMLCanvasElement } | undefined
      if (!app) throw new Error(`sem a sonda ${k}: rode com VITE_LAB_SONDA=1`)
      const mundo = app.stage.children[0]
      const p = mundo.toGlobal({ x, y })
      const r = app.canvas.getBoundingClientRect()
      return { x: r.left + p.x, y: r.top + p.y, escala: mundo.scale.x }
    },
    { k: chave, x, y },
  )
}

/** Arrasta com o botão do mouse de `de` a `ate` em `duracao` ms. */
export async function arrastar(page: Page, de: { x: number; y: number }, ate: { x: number; y: number }, duracao: number, botao: 'left' | 'middle' = 'left'): Promise<void> {
  await page.mouse.move(de.x, de.y)
  await page.mouse.down({ button: botao })
  const inicio = Date.now()
  for (;;) {
    const t = Math.min(1, (Date.now() - inicio) / duracao)
    await page.mouse.move(de.x + (ate.x - de.x) * t, de.y + (ate.y - de.y) * t)
    if (t >= 1) break
    await page.waitForTimeout(16)
  }
  await page.mouse.up({ button: botao })
}
