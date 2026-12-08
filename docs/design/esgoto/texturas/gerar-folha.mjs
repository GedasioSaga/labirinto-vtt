// FOLHA DO ESGOTO (pedido de 08/12/2026): as Lajotas do esgoto, a Galeria redonda e o Tijolo de esgoto pintados no
// MAPA DE VERDADE do editor (o vite de desenvolvimento), em 25%, 50% e 100%, e a Água de esgoto ao lado da Água de
// pântano. O mapa passa pelo arquivo (`serializeMap` -> `deserializeMap`) antes de abrir: a cor pronta nova e os ids
// novos têm de sobreviver à leitura. Também tira o cartão Esgoto no painel Texturas e a grade de cores do painel Água.
//
// Rodar, com o vite de pé (`npm run dev` em client/) e com a trava do pesado:
//   node docs/design/esgoto/texturas/gerar-folha.mjs
// As lojas vêm pela URL que o app carregou de verdade (com o ?t= do HMR, quando outro arquivo mudou com o vite de pé):
// importar a URL nua daria uma SEGUNDA cópia da loja, e o mapa ia para ela, não para a tela.
// LAB_NAVEGADOR = caminho do chrome.exe (padrão: o chromium-1243 do Playwright em %LOCALAPPDATA%).
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(AQUI, '../../../../client/package.json'))
const { chromium } = require('@playwright/test')

const URL = process.env.LAB_URL ?? 'http://localhost:1420/'
const NAVEGADOR = process.env.LAB_NAVEGADOR ?? join(process.env.LOCALAPPDATA ?? '', 'ms-playwright/chromium-1243/chrome-win64/chrome.exe')
const GRADE = 64

// O mapa, em casas: as lajotas à esquerda (sala em cima, pincel embaixo) com os dois lagos no trecho de pincel; a sala redonda de galeria com o centro num
// ponto do reticulado dos anéis (4 + 8k, 4 + 8m), o túnel de galeria embaixo dela e o tijolo à direita.
const CENA = { colunas: 34, linhas: 18 }

async function montarMapa(page) {
  await page.evaluate(async ({ grade, cena }) => {
    const fabrica = await import('/src/lib/mapFactory.ts')
    const arquivo = await import('/src/lib/mapFile.ts')
    const loja = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/stores/mapStore.ts')).pop() ?? '/src/stores/mapStore.ts')
    const casa = (x, y) => ({ x: x * grade, y: y * grade })
    const retangulo = (x0, y0, x1, y1) => [casa(x0, y0), casa(x1, y0), casa(x1, y1), casa(x0, y1)]
    const circulo = (cx, cy, r, n) => Array.from({ length: n }, (_, i) => casa(cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)))
    const sala = (id, points) => ({ id, points, tag: '', fillColor: '#4a453b', fillPattern: 'solid', data: {} })
    const regioes = [
      sala('lajotas', retangulo(0, 0, 16, 9)),
      sala('galeria-sala', circulo(20, 4, 3.5, 64)),
      sala('galeria-tunel', retangulo(16.5, 9, 34, 12)),
      sala('tijolo', retangulo(25, 0, 34, 8)),
      sala('lajotas-baixo', retangulo(16.5, 12.5, 34, 18)),
    ]
    const balde = (regiao, textura) => ({ id: `balde-${regiao}`, tipo: 'balde', textura, forca: 1, alvo: { tipo: 'regiao', id: regiao } })
    const texturas = [
      balde('lajotas', 'lajotas-do-esgoto'),
      balde('galeria-sala', 'galeria-redonda'),
      balde('galeria-tunel', 'galeria-redonda'),
      balde('tijolo', 'tijolo-de-esgoto'),
      balde('lajotas-baixo', 'lajotas-do-esgoto'),
      // Os lagos ficam FORA das salas (o chão da sala cobre a água): ali as lajotas vão a pincel.
      ...[11, 13.5, 16].map((y, i) => ({ id: 'pincel-' + i, tipo: 'pincel', textura: 'lajotas-do-esgoto', forca: 1, raio: 1.6 * grade, pontos: Array.from({ length: 17 }, (_, k) => casa(k, y)) })),
    ]
    const lago = (id, cx, cy, cor, corPronta) => ({ id, tipo: 'lago', pontos: circulo(cx, cy, 2.6, 24).map((p, i) => ({ x: p.x + ((i * 37) % 11) - 5, y: p.y + ((i * 53) % 13) - 6 })), cor, corPronta })
    const aguas = [lago('lago-pantano', 4, 13.5, '#5d6b45', 'pantano'), lago('lago-esgoto', 11.5, 13.5, '#3b4c3c', 'esgoto')]
    const mapa = { ...fabrica.createEmptyMap('esgoto-prova', 'Esgoto (prova)', cena.colunas, cena.linhas, grade), regions: regioes, texturas, aguas }
    loja.useMapStore.getState().loadMap(arquivo.deserializeMap(arquivo.serializeMap(mapa)))
    loja.useMapStore.getState().setActiveTool('select')
  }, { grade: GRADE, cena: CENA })
}

