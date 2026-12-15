// A PROVA AMPLIADA DAS MANCHAS DO CARTAZ (voltas 5 e 6 do conselho, 14 e 15/12/2026).
// A vitrine do cartaz (src/documentos/cartaz/vitrine) mostra o cartaz com uma
// semente fixa, no papel creme (Areia) e no verde (Sálvia), nos níveis 1 e 3.
// Cada lado com borrão vira dois prints com a semente e o nível no nome: o zoom
// 3x (a página desenhada em 3x, não a foto esticada), onde dá para contar o
// pedaço grande, os menores e o pingo, e o recorte 1x do mesmo cartaz, no
// tamanho real. No 1x, a luz média do pedaço grande fica abaixo da do papel
// limpo em volta dele: a mancha é mais escura que o papel, não um oval claro.
import { test, expect, type Page } from '@playwright/test'
import { manchasDoCartaz, type BorraoDoCartaz } from '../src/documentos/cartaz/desenhoDoCartaz'

test.use({ trace: 'off', video: 'off', screenshot: 'off', deviceScaleFactor: 3, viewport: { width: 520, height: 720 } })

const VITRINE = '/src/documentos/cartaz/vitrine/vitrine.html'
const PROVAS = '../docs/design/mecanicas/cartaz'
const DOC = 'doc_prova_das_manchas'
/** O recorte de cada lado, em frações do cartaz: da beirada até a foto, do título até acima da dobra. */
const RECORTE = { largura: 0.22, de: 0.12, ate: 0.46 }
/** O papel limpo entre o fio fino da moldura e a foto, em % da largura (lado esquerdo), e a faixa de altura dele. */
const PAPEL_LIMPO = { x0: 8.8, x1: 17.4, y0: 18, y1: 43 }

const CASOS = [
  { cor: 'Areia', arquivo: 'creme' },
  { cor: 'Sálvia', arquivo: 'verde' },
] as const

interface Caixa {
  x: number
  y: number
  width: number
  height: number
}

/** Abre a vitrine e devolve a caixa do cartaz na tela. */
async function abrirOCartaz(pagina: Page, cor: string, nivel: number): Promise<Caixa> {
  await pagina.goto(`${VITRINE}?doc=${DOC}&nivel=${nivel}&cor=${encodeURIComponent(cor)}`)
  const cartaz = pagina.locator('.cartaz')
  await expect(cartaz).toBeVisible()
  await expect(cartaz.locator('.papel__manchas'), 'o cartaz tem a camada das manchas').toHaveCount(1)
  const caixa = await cartaz.boundingBox()
  if (caixa === null) throw new Error('o cartaz não tem caixa na tela')
  return caixa
}

/**
 * A luz média (0-255) dentro do pedaço grande (até 60% do raio) e no papel limpo
 * em volta dele (de 1,3 a 1,8 raios, fora dos outros pedaços e longe dos fios e
 * da foto), lida dos pixels do print 1x.
 */
