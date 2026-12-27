// O config de tela do jogo, com o que muda nas máquinas do GitHub (sem placa de vídeo).
import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'
import base from '../../client/playwright.conhecidas.config'

const CLIENTE = fileURLToPath(new URL('../../client/', import.meta.url))
const argumentos = (process.env.TELA_ARGS ?? '').split(' ').filter((a) => a !== '')
const canal = process.env.TELA_CANAL ?? ''

export default defineConfig({
  ...base,
  testDir: CLIENTE + 'e2e',
  expect: { ...base.expect, timeout: Number(process.env.TELA_ESPERA ?? 5000) },
  use: { ...base.use, ...(canal === '' ? {} : { channel: canal }), launchOptions: { args: argumentos }, trace: 'off' },
  webServer: { ...(base.webServer as object), cwd: CLIENTE } as typeof base.webServer,
})
