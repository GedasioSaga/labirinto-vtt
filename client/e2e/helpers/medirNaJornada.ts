// A MEDIDA DENTRO DA JORNADA (condições personalizáveis, E8; LC-2, item 17 das PENDENCIAS): os mesmos sinais do
// `ux-driver medir` (tarefa longa, INP e p95 do quadro), medidos aqui porque as telas das condições só existem com o
// disco de mentira do addInitScript (helpers/mestreDeMentira.ts), que o ux-driver não instala. Saiu de
// task-jornada-condicoes-personalizaveis.spec.ts para a LC-2 medir as telas dela pelo mesmo caminho.
import type { Page } from '@playwright/test'

/** A tarefa longa que reprova (CLAUDE.md §2i: longtask >= 200 ms). */
export const TAREFA_LONGA_MS = 200

/** O que o `ux-driver medir` devolve. */
export type Medida = { longtaskMaxMs: number; inpMs: number; frameP95Ms: number | null }

/** A página veio do vite de dev (o cliente do HMR está nela) e não do build? */
export async function servidorDeDev(page: Page): Promise<boolean> {
  return page.evaluate(() => document.querySelector('script[src*="/@vite/client"]') !== null)
}

/** Observa tarefas longas, eventos (INP) e quadros do gesto até 500 ms depois dele; imprime a linha da medida. */
export async function medir(page: Page, rotulo: string, gesto: () => Promise<void>): Promise<Medida> {
  await page.evaluate(() => {
    const coleta = { longtasks: [0], eventos: [0], quadros: [] as number[], ativo: true, observadores: [] as PerformanceObserver[] }
    const tarefas = new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries()) coleta.longtasks.push(entrada.duration)
    })
    tarefas.observe({ type: 'longtask' })
    const eventos = new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries()) coleta.eventos.push(entrada.duration)
    })
    // O limiar de 16 ms é o mesmo do ux-driver (abaixo disso o INP fica 0).
    const opcoesDosEventos = { type: 'event', durationThreshold: 16 }
    eventos.observe(opcoesDosEventos)
    coleta.observadores.push(tarefas, eventos)
    let antes = performance.now()
    const quadro = (agora: number): void => {
      coleta.quadros.push(agora - antes)
      antes = agora
      if (coleta.ativo) requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
    Reflect.set(window, '__medidaDaJornada', coleta)
  })
  await gesto()
  await page.waitForTimeout(500)
  const medida = await page.evaluate((): Medida => {
    const coleta: unknown = Reflect.get(window, '__medidaDaJornada')
    const lista = (chave: string): number[] => {
      const valor: unknown = typeof coleta === 'object' && coleta !== null ? Reflect.get(coleta, chave) : undefined
      return Array.isArray(valor) ? valor.filter((n): n is number => typeof n === 'number') : []
    }
    if (typeof coleta === 'object' && coleta !== null) {
      Reflect.set(coleta, 'ativo', false)
      const observadores: unknown = Reflect.get(coleta, 'observadores')
      if (Array.isArray(observadores)) for (const o of observadores) if (o instanceof PerformanceObserver) o.disconnect()
    }
    const quadros = lista('quadros').sort((a, b) => a - b)
    const p95 = quadros.length < 10 ? null : quadros[Math.min(quadros.length - 1, Math.floor(quadros.length * 0.95))]
    return { longtaskMaxMs: Math.max(...lista('longtasks')), inpMs: Math.max(...lista('eventos')), frameP95Ms: p95 === undefined ? null : p95 }
  })
  console.log(`MEDIDA ${rotulo}: ${JSON.stringify({ longtask_max_ms: medida.longtaskMaxMs, inp_ms: medida.inpMs, frame_p95_ms: medida.frameP95Ms })}`)
  return medida
}
