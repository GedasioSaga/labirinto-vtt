// A BALANÇA (25/12/2026), só por cliques, do editor do mestre ao desfecho das duas jogadoras.
//
// 1. O mestre cria um puzzle na página Jogos, abre o editor, escolhe a Balança, a de fábrica de seis moedas e salva a cópia.
// 2. A Ana e a Bia entram pela LAN de mentira e pesam juntas: uma enche um prato nos cliques, a outra arrasta e usa o
//    teclado. Primeiro elas chutam e erram (a falsa muda, as pesagens recomeçam); depois leem o quadro das pesagens,
//    como uma pessoa lê, e acham a falsa.
// 3. O cofrinho abre nas duas, o cartão chega e o mestre lê quem resolveu.
//
// COMO RODAR: LAB_FOTOS=<pasta> grava as fotos; LAB_MEDIR=1 cobra o quadro (p95) e nenhuma tarefa longa.
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const ESPERA = 15_000
const FOTOS = process.env.LAB_FOTOS ?? ''
const MEDIR = process.env.LAB_MEDIR === '1'
/** Um quadro de 60 Hz e a folga do relógio. */
const QUADRO_LISO_MS = 17.5
/** O cofrinho inteiro e a folga até o cartão. */
const COFRINHO_MS = 2600

const GRADE = 50
const AVENTURA = 'TESTE-CLAUDE Balanca'
const CHAVE_DO_MAPA = 'map_balanca'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
/** A cabeça do selo fica acima do ponto (`PIN_HEAD_OFFSET`). */
const CABECA_DO_SELO = 20
const MOEDAS = 6
const casa = (coluna: number, linha: number) => ({ x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 })
const BANCA = casa(8, 4)
const JOGADORAS = [
  { nome: 'Ana', ficha: 'Lara', id: 'p-lara', lugar: casa(7, 5), cor: '#3cff00' },
  { nome: 'Bia', ficha: 'Nora', id: 'p-nora', lugar: casa(9, 5), cor: '#00c8ff' },
] as const

function mapa(): MapData {
  const tokens: Token[] = JOGADORAS.map(({ ficha, id, lugar, cor }) => ({ id: `tok-${id}`, characterId: id, name: ficha, ...lugar, size: 1, image: null, color: cor }))
  return {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens,
  }
}

function disco(): Record<string, string> {
  const personagens = JOGADORAS.map(({ ficha, id }) => ({ id, tipo: 'jogador', nome: ficha, recursos: { hp: 100 }, maximos: { hp: 100 }, mochila: [] }))
  const aventura = { version: 1, id: 'adv_balanca', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura) }
}

/** O tempo de reação de gente: 250 ms e um erro de até 90 ms para cada lado, de semente fixa. */
function relogioDeGente(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return 250 + ((s % 181) - 90)
  }
}

const moeda = (page: Page, i: number) => page.locator(`.tpz .qpz-ba__peca[data-peca="${i}"]`)
const pesar = (page: Page) => page.locator('.tpz').getByRole('button', { name: 'Pesar', exact: true })
const notas = (page: Page) => page.locator('.tpz .qpz-ba__notas > li')

/** O que o quadro diz da última pesagem: quem ainda pode ser a pesada (a leitura de quem vê o risco inclinado). */
async function suspeitas(page: Page): Promise<number[]> {
  const nota = notas(page).last()
  const lados = await nota.locator('.qpz-ba__lado').allInnerTexts()
  const desce = Number(await nota.locator('.qpz-ba__risco').getAttribute('data-desce'))
  const [esquerda, direita] = lados.map((lado) => lado.split(' ').map((n) => Number(n) - 1))
  if (desce !== 0) return desce < 0 ? esquerda : direita
  return Array.from({ length: MOEDAS }, (_, i) => i).filter((i) => !esquerda.includes(i) && !direita.includes(i))
}

