import type { Locator, Page } from '@playwright/test'

const COLUNAS = 4
const LARGURA_DO_QUADRO = 400
/** Um jogo 3D carregando, sem placa de vídeo, segura a página por muitos segundos. */
const PACIENCIA_MS = 90_000

/**
 * FOLHA DE CONTATO: fotografa `alvo` a cada `passoMs` até `acabou` responder sim (ou `maximo` quadros) e cola os quadros
 * numa imagem só, com os segundos embaixo de cada um. Substitui dezenas de fotos para ler o ritmo de um movimento.
 */
export async function folhaDeContato(page: Page, alvo: Locator, arquivo: string, acabou: () => Promise<boolean>, passoMs = 1_100, maximo = 28): Promise<void> {
  const quadros: { s: number; png: string }[] = []
  const inicio = Date.now()
  for (let i = 0; i < maximo; i++) {
    const antes = Date.now()
    const parou = await acabou()
    quadros.push({ s: (Date.now() - inicio) / 1000, png: (await alvo.screenshot({ timeout: PACIENCIA_MS })).toString('base64') })
    if (parou) break
    await page.waitForTimeout(Math.max(0, antes + passoMs - Date.now()))
  }
  const folha = await page.context().newPage()
  const celulas = quadros.map(({ s, png }) => `<figure><img src="data:image/png;base64,${png}"><figcaption>${s.toFixed(1)} s</figcaption></figure>`).join('')
  await folha.setViewportSize({ width: COLUNAS * (LARGURA_DO_QUADRO + 8) + 16, height: 600 })
  await folha.setContent(`<style>body{margin:8px;background:#111;color:#eee;font:14px sans-serif;display:grid;grid-template-columns:repeat(${COLUNAS},${LARGURA_DO_QUADRO}px);gap:8px}figure{margin:0}img{width:100%;display:block}figcaption{padding:2px 4px}</style>${celulas}`)
  await folha.screenshot({ path: arquivo, fullPage: true })
  await folha.close()
}
