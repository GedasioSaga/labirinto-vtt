// A OPÇÃO DAS ANIMAÇÕES (pedido do dono de 01/10/2026: "não tô vendo nenhuma animação, será que é configuração do meu
// computador?"). Com o "menos movimento" ligado no sistema dos dois:
//  1. o menu do mestre diz isso, e "Ligar as animações" devolve o movimento na hora, sem recarregar;
//  2. recarregar não traz o aviso de volta, e a escolha fica;
//  3. a jogadora, no navegador dela, continua reduzida e tem o aviso dela: a escolha do mestre não chega lá;
//  4. ela liga a dela, acha a opção no Painel, volta para "Reduzidas", e a do mestre não muda.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), só com cliques. O movimento é lido na transição que o navegador
// calculou: reduzido, o app inteiro fica em 1 ms (main.css) e a página do jogador, em 0.
import { test, expect, type Locator } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

const CODIGO = 'ANIM01'
const AVENTURA = 'TESTE-CLAUDE opção de animações'
const PASTA = 'C:/appdata/maps/map_animacoes'
const JOGADORA = 'Bia'
const FICHA = 'Lara'
/** Reduzida, nenhuma transição passa disto. */
const PARADO_MS = 1

function disco(): Record<string, string> {
  const mapa: MapData = {
    ...createEmptyMap('map_animacoes', AVENTURA, 16, 10, 50),
    tokens: [{ id: 'tok-lara', characterId: null, name: FICHA, x: 375, y: 225, size: 1, image: null }],
  }
  const aventura = { version: 1, id: 'adv_animacoes', name: AVENTURA, startSceneId: 'scene_animacoes', scenes: [{ id: 'scene_animacoes', name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** A transição mais longa do elemento, em ms (o estilo calculado vem sempre em segundos). */
async function transicaoMaisLonga(alvo: Locator): Promise<number> {
  return alvo.evaluate((el) => Math.max(...getComputedStyle(el).transitionDuration.split(',').map((tempo) => parseFloat(tempo) * 1000)))
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('com o sistema pedindo menos movimento, cada um liga as próprias animações, na hora, e o aviso aparece uma vez só', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(180_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(120_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')

  // 1. O menu avisa, e ligar vale na hora.
  await mestre.emulateMedia({ reducedMotion: 'reduce' })
  await mestre.goto('/')
  const porta = mestre.getByRole('button', { name: /^Criar Mapas/ })
  const avisoDoMestre = mestre.getByRole('region', { name: 'Animações desligadas' })
  await expect(avisoDoMestre, 'o menu tem de dizer por que nada se mexe').toBeVisible()
  await expect(porta, 'o aviso não rouba o foco da primeira porta').toBeFocused()
  expect(await transicaoMaisLonga(porta)).toBeLessThanOrEqual(PARADO_MS)
  await avisoDoMestre.getByRole('button', { name: 'Ligar as animações' }).click()
  await expect(avisoDoMestre).toHaveCount(0)
  expect(await transicaoMaisLonga(porta), 'ligar tem de valer sem recarregar').toBeGreaterThan(PARADO_MS)

  // 2. Recarregou (o "Abrir mesa" abre o app de novo): sem aviso, e continua ligada.
  await mestre.reload()
  await expect(porta).toBeVisible()
  await expect(avisoDoMestre, 'o aviso aparece uma vez só').toHaveCount(0)
  expect(await transicaoMaisLonga(porta), 'a escolha fica guardada').toBeGreaterThan(PARADO_MS)

  // 3. A jogadora: o aparelho dela também pede menos movimento, e a escolha do mestre não chega lá.
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, {
    clientId: 'c-bia',
    nome: JOGADORA,
    viewport: { width: 1280, height: 800 },
    espera: 15_000,
    antesDeAbrir: (pagina) => pagina.emulateMedia({ reducedMotion: 'reduce' }),
  })
  bia.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, JOGADORA, FICHA)
  const botaoDoPainel = bia.locator('.pp-toggle')
  await expect(botaoDoPainel).toBeVisible()
  expect(await transicaoMaisLonga(botaoDoPainel), 'a escolha do mestre não muda a tela dela').toBeLessThanOrEqual(PARADO_MS)
  const avisoDela = bia.getByRole('region', { name: 'Animações desligadas' })
  await avisoDela.getByRole('button', { name: 'Ligar as animações' }).click()
  await expect(avisoDela).toHaveCount(0)
  expect(await transicaoMaisLonga(botaoDoPainel)).toBeGreaterThan(PARADO_MS)

  // 4. A opção mora no Painel dela; voltar para "Reduzidas" vale na hora, só para ela.
  const opcaoDela = bia.getByRole('complementary', { name: 'Painel do jogador' }).getByRole('group', { name: 'Animações' })
  await expect(opcaoDela.getByRole('radio', { name: 'Sempre ligadas' })).toBeChecked()
  await opcaoDela.getByRole('radio', { name: 'Reduzidas' }).click()
  expect(await transicaoMaisLonga(botaoDoPainel)).toBeLessThanOrEqual(PARADO_MS)

  await mestre.getByRole('button', { name: 'Configurações do mapa' }).click()
  const opcaoDoMestre = mestre.getByRole('dialog', { name: 'Configurações do mapa' }).getByRole('group', { name: 'Animações' })
  await expect(opcaoDoMestre.getByRole('radio', { name: 'Sempre ligadas' }), 'a escolha dela não muda a do mestre').toBeChecked()
})