/** O que o mapa aberto guardou: a prova de que a leitura não perdeu a cor pronta nem os ids. */
async function lido(page) {
  return page.evaluate(async () => {
    const loja = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/stores/mapStore.ts')).pop() ?? '/src/stores/mapStore.ts')
    const m = loja.useMapStore.getState().map
    return { regioes: (m.regions ?? []).length, aguas: (m.aguas ?? []).map((a) => `${a.id}: cor ${a.cor}, corPronta ${a.corPronta}`), texturas: (m.texturas ?? []).map((t) => `${t.id}: ${t.textura}`) }
  })
}

async function olhar(page, escala, foco) {
  await page.evaluate(async ({ escala, foco }) => {
    const aventura = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/stores/adventureStore.ts')).pop() ?? '/src/stores/adventureStore.ts')
    aventura.useAdventureStore.setState({ cameraRequest: { camera: { x: 0, y: 0, scale: escala }, focus: foco } })
  }, { escala, foco: { x: foco.x * GRADE, y: foco.y * GRADE } })
  await page.waitForTimeout(2500)
  const canvas = page.locator('canvas').first()
  return canvas.screenshot({ type: 'png' })
}

async function main() {
  const navegador = await chromium.launch({ executablePath: NAVEGADOR, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] })
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  // O vite serve centenas de módulos: o buffer padrão (250) cortaria a URL das lojas.
  await contexto.addInitScript(() => performance.setResourceTimingBufferSize(20000))
  const page = await contexto.newPage()
  const erros = []
  page.on('pageerror', (e) => erros.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 300)) })
  await page.goto(URL)
  await page.getByRole('button', { name: 'Criar Mapas' }).click()
  await page.getByRole('button', { name: 'Criar mapa', exact: true }).click()
  await page.locator('canvas').first().waitFor({ timeout: 90_000 })
  await montarMapa(page)
  // A marca da primeira pintura das texturas; sem ela em 40 s, segue e registra (o print mostra o que houve).
  const marcou = await page.waitForFunction(() => performance.getEntriesByName('texturas:no-palco').length > 0, undefined, { timeout: 40_000 }).then(() => true, () => false)
  if (!marcou) erros.push('a marca texturas:no-palco nao apareceu em 40 s')
  await page.waitForTimeout(3000)
  const leitura = await lido(page)
  leitura.lojaNaTela = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/stores/mapStore.ts')))

  const quadros = []
  quadros.push({ titulo: 'Zoom 25%: o mapa inteiro (lajotas e lagos à esquerda, sala redonda e túnel de galeria no meio, tijolo à direita)', png: await olhar(page, 0.25, { x: 17, y: 9 }) })
  quadros.push({ titulo: 'Zoom 50%', png: await olhar(page, 0.5, { x: 17, y: 9 }) })
  quadros.push({ titulo: 'Zoom 100%: Água de pântano (esquerda) e Água de esgoto (direita) sobre as Lajotas do esgoto', png: await olhar(page, 1, { x: 8, y: 11 }) })
  quadros.push({ titulo: 'Zoom 100%: Galeria redonda na sala com o centro em (20, 4) casas e no túnel; Tijolo de esgoto à direita', png: await olhar(page, 1, { x: 24, y: 6 }) })

  // O painel Texturas: o cartão Esgoto e a escolha das três formas.
  await page.evaluate(async () => {
    const loja = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/stores/mapStore.ts')).pop() ?? '/src/stores/mapStore.ts')
    loja.useMapStore.getState().setActiveTool('texturas')
  })
  await page.waitForTimeout(800)
  const cartao = page.locator('button[data-grupo="esgoto"]').first()
  const achou = await cartao.waitFor({ timeout: 15_000 }).then(() => true, () => false)
  if (achou) {
    await cartao.scrollIntoViewIfNeeded()
    await cartao.click()
    // As miniaturas do painel saem do trabalhador aos poucos.
    await page.waitForTimeout(5000)
  } else erros.push('o cartao Esgoto (data-grupo=esgoto) nao apareceu no painel Texturas')
  quadros.push({ titulo: achou ? 'Painel Texturas: o cartão Esgoto aberto (Lajotas, Galeria redonda, Tijolo)' : 'Painel Texturas: o cartão Esgoto NÃO foi achado (tela como ficou)', png: await page.screenshot({ type: 'png' }) })

  // O painel da ferramenta Água: o clique na Água de esgoto (a cor da próxima água).
  await page.evaluate(async () => {
    const loja = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/stores/mapStore.ts')).pop() ?? '/src/stores/mapStore.ts')
    loja.useMapStore.getState().setActiveTool('agua')
  })
  await page.waitForTimeout(800)
  const cores = page.getByRole('radiogroup', { name: 'Cor da água' }).first()
  let pngCores = null
  if ((await cores.count()) > 0) {
    await cores.scrollIntoViewIfNeeded()
    await page.getByRole('radio', { name: 'Água de esgoto' }).first().click()
    await page.waitForTimeout(400)
    pngCores = await page.screenshot({ type: 'png' })
  }
  if (pngCores !== null) quadros.push({ titulo: 'Painel da ferramenta Água: a Água de esgoto clicada, logo depois da de pântano na grade', png: pngCores })

  // A folha: os quadros numerados, um embaixo do outro.
  const corpo = quadros
    .map((q, i) => `<figure><figcaption><b>${i + 1}.</b> ${q.titulo}</figcaption><img src="data:image/png;base64,${q.png.toString('base64')}"></figure>`)
    .join('')
  const folha = await contexto.newPage()
  await folha.setViewportSize({ width: 1480, height: 900 })
  await folha.setContent(`<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:20px;background:#24201c;color:#e8e2d6;font:15px/1.4 system-ui,sans-serif}
    h1{font-size:20px;margin:0 0 4px} p{margin:0 0 16px;color:#b9b2a4}
    figure{margin:0 0 22px} figcaption{margin:0 0 6px} img{display:block;max-width:1440px;border:1px solid #4a443c}
  </style><h1>Esgoto: texturas de chão e Água de esgoto no app (${new Date().toISOString().slice(0, 10)})</h1>
  <p>Mapa lido do arquivo: ${leitura.aguas.join(' · ')}</p>${corpo}`)
  const saida = join(AQUI, 'folha.png')
  await folha.screenshot({ path: saida, fullPage: true })
  writeFileSync(join(AQUI, 'folha.txt'), [`folha: ${saida}`, 'mapa lido do arquivo:', ...leitura.aguas, ...leitura.texturas, `erros da página: ${erros.length === 0 ? 'nenhum' : erros.join(' | ')}`].join('\n') + '\n')
  console.log(JSON.stringify({ saida, leitura, erros, quadros: quadros.length }, null, 1))
  await navegador.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
