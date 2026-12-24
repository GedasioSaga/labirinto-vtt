// O SOL EM PERÍODO E O CORPO NA TELA NA PÁGINA CENA (dois pedidos do dono, 24/12/2026), só por cliques, arrasto e teclas.
//   1. Grupo › Período › Sol e sombra › Expandir: a janela abre por cima do mapa, anda pelo título, e a direção escolhida
//      nela muda a sombra do pilar na hora. Trocar de cena mostra a cena nova; o X a fecha e ela reabre onde ficou.
//   2. Cena › O corpo na tela: Veneno e "Ligar por padrão". O programa aberto de novo, noutra aventura que nunca escolheu,
//      já abre com o veneno, sem "não salvo", e a tela da jogadora envenenada fica verde.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts). Nenhum setState nem store direto. A sombra é a cor do print.
//
// COMO RODAR: npx playwright test e2e/task-jornada-sol-no-periodo.spec.ts --workers=1. Prints: LAB_PRINTS=<pasta>.
import { test, expect, type Page } from '@playwright/test'
import { criarMovel } from '../src/lib/doMobilia/catalogo'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { SOMBRAS_PADRAO } from '../src/regras/sombra/leitura'
import type { MapData, Token } from '../src/types/map'
import { abrirPaginaDaMesa, livroDaMesa } from './helpers/colunaDireita'
import { coresNoChao, fotoEm } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro, escolherNoArquivo, livroDoMestre } from './helpers/livroDoMestre'
import { abrirOMenuInicial } from './helpers/menuInicial'
import { abrirOsMapasComoForamSalvos } from './helpers/visualNovo'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1366, height: 768 } })

const GRADE = 64
const ESPERA = 15_000
const PRINTS = process.env.LAB_PRINTS ?? ''
const VALE = 'TESTE-CLAUDE Vale do sol'
const PANTANO = 'TESTE-CLAUDE Pantano'
const SISTEMA = { sistemaDeRpg: 'one-piece' }

const casa = (x: number, y: number) => ({ x: x * GRADE, y: y * GRADE })
/** O chão dos dois lados do pilar da casa (10, 3), e um pedaço liso: tudo fora de onde a janela é largada. */
const PONTOS = [casa(11.2, 4.35), casa(9.5, 4.35), casa(12.4, 6.5)]

function mapa(chave: string, nome: string, comSombra: boolean, tokens: Token[] = []): MapData {
  const pilar = { ...criarMovel('pilar', casa(10.5, 3.5), GRADE, 'pilar'), rotation: 0, width: GRADE, height: GRADE, alturaDaSombra: 1 }
  return {
    ...createEmptyMap(chave, nome, 14, 10, GRADE),
    showGrid: false,
    externa: true,
    regions: [{ id: 'r-chao', tag: 'region', fillColor: '#a39a86', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: '' }, points: [casa(1, 1), casa(13, 1), casa(13, 9), casa(1, 9)] }],
    props: [pilar],
    tokens,
    ...(comSombra ? { sombras: { ...SOMBRAS_PADRAO, pe: { ...SOMBRAS_PADRAO.pe, forca: 0 }, sol: { ...SOMBRAS_PADRAO.sol, comprimento: 1, desfoque: 0.1, forca: 0.45 } } } : {}),
  }
}

