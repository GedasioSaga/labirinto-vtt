// A MOLDURA DESENHADA DA FICHA (item 33 do goal de 22/12/2026): o mestre liga, escolhe e desliga; a jogadora vê igual. SÓ cliques.
//
// O QUE PROVA, pela cor na tela dos dois lados (nada de estado forçado):
//   1. "Molduras desenhadas" na página Cena troca o aro liso nas duas telas, e "Sai do anel" põe a cabeça da ficha de fundo
//      transparente por cima do aro. O retrato opaco fica dentro.
//   2. Botão direito na ficha, Moldura: Rubi só nela. "Personagem sai do anel" desmarcado devolve a cabeça para dentro.
//   3. O fio leva só a moldura pronta: nem a escolha da ficha, nem os ajustes da cena.
//   4. Desligada a chave, as duas telas voltam ao aro liso de antes.
//
// COMO RODAR: npx playwright test e2e/task-jornada-moldura.spec.ts --workers=1 (LAB_PRINTS=<pasta> guarda as fotos)
import { expect, test, type Browser, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { abrirOsMapasComoForamSalvos } from './helpers/visualNovo'

const PRINTS = process.env.LAB_PRINTS ?? ''
const BIA = 'Bia'
const CASA = 64
const ESPERA = 20_000
const NARA = { x: 3.5 * CASA, y: 3.5 * CASA }
const GUARDA = { x: 6.5 * CASA, y: 3.5 * CASA }
/** Acima do aro, a 1,22 raio do centro: só a cabeça que sai do anel chega ali. */
const ACIMA_DO_ARO = 1.22 * (CASA / 2)
/** No meio da faixa do aro, à esquerda. */
const NO_ARO = 0.91 * (CASA / 2)

/** Busto de cabelo laranja que enche a imagem até o alto; `fundo` = o retrato opaco. */
const BUSTO = (fundo: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">${fundo}
<path d="M28 256q0 -84 100 -88q100 4 100 88z" fill="#4a5f9c"/><ellipse cx="128" cy="92" rx="66" ry="90" fill="#d9711f"/>
<ellipse cx="128" cy="112" rx="46" ry="54" fill="#e6b489"/><circle cx="110" cy="108" r="6" fill="#33241c"/><circle cx="146" cy="108" r="6" fill="#33241c"/></svg>`

async function pintarFoto(browser: Browser, svg: string): Promise<string> {
  const pagina = await browser.newPage()
  const foto = await pagina.evaluate(async (texto) => {
    const imagem = new Image()
    imagem.src = `data:image/svg+xml;base64,${btoa(texto)}`
    await imagem.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    canvas.getContext('2d')?.drawImage(imagem, 0, 0)
    return canvas.toDataURL('image/png')
  }, svg)
  await pagina.close()
  return foto
}

/** A cor de 3x3 px da tela num ponto do mapa. */
async function cor(pagina: Page, x: number, y: number): Promise<number[]> {
  const tela = await naTela(pagina, x, y)
  const print = await pagina.screenshot({ clip: { x: Math.round(tela.x) - 1, y: Math.round(tela.y) - 1, width: 3, height: 3 } })
  return pagina.evaluate(async (base64) => {
    const imagem = new Image()
    imagem.src = `data:image/png;base64,${base64}`
    await imagem.decode()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    ctx?.drawImage(imagem, 0, 0)
    return Array.from(ctx?.getImageData(1, 1, 1, 1).data.slice(0, 3) ?? [])
  }, print.toString('base64'))
}

const distancia = (a: readonly number[], b: readonly number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
const laranja = ([r, g, b]: readonly number[]) => r > 150 && r - b > 90 && g < r - 50

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a moldura liga na página Cena, sai do anel, troca numa ficha só e desliga, igual nas duas telas e sem vazar a escolha', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const recortada = await pintarFoto(browser, BUSTO(''))
  const opaca = await pintarFoto(browser, BUSTO('<rect width="256" height="256" fill="#2f6f73"/>'))
  const ficha = (id: string, name: string, onde: { x: number; y: number }, imageData: string): Token => ({ id, characterId: null, name, ...onde, size: 1, image: null, imageData })
  // O mapa de antes: sem `visualDasFichas`, o aro liso.
  const { visualDasFichas: _novo, ...mapa } = createEmptyMap('map_moldura', 'TESTE Moldura', 12, 8, CASA)
  const arquivos = {
    'C:/appdata/maps/map_moldura/map.json': serializeMap({
      ...mapa,
      floor: [{ id: 'chao', shape: { kind: 'rect', cx: 6 * CASA, cy: 4 * CASA, w: 12 * CASA, h: 8 * CASA }, op: 'add', modifiers: {}, material: 'calcamento' }],
      tokens: [ficha('tok-nara', 'Nara', NARA, recortada), ficha('tok-guarda', 'Guarda', GUARDA, opaca)],
    }),
    'C:/appdata/maps/map_moldura/adventure.json': JSON.stringify({ version: 1, id: 'adv_moldura', name: 'TESTE Moldura', startSceneId: 's1', scenes: [{ id: 's1', name: 'Pátio', file: 'map.json' }] }),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
  // Parte do aro liso, para medir o que a chave muda (23/12/2026: o mapa de antes já abre com a moldura).
  await abrirOsMapasComoForamSalvos(mestre)
  const rede: RedeDeMentira = await mestreAbreAMesa(mestre, { arquivos, aventura: 'TESTE Moldura', codigo: 'MOLD33', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: { width: 1280, height: 800 }, espera: ESPERA })
  const noFio: string[] = []
  const socket = rede.sockets.get('c-bia')
  if (socket === undefined) throw new Error('a Bia não abriu o socket')
  const mandar = socket.send.bind(socket)
  socket.send = (texto) => {
    noFio.push(String(texto))
    mandar(texto)
  }
  await mestreAtribui(mestre, BIA, 'Nara')
  await expect(bia.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  await expect.poll(() => bia.evaluate(() => performance.getEntriesByName('chao:pronto').length), { timeout: 60_000 }).toBeGreaterThan(0)

  const telas = [['o mestre', mestre], ['a Bia', bia]] as const
  const sairam = async (sim: boolean, onde: { x: number; y: number }, passo: string) => {
    for (const [quem, pagina] of telas) await expect.poll(async () => laranja(await cor(pagina, onde.x, onde.y - ACIMA_DO_ARO)), { timeout: ESPERA, message: `${quem}: ${passo}` }).toBe(sim)
  }
  const foto = async (nome: string) => {
    if (PRINTS === '') return
    for (const [quem, pagina] of [['mestre', mestre], ['bia', bia]] as const) await pagina.screenshot({ path: `${PRINTS}/jornada-${nome}-${quem}.png` })
  }
  await sairam(false, NARA, 'com o aro liso, nada passa do anel')
  const lisos = await Promise.all(telas.map(([, pagina]) => cor(pagina, GUARDA.x - NO_ARO, GUARDA.y)))
  await foto('1-aro-liso')

  // 1) A chave, e a cabeça até o fim da régua.
  await abrirPaginaDoLivro(mestre, 'Cena')
  const chave = mestre.getByRole('checkbox', { name: 'Molduras desenhadas' })
  await chave.click()
  const latao = mestre.getByRole('radio', { name: 'Latão' })
  await expect(latao).toHaveAttribute('aria-checked', 'true')
  const sai = mestre.getByRole('slider', { name: 'Sai do anel' })
  await sai.focus()
  await sai.press('End')
  await expect(sai).toHaveValue('100')
  await sairam(true, NARA, 'a cabeça da Nara passa do aro')
  await sairam(false, GUARDA, 'o retrato opaco fica dentro')
  await foto('2-latao-saindo')

  // 2) Só o Guarda de rubi; a Nara deixa de sair.
  const menuDe = async (onde: { x: number; y: number }) => {
    // O menu de antes sai devagar: dois abertos, e o clique cairia no que está saindo.
    await expect(mestre.getByRole('menu')).toHaveCount(0)
    const p = await naTela(mestre, onde.x, onde.y)
    await mestre.mouse.click(p.x, p.y, { button: 'right' })
    await mestre.getByRole('menuitem', { name: 'Moldura' }).click()
  }
  await menuDe(GUARDA)
  await expect(mestre.getByText('Esta imagem não tem fundo transparente: fica dentro do anel.')).toBeVisible()
  await foto('3-menu')
  await mestre.getByRole('menuitemradio', { name: 'Rubi' }).click()
  await expect.poll(() => noFio.some((texto) => texto.includes('"id":"rubi"')), { timeout: ESPERA }).toBe(true)
  await menuDe(NARA)
  await mestre.getByRole('menuitemcheckbox', { name: 'Personagem sai do anel' }).click()
  await mestre.keyboard.press('Escape')
  await mestre.keyboard.press('Escape')
  await sairam(false, NARA, 'a Nara volta para dentro do anel')
  await foto('4-rubi-e-nara-dentro')

  // 3) A escolha do mestre não sai da máquina dele.
  for (const texto of noFio) {
    expect(texto).not.toContain('"moldura":')
    expect(texto).not.toContain('"visualDasFichas"')
  }

  // 4) Desligar devolve o aro liso, cor por cor.
  await mestre.locator('canvas[data-camera]').first().click({ position: { x: 5, y: 400 } })
  await abrirPaginaDoLivro(mestre, 'Cena')
  await chave.click()
  for (const [i, [quem, pagina]] of telas.entries()) {
    await expect.poll(async () => distancia(await cor(pagina, GUARDA.x - NO_ARO, GUARDA.y), lisos[i]), { timeout: ESPERA, message: `${quem}: o aro liso de volta` }).toBeLessThan(12)
  }
})
