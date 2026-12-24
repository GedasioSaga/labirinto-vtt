// VISUAL NOVO EM TODOS OS MAPAS (pedido de 23/12/2026), só com cliques e teclado. O mestre abre um mapa de antes (sem nenhum
// campo do visual) e as DUAS telas já o mostram, desde a 1ª mensagem que a Bia recebe; sair sem mexer não pergunta nada.
// Ele desliga "Sombra macia no chão", salva com Ctrl+S, volta ao início e reabre: as sombras seguem desligadas nas duas
// telas, e o resto do visual segue ligado.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts) com o disco que guarda as gravações. Nenhum setState nem store.
// Vista VERMELHA: com a porta (`stores/visualNovoSempreStore.ts`) devolvendo o mapa como veio, a 1ª espera falha.
//
// COMO RODAR: npx playwright test e2e/task-jornada-visual-sempre.spec.ts --workers=1. Prints: LAB_PRINTS=<pasta>.
import { expect, test, type Page } from '@playwright/test'
import { criarMovel } from '../src/lib/doMobilia/catalogo'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Wall } from '../src/types/map'
import { fotoEm } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro, escolherNoArquivo, livroDoMestre } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Visual sempre'
const PASTA = 'C:/appdata/maps/map_visual_sempre'
const BIA = 'Bia'
const FICHA = 'Lara'
const GRADE = 64
const ESPERA = 20_000
const PRINTS = process.env.LAB_PRINTS ?? ''

const casa = (x: number, y: number) => ({ x: x * GRADE, y: y * GRADE })

const SALA: Region = { id: 'r-sala', tag: 'region', fillColor: '#8a7a64', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: '' }, points: [casa(1, 1), casa(9, 1), casa(9, 7), casa(1, 7)] }

