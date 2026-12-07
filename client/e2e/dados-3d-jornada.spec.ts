// JORNADA SÓ POR CLIQUES DOS DADOS 3D (docs/design/dados-3d/PLANO.md; plano de encaixe tmp/dado-de-teste/plano.md, E10).
// Este arquivo é a casa da jornada inteira; a E6 trouxe o passo (3), o rolador livre da sala. A E10 acrescenta aqui
// os passos (1) Marca na Arena, (2) a reação continua o hexágono e (4) a troca do estilo do dado.
//
// (3) O mestre abre a mesa, a jogadora Ana entra e recebe a ficha. O mestre abre "Dados", escolhe d100 e clica Rolar:
// uma caixa com a mesa 3D sobe no pé do mapa, na tela dele E na dela, com a MESMA rolagem (mesmo id, mesmo número
// lido dos dados parados). O número é o da lista de rolagens. Depois ele rola 20d6: 12 dados na mesa e "+8" na conta.
// A caixa sai sozinha.
//
// COMO PROVA: clique e o que a tela escreve (`data-leitura` é o número que os sólidos 3D mostram parados, lido pela
// geometria, não pelo pedido). Nenhum setState, evaluate de store, dispatchEvent nem store direto. A medida (tarefa
// longa e p95 do quadro) é a de helpers/medirNaJornada.ts, só observação.
// VERMELHO: com o App.tsx e o lib/dice.ts de antes da E6 (sem d100, sem a camada); a saída está em
// tmp/dados-3d/vermelhos/E6-jornada.log.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/dados-3d-jornada.spec.ts --workers=1
// (LAB_PRINTS=<pasta> grava os prints de layout).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { TAREFA_LONGA_MS, medir } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(fecharAsJogadoras)

/** Onde a jornada guarda os prints de layout: só com LAB_PRINTS (sem ele, quem roda não suja nada). */
const PROVAS = process.env.LAB_PRINTS ?? ''
const ESPERA = 10_000
/** O arremesso cabe em ~1,1 s; a caixa fica ~2,2 s depois de assentar. */
const ESPERA_DA_MESA = 5_000
const GRADE = 50
const AVENTURA = 'TESTE-CLAUDE Dados na mesa'
const ID_CENA = 'scene_dados3d'
const CHAVE_DO_MAPA = 'map_dados3d'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const JOGADORA = 'Ana'
const FICHA = 'Lanterna'
/** O quadro de 60 Hz: o p95 do arremesso não pode passar disto. */
const QUADRO_MS = 16.7

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lanterna: Token = { id: 'tok-lanterna', characterId: null, name: FICHA, x: 400, y: 250, size: 1, image: null, color: '#d9a441' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lanterna],
    pins: [],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_dados3d', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
  }
}

/** A caixa dos dados 3D quando está à vista. */
function caixaDosDados(page: Page) {
  return page.locator('.dados3d-rolagens[data-visivel="1"]')
}

/** A mesa dentro da caixa, já parada. */
function mesaAssentada(page: Page) {
  return page.locator('.dados3d-rolagens .dados3d-mesa[data-assentado="1"]')
}

async function escolherERolar(mestre: Page, quantidade: string, dado: string): Promise<void> {
  const painel = mestre.getByRole('region', { name: 'Dados' })
  const campo = painel.getByLabel('Quantidade')
  await campo.click()
  await campo.press('Control+A')
  await campo.pressSequentially(quantidade, { delay: 20 })
  await painel.getByRole('button', { name: dado, exact: true }).click()
  await painel.getByRole('button', { name: 'Rolar', exact: true }).click()
}

