import { test as base } from '@playwright/test'
import { spawn } from 'node:child_process'

/**
 * O APP COM O REACT QUE O DONO USA, PARA MEDIR VELOCIDADE. O `npm run dev` do playwright.config.ts serve o React de
 * desenvolvimento, que guarda uma pilha de chamadas para cada elemento criado e zera essa conta a cada segundo
 * (`recentlyCreatedOwnerStacks`, React 19). Medido em 12/12/2026 no arrasto da cor da porta: 20 ms por cor, e três cores
 * seguidas de 80 a 100 ms a cada segundo; com o React de produção, 5 a 6 ms por cor e nenhuma tarefa longa. Um teto de
 * quadro conferido no de desenvolvimento julga a ferramenta, não o app.
 *
 * Aqui cada worker do Playwright liga um vite do app com `NODE_ENV=production` (porta e cache próprios), o desliga no
 * fim, e o `baseURL` do teste passa a ser o dele. O código do app é o mesmo, sem build.
 *
 * Uso: `import { test } from './helpers/reactDeProducao'` no lugar do `test` do Playwright.
 */

/** A primeira porta nos testes; cada worker soma 2 x o `parallelIndex` dele (o HMR do vite pode usar a seguinte). */
const PRIMEIRA_PORTA = 1780
/** Vite frio (cache novo) com a máquina carregada: o mesmo teto do `webServer` do playwright.config.ts. */
const PRAZO_PARA_SUBIR_MS = 120_000
const PASSO_DA_ESPERA_MS = 300

async function responde(url: string): Promise<boolean> {
  return fetch(url).then((resposta) => resposta.ok, () => false)
}

async function esperarSubir(url: string, saida: () => string): Promise<void> {
  const prazo = Date.now() + PRAZO_PARA_SUBIR_MS
  while (!(await responde(url))) {
    if (Date.now() > prazo) throw new Error(`o vite com o React de produção não subiu em ${PRAZO_PARA_SUBIR_MS} ms (${url}): ${saida()}`)
    await new Promise((pronto) => setTimeout(pronto, PASSO_DA_ESPERA_MS))
  }
}

export const test = base.extend<object, { appDeProducao: string }>({
  appDeProducao: [
    async ({}, use, worker) => {
      const porta = PRIMEIRA_PORTA + worker.parallelIndex * 2
      const url = `http://localhost:${porta}`
      // Servidor que já está lá é de outra rodada, com o código dela: medir contra ele mentiria.
      if (await responde(url)) throw new Error(`a porta ${porta} já tem um servidor: desligue o vite que sobrou antes de rodar`)
      const vite = spawn('node', ['../node_modules/vite/bin/vite.js'], {
        stdio: ['ignore', 'pipe', 'ignore'],
        env: { ...process.env, LAB_PORTA: String(porta), NODE_ENV: 'production' },
      })
      let saida = ''
      vite.stdout.setEncoding('utf8')
      vite.stdout.on('data', (texto) => {
        saida += texto
      })
      try {
        await esperarSubir(url, () => saida)
        await use(url)
      } finally {
        vite.kill()
      }
    },
    { scope: 'worker', timeout: PRAZO_PARA_SUBIR_MS + 10_000 },
  ],
  baseURL: async ({ appDeProducao }, use) => {
    await use(appDeProducao)
  },
})