function mapaDeAntes(): MapData {
  const cantos = SALA.points
  const paredes = cantos.map((a, i): Wall => {
    const b = cantos[(i + 1) % cantos.length]
    return { id: `w-${i}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: true, blocksMove: true, door: null, regionId: SALA.id, regionEdgeIndex: i, material: 'pedra-rustica' }
  })
  return {
    ...createEmptyMap('map_visual_sempre', AVENTURA, 10, 8, GRADE),
    showGrid: false,
    regions: [SALA],
    walls: paredes,
    texturas: [{ id: 't1', tipo: 'sala', regiao: SALA.id }, { id: 't2', tipo: 'balde', textura: 'assoalho-claro', forca: 1, alvo: { tipo: 'regiao', id: SALA.id } }],
    props: [{ ...criarMovel('mesa', casa(3.5, 4.5), GRADE, 'mesa'), width: 2 * GRADE, height: GRADE }],
    tokens: [{ id: 'tok-lara', characterId: null, name: FICHA, ...casa(6.5, 5), size: 1, image: null, color: '#3cff00' }],
  }
}

/** Quantos blocos de chão com sombra a tela desenhou. */
const blocos = async (pagina: Page): Promise<number> => Number((await pagina.locator('[data-sombras-blocos]').first().getAttribute('data-sombras-blocos').catch(() => null)) ?? '0')

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mapa de antes abre com o visual novo nas duas telas, e a sombra desligada segue desligada depois de salvar e reabrir', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const antes = serializeMap(mapaDeAntes())
  for (const campo of ['sombras', 'luzViva', 'bordas', 'coberturas', 'visualDasFichas']) expect(antes, `o mapa de antes não tem ${campo}`).not.toContain(`"${campo}"`)
  const arquivos = {
    [`${PASTA}/map.json`]: antes,
    [`${PASTA}/adventure.json`]: JSON.stringify({ version: 1, id: 'adv_visual_sempre', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: AVENTURA, file: 'map.json' }] }),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
  const rede = await mestreAbreAMesa(mestre, { arquivos, aventura: AVENTURA, codigo: 'VISUAL', guardaAsGravacoes: true })
  // 1) Sair sem mexer não pergunta nada: abrir com o visual não é edição.
  const sombra = mestre.getByRole('checkbox', { name: 'Sombra macia no chão' })
  const reabrir = async (): Promise<void> => {
    await escolherNoArquivo(mestre, 'Voltar ao início')
    await expect(mestre.getByRole('alertdialog')).toHaveCount(0)
    await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
    await mestre.getByRole('button', { name: new RegExp(AVENTURA) }).click()
    await mestre.waitForSelector('canvas')
    await abrirPaginaDoLivro(mestre, 'Cena')
  }
  await reabrir()
  await expect(sombra).toBeChecked()

  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: { width: 1280, height: 800 }, espera: 60_000 })
  const mapasDela: string[] = []
  const socket = rede.sockets.get('c-bia')
  if (socket === undefined) throw new Error('a Bia não abriu o socket')
  const mandar = socket.send.bind(socket)
  socket.send = (texto) => {
    if (String(texto).includes('"walls":[')) mapasDela.push(String(texto))
    mandar(texto)
  }
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.locator('canvas[data-camera]').first()).toBeVisible({ timeout: 60_000 })

  // 2) As duas telas já abrem com o visual, e a 1ª mensagem dela também: nada pisca do antigo para o novo.
  await expect.poll(() => blocos(mestre), { timeout: ESPERA, message: 'o mestre deveria ver as sombras sem ligar nada' }).toBeGreaterThan(0)
  await expect.poll(() => blocos(jogadora), { timeout: ESPERA, message: 'a Bia deveria ver as sombras sem ninguém ligar nada' }).toBeGreaterThan(0)
  expect(mapasDela[0]).toContain('"sombras":{"ligado":true')
  await abrirPaginaDoLivro(mestre, 'Cena')
  await expect(sombra).toBeChecked()
  await expect(mestre.getByRole('button', { name: 'Ligar o visual novo' })).toHaveCount(0)
  await fotoEm(PRINTS, mestre, 'visual-sempre-1-mestre-aberto')
  await fotoEm(PRINTS, jogadora, 'visual-sempre-1-bia-aberta')

  // 3) A chave está nas Configurações do mapa, ligada de fábrica.
  await livroDoMestre(mestre).getByRole('button', { name: 'Configurações do mapa' }).click()
  const janela = mestre.getByRole('dialog', { name: 'Configurações do mapa' })
  await janela.getByRole('button', { name: 'Visual novo', exact: true }).click()
  await expect(janela.getByRole('checkbox', { name: 'Visual novo em todos os mapas' })).toBeChecked()
  await fotoEm(PRINTS, mestre, 'visual-sempre-2-a-chave')
  await mestre.keyboard.press('Escape')
  await expect(janela).toHaveCount(0)

  // 4) Desliga as sombras, salva e reabre: seguem desligadas, e o resto do visual segue ligado.
  await sombra.click()
  await expect(sombra).not.toBeChecked()
  await expect.poll(() => blocos(mestre), { timeout: ESPERA }).toBe(0)
  await expect.poll(() => blocos(jogadora), { timeout: ESPERA }).toBe(0)
  await mestre.keyboard.press('Control+s')
  await expect(mestre.getByText(/Mapa salvo|Salvo/).first()).toBeVisible()
  await reabrir()
  await expect(sombra, 'desligado e salvo, segue desligado ao reabrir').not.toBeChecked()
  await expect(mestre.getByRole('checkbox', { name: 'Molduras desenhadas' }), 'o que ele não desligou segue ligado').toBeChecked()
  await expect(mestre.getByRole('button', { name: 'Ligar o visual novo' })).toHaveCount(0)
  await expect(jogadora.locator('canvas[data-camera]').first()).toBeVisible()
  await mestre.waitForTimeout(2_000)
  expect(await blocos(mestre)).toBe(0)
  expect(await blocos(jogadora)).toBe(0)
  expect(mapasDela[mapasDela.length - 1]).toContain('"sombras":{"ligado":false')
  await fotoEm(PRINTS, mestre, 'visual-sempre-3-mestre-reaberto')
  await fotoEm(PRINTS, jogadora, 'visual-sempre-3-bia-reaberta')
})
