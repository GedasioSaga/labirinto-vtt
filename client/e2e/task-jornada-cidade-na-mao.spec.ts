// A CIDADE NA MÃO (P78), a jornada do mestre SÓ POR CLIQUES numa cidade de costa pronta. O mapa é LIDO do mestre, nunca escrito.
//   1. Verde > Tira: o pincel tira as árvores que nasceram sozinhas, e um Ctrl+Z traz todas.
//   2. Com Selecionar, um clique pega uma árvore só, e Apagar tira só ela.
//   3. Um clique pega o moinho: arrasta, gira, apaga, e o Ctrl+Z traz o moinho virado de volta.
//   4. Chão > Terra põe terra no campo, e as plantas de baixo saem; Água e muros > Terra faz terra na água.
//   5. Salva, sai e abre de novo: tudo igual, e o bosque tirado continua tirado.
//
// COMO RODAR (de client/): npx playwright test e2e/task-jornada-cidade-na-mao.spec.ts --workers=1
// Com CIDADE_NA_MAO_PROVAS=<pasta>, grava as fotos.
import { mkdirSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { serializeMap } from '../src/lib/mapFile'
import type { Ponto } from '../src/regras/cidade/contas'
import { aguaEm } from '../src/regras/cidade/mar/campo'
import { branca, cidadeErguida, COSTEIRA } from '../src/regras/cidade/mar/mar.testkit'
import { arvoresSoltas, construtorNoMapa, verdesPerto } from '../src/regras/construtor/cidadeNaMao.testkit'
import { abrirDoMapa } from '../src/regras/construtor/combinar'
import { idDoMoinho } from '../src/regras/construtor/pegarDoLugar'
import { ateOFim } from '../src/regras/construtor/prontas'
import type { MapData } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { mestreAbreAMesa } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

// Com menos movimento a água e as pás ficam paradas: sem placa de vídeo, o mar inteiro se mexendo não deixa a barra abrir.
test.use({ trace: 'off', video: 'off', screenshot: 'off', contextOptions: { reducedMotion: 'reduce' } })

const CHAVE = 'TESTE-CLAUDE Cidade na mao'
const PROVAS = process.env.CIDADE_NA_MAO_PROVAS ?? ''
const CONTA_MS = 60_000
/** Quanto o moinho anda, em casas: o primeiro que couber. */
const PASSOS: readonly Ponto[] = [[12, 0], [-12, 0], [0, 12], [0, -12], [25, 0], [-25, 0], [0, 25], [0, -25]]

const cidade = cidadeErguida(branca(COSTEIRA, 2), 7)
const grade = cidade.cidade?.grade ?? cidade.grid
const longeDe = ([ax, ay]: Ponto, [bx, by]: Ponto): number => Math.hypot(ax - bx, ay - by)
const verdes = (map: MapData, em: Ponto, raio: number): number => verdesPerto(map, em, raio).length

/** Onde clicar, tirado da própria cidade: um bosque, uma árvore sozinha, um lugar de campo, um moinho que tem para onde ir e um ponto de mar perto da terra. */
function lugares() {
  const arvores = arvoresSoltas(cidade)
  const noMeio = ([x, y]: Ponto): boolean => x > 20 && y > 20 && x < cidade.width - 20 && y < cidade.height - 20
  const [bosque] = arvores.filter(noMeio).sort((a, b) => verdes(cidade, b, 5) - verdes(cidade, a, 5))
  const livres = arvores.filter((p) => noMeio(p) && longeDe(p, bosque) > 25)
  const [sozinha] = [...livres].sort((a, b) => verdes(cidade, a, 5) - verdes(cidade, b, 5))
  const [campo] = livres.filter((p) => longeDe(p, sozinha) > 25).sort((a, b) => verdes(cidade, b, 4) - verdes(cidade, a, 4))
  const moinhos = (cidade.cidade?.moinhos?.lugares ?? []).flatMap(([id, x, y]) => PASSOS.flatMap(([dx, dy]) => {
    try {
      construtorNoMapa(cidade).faz({ tipo: 'mover', selecao: [{ tabela: 'plantas', id: idDoMoinho(id) }], dx, dy })
      return [{ id, de: [x, y] as Ponto, ate: [x + dx, y + dy] as Ponto }] // as Ponto: o par de números, que o literal alarga para lista
    } catch {
      return []
    }
  }))
  const agua = ateOFim(abrirDoMapa(cidade)).cidade.campo()
  const molhado = (x: number, y: number): boolean => aguaEm(agua, x, y) > 0
  const mar: Ponto[] = []
  for (let y = 24; y < cidade.height - 24; y += 2) for (let x = 24; x < cidade.width - 24; x += 2) {
    const perto = [[10, 0], [-10, 0], [0, 10], [0, -10]].some(([i, j]) => !molhado(x + i, y + j))
    if (perto && [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([i, j]) => molhado(x + i, y + j))) mar.push([x, y])
  }
  if (bosque === undefined || sozinha === undefined || campo === undefined || moinhos.length === 0 || mar.length === 0) throw new Error('a cidade do teste mudou: falta um lugar para clicar')
  return { bosque, sozinha, campo, moinho: moinhos[0], mar: mar[0] }
}

function disco(): Record<string, string> {
  const pasta = `C:/appdata/maps/${CHAVE}`
  const aventura = { version: 1, id: 'adv_cidade_na_mao', name: CHAVE, startSceneId: 'cena', scenes: [{ id: 'cena', name: CHAVE, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return { [`${pasta}/map.json`]: serializeMap({ ...cidade, id: CHAVE, name: CHAVE }), [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }) }
}

/** O mapa do mestre, só para ler. */
async function mapaDoMestre(mestre: Page): Promise<MapData> {
  const texto = await mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    return JSON.stringify(mapas.useMapStore.getState().map)
  })
  const map: MapData = JSON.parse(texto)
  return map
}
const naCasa = (page: Page, [x, y]: Ponto): Promise<{ x: number; y: number }> => naTela(page, x * grade, y * grade)
/** A roda do mouse em cima do lugar, até uma casa ter uns `px` pixels. */
async function chegarEm(page: Page, onde: Ponto, px: number): Promise<void> {
  for (let k = 0; k < 40; k += 1) {
    const [a, b] = [await naCasa(page, onde), await naCasa(page, [onde[0] + 1, onde[1]])]
    const falta = px / (b.x - a.x)
    if (falta > 0.8 && falta < 1.25) break
    await page.mouse.move(Math.min(1500, Math.max(420, a.x)), Math.min(760, Math.max(160, a.y)))
    await page.mouse.wheel(0, falta > 1 ? -120 : 120)
    await page.waitForTimeout(60)
  }
  // O botão do meio leva o mapa: o lugar vai para o meio da tela.
  for (let k = 0; k < 40; k += 1) {
    const { x, y } = await naCasa(page, onde)
    const [dx, dy] = [Math.max(-500, Math.min(500, 960 - x)), Math.max(-280, Math.min(280, 460 - y))]
    if (Math.hypot(dx, dy) < 60) break
    await page.mouse.move(960 - dx / 2, 460 - dy / 2)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(960 + dx / 2, 460 + dy / 2, { steps: 4 })
    await page.mouse.up({ button: 'middle' })
  }
  await page.waitForTimeout(1_500)
}
async function arrastar(page: Page, de: Ponto, ate: Ponto): Promise<void> {
  const [a, b] = [await naCasa(page, de), await naCasa(page, ate)]
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 })
  await page.mouse.move(b.x, b.y, { steps: 4 })
  await page.mouse.up()
}
async function clicar(page: Page, onde: Ponto): Promise<void> {
  const { x, y } = await naCasa(page, onde)
  await page.mouse.click(x, y)
}
async function foto(page: Page, nome: string): Promise<void> {
  if (PROVAS === '') return
  // A foto espera a cidade acabar de se pintar.
  await expect(page.locator('[data-cidade-faltam]')).toHaveAttribute('data-cidade-faltam', '0', { timeout: CONTA_MS })
  mkdirSync(PROVAS, { recursive: true })
  await page.screenshot({ path: `${PROVAS}/p78-${nome}.jpg`, type: 'jpeg', quality: 70 })
}
const ficha = (page: Page): Locator => page.locator('.lb-ctr-ficha')

