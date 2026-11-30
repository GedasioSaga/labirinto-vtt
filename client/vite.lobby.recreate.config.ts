import { defineConfig, mergeConfig } from 'vite'
import base from './vite.lobby.config'

/**
 * O site do Lobby para as jornadas da bancada com nuvem de mentira (e2e/helpers/nuvemDeMentira.ts, LC-3): a porta
 * de quem roda (`LAB_PORTA`), SEM watch nem HMR (o código fica congelado no que estava quando o servidor subiu, como em
 * `vite.recreate.config.ts`) e o cache de dependências só desta porta (um reotimizando no meio do outro dá tela branca).
 *   LAB_PORTA=1467 npx vite --config vite.lobby.recreate.config.ts
 * Apague `node_modules/.vite-lobby-<porta>` no fim.
 */
const PORTA = Number(process.env.LAB_PORTA) > 0 ? Number(process.env.LAB_PORTA) : 1431

export default mergeConfig(
  base,
  defineConfig({
    cacheDir: `../node_modules/.vite-lobby-${PORTA}`,
    server: { port: PORTA, strictPort: true, hmr: false, watch: null },
  }),
)
