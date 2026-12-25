// OS VISUAIS DE MÁQUINA DOS PUZZLES (24/12/2026), só por cliques, no mestre e na jogadora.
//
// 1. O mestre cria um puzzle na página Jogos e marca o gerador no mapa: ele já nasce como Quadro de disjuntores.
//    No editor, começa de cada modelo e resolve em "Testar como jogador".
// 2. A Bia, pela LAN de mentira, toca os 8 selos em volta dela, põe as peças da mochila nos encaixes e resolve; o mestre
//    lê cada um. Os 8 saem do disco sem mudar nada do que já estava salvo.
// Cada lote de 8 visuais tem o seu par de testes: em volta de uma ficha só cabem 8 selos.
//
// COMO RODAR: -g "lote 2" roda só um lote; LAB_FOTOS=<pasta> grava as fotos; LAB_MEDIR=1 cobra o quadro liso (p95) e nenhuma tarefa longa na animação.
import { expect, test, type Page } from '@playwright/test'
import { idDoItemDaPeca, itemDaPecaDesenhada } from '../src/lib/acervoDeItens'
import { novoDesafio } from '../src/lib/desafios'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { NOME_DO_MODELO, PADROES_DOS_MODELOS, PECAS_DESENHADAS, puzzleDoModelo } from '../src/puzzles/padroes'
import { CATEGORIA_DA_PECA_DE_PUZZLE, MODELOS_DE_MAQUINA, type ModeloDeMaquina } from '../src/puzzles/tipos'
import type { Desafio, MapData, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const ESPERA = 15_000
const FOTOS = process.env.LAB_FOTOS ?? ''
const MEDIR = process.env.LAB_MEDIR === '1'
/** Dois quadros de 60 Hz: acima disso a animação engasga. */
const QUADRO_LISO_MS = 34
/** A animação mais longa e a folga até o cartão. */
const ANIMACAO_MS = 2700

const GRADE = 50
const AVENTURA = 'TESTE-CLAUDE Puzzles de maquina'
const CHAVE_DO_MAPA = 'map_maquinas'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const PERSONAGEM = 'p-lara'
/** A cabeça do selo fica acima do ponto (`PIN_HEAD_OFFSET`). */
const CABECA_DO_SELO = 20
const casa = (coluna: number, linha: number) => ({ x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 })
const LARA = casa(8, 5)
const GERADOR = casa(3, 2)
/** Os visuais, de 8 em 8, na ordem em que chegaram. */
const POR_LOTE = 8
const LOTES = Array.from({ length: Math.ceil(MODELOS_DE_MAQUINA.length / POR_LOTE) }, (_, i) => MODELOS_DE_MAQUINA.slice(i * POR_LOTE, (i + 1) * POR_LOTE))
/** Os 8 selos, um em cada casa vizinha da ficha. */
const VIZINHAS = [casa(7, 4), casa(8, 4), casa(9, 4), casa(7, 5), casa(9, 5), casa(7, 6), casa(8, 6), casa(9, 6)]

const pecasDe = (modelo: ModeloDeMaquina) => PADROES_DOS_MODELOS[modelo].encaixes.map((encaixe) => encaixe.peca)

function desafioDe(modelo: ModeloDeMaquina, i: number): Desafio {
  const desafio = novoDesafio(`d-${modelo}`, 'puzzle', { tipo: 'ponto', ...VIZINHAS[i] })
  if (desafio.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  const puzzle = puzzleDoModelo(modelo, Object.fromEntries(pecasDe(modelo).map((peca) => [peca, idDoItemDaPeca(peca)])))
  return { ...desafio, nome: NOME_DO_MODELO[modelo], nomeProprio: true, minigame: { ...desafio.minigame, puzzle: { ...puzzle, nomePublico: NOME_DO_MODELO[modelo], desfecho: { ...puzzle.desfecho, texto: 'O mecanismo destravou.' } } } }
}

function mapa(desafios: Desafio[]): MapData {
  const lara: Token = { id: 'tok-lara', characterId: PERSONAGEM, name: 'Lara', ...LARA, size: 1, image: null, color: '#3cff00' }
  return {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    props: [{ id: 'gerador', src: '', ...GERADOR, width: GRADE, height: GRADE, linkedMapPath: null, mobilia: 'gerador' }],
    tokens: [lara],
    desafios,
  }
}

function disco(desafios: Desafio[], modelos: readonly ModeloDeMaquina[]): Record<string, string> {
  const itens = modelos.flatMap(pecasDe).map((peca, i) => ({ id: `vaga-${i}`, itemId: idDoItemDaPeca(peca), nome: PECAS_DESENHADAS[peca].nome, categoria: CATEGORIA_DA_PECA_DE_PUZZLE }))
  // As peças já estão no Acervo, como ficam depois da primeira vez que o mestre usa cada uma.
  const noAcervo = [...new Set(modelos.flatMap(pecasDe))].map((peca) => itemDaPecaDesenhada(peca, '', []).item)
  const personagem = { id: PERSONAGEM, tipo: 'jogador', nome: 'Lara', recursos: { hp: 100 }, maximos: { hp: 100 }, mochila: itens }
  const aventura = { version: 1, id: 'adv_maquinas', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [personagem] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(desafios)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: noAcervo }),
  }
}