test('tira as árvores, pega o moinho, põe terra no campo e no mar, salva e abre de novo igual', async ({ page: mestre }) => {
  test.setTimeout(600_000)
  mestre.setDefaultTimeout(30_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize({ width: 1920, height: 1080 })
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CHAVE, codigo: 'CIDAD2', guardaAsGravacoes: true })
  const { bosque, sozinha, campo, moinho, mar } = lugares()
  const gaveta = (nome: string): Locator => mestre.getByRole('toolbar', { name: 'Construtor de cidade' }).getByRole('button', { name: nome, exact: true })
  const escolher = (nome: string): Promise<void> => mestre.getByRole('radio', { name: nome, exact: true }).click()
  const ate = (ler: (map: MapData) => unknown, valor: unknown): Promise<void> => expect.poll(async () => ler(await mapaDoMestre(mestre)), { timeout: CONTA_MS }).toEqual(valor)
  await pickTool(mestre, 'Cidade')
  await expect(gaveta('Verde')).toBeVisible({ timeout: CONTA_MS })

  // 1. O pincel tira o bosque inteiro, e um Ctrl+Z traz todas.
  await chegarEm(mestre, bosque, 22)
  await foto(mestre, '1-bosque-antes')
  await gaveta('Verde').click()
  await escolher('Tira')
  await arrastar(mestre, [bosque[0] - 5, bosque[1]], [bosque[0] + 5, bosque[1]])
  await ate((map) => verdes(map, bosque, 5), 0)
  await foto(mestre, '2-bosque-tirado')
  await mestre.keyboard.press('Control+z')
  await ate((map) => verdes(map, bosque, 5), verdes(cidade, bosque, 5))
  await mestre.keyboard.press('Control+y')
  await ate((map) => verdes(map, bosque, 5), 0)

  // 2. Uma árvore só.
  await gaveta('Selecionar').click()
  await chegarEm(mestre, sozinha, 34)
  await clicar(mestre, sozinha)
  await expect(ficha(mestre).getByRole('button', { name: 'Apagar', exact: true })).toBeVisible()
  await foto(mestre, '3-uma-arvore')
  await ficha(mestre).getByRole('button', { name: 'Apagar', exact: true }).click()
  await ate((map) => [verdes(map, sozinha, 0.3), verdes(map, sozinha, 5)], [0, verdes(cidade, sozinha, 5) - 1])

  // 3. O moinho: arrasta, gira, apaga e volta.
  const oMoinho = (map: MapData): readonly number[] | undefined => map.cidade?.moinhos?.lugares.find(([id]) => id === moinho.id)
  await chegarEm(mestre, moinho.de, 16)
  await clicar(mestre, moinho.de)
  await expect(ficha(mestre).getByRole('heading', { level: 2 })).toHaveText('Moinho')
  await foto(mestre, '4-moinho-escolhido')
  await arrastar(mestre, moinho.de, moinho.ate)
  await expect.poll(async () => { const m = oMoinho(await mapaDoMestre(mestre)); return m === undefined ? Infinity : longeDe([m[1], m[2]], moinho.ate) }, { timeout: CONTA_MS }).toBeLessThan(1.5)
  await ficha(mestre).getByRole('button', { name: 'Girar', exact: true }).click()
  await ate((map) => (oMoinho(map)?.length ?? 0) > 4, true)
  await foto(mestre, '5-moinho-levado-e-virado')
  const virado = oMoinho(await mapaDoMestre(mestre))
  await ficha(mestre).getByRole('button', { name: 'Apagar', exact: true }).click()
  await ate(oMoinho, undefined)
  await mestre.keyboard.press('Control+z')
  await ate(oMoinho, virado)

  // 4. Terra no campo e no mar.
  await chegarEm(mestre, campo, 22)
  await gaveta('Chão').click()
  await escolher('Terra')
  await arrastar(mestre, [campo[0] - 2, campo[1]], [campo[0] + 2, campo[1]])
  await ate((map) => [map.floor.filter((p) => p.id.startsWith('chao-')).map((p) => p.material), verdes(map, campo, 4)], [['terra'], 0])
  await foto(mestre, '6-terra-no-campo')
  await chegarEm(mestre, mar, 16)
  await gaveta('Água e muros').click()
  await escolher('Terra')
  const antesDoMar = JSON.stringify((await mapaDoMestre(mestre)).aguas)
  await arrastar(mestre, mar, [mar[0] + 1, mar[1]])
  await expect.poll(async () => JSON.stringify((await mapaDoMestre(mestre)).aguas), { timeout: CONTA_MS }).not.toBe(antesDoMar)
  await mestre.waitForTimeout(3_000)
  await foto(mestre, '7-terra-no-mar')

  // 5. Salva, sai e abre de novo.
  const pronto = await mapaDoMestre(mestre)
  await mestre.keyboard.press('Control+s')
  await mestre.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await mestre.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  const pergunta = mestre.getByRole('alertdialog')
  if (await pergunta.isVisible().catch(() => false)) await pergunta.getByRole('button').first().click()
  await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await mestre.getByRole('button', { name: new RegExp(CHAVE) }).click()
  await mestre.waitForSelector('canvas')
  await ate((map) => map.cidade, pronto.cidade)
  const deNovo = await mapaDoMestre(mestre)
  expect([deNovo.floor, deNovo.aguas]).toEqual([pronto.floor, pronto.aguas])
  expect([verdes(deNovo, bosque, 5), verdes(deNovo, sozinha, 0.3)]).toEqual([0, 0])
  await pickTool(mestre, 'Cidade')
  await chegarEm(mestre, bosque, 22)
  await foto(mestre, '8-aberta-de-novo')
})
