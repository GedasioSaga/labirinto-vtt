// DADOS 3D, C1 (docs/design/dados-3d/PLANO.md): o desempate de iniciativa da Arena de testes rola na mesa 3D, como o do
// mapa do mestre (E9), com o mesmo componente. Só cliques: o mestre põe o Vincent G. no Lado A e dois Marinheiros (a
// mesma Agilidade) no Lado B e clica "Começar o teste". A caixa do desempate sobe por cima da luta, a mesa assenta, os
// números que os sólidos mostram parados (`data-leitura`) são os das marcas "d20 N" das duas cartas da faixa, a conta
// tem o nome das duas cartas, e a caixa sai sozinha.
// COMO PROVA: o d20 não é fixado (o desempate re-rola até sair diferente; um d20 fixo nunca desempata). A medida é a do
// arremesso: nenhuma tarefa longa e o p95 do quadro (60 Hz, com a folga do vsync da E9). O som 'dado' é contado pelas
// fontes de áudio que começam a tocar (helpers/somDoDado.ts, como a task-sons-do-mestre): uma vez por desempate.
// VERMELHO: com a PaginaArena sem o `DesempateDaArena` (a mesa tirada); a saída está em
// tmp/dados-3d/vermelhos/C1-jornada.log.
import { test, expect } from '@playwright/test'
import { MARINHEIRO, VINCENT } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'
import { TAREFA_LONGA_MS, medir } from './helpers/medirNaJornada'
import { contarOsSons, dadosTocados, FOLGA_DO_SOM_MS } from './helpers/somDoDado'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Onde a jornada guarda os prints de layout: só com LAB_PRINTS (sem ele, quem roda não suja nada). */
const PROVAS = process.env.LAB_PRINTS ?? ''
const ESPERA = 10_000
/** O arremesso cabe em ~1,1 s; a caixa fica ~2,2 s depois de assentar. */
const ESPERA_DA_MESA = 5_000
const QUADRO_MS = 16.7
/** A imprecisão do vsync numa tela de 60 Hz (E9): um quadro perdido daria ~33 ms. */
const JITTER_DO_VSYNC_MS = 0.5
const VINCENT_G = 'Vincent G.'

test('C1: o Começar com empate de Agilidade rola os d20 do desempate na mesa 3D da Arena, com o nome de cada carta', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await contarOsSons(page)
  await abrirArenaDoLaboratorio(page, 'DADO3H', [VINCENT, MARINHEIRO])
  await page.getByRole('button', { name: `Pôr ${VINCENT_G} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Marinheiro no Lado B' }).click()
  await page.getByRole('button', { name: 'Mais um Marinheiro no Lado B (fica com 2)' }).click()
  const caixa = page.locator('.dados3d-rolagens--arena[data-visivel="1"]')
  await expect(caixa, 'antes do Começar, nenhuma caixa de desempate').toHaveCount(0)

  const dadosAntes = await dadosTocados(page)
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await expect(caixa, 'o desempate da Arena deveria rolar numa caixa com a mesa 3D').toBeVisible({ timeout: ESPERA })
  const mesa = caixa.locator('.dados3d-mesa')
  const medida = await medir(page, 'C1 desempate da Arena rolando', async () => {
    await expect(mesa).toHaveAttribute('data-assentado', '1', { timeout: ESPERA_DA_MESA })
  })
  expect(medida.longtaskMaxMs, 'nenhuma tarefa longa no arremesso do desempate').toBeLessThan(TAREFA_LONGA_MS)
  expect(medida.frameP95Ms ?? 0, 'p95 do quadro do desempate').toBeLessThanOrEqual(QUADRO_MS + JITTER_DO_VSYNC_MS)

  const marcas = page.locator('.ar-tela .bt-marca--dado')
  await expect(marcas, 'as duas cartas empatadas ganham a marca "d20 N"').toHaveCount(2)
  // A marca diz "d20 13": o número é o que vem depois do "d20".
  const dasCartas = (await marcas.allInnerTexts()).map((texto) => Number(/d20\s+(\d+)/.exec(texto)?.[1] ?? Number.NaN)).sort((a, b) => a - b)
  const lidos = ((await mesa.getAttribute('data-leitura')) ?? '').split(' ').map(Number).sort((a, b) => a - b)
  expect(lidos, 'os d20 parados na mesa são os das cartas').toEqual(dasCartas)
  const nomes = (await caixa.locator('.dados3d-rolagens__valor small').allInnerTexts()).sort()
  expect(nomes, 'embaixo de cada número, o nome da carta da faixa').toEqual(['Marinheiro', 'Marinheiro 2'])
  await expect(caixa).toContainText('Desempate')
  if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/C1-01-arena-desempate-1280.png` })
  await expect(caixa, 'a caixa sai sozinha').toHaveCount(0, { timeout: ESPERA })
  // Correções 2: o desempate toca o 'dado' UMA vez (os dois d20 numa mesa só), contado depois da folga de um som atrasado.
  await page.waitForTimeout(FOLGA_DO_SOM_MS)
  expect((await dadosTocados(page)) - dadosAntes, "o desempate toca o 'dado' uma vez").toBe(1)
})