/** O tempo de reação de gente: 250 ms e um erro de até 90 ms para cada lado, de semente fixa. */
function relogioDeGente(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return 250 + ((s % 181) - 90)
  }
}

/** Põe cada peça da mochila no encaixe dela, por cliques, até a máquina andar e o cartão chegar. */
async function resolver(page: Page, modelo: ModeloDeMaquina, reacao: () => number, foto: string): Promise<void> {
  const tela = page.locator('.tpz')
  const quadro = tela.locator(`.qpz[data-maquina="${modelo}"]`)
  await expect(quadro, `${modelo}: a tela deveria mostrar a máquina`).toBeVisible({ timeout: ESPERA })
  // Quem joga espera ver a máquina antes de tocar nela.
  await expect(quadro.locator('.qmq'), `${modelo}: a imagem da máquina deveria chegar`).not.toHaveClass(/is-carregando/, { timeout: ESPERA })
  if (MEDIR) console.log(`IMAGEM ${foto} ${modelo}: ${await quadro.locator('.qmq-base').evaluate((el) => {
    const pedido = performance.getEntriesByName((el as HTMLImageElement).currentSrc)[0] as PerformanceResourceTiming | undefined
    return pedido === undefined ? 'do cache' : `${Math.round(pedido.duration)} ms, esperando o servidor ${Math.round(pedido.responseStart - pedido.startTime)} ms`
  })}`)
  if (FOTOS !== '') await page.screenshot({ path: `${FOTOS}/${foto}-${modelo}-1-aberto.png` })
  const pecas = pecasDe(modelo)
  const por = async (i: number): Promise<void> => {
    await page.waitForTimeout(reacao())
    await tela.getByRole('button', { name: PECAS_DESENHADAS[pecas[i]].nome, exact: true }).first().click()
    await page.waitForTimeout(reacao())
    await quadro.locator(`[data-alvo="encaixe"][data-enc="e${i + 1}"]`).click()
  }
  for (let i = 0; i < pecas.length - 1; i += 1) await por(i)
  const medida = await medir(page, `${foto} ${modelo}`, async () => {
    await por(pecas.length - 1)
    await page.waitForTimeout(ANIMACAO_MS)
  })
  await expect(quadro).toHaveClass(/is-resolvido/)
  await expect(tela.locator('.tpz-cartao'), `${modelo}: o cartão deveria chegar depois da máquina`).toBeVisible({ timeout: ESPERA })
  if (FOTOS !== '') await page.screenshot({ path: `${FOTOS}/${foto}-${modelo}-2-resolvido.png` })
  if (!MEDIR) return
  expect(medida.longtaskMaxMs, `${modelo}: tarefa longa na animação`).toBeLessThan(TAREFA_LONGA_MS)
  expect(medida.frameP95Ms ?? 0, `${modelo}: p95 do quadro na animação`).toBeLessThan(QUADRO_LISO_MS)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

for (const [n, modelos] of LOTES.entries()) test(`lote ${n + 1}: o puzzle posto no gerador já nasce como quadro de disjuntores, e o mestre resolve os 8 visuais no teste do editor`, async ({ page: mestre }) => {
  test.setTimeout(480_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize({ width: 1440, height: 900 })
  await mestreAbreAMesa(mestre, { arquivos: disco([], modelos), aventura: AVENTURA, codigo: 'MAQ001', guardaAsGravacoes: true })
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livro.getByRole('tab', { name: 'Jogos' }).click()
  await livro.getByRole('tab', { name: /^Puzzles/ }).click()
  await livro.getByRole('button', { name: 'Novo puzzle neste mapa' }).click()
  await livro.getByRole('radiogroup', { name: 'Onde fica' }).getByRole('radio', { name: 'Objeto' }).click()
  const alvo = await naTela(mestre, GERADOR.x, GERADOR.y)
  await mestre.mouse.click(alvo.x, alvo.y)
  await expect(livro.getByText(NOME_DO_MODELO.disjuntores, { exact: true }).first(), 'posto no gerador, o puzzle deveria nascer como o quadro').toBeVisible({ timeout: ESPERA })
  await mestre.getByRole('button', { name: 'Abrir editor' }).click()
  const reacao = relogioDeGente(2412)
  for (const [i, modelo] of modelos.entries()) {
    await mestre.getByRole('button', { name: `Começar do modelo ${NOME_DO_MODELO[modelo]}`, exact: true }).click()
    await expect(mestre.locator(`.pze .qpz[data-maquina="${modelo}"]`).first()).toBeVisible({ timeout: ESPERA })
    if (FOTOS !== '' && i === 0) await mestre.screenshot({ path: `${FOTOS}/mestre-editor-lote-${n + 1}.png` })
    await mestre.getByRole('button', { name: 'Testar como jogador' }).click()
    await resolver(mestre, modelo, reacao, 'mestre')
    await mestre.locator('.tpz-cartao').getByRole('button', { name: 'Voltar ao editor' }).click()
    await expect(mestre.locator('.tpz')).toHaveCount(0, { timeout: ESPERA })
  }
})

for (const [n, modelos] of LOTES.entries()) test(`lote ${n + 1}: a Bia resolve os 8 visuais pela LAN, e o mestre lê cada um`, async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(480_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(modelos.map(desafioDe), modelos), aventura: AVENTURA, codigo: 'MAQ002', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: { width: 1280, height: 800 }, espera: 60_000 })
  bia.setDefaultTimeout(ESPERA)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain('Bia')
  await mestreAtribui(mestre, 'Bia', 'Lara')
  await expect(bia.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  const fecharPainel = bia.getByRole('button', { name: 'Fechar painel', exact: true })
  if (await fecharPainel.isVisible().catch(() => false)) await fecharPainel.click()
  await bia.waitForTimeout(1200)
  const reacao = relogioDeGente(1224)
  for (const [i, modelo] of modelos.entries()) {
    const selo = await naTela(bia, VIZINHAS[i].x, VIZINHAS[i].y - CABECA_DO_SELO)
    await bia.mouse.click(selo.x, selo.y)
    await bia.getByRole('button', { name: /^Examinar/ }).click()
    await resolver(bia, modelo, reacao, 'jogadora')
    await bia.locator('.tpz-cartao').getByRole('button').last().click()
    await expect(bia.locator('.tpz-cartao')).toHaveCount(0, { timeout: ESPERA })
    if (await bia.locator('.tpz').isVisible()) await bia.keyboard.press('Escape')
    await expect(bia.locator('.tpz')).toHaveCount(0, { timeout: ESPERA })
    await expect(mestre.getByText(`Bia resolveu ${NOME_DO_MODELO[modelo]}`).first(), 'o mestre deveria ler quem resolveu').toBeVisible({ timeout: ESPERA })
  }
})