async function luzDoGrandeEDoPapel(pagina: Page, fotoEmBase64: string, caixa: Caixa, grande: BorraoDoCartaz, outros: BorraoDoCartaz[]): Promise<{ mancha: number; papel: number }> {
  const emPx = (p: BorraoDoCartaz): { cx: number; cy: number; rx: number; ry: number } => ({
    cx: caixa.x + (p.x / 100) * caixa.width,
    cy: caixa.y + (p.y / 100) * caixa.height,
    rx: (p.rx / 100) * caixa.width,
    ry: (p.ry / 100) * caixa.height,
  })
  const ladoDireito = grande.x > 50
  const limpo = {
    x0: caixa.x + ((ladoDireito ? 100 - PAPEL_LIMPO.x1 : PAPEL_LIMPO.x0) / 100) * caixa.width,
    x1: caixa.x + ((ladoDireito ? 100 - PAPEL_LIMPO.x0 : PAPEL_LIMPO.x1) / 100) * caixa.width,
    y0: caixa.y + (PAPEL_LIMPO.y0 / 100) * caixa.height,
    y1: caixa.y + (PAPEL_LIMPO.y1 / 100) * caixa.height,
  }
  return pagina.evaluate(
    async ({ base64, g, outrosPx, limpo }) => {
      const imagem = new Image()
      imagem.src = `data:image/png;base64,${base64}`
      await imagem.decode()
      const tela = document.createElement('canvas')
      tela.width = imagem.width
      tela.height = imagem.height
      const contexto = tela.getContext('2d')
      if (contexto === null) throw new Error('sem contexto 2d')
      contexto.drawImage(imagem, 0, 0)
      const pixels = contexto.getImageData(0, 0, tela.width, tela.height).data
      const dentro = (e: { cx: number; cy: number; rx: number; ry: number }, x: number, y: number): number => ((x - e.cx) / e.rx) ** 2 + ((y - e.cy) / e.ry) ** 2
      let somaMancha = 0
      let nMancha = 0
      let somaPapel = 0
      let nPapel = 0
      for (let y = Math.floor(g.cy - 2 * g.ry); y <= Math.ceil(g.cy + 2 * g.ry); y++) {
        for (let x = Math.floor(g.cx - 2 * g.rx); x <= Math.ceil(g.cx + 2 * g.rx); x++) {
          const i = (y * tela.width + x) * 4
          const luz = 0.2126 * (pixels[i] ?? 0) + 0.7152 * (pixels[i + 1] ?? 0) + 0.0722 * (pixels[i + 2] ?? 0)
          const d = dentro(g, x + 0.5, y + 0.5)
          if (d <= 0.36) {
            somaMancha += luz
            nMancha++
          } else if (d >= 1.69 && d <= 3.24 && x >= limpo.x0 && x <= limpo.x1 && y >= limpo.y0 && y <= limpo.y1 && outrosPx.every((o) => dentro(o, x + 0.5, y + 0.5) > 1.21)) {
            somaPapel += luz
            nPapel++
          }
        }
      }
      if (nMancha === 0 || nPapel === 0) throw new Error(`amostra vazia: mancha ${nMancha}, papel ${nPapel}`)
      return { mancha: somaMancha / nMancha, papel: somaPapel / nPapel }
    },
    { base64: fotoEmBase64, g: emPx(grande), outrosPx: outros.map(emPx), limpo },
  )
}

for (const { cor, arquivo } of CASOS) {
  for (const nivel of [1, 3] as const) {
    test(`manchas ampliadas e no tamanho real: papel ${arquivo}, nível ${nivel}`, async ({ page, browser, baseURL }) => {
      // A primeira abertura da vitrine compila os módulos no servidor de desenvolvimento.
      test.setTimeout(120_000)
      const caixa3x = await abrirOCartaz(page, cor, nivel)
      const semente = Number(await page.locator('.cartaz').getAttribute('data-semente'))
      const pedacos = manchasDoCartaz(semente, nivel)
      const lados = [...new Set(pedacos.map((p) => (p.x < 50 ? 'esquerda' : 'direita')))]
      // O mesmo cartaz no tamanho real (1 pixel da tela por pixel do cartaz).
      const contexto1x = await browser.newContext({ baseURL, deviceScaleFactor: 1, viewport: { width: 520, height: 720 } })
      const pagina1x = await contexto1x.newPage()
      const caixa1x = await abrirOCartaz(pagina1x, cor, nivel)
      const foto1x = (await pagina1x.screenshot({ animations: 'disabled' })).toString('base64')
      for (const lado of lados) {
        const nome = `${arquivo}-semente-${semente}-nivel-${nivel}-${lado}`
        const recorte = (caixa: Caixa): Caixa => {
          const largura = caixa.width * RECORTE.largura
          return { x: lado === 'esquerda' ? caixa.x : caixa.x + caixa.width - largura, y: caixa.y + caixa.height * RECORTE.de, width: largura, height: caixa.height * (RECORTE.ate - RECORTE.de) }
        }
        await page.screenshot({ path: `${PROVAS}/zoom-${nome}.png`, animations: 'disabled', clip: recorte(caixa3x) })
        await pagina1x.screenshot({ path: `${PROVAS}/real-${nome}.png`, animations: 'disabled', clip: recorte(caixa1x) })
      }
      for (const grande of pedacos.filter((p) => p.parte === 'grande')) {
        const { mancha, papel } = await luzDoGrandeEDoPapel(pagina1x, foto1x, caixa1x, grande, pedacos.filter((p) => p !== grande))
        expect(mancha, `no 1x, o grande em ${grande.x.toFixed(1)}% x ${grande.y.toFixed(1)}% é mais escuro que o papel em volta (${papel.toFixed(1)})`).toBeLessThan(papel)
      }
      await contexto1x.close()
    })
  }
}
