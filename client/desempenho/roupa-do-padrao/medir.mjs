// MEDIDA DA ROUPA DO PADRÃO (Cidade viva, parte 6, fatia e, 20/12/2026): o quadro com 80 bonecos da gente de fundo,
// sem zona e com os 3 padrões, antes e depois da fatia, e a folha de contato dos padrões.
//
// COMO RODA (de client/), com um vite de desenvolvimento já de pé numa porta livre:
//   npx vite --port 1460 --strictPort            (em outro terminal)
//   LAB_PORTA=1460 LAB_NAVEGADOR=<chrome.exe> node desempenho/roupa-do-padrao/medir.mjs <rotulo> [--folha | --so-folha]
// Sai em docs/desempenho/cidade-viva/e2-roupa/medida-<rotulo>.json; com --folha, também
// docs/design/populacao/folha-padroes.png. As rodadas alternam os cenários (sem zona, 3 padrões), cada uma numa
// página nova (o atlas frio), `LAB_RODADAS` vezes (padrão 3).
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const PORTA = Number(process.env.LAB_PORTA ?? '1460')
const NAVEGADOR = process.env.LAB_NAVEGADOR ?? ''
const RODADAS = Number(process.env.LAB_RODADAS ?? '3')
const SEGUNDOS = Number(process.env.LAB_SEGUNDOS ?? '12')
const rotulo = process.argv[2] ?? 'depois'
const comFolha = process.argv.includes('--folha')
/** `--so-folha`: só a folha de contato, sem medir nem gravar a medida. */
const soFolha = process.argv.includes('--so-folha')
const URL_DA_PAGINA = `http://localhost:${PORTA}/__roupa-do-padrao.html`
const HTML = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#1f1d1a">
<script type="module" src="/desempenho/roupa-do-padrao/pagina.ts"></script></body></html>`
// A mesma escolha de GPU do playwright.desempenho.config.ts.
const ARGS = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--force-high-performance-gpu']

const navegador = await chromium.launch({ headless: true, args: ARGS, ...(NAVEGADOR === '' ? {} : { executablePath: NAVEGADOR }) })
try {
  const pagina = await navegador.newPage({ viewport: { width: 1920, height: 1080 } })
  await pagina.route(URL_DA_PAGINA, (rota) => rota.fulfill({ contentType: 'text/html', body: HTML }))
  const abrir = async () => {
    await pagina.goto(URL_DA_PAGINA)
    await pagina.waitForFunction(() => window.__roupa !== undefined, undefined, { timeout: 120_000 })
  }
  const rodadas = []
  for (let r = 0; r < (soFolha ? 0 : RODADAS); r += 1) {
    for (const comPadrao of [false, true]) {
      await abrir()
      const medida = await pagina.evaluate((pedido) => window.__roupa.medir(pedido), { comPadrao, segundos: SEGUNDOS, casaPx: 20, zoomNoMeioPx: 26, semente: 101 + r })
      rodadas.push({ rodada: r + 1, cenario: comPadrao ? 'tres-padroes' : 'sem-zona', ...medida })
      console.log(rotulo, r + 1, comPadrao ? 'tres-padroes' : 'sem-zona', JSON.stringify(medida))
    }
  }
  const gpu = await pagina.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'sem webgl'
  })
  if (!soFolha) {
    const saida = resolve(RAIZ, 'docs', 'desempenho', 'cidade-viva', 'e2-roupa', `medida-${rotulo}.json`)
    mkdirSync(dirname(saida), { recursive: true })
    writeFileSync(saida, `${JSON.stringify({ rotulo, medido_em: new Date().toISOString(), segundos: SEGUNDOS, gpu, rodadas }, null, 1)}\n`)
    console.log('gravado', saida)
  }
  if (comFolha || soFolha) {
    await abrir()
    const dataUrl = await pagina.evaluate(() => window.__roupa.folha())
    const png = resolve(RAIZ, 'docs', 'design', 'populacao', 'folha-padroes.png')
    mkdirSync(dirname(png), { recursive: true })
    writeFileSync(png, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'))
    console.log('folha', png)
  }
} finally {
  await navegador.close()
}