test('(3) o mestre rola 1d100 e 20d6 no painel Dados: a mesa 3D rola nas duas telas com o número da lista', async ({ browser, page: mestre, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'DADO3D', guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, baseURL ?? '', rede, { clientId: 'c1', nome: JOGADORA, viewport: { width: 1280, height: 800 }, espera: ESPERA })
  await mestreAtribui(mestre, JOGADORA, FICHA)
  await esconderColunaDireita(mestre)
  await expect(ana.locator('canvas').first(), 'a jogadora deveria ver o mapa').toBeVisible({ timeout: ESPERA })

  // Antes de rolar, nenhuma caixa: as rolagens que já existiam ao montar não rolam.
  await expect(caixaDosDados(mestre)).toHaveCount(0)
  await mestre.getByRole('button', { name: 'Dados', exact: true }).click()
  await expect(mestre.getByRole('region', { name: 'Dados' }).getByRole('button', { name: 'd100', exact: true }), 'o painel Dados deveria ter o d100').toBeVisible()

  const medida = await medir(mestre, 'E6 1d100 no mestre', async () => {
    await escolherERolar(mestre, '1', 'd100')
    await expect(caixaDosDados(mestre), 'a rolagem deveria subir numa caixa com a mesa 3D').toBeVisible({ timeout: ESPERA })
    await expect(mesaAssentada(mestre)).toHaveCount(1, { timeout: ESPERA_DA_MESA })
  })
  expect(medida.longtaskMaxMs, 'nenhuma tarefa longa durante o arremesso').toBeLessThan(TAREFA_LONGA_MS)
  expect(medida.frameP95Ms ?? 0, 'p95 do quadro do arremesso').toBeLessThanOrEqual(QUADRO_MS)

  const naLista = mestre.locator('.lb-dice-dock__feed .lb-dice-feed__item').last()
  await expect(naLista).toContainText('1d100')
  const total = (await naLista.locator('.lb-dice-feed__total').innerText()).trim()
  await expect(mesaAssentada(mestre), 'os dados 3D parados mostram o número da lista').toHaveAttribute('data-leitura', total)
  await expect(caixaDosDados(mestre).locator('.dados3d-rolagens__total')).toHaveText(total)
  await expect(caixaDosDados(mestre)).toContainText('1d100')
  const rolagem = await mestre.locator('.dados3d-rolagens').getAttribute('data-rolagem')
  expect(rolagem, 'a caixa diz qual rolagem mostra').not.toBeNull()
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E6-01-mestre-1d100-1280.png` })

  // A jogadora vê a MESMA rolagem (mesmo id, mesma semente) e os mesmos números parados.
  await expect(caixaDosDados(ana), 'a jogadora deveria ver a mesa 3D da rolagem do mestre').toBeVisible({ timeout: ESPERA })
  await expect(ana.locator('.dados3d-rolagens')).toHaveAttribute('data-rolagem', rolagem ?? '')
  await expect(mesaAssentada(ana)).toHaveAttribute('data-leitura', total, { timeout: ESPERA_DA_MESA })
  if (PROVAS !== '') await ana.screenshot({ path: `${PROVAS}/E6-02-jogadora-1d100-1280.png` })

  // 20d6 com a caixa ainda à vista: o painel continua clicável, 12 dados vão à mesa e 8 ficam no "+8".
  await escolherERolar(mestre, '20', 'd6')
  await expect(mestre.locator('.dados3d-rolagens')).not.toHaveAttribute('data-rolagem', rolagem ?? '', { timeout: ESPERA })
  await expect(mesaAssentada(mestre)).toHaveAttribute('data-ocultos', '8', { timeout: ESPERA_DA_MESA })
  await expect(caixaDosDados(mestre).locator('.dados3d-rolagens__valor--mais')).toContainText('+8')
  const doze = (await mesaAssentada(mestre).getAttribute('data-leitura'))?.split(' ') ?? []
  expect(doze, '12 dados na mesa').toHaveLength(12)
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E6-03-mestre-20d6-1280.png` })

  // A caixa sai sozinha depois de assentar.
  await expect(caixaDosDados(mestre), 'a caixa deveria sair sozinha').toHaveCount(0, { timeout: ESPERA })
})