async function foto(page: Page, nome: string): Promise<void> {
  if (FOTOS !== '') await page.screenshot({ path: `${FOTOS}/${nome}.png` })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre monta a balança no editor, a Ana e a Bia pesam juntas, erram uma vez e acham a falsa', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(480_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize({ width: 1440, height: 900 })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'BAL001', guardaAsGravacoes: true })

  // ---------------------------------------------------------------- o mestre monta
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livro.getByRole('tab', { name: 'Jogos' }).click()
  await livro.getByRole('tab', { name: /^Puzzles/ }).click()
  await livro.getByRole('button', { name: 'Novo puzzle neste mapa' }).click()
  await livro.getByRole('radiogroup', { name: 'Onde fica' }).getByRole('radio', { name: 'Ponto' }).click()
  const alvo = await naTela(mestre, BANCA.x, BANCA.y)
  await mestre.mouse.click(alvo.x, alvo.y)
  await mestre.getByRole('button', { name: 'Abrir editor' }).click()
  const editor = mestre.locator('.pze')
  await editor.getByRole('radiogroup', { name: 'Mecânica do puzzle' }).getByRole('radio', { name: 'Balança' }).click()
  await expect(editor.locator('.qpz-ba__peca').first(), 'o quadro do editor deveria virar a balança').toBeVisible({ timeout: ESPERA })
  await editor.getByRole('radiogroup', { name: 'Jogo' }).getByRole('radio', { name: 'Equilibrar' }).click()
  await expect(editor.getByText(/^Conferido: .* = 24/), 'a ficha deveria mostrar a conta da carga').toBeVisible()
  await editor.getByRole('radiogroup', { name: 'Jogo' }).getByRole('radio', { name: 'Achar a falsa' }).click()
  await editor.getByRole('button', { name: 'Seis peças', exact: true }).click()
  await expect(editor.locator('.qpz-ba__peca')).toHaveCount(MOEDAS)
  await foto(mestre, 'mestre-editor')
  await editor.getByRole('button', { name: 'Salvar a cópia deste lugar' }).click()
  await expect(editor.getByText('Tudo salvo')).toBeVisible({ timeout: ESPERA })
  await editor.getByRole('button', { name: 'Fechar', exact: true }).click()

  // ---------------------------------------------------------------- as duas entram
  const telas: Page[] = []
  for (const { nome, ficha } of JOGADORAS) {
    const page = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-${nome.toLowerCase()}`, nome, viewport: { width: 1280, height: 800 }, espera: 60_000 })
    page.setDefaultTimeout(ESPERA)
    await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(nome)
    await mestreAtribui(mestre, nome, ficha)
    await expect(page.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    const fecharPainel = page.getByRole('button', { name: 'Fechar painel', exact: true })
    if (await fecharPainel.isVisible().catch(() => false)) await fecharPainel.click()
    await page.waitForTimeout(1200)
    const selo = await naTela(page, BANCA.x, BANCA.y - CABECA_DO_SELO)
    await page.mouse.click(selo.x, selo.y)
    await page.getByRole('button', { name: /^Examinar/ }).click()
    await expect(moeda(page, 0), `${nome} deveria ver a balança`).toBeVisible({ timeout: ESPERA })
    telas.push(page)
  }
  const [ana, bia] = telas
  const reacao = relogioDeGente(2512)

  // ---------------------------------------------------------------- a primeira pesagem, a quatro mãos
  await ana.waitForTimeout(reacao())
  await moeda(ana, 0).click()
  await expect(moeda(bia, 0), 'a Bia vê a moeda da Ana no prato').toHaveAttribute('data-lugar', 'esquerda', { timeout: ESPERA })
  // Com números diferentes nos pratos, a balança recusa e não gasta pesagem.
  await pesar(ana).click()
  await expect(ana.getByText(/mesmo número de peças/).first()).toBeVisible({ timeout: ESPERA })
  await expect(ana.locator('.tpz .qpz-ba__quantas')).toHaveText('Pesagens: 0 de 2')
  // A Bia arrasta uma moeda até o prato da direita.
  const daMoeda = await moeda(bia, 1).boundingBox()
  const doPrato = await bia.locator('.tpz .qpz-ba__prato[data-lado="direita"]').boundingBox()
  if (daMoeda === null || doPrato === null) throw new Error('sem a caixa da moeda ou do prato')
  await bia.mouse.move(daMoeda.x + daMoeda.width / 2, daMoeda.y + daMoeda.height / 2)
  await bia.mouse.down()
  await bia.mouse.move(doPrato.x + doPrato.width / 2, doPrato.y + doPrato.height * 0.7, { steps: 12 })
  await expect(bia.locator('.tpz .qpz-ba__prato[data-lado="direita"]'), 'o prato deveria acender por baixo da mão').toHaveClass(/is-alvo/)
  await foto(bia, 'bia-1-arrastando')
  await bia.mouse.up()
  await expect(moeda(ana, 1)).toHaveAttribute('data-lugar', 'direita', { timeout: ESPERA })
  // O resto no teclado: a moeda com foco, 1 e 2.
  for (const [quem, i, tecla] of [[ana, 2, '1'], [bia, 3, '2'], [ana, 4, '1'], [bia, 5, '2']] as const) {
    await quem.waitForTimeout(reacao())
    await moeda(quem, i).focus()
    await quem.keyboard.press(tecla)
    await expect(moeda(quem === ana ? bia : ana, i)).toHaveAttribute('data-lugar', tecla === '1' ? 'esquerda' : 'direita', { timeout: ESPERA })
  }
  const daPesagem = await medir(ana, 'a pesagem', async () => {
    await pesar(ana).click()
    await ana.waitForTimeout(1300)
  })
  for (const page of telas) await expect(notas(page)).toHaveCount(1, { timeout: ESPERA })
  await foto(ana, 'ana-2-pesou')
  await foto(bia, 'bia-2-pesou')

  // ---------------------------------------------------------------- o chute errado: a falsa muda e tudo recomeça
  const podem = await suspeitas(ana)
  const inocente = Array.from({ length: MOEDAS }, (_, i) => i).find((i) => !podem.includes(i)) ?? 0
  await moeda(bia, inocente).focus()
  await bia.keyboard.press('3')
  await bia.getByRole('button', { name: `É a ${inocente + 1}`, exact: true }).click()
  await expect(ana.locator('.tpz .qpz-ba__quantas'), 'errar recomeça as pesagens').toHaveText('Pesagens: 0 de 2', { timeout: ESPERA })
  for (let i = 0; i < MOEDAS; i += 1) await expect(moeda(ana, i)).toHaveAttribute('data-lugar', 'mesa')
  await foto(ana, 'ana-3-errou')

  // ---------------------------------------------------------------- agora pensando: três contra três, e uma contra uma
  for (let i = 0; i < MOEDAS; i += 1) {
    const quem = telas[i % 2]
    await quem.waitForTimeout(reacao())
    await moeda(quem, i).click()
    await expect(moeda(telas[(i + 1) % 2], i)).not.toHaveAttribute('data-lugar', 'mesa', { timeout: ESPERA })
  }
  await pesar(bia).click()
  for (const page of telas) await expect(notas(page)).toHaveCount(1, { timeout: ESPERA })
  const tres = await suspeitas(bia)
  expect(tres).toHaveLength(3)
  for (let i = 0; i < MOEDAS; i += 1) {
    await moeda(ana, i).focus()
    await ana.keyboard.press(i === tres[0] ? '1' : i === tres[1] ? '2' : '0')
  }
  await expect(moeda(bia, tres[0])).toHaveAttribute('data-lugar', 'esquerda', { timeout: ESPERA })
  await expect(bia.locator('.tpz .qpz-ba__peca[data-lugar="mesa"]')).toHaveCount(MOEDAS - 2, { timeout: ESPERA })
  await pesar(ana).click()
  for (const page of telas) await expect(notas(page)).toHaveCount(2, { timeout: ESPERA })
  const finais = (await suspeitas(ana)).filter((i) => tres.includes(i))
  expect(finais, 'duas pesagens bastam para seis moedas').toHaveLength(1)
  // O mestre sai da página deste puzzle para a lista, onde fica o "Ao vivo".
  await livro.getByRole('button', { name: 'Voltar para Jogos' }).click()
  await expect(mestre.locator('.mg-olhares'), 'o mestre lê a resposta de agora').toContainText(`Moeda ${finais[0] + 1}`)
  await foto(mestre, 'mestre-resposta')

  await moeda(ana, finais[0]).focus()
  await ana.keyboard.press('3')
  await expect(moeda(bia, finais[0])).toHaveAttribute('data-lugar', 'apontada', { timeout: ESPERA })
  await foto(bia, 'bia-4-na-tampa')
  const doFim = await medir(bia, 'o cofrinho', async () => {
    await bia.getByRole('button', { name: `É a ${finais[0] + 1}`, exact: true }).click()
    await bia.waitForTimeout(COFRINHO_MS)
  })

  // ---------------------------------------------------------------- o desfecho nas duas, e o mestre lê
  for (const page of telas) {
    await expect(page.locator('.tpz .qpz')).toHaveClass(/is-resolvido/, { timeout: ESPERA })
    await expect(page.locator('.tpz .tpz-cartao'), 'o cartão deveria chegar depois do cofrinho').toBeVisible({ timeout: ESPERA })
  }
  await foto(bia, 'bia-5-resolvido')
  await expect(mestre.getByText(/(Ana|Bia|Lara|Nora) resolveu/).first(), 'o mestre deveria ler quem resolveu').toBeVisible({ timeout: ESPERA })
  if (!MEDIR) return
  for (const [nome, medida] of [['pesagem', daPesagem], ['fim', doFim]] as const) {
    expect(medida.longtaskMaxMs, `${nome}: tarefa longa`).toBeLessThan(TAREFA_LONGA_MS)
    expect(medida.frameP95Ms ?? 0, `${nome}: p95 do quadro`).toBeLessThanOrEqual(QUADRO_LISO_MS)
  }
})
