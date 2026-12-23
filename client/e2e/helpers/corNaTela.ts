// A COR DE UM PONTO DO MAPA na tela de verdade (mestre ou jogadora): o ponto vai pela câmera que o mapa publica no
// `data-camera`, e a cor é a média de um recorte do print. Nasceu na jornada do clima com cor; a da luz com ritmo também usa.
// Sem `node:path`: o projeto não instala @types/node e o tipo de mentira do e2e (`recreate/node-shim.d.ts`) só tem o
// `resolve`. O caminho vai montado à mão (`pasta/nome.png`), como no cronômetro.
import { mkdirSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'

export type Cor = [number, number, number]

/** O ponto da tela de um ponto do mapa (em px do mapa). */
export async function naTela(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const canvas = page.locator('canvas[data-camera]').first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [cx, cy, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || cx === undefined || cy === undefined || escala === undefined) throw new Error('sem mapa na tela')
  return { x: caixa.x + cx + x * escala, y: caixa.y + cy + y * escala }
}

/** Meio lado, em px da tela, do quadrado lido em volta de cada ponto. */
const MEIO_LADO = 20

/** A cor média de um quadrado (de 40 px da tela, salvo outro `meioLado`) em volta de cada ponto do mapa, todos no MESMO print (o mesmo instante). */
export async function coresNoChao(page: Page, pontos: readonly { x: number; y: number }[], meioLado = MEIO_LADO): Promise<Cor[]> {
  const meios: { x: number; y: number }[] = []
  for (const { x, y } of pontos) meios.push(await naTela(page, x, y))
  // Em pixel inteiro e com um de folga: o recorte quebrado perdia a última coluna, e o ponto da ponta lia preto nela.
  const x0 = Math.floor(Math.min(...meios.map((m) => m.x)) - meioLado)
  const y0 = Math.floor(Math.min(...meios.map((m) => m.y)) - meioLado)
  const clip = { x: x0, y: y0, width: Math.ceil(Math.max(...meios.map((m) => m.x)) + meioLado) + 1 - x0, height: Math.ceil(Math.max(...meios.map((m) => m.y)) + meioLado) + 1 - y0 }
  const png = await page.screenshot({ clip })
  return page.evaluate(async ({ b64, cantos, lado }) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const tela = document.createElement('canvas')
    tela.width = img.width
    tela.height = img.height
    const g = tela.getContext('2d')
    if (g === null) throw new Error('sem canvas 2d')
    g.drawImage(img, 0, 0)
    return cantos.map(({ x, y }) => {
      const d = g.getImageData(x, y, lado, lado).data
      const soma: [number, number, number] = [0, 0, 0]
      for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c += 1) soma[c] += d[i + c] ?? 0
      const n = d.length / 4
      return [soma[0] / n, soma[1] / n, soma[2] / n] as [number, number, number]
    })
  }, { b64: png.toString('base64'), cantos: meios.map((m) => ({ x: Math.round(m.x - meioLado - x0), y: Math.round(m.y - meioLado - y0) })), lado: meioLado * 2 })
}

/** A cor média de um quadrado de 40 px da tela em volta do ponto do mapa. */
export async function corNoChao(page: Page, x: number, y: number): Promise<Cor> {
  const [cor] = await coresNoChao(page, [{ x, y }])
  if (cor === undefined) throw new Error('sem cor lida')
  return cor
}

/** Um print de prova em `pasta`; pasta vazia = não tira (a jornada roda sem fotos). */
export async function fotoEm(pasta: string, page: Page, nome: string): Promise<void> {
  if (pasta === '') return
  mkdirSync(pasta, { recursive: true })
  await page.screenshot({ path: `${pasta}/${nome}.png` })
}