function disco(): Record<string, string> {
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: 'Lara', ...casa(7.5, 5.5), size: 1, image: null, color: '#3cff00', conditions: ['envenenado'] }
  const personagens = [{ id: 'p-lara', tipo: 'jogador', nome: 'Lara', atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const vale = { version: 1, id: 'adv_vale', name: VALE, startSceneId: 's-vale', scenes: [{ id: 's-vale', name: 'Vale', file: 'map.json' }, { id: 's-cripta', name: 'Cripta', file: 'scenes/s-cripta/map.json' }], ...SISTEMA, personagens: [] }
  const pantano = { version: 1, id: 'adv_pantano', name: PANTANO, startSceneId: 's-pantano', scenes: [{ id: 's-pantano', name: PANTANO, file: 'map.json' }], ...SISTEMA, personagens }
  return {
    'C:/appdata/maps/map_vale/map.json': serializeMap(mapa('map_vale', VALE, true)),
    'C:/appdata/maps/map_vale/scenes/s-cripta/map.json': serializeMap(mapa('map_cripta', 'Cripta', false)),
    'C:/appdata/maps/map_vale/adventure.json': JSON.stringify(vale, null, 2),
    'C:/appdata/maps/map_pantano/map.json': serializeMap(mapa('map_pantano', PANTANO, false, [lara])),
    'C:/appdata/maps/map_pantano/adventure.json': JSON.stringify(pantano, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Quanto da claridade do chão liso sobra à direita e à esquerda do pilar. */
async function ladosDoPilar(pagina: Page): Promise<{ direita: number; esquerda: number }> {
  const [direita, esquerda, liso] = (await coresNoChao(pagina, PONTOS, 4)).map(([r, g, b]) => r * 0.299 + g * 0.587 + b * 0.114)
  return { direita: direita / liso, esquerda: esquerda / liso }
}
/** Quanto um lado do pilar está mais claro que o outro: positivo com a sombra à direita, negativo com ela à esquerda. */
async function pesoDaSombra(pagina: Page): Promise<number> {
  const lados = await ladosDoPilar(pagina)
  return lados.esquerda - lados.direita
}
/** A sombra de um lado só tira dele pelo menos isto da claridade do outro. */
const LADO_DA_SOMBRA = 0.04

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('O sol abre de Período numa janela que anda e muda a sombra na hora; o corpo na tela, ligado por padrão na página Cena, vale na aventura que não escolheu', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await abrirOsMapasComoForamSalvos(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: VALE, codigo: 'SOL002', guardaAsGravacoes: true })

  // 1) A linha de Período e a janela, que abre inteira na tela e ao lado do livro.
  const linha = livroDaMesa(mestre).locator('[data-linha-do-sol]')
  const janela = mestre.getByRole('dialog', { name: 'Sol e sombra' })
  await expect(linha).toContainText('Pela hora, força 45%')
  await linha.getByRole('button', { name: 'Expandir' }).click()
  await expect(janela).toContainText('Vale')
  await mestre.waitForTimeout(400)
  await fotoEm(PRINTS, mestre, '1-janela-aberta')

  // 2) Arrasta pelo título até o lado esquerdo do mapa, longe do pilar.
  const antes = await janela.boundingBox()
  const livro = await livroDaMesa(mestre).boundingBox()
  if (antes === null || livro === null) throw new Error('janela ou livro sem caixa')
  expect(Math.abs(livro.x - antes.x - antes.width - 16), 'encostada no livro de onde foi chamada').toBeLessThan(4)
  await mestre.mouse.move(antes.x + 120, antes.y + 20)
  await mestre.mouse.down()
  await mestre.mouse.move(350 + 120, antes.y + 120, { steps: 6 })
  await mestre.mouse.up()
  const largada = await janela.boundingBox()
  expect(largada?.x, 'a janela andou').toBeLessThan(antes.x - 20)

  // 3) A direção: a sombra passa da direita para a esquerda do pilar, com a janela aberta.
  const sol = janela.locator('[data-sombra-do-sol]')
  await sol.getByRole('radio', { name: 'Parado' }).click()
  await expect.poll(() => pesoDaSombra(mestre), { timeout: ESPERA, message: 'a sombra deveria começar à direita' }).toBeGreaterThan(LADO_DA_SOMBRA)
  await sol.getByRole('radio', { name: 'Para baixo e para a esquerda' }).click()
  await expect.poll(() => pesoDaSombra(mestre), { timeout: ESPERA, message: 'a sombra deveria passar para a esquerda' }).toBeLessThan(-LADO_DA_SOMBRA)
  await expect(linha).toContainText('Parado, força 45%')
  await fotoEm(PRINTS, mestre, '2-janela-arrastada-sombra-a-esquerda')

  // 4) A outra cena, com a janela aberta: o nome dela, e a chave da sombra, que lá está desligada.
  await abrirPaginaDaMesa(mestre, 'Cenas')
  await livroDaMesa(mestre).getByRole('button', { name: 'Cripta', exact: true }).first().click()
  await expect(janela).toContainText('Cripta')
  await expect(janela.getByRole('button', { name: 'Ligar a sombra' })).toBeVisible()
  await expect(sol.getByRole('radio', { name: 'Pela hora' })).toBeDisabled()
  await mestre.waitForTimeout(600)
  await fotoEm(PRINTS, mestre, '3-outra-cena-sem-sombra')
  await janela.getByRole('button', { name: 'Ligar a sombra' }).click()
  await expect(sol.getByRole('radio', { name: 'Pela hora' })).toBeEnabled()

  // 5) Fecha no X e reabre onde ficou.
  await janela.getByRole('button', { name: 'Fechar Sol e sombra' }).click()
  await expect(janela).toHaveCount(0)
  await abrirPaginaDaMesa(mestre, 'Grupo')
  await linha.getByRole('button', { name: 'Expandir' }).click()
  await mestre.waitForTimeout(400)
  const reaberta = await janela.boundingBox()
  expect(Math.round(reaberta?.x ?? 0)).toBe(Math.round(largada?.x ?? -1))
  expect(Math.round(reaberta?.y ?? 0)).toBe(Math.round(largada?.y ?? -1))
  await mestre.keyboard.press('Escape')
  await expect(janela).toHaveCount(0)

  // 6) O corpo na tela: pelo caminho antigo (página Grupo) até a página Cena; Veneno, e ligado por padrão.
  await livroDaMesa(mestre).locator('#lb-rail-panel-room .gr-nota').filter({ hasText: 'O corpo na tela' }).getByRole('button', { name: 'Abrir' }).click()
  const ficha = livroDoMestre(mestre).locator('[data-secao="corpo-na-tela"]')
  await ficha.getByRole('checkbox', { name: 'Veneno' }).check()
  await ficha.getByRole('checkbox', { name: 'Ligar por padrão' }).check()
  await mestre.waitForTimeout(400)
  await fotoEm(PRINTS, mestre, '4-corpo-na-tela-na-pagina-cena')

  // 7) O programa aberto de novo, noutra aventura que nunca escolheu.
  const abrirOPantano = async () => {
    await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
    await mestre.getByRole('button', { name: new RegExp(PANTANO) }).click()
    await mestre.waitForSelector('canvas')
  }
  await abrirOMenuInicial(mestre)
  await abrirOPantano()
  await abrirPaginaDoLivro(mestre, 'Cena')
  await expect(ficha.locator('.gr-ficha__resumo')).toHaveText('Veneno')
  // Nada por salvar: sair não pergunta (`alertdialog` "Alterações não salvas"), volta direto ao menu inicial.
  await escolherNoArquivo(mestre, 'Voltar ao início')
  await abrirOPantano()
  await abrirPaginaDaMesa(mestre, 'Grupo')
  await mestre.getByRole('button', { name: 'Abrir mesa online' }).click()
  await expect(mestre.getByText('SOL002').first()).toBeVisible()
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: { width: 1280, height: 720 }, espera: ESPERA })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain('Bia')
  await mestreAtribui(mestre, 'Bia', 'Lara')
  await expect(jogadora.locator('.pp-corpo__verde'), 'a tela da Bia fica verde sem a aventura ter escolhido').toBeVisible({ timeout: 60_000 })
  await fotoEm(PRINTS, jogadora, '5-jogadora-envenenada')
})
