// O FUNDO NO LUGAR DO ESCURO (27/12/2026): o mestre põe Mar numa cena e a jogadora anda da popa à proa e volta. Com a chave
// ligada, o que ela vê ou lembra tem de sair igual ao da chave desligada, ponto a ponto, até a linha do casco; só o nunca
// visto vira mar. Foi o que quebrou: o escuro da lembrança apagava o mapa, e o mar entrava no convés ao andar.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), tudo por clique e arrasto, e a comparação de duas fotos da tela
// dela. COMO RODAR: npx playwright test e2e/fundo-no-escuro.spec.ts
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Wall } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'MAR001'
const BIA = 'Bia'
const FICHA = 'Lara'
const NAVIO = 'Navio de teste'
const PASTA = 'C:/appdata/maps/map_navio'
const GRADE = 50
const TELA = { width: 1280, height: 720 }
const ESPERA = 10_000
/** O casco, em casas; a antepara no meio tem um vão, então da popa ela não vê a proa inteira. */
const CASCO = { x0: 3, y0: 2, x1: 17, y1: 8 }
const ANTEPARA = 10
const POPA = { x: 5 * GRADE, y: 5 * GRADE }
const PROA = { x: 15 * GRADE, y: 5 * GRADE }
/** Acima disto o ponto mudou; abaixo, é arredondamento do desenho. */
const IGUAL = 2

function muro(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1: x1 * GRADE, y1: y1 * GRADE, x2: x2 * GRADE, y2: y2 * GRADE, blocksLight: true, blocksMove: true, door: null }
}

