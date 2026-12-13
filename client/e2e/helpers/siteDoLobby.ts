import { test as base } from '@playwright/test'
import { spawn } from 'node:child_process'

/**
 * O SITE DO LOBBY LIGADO PELO PRÓPRIO TESTE. O `webServer` do playwright.config.ts sobe o vite do APP, que não serve as
 * rotas do site (`/c/:id/treino`, `/c/:id/f/:ficha`): sem alguém ligar o vite do site à mão numa outra porta, as jornadas
 * do site caíam na tela errada e morriam no primeiro clique (suíte de 12/12/2026). Aqui cada worker do Playwright liga o
 * dele (`vite.lobby.recreate.config.ts`: sem HMR nem watch, porta e cache próprios) e o desliga no fim, e o `baseURL` do
 * teste passa a ser o dele.
 *
 * Uso: `import { test } from './helpers/siteDoLobby'` no lugar do `test` do Playwright.
 */

/** A primeira porta do site nos testes; cada worker soma o `parallelIndex` dele. */
const PRIMEIRA_PORTA = 1760
/** Vite frio (cache novo) com a máquina carregada: o mesmo teto do `webServer` do playwright.config.ts. */
const PRAZO_PARA_SUBIR_MS = 120_000
const PASSO_DA_ESPERA_MS = 300

async function responde(url: string): Promise<boolean> {
  return fetch(url).then((resposta) => resposta.ok, () => false)
}

async function esperarSubir(url: string, saida: () => string): Promise<void> {
  const prazo = Date.now() + PRAZO_PARA_SUBIR_MS
  while (!(await responde(url))) {
    if (Date.now() > prazo) throw new Error(`o vite do site não subiu em ${PRAZO_PARA_SUBIR_MS} ms (${url}): ${saida()}`)
    await new Promise((pronto) => setTimeout(pronto, PASSO_DA_ESPERA_MS))
  }
}

export const test = base.extend<object, { siteDoLobby: string }>({
  siteDoLobby: [
    async ({}, use, worker) => {
      const porta = PRIMEIRA_PORTA + worker.parallelIndex
      const url = `http://localhost:${porta}`
      // Servidor que já está lá é de outra rodada, com o código congelado dela: testar contra ele mentiria.
      if (await responde(url)) throw new Error(`a porta ${porta} já tem um servidor: desligue o vite que sobrou antes de rodar`)
      const vite = spawn('node', ['../node_modules/vite/bin/vite.js', '--config', 'vite.lobby.recreate.config.ts'], {
        stdio: ['ignore', 'pipe', 'ignore'],
        env: { ...process.env, LAB_PORTA: String(porta) },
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
  baseURL: async ({ siteDoLobby }, use) => {
    await use(siteDoLobby)
  },
})