function navio(): MapData {
  const { x0, y0, x1, y1 } = CASCO
  const canto = (x: number, y: number) => ({ x: x * GRADE, y: y * GRADE })
  return {
    ...createEmptyMap('map_navio', NAVIO, 20, 10, GRADE),
    regions: [{ id: 'conves', tag: 'sala', fillColor: '#7a5a3a', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Convés' }, points: [canto(x0, y0), canto(x1, y0), canto(x1, y1), canto(x0, y1)] }],
    walls: [muro('n', x0, y0, x1, y0), muro('l', x1, y0, x1, y1), muro('s', x1, y1, x0, y1), muro('o', x0, y1, x0, y0), muro('a1', ANTEPARA, y0, ANTEPARA, 4.5), muro('a2', ANTEPARA, 5.5, ANTEPARA, y1)],
    tokens: [{ id: 'tok-lara', characterId: null, name: FICHA, ...POPA, size: 1, image: null, color: '#3cff00' }],
  }
}

function disco(): Record<string, string> {
  return {
    [`${PASTA}/map.json`]: serializeMap(navio()),
    [`${PASTA}/adventure.json`]: JSON.stringify({ version: 1, id: 'adv_navio', name: 'TESTE-CLAUDE Navio', startSceneId: 'scene_navio', scenes: [{ id: 'scene_navio', name: NAVIO, file: 'map.json' }] }, null, 2),
  }
}

async function leva(mestre: Page, de: { x: number; y: number }, ate: { x: number; y: number }): Promise<void> {
  const a = await naTela(mestre, de.x, de.y)
  const b = await naTela(mestre, ate.x, ate.y)
  await mestre.mouse.move(a.x, a.y, { steps: 6 })
  await mestre.mouse.down()
  await mestre.mouse.move(b.x, b.y, { steps: 12 })
  await mestre.mouse.up()
  await mestre.waitForTimeout(1_500)
}

/** As duas fotos, ponto a ponto: quantos pontos do convés (com a linha do casco) mudaram e quantos de fora dele são quase pretos. */
async function compara(jogadora: Page, ligada: string, desligada: string): Promise<{ conves: number; mudaram: number; naBeira: number; fora: number; pretosNaLigada: number; pretosNaDesligada: number }> {
  const de = await naTela(jogadora, CASCO.x0 * GRADE, CASCO.y0 * GRADE)
  const ate = await naTela(jogadora, CASCO.x1 * GRADE, CASCO.y1 * GRADE)
  return jogadora.evaluate(async ({ fotos, de, ate, igual }) => {
    const ler = async (b64: string) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const tela = document.createElement('canvas')
      tela.width = img.width
      tela.height = img.height
      const g = tela.getContext('2d')
      if (g === null) throw new Error('sem canvas 2d')
      g.drawImage(img, 0, 0)
      return g.getImageData(0, 0, img.width, img.height)
    }
    const [on, off] = await Promise.all(fotos.map(ler))
    if (on === undefined || off === undefined) throw new Error('faltou foto')
    const conta = { conves: 0, mudaram: 0, naBeira: 0, fora: 0, pretosNaLigada: 0, pretosNaDesligada: 0 }
    const claro = (d: Uint8ClampedArray, i: number) => Math.max(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0)
    // Até a linha do casco conta como convés; dali a 10 pontos começa o de fora, que ela nunca viu.
    const LONGE = 10
    for (let y = Math.max(0, Math.floor(de.y - 60)); y < Math.min(on.height, ate.y + 60); y += 1) {
      for (let x = Math.max(0, Math.floor(de.x - 60)); x < Math.min(on.width, ate.x + 60); x += 1) {
        if (!(document.elementFromPoint(x, y) instanceof HTMLCanvasElement)) continue
        const i = (y * on.width + x) * 4
        if (x > de.x && x < ate.x && y > de.y && y < ate.y) {
          conta.conves += 1
          if ([0, 1, 2].some((c) => Math.abs((on.data[i + c] ?? 0) - (off.data[i + c] ?? 0)) > igual)) {
            // O ponto cortado ao meio pela beira do convés é meio parede, meio nunca visto: muda com o que está fora.
            if (x - de.x < 1 || ate.x - x < 1 || y - de.y < 1 || ate.y - y < 1) conta.naBeira += 1
            else conta.mudaram += 1
          }
        } else if (x < de.x - LONGE || x > ate.x + LONGE || y < de.y - LONGE || y > ate.y + LONGE) {
          conta.fora += 1
          if (claro(on.data, i) < 24) conta.pretosNaLigada += 1
          if (claro(off.data, i) < 24) conta.pretosNaDesligada += 1
        }
      }
    }
    return conta
  }, { fotos: [ligada, desligada], de, ate, igual: IGUAL })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Mar no lugar do escuro: depois de andar, o que ela vê ou lembra do navio sai igual ao da chave desligada, e só o nunca visto vira mar', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: NAVIO, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  await jogadora.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect.poll(async () => (await naTela(jogadora, POPA.x, POPA.y)).x, { timeout: ESPERA }).toBeGreaterThan(0)

  const mar = mestre.locator('[data-fundo="marAberto"]')
  const abreOFundo = async () => {
    await abrirPaginaDoLivro(mestre, 'Cena')
    if (!(await mar.isVisible())) await mestre.getByRole('button', { name: /^Fundo da cena/ }).first().click()
    await expect(mar).toBeVisible()
  }
  await abreOFundo()
  await mar.click()
  await expect(jogadora.locator('[data-fundo-da-cena="marAberto"]')).toHaveCount(1, { timeout: ESPERA })

  await leva(mestre, POPA, PROA)
  await leva(mestre, PROA, POPA)
  // Arrastar a ficha a seleciona, e o livro vai para a página dela.
  await abreOFundo()

  const foto = async () => {
    await jogadora.mouse.move(2, 2)
    await jogadora.waitForTimeout(1_200)
    return (await jogadora.screenshot()).toString('base64')
  }
  const chave = mestre.getByRole('checkbox', { name: 'Fundo no lugar do escuro' })
  await expect(chave).toBeChecked()
  const ligada = await foto()
  await chave.click()
  await expect(chave).not.toBeChecked()
  const r = await compara(jogadora, ligada, await foto())

  expect(r.conves, 'o convés está na tela dela').toBeGreaterThan(50_000)
  expect(r.mudaram / r.conves, `do convés, mudaram ${r.mudaram} de ${r.conves} pontos (e ${r.naBeira} na beira)`).toBeLessThan(0.001)
  expect(r.pretosNaDesligada / r.fora, 'desligada, em volta do navio é escuro').toBeGreaterThan(0.95)
  expect(r.pretosNaLigada, 'ligada, em volta do navio é só mar').toBe(0)
})
