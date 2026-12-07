// JORNADA SÓ POR CLIQUES DOS DADOS 3D (docs/design/dados-3d/PLANO.md; plano de encaixe tmp/dado-de-teste/plano.md, E10).
// Este arquivo é a casa da jornada inteira; a E6 trouxe o passo (3), o rolador livre da sala. A E7 trouxe o passo (4), a
// troca do estilo do dado. A E9 trouxe o passo (5), o desempate de iniciativa na mesa 3D do mestre. A E10 trouxe a
// jornada de ponta a ponta (1)(2), que absorveu a spec da E4 (dados-3d-teste-na-arena.spec.ts, apagada): os 7 dados
// na sala, o teste da Marca na Arena e a reação, que continua o hexágono de hoje.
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
import { MARINHEIRO, VINCENT } from '../src/lib/treino/fichasDeTreino.testkit'
import { fixarOD20, vezDe } from './helpers/arenaDosDados'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'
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
const VINCENT_G = 'Vincent G.'
/** O d20 do teste da Marca do Vincent G.: 15 + 0 contra a CD 15 da passiva = Marcado. */
const D20_DA_MARCA = 15
/** A imprecisão do relógio entre dois quadros numa tela de 60 Hz (o p95 do quadro sem nada animando, medido na E9). */
const JITTER_DO_VSYNC_MS = 0.5
/** Os 7 dados do pedido de 07/12, na ordem do painel Dados. */
const OS_SETE_DADOS: readonly string[] = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']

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

/** A caixa do rolador livre (E6). A do desempate (E9) também é `.dados3d-rolagens` e fica no DOM do mestre, escondida. */
const ROLADOR = '.dados3d-rolagens:not(.dados3d-rolagens--desempate)'

/** A caixa dos dados 3D quando está à vista. */
function caixaDosDados(page: Page) {
  return page.locator(`${ROLADOR}[data-visivel="1"]`)
}

/** A mesa dentro da caixa, já parada. */
function mesaAssentada(page: Page) {
  return page.locator(`${ROLADOR} .dados3d-mesa[data-assentado="1"]`)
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

/** Rola no painel e devolve o total que a lista escreveu para ESTA rolagem (espera a caixa passar à rolagem nova). */
async function rolarEEsperarALista(mestre: Page, quantidade: string, dado: string): Promise<string> {
  // A caixa do desempate (E9) é outra e fica no DOM escondida depois de usada.
  const caixa = mestre.locator(ROLADOR)
  const rolagemNaCaixa = async (): Promise<string | null> => ((await caixa.count()) > 0 ? caixa.getAttribute('data-rolagem') : null)
  const anterior = await rolagemNaCaixa()
  await escolherERolar(mestre, quantidade, dado)
  await expect.poll(rolagemNaCaixa, { message: `a caixa deveria passar à rolagem de ${quantidade}${dado}`, timeout: ESPERA }).not.toBe(anterior)
  // A lista mostra só as últimas rolagens (DICE_FEED_VISIBLE): a nova é a última.
  const ultima = mestre.locator('.lb-dice-dock__feed .lb-dice-feed__item').last()
  await expect(ultima, `a rolagem de ${quantidade}${dado} deveria entrar na lista`).toContainText(`${quantidade}${dado}`)
  return (await ultima.locator('.lb-dice-feed__total').innerText()).trim()
}

/** O Vincent G. ataca o Marinheiro com a Rosa Fúnebre (a vez já é dele) até a caixa da reação abrir. */
async function vincentAtacaOMarinheiro(page: Page): Promise<void> {
  await page.getByRole('list', { name: `Ações de ${VINCENT_G}` }).getByRole('button', { name: /^Atacar/ }).click()
  const arma = page.getByRole('button', { name: /^Rosa Fúnebre/ }).first()
  if (await arma.isVisible()) await arma.click()
  const alvo = page.getByRole('checkbox', { name: /Marinheiro/ })
  if (!(await alvo.isChecked())) await alvo.check()
  await page.getByRole('button', { name: /Enter/ }).click()
}

// (1)(2) E10, DE PONTA A PONTA, o pedido de 07/12 ("manter o da reação, qualquer outro dado vai ser esses: D4, D6, D8,
// D10, D12, D20, D100"):
// - na sala, o mestre rola 1 de cada um dos 7 dados no painel Dados: os sólidos parados mostram o número da lista
//   (`data-leitura`, lido pela geometria). O d100 aparece em DOIS d10, a dezena e a unidade ("30 + 7"), e a soma é o
//   total. Depois rola 8d6 com a medida (nenhuma tarefa longa, p95 do quadro de 60 Hz);
// - na Arena (o d20 fixo em 15), o teste da Marca do Vincent G. (15 + 0 contra CD 15) rola na mesa 3D e diz "Marcado".
//   "Esquivou", a palavra da reação que o teste mostrava (o bug de 07/12), não aparece;
// - o Vincent G. ataca de novo e o Marinheiro reage rolando 1d20 (15 + 0): a reação continua o hexágono de hoje
//   (`.bt-dado`, "15", "Esquivou") e nunca vai à mesa 3D.
// VERMELHO: com o app de antes da fila dos dados (f538ed175, cópia por git archive em tmp/dados-3d/antes-da-fila); a
// saída está em tmp/dados-3d/vermelhos/E10-jornada.log.
test('(1)(2) de ponta a ponta: os 7 dados na sala, o d100 em dois d10, a Marca diz "Marcado" e a reação continua o hexágono', async ({ browser, page: mestre, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'DADO3G', guardaAsGravacoes: false })
  await esconderColunaDireita(mestre)
  await mestre.getByRole('button', { name: 'Dados', exact: true }).click()

  // Os 7 dados, um de cada: a face parada é o número da lista.
  let totalDoD100 = ''
  for (const dado of OS_SETE_DADOS) {
    const total = await rolarEEsperarALista(mestre, '1', dado)
    await expect(mesaAssentada(mestre), `o ${dado} parado mostra o número da lista`).toHaveAttribute('data-leitura', total, { timeout: ESPERA_DA_MESA })
    totalDoD100 = total
  }
  // O último foi o d100: dois d10 na mesa, a dezena e a unidade, que somam o total (00 + 0 é o 100).
  const detalhe = caixaDosDados(mestre).locator('.dados3d-rolagens__valor small').first()
  await expect(detalhe, 'o d100 aparece como dezena + unidade').toHaveText(/^\d0 \+ \d$/)
  const [dezena, unidade] = (await detalhe.innerText()).split('+').map((parte) => Number(parte.trim()))
  expect(dezena + unidade === 0 ? 100 : dezena + unidade, 'os dois d10 somam o total da lista').toBe(Number(totalDoD100))
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E10-01-mestre-d100-dois-d10-1280.png` })

  // 8d6 medido: nenhuma tarefa longa e o p95 no quadro de 60 Hz.
  const medida = await medir(mestre, 'E10 8d6 no mestre', async () => {
    const total = await rolarEEsperarALista(mestre, '8', 'd6')
    await expect(mesaAssentada(mestre)).toHaveAttribute('data-leitura', /^(\d )+\d$/, { timeout: ESPERA_DA_MESA })
    const faces = ((await mesaAssentada(mestre).getAttribute('data-leitura')) ?? '').split(' ').map(Number)
    expect(faces, '8 dados na mesa').toHaveLength(8)
    expect(faces.reduce((soma, face) => soma + face, 0), 'os 8d6 parados somam o total da lista').toBe(Number(total))
  })
  expect(medida.longtaskMaxMs, 'nenhuma tarefa longa no 8d6').toBeLessThan(TAREFA_LONGA_MS)
  expect(medida.frameP95Ms ?? 0, 'p95 do quadro do 8d6').toBeLessThanOrEqual(QUADRO_MS + JITTER_DO_VSYNC_MS)

  // A Arena, numa janela própria com o d20 fixo (o da sala não é fixado).
  const contexto = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } })
  try {
    const page = await contexto.newPage()
    page.setDefaultTimeout(15_000)
    page.setDefaultNavigationTimeout(180_000)
    await fixarOD20(page, D20_DA_MARCA)
    await abrirArenaDoLaboratorio(page, 'DADO3G', [VINCENT, MARINHEIRO])
    await page.getByRole('button', { name: `Pôr ${VINCENT_G} no Lado A` }).click()
    await page.getByRole('button', { name: 'Pôr Marinheiro no Lado B' }).click()
    await page.getByRole('button', { name: 'Começar o teste' }).click()
    await expect(palcoDaArena(page)).toBeVisible()
    // O Marinheiro nasce na borda da direita (casa 10,3): o mestre o arrasta para perto do Vincent (1,3).
    await arrastarFicha(page, { col: 10, row: 3 }, { col: 3, row: 3 })
    await vezDe(page, VINCENT_G)

    // (1) A Marca: o Marinheiro não reage, o lembrete da passiva pede o teste e o mestre zera o modificador.
    await vincentAtacaOMarinheiro(page)
    await page.getByRole('button', { name: /^Não reagir/ }).first().click()
    const lembrete = page.locator('.bt-lembrete--marca').filter({ hasText: 'Marcar Marinheiro?' })
    await expect(lembrete).toBeVisible()
    await lembrete.getByRole('textbox').fill('0')
    const caixa = page.locator('.dados3d-teste')
    const daMarca = await medir(page, 'E10 teste da Marca', async () => {
      await lembrete.getByRole('button', { name: /^Teste de Percepção/ }).click()
      // O que pousar primeiro: a mesa 3D do teste ou o selo do d20 da reação (o que o bug mostrava).
      await expect(page.locator('.dados3d-teste .dados3d-mesa[data-assentado="1"], .bt-ef-selo .bt-dado[data-s]').first()).toBeVisible({ timeout: ESPERA_DA_MESA })
      // O bug de 07/12: o teste chegava como reação e pousava no hexágono do d20 com a palavra da reação.
      expect(await page.locator('.bt-ef-selo .bt-dado').count(), 'o teste da Marca não pousa no hexágono da reação').toBe(0)
      expect(await page.getByText('Esquivou').count(), 'o teste da Marca nunca diz "Esquivou" (o bug de 07/12)').toBe(0)
      await expect(caixa.locator('.dados3d-mesa'), 'o teste rola na mesa 3D').toHaveAttribute('data-assentado', '1')
      // Ainda no gesto: a caixa sai a partir de ~1,8 s, e o `medir` espera 500 ms no fim.
      await expect(caixa.locator('.dados3d-mesa')).toHaveAttribute('data-leitura', String(D20_DA_MARCA))
      await expect(caixa.locator('.dados3d-teste__titulo')).toHaveText(`${VINCENT_G}, Percepção`)
      await expect(caixa.locator('.dados3d-teste__conta')).toHaveText('15 · CD 15')
      await expect(caixa.locator('.dados3d-teste__palavra')).toHaveText('Marcado')
      if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/E10-02-arena-marca-marcado-1280.png` })
    })
    expect(daMarca.longtaskMaxMs, 'nenhuma tarefa longa no teste da Marca').toBeLessThan(TAREFA_LONGA_MS)
    await expect(caixa, 'a caixa do teste sai sozinha').toHaveCount(0, { timeout: ESPERA_DA_MESA })

    // (2) A reação: a vez volta ao Vincent, ele ataca de novo e o Marinheiro rola 1d20 com o modificador zerado.
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await vezDe(page, VINCENT_G)
    await vincentAtacaOMarinheiro(page)
    const reacao = page.getByRole('dialog', { name: 'Reação' })
    await reacao.getByLabel('Modificador').fill('0')
    await reacao.getByRole('button', { name: /^Rolar \dd20$/ }).click()
    const selo = page.locator('.bt-ef-selo')
    await expect(selo.locator('.bt-dado'), 'a reação continua o hexágono de hoje, com o d20').toHaveText(String(D20_DA_MARCA), { timeout: ESPERA_DA_MESA })
    await expect(selo.locator('.bt-dado-rotulo'), 'a palavra da reação').toHaveText('Esquivou')
    if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/E10-03-arena-reacao-hexagono-1280.png` })
    expect(await page.locator('.dados3d-teste, .dados3d-mesa').count(), 'a reação nunca vai à mesa 3D').toBe(0)
  } finally {
    await contexto.close()
  }
})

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
  expect(medida.frameP95Ms ?? 0, 'p95 do quadro do arremesso').toBeLessThanOrEqual(QUADRO_MS + JITTER_DO_VSYNC_MS)

  const naLista = mestre.locator('.lb-dice-dock__feed .lb-dice-feed__item').last()
  await expect(naLista).toContainText('1d100')
  const total = (await naLista.locator('.lb-dice-feed__total').innerText()).trim()
  await expect(mesaAssentada(mestre), 'os dados 3D parados mostram o número da lista').toHaveAttribute('data-leitura', total)
  await expect(caixaDosDados(mestre).locator('.dados3d-rolagens__total')).toHaveText(total)
  await expect(caixaDosDados(mestre)).toContainText('1d100')
  const rolagem = await mestre.locator(ROLADOR).getAttribute('data-rolagem')
  expect(rolagem, 'a caixa diz qual rolagem mostra').not.toBeNull()
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E6-01-mestre-1d100-1280.png` })

  // A jogadora vê a MESMA rolagem (mesmo id, mesma semente) e os mesmos números parados.
  await expect(caixaDosDados(ana), 'a jogadora deveria ver a mesa 3D da rolagem do mestre').toBeVisible({ timeout: ESPERA })
  await expect(ana.locator(ROLADOR)).toHaveAttribute('data-rolagem', rolagem ?? '')
  await expect(mesaAssentada(ana)).toHaveAttribute('data-leitura', total, { timeout: ESPERA_DA_MESA })
  if (PROVAS !== '') await ana.screenshot({ path: `${PROVAS}/E6-02-jogadora-1d100-1280.png` })

  // 20d6 com a caixa ainda à vista: o painel continua clicável, 12 dados vão à mesa e 8 ficam no "+8".
  await escolherERolar(mestre, '20', 'd6')
  await expect(mestre.locator(ROLADOR)).not.toHaveAttribute('data-rolagem', rolagem ?? '', { timeout: ESPERA })
  await expect(mesaAssentada(mestre)).toHaveAttribute('data-ocultos', '8', { timeout: ESPERA_DA_MESA })
  await expect(caixaDosDados(mestre).locator('.dados3d-rolagens__valor--mais')).toContainText('+8')
  const doze = (await mesaAssentada(mestre).getAttribute('data-leitura'))?.split(' ') ?? []
  expect(doze, '12 dados na mesa').toHaveLength(12)
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E6-03-mestre-20d6-1280.png` })

  // A caixa sai sozinha depois de assentar.
  await expect(caixaDosDados(mestre), 'a caixa deveria sair sozinha').toHaveCount(0, { timeout: ESPERA })
})

// (4) E7: a chave do estilo. O mestre abre "Dados" e clica "Dado: Papel": vira "Dado: Latão", e a rolagem seguinte
// sai no estilo B na tela DELE. A jogadora continua no Papel (A): o estilo é preferência do aparelho, nunca vai pela
// rede. Mais um clique: "Dado: Cor", e o 1d20 sai no C. O terceiro clique volta ao Papel.
// VERMELHO: com o DiceControls.tsx de antes da E7 (sem o botão); a saída está em tmp/dados-3d/vermelhos/E7-jornada.log.
test('(4) o mestre troca o estilo no painel Dados: Papel, Latão, Cor; a jogadora segue no Papel', async ({ browser, page: mestre, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'DADO3E', guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, baseURL ?? '', rede, { clientId: 'c1', nome: JOGADORA, viewport: { width: 1280, height: 800 }, espera: ESPERA })
  await mestreAtribui(mestre, JOGADORA, FICHA)
  await esconderColunaDireita(mestre)
  await expect(ana.locator('canvas').first(), 'a jogadora deveria ver o mapa').toBeVisible({ timeout: ESPERA })

  await mestre.getByRole('button', { name: 'Dados', exact: true }).click()
  const painel = mestre.getByRole('region', { name: 'Dados' })
  await painel.getByRole('button', { name: 'Dado: Papel', exact: true }).click()
  await expect(painel.getByRole('button', { name: 'Dado: Latão', exact: true }), 'o clique passa do Papel ao Latão').toBeVisible()
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E7-01-painel-dado-latao-1280.png` })

  const medida = await medir(mestre, 'E7 2d6 no Latão', async () => {
    await escolherERolar(mestre, '2', 'd6')
    await expect(caixaDosDados(mestre), 'a rolagem deveria subir na caixa').toBeVisible({ timeout: ESPERA })
    await expect(mesaAssentada(mestre)).toHaveCount(1, { timeout: ESPERA_DA_MESA })
  })
  expect(medida.longtaskMaxMs, 'nenhuma tarefa longa no arremesso do Latão').toBeLessThan(TAREFA_LONGA_MS)
  expect(medida.frameP95Ms ?? 0, 'p95 do quadro do arremesso do Latão').toBeLessThanOrEqual(QUADRO_MS + JITTER_DO_VSYNC_MS)
  await expect(mestre.locator(ROLADOR), 'a caixa do mestre no Latão').toHaveAttribute('data-estilo', 'B')
  await expect(mesaAssentada(mestre), 'a mesa do mestre desenha no Latão').toHaveAttribute('data-estilo', 'B')
  const total = (await mestre.locator('.lb-dice-dock__feed .lb-dice-feed__item').last().locator('.lb-dice-feed__total').innerText()).trim()
  const faces = ((await mesaAssentada(mestre).getAttribute('data-leitura')) ?? '').split(' ')
  expect(faces, 'os 2 dados na mesa').toHaveLength(2)
  expect(faces.reduce((soma, face) => soma + Number(face), 0), 'os 2d6 parados somam o total da lista').toBe(Number(total))
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E7-02-mestre-2d6-latao-1280.png` })

  // A jogadora vê a mesma rolagem, no estilo dela (o padrão, Papel).
  await expect(mesaAssentada(ana), 'a jogadora vê a mesma rolagem parada').toHaveCount(1, { timeout: ESPERA_DA_MESA })
  await expect(ana.locator(ROLADOR), 'o estilo do mestre não vai pela rede').toHaveAttribute('data-estilo', 'A')
  await expect(caixaDosDados(ana).locator('.dados3d-rolagens__total')).toHaveText(total)

  // Cor: o 1d20 sai no C.
  await painel.getByRole('button', { name: 'Dado: Latão', exact: true }).click()
  await expect(painel.getByRole('button', { name: 'Dado: Cor', exact: true })).toBeVisible()
  await escolherERolar(mestre, '1', 'd20')
  await expect(mestre.locator(ROLADOR), 'a caixa do mestre na Cor').toHaveAttribute('data-estilo', 'C', { timeout: ESPERA })
  await expect(mesaAssentada(mestre), 'a mesa do mestre desenha na Cor').toHaveAttribute('data-estilo', 'C', { timeout: ESPERA_DA_MESA })
  const vinte = (await mestre.locator('.lb-dice-dock__feed .lb-dice-feed__item').last().locator('.lb-dice-feed__total').innerText()).trim()
  await expect(mesaAssentada(mestre), 'o d20 na Cor mostra o número da lista').toHaveAttribute('data-leitura', vinte)
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E7-03-mestre-1d20-cor-1280.png` })

  // O terceiro clique fecha o ciclo.
  await painel.getByRole('button', { name: 'Dado: Cor', exact: true }).click()
  await expect(painel.getByRole('button', { name: 'Dado: Papel', exact: true })).toBeVisible()
})

// (4b) E7 na batalha: o mesmo botão mora no rodapé do menu da vez (ao lado do "Som"). Na Arena, o mestre clica
// "Dado: Papel" no rodapé: vira "Dado: Latão" em TODO lugar (um controle, um estado). Depois o teste da Marca do
// Vincent G. (d20 15 contra CD 15) rola na mesa 3D da batalha já no Latão, e continua dizendo "Marcado".
// VERMELHO: com o MenuDaVez.tsx, o PainelDaBatalha.tsx e o EfeitosDaBatalha.tsx de antes da E7 (sem o botão, e o
// teste sempre no Papel); a saída está em tmp/dados-3d/vermelhos/E7-jornada-batalha.log.
test('(4b) na Arena, "Dado: Latão" no rodapé da batalha: o teste da Marca rola no Latão', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await fixarOD20(page, D20_DA_MARCA)
  await abrirArenaDoLaboratorio(page, 'DADO3E', [VINCENT, MARINHEIRO])
  await page.getByRole('button', { name: `Pôr ${VINCENT_G} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Marinheiro no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 3, row: 3 })
  await vezDe(page, VINCENT_G)

  const rodape = page.locator('.bt-vez__rodape')
  await rodape.getByRole('button', { name: 'Dado: Papel', exact: true }).click()
  await expect(rodape.getByRole('button', { name: 'Dado: Latão', exact: true }), 'o clique passa do Papel ao Latão').toBeVisible()
  await expect(page.getByRole('button', { name: 'Dado: Papel', exact: true }), 'nenhum outro botão ficou no Papel').toHaveCount(0)

  await page.getByRole('list', { name: `Ações de ${VINCENT_G}` }).getByRole('button', { name: /^Atacar/ }).click()
  const arma = page.getByRole('button', { name: /^Rosa Fúnebre/ }).first()
  if (await arma.isVisible()) await arma.click()
  const alvo = page.getByRole('checkbox', { name: /Marinheiro/ })
  if (!(await alvo.isChecked())) await alvo.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await page.getByRole('button', { name: /^Não reagir/ }).first().click()
  const lembrete = page.locator('.bt-lembrete--marca').filter({ hasText: 'Marcar Marinheiro?' })
  await expect(lembrete).toBeVisible()
  await lembrete.getByRole('textbox').fill('0')
  const caixa = page.locator('.dados3d-teste')
  const medida = await medir(page, 'E7 teste da Marca no Latão', async () => {
    await lembrete.getByRole('button', { name: /^Teste de Percepção/ }).click()
    await expect(caixa.locator('.dados3d-mesa')).toHaveAttribute('data-assentado', '1', { timeout: ESPERA_DA_MESA })
    if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/E7-04-arena-marca-latao-1280.png` })
  })
  expect(medida.longtaskMaxMs, 'nenhuma tarefa longa no teste do Latão').toBeLessThan(TAREFA_LONGA_MS)
  await expect(caixa, 'a caixa do teste no Latão').toHaveAttribute('data-estilo', 'B')
  await expect(caixa.locator('.dados3d-mesa'), 'a mesa da batalha desenha no Latão').toHaveAttribute('data-estilo', 'B')
  await expect(caixa.locator('.dados3d-mesa')).toHaveAttribute('data-leitura', String(D20_DA_MARCA))
  await expect(caixa.locator('.dados3d-teste__palavra')).toHaveText('Marcado')
})

// (5) E9, o desempate de iniciativa só na tela do mestre (plano de encaixe seção 6, D-7): no mapa, a Iris e o Orc têm a
// mesma Agilidade. O mestre abre "Iniciar batalha" e clica "Iniciar com 2": o app rola 1d20 para cada um (até sair
// diferente) e grava o número na carta da ordem ("d20 N", só o mestre vê). Agora esses d20 rolam também na mesa 3D,
// numa caixa no pé do mapa com o nome de cada um embaixo do número, e a caixa sai sozinha.
// COMO PROVA: os números que os sólidos mostram parados (`data-leitura`) são os das marcas "d20 N" das cartas, e cada
// nome está na conta. O d20 não é fixado: o desempate re-rola até sair diferente, e um d20 fixo nunca desempata.
// VERMELHO: com o App.tsx de antes da E9 (sem o DesempateDoMestre); a saída está em tmp/dados-3d/vermelhos/E9-jornada.log.
const IRIS = 'Iris'
const ORC = 'Orc'

function discoDoDesempate(): Record<string, string> {
  const atributos = { forca: 20, agilidade: 15, percepcao: 20, resistencia: 20, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }
  const personagens = [
    { id: 'p-iris', tipo: 'jogador', nome: IRIS, atributos, recursos: { hp: 300, sp: 100 }, maximos: { hp: 300, sp: 100 } },
    { id: 'p-orc', tipo: 'npc', nome: ORC, atributos, recursos: { hp: 300, sp: 100 }, maximos: { hp: 300, sp: 100 } },
  ]
  const base = mapa()
  const fichas: Token[] = [
    { id: 'tok-iris', characterId: 'p-iris', name: IRIS, x: 275, y: 225, size: 1, image: null, color: '#3cff00' },
    { id: 'tok-orc', characterId: 'p-orc', name: ORC, x: 525, y: 225, size: 1, image: null, color: '#8a6d3b' },
  ]
  const aventura = { version: 1, id: 'adv_dados3d_desempate', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap({ ...base, tokens: fichas }),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test('(5) o Iniciar com empate de Agilidade rola os d20 do desempate na mesa 3D do mestre, com o nome de cada um', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: discoDoDesempate(), aventura: AVENTURA, codigo: 'DADO3F', guardaAsGravacoes: false })
  await esconderColunaDireita(mestre)
  const caixa = mestre.locator('.dados3d-rolagens--desempate[data-visivel="1"]')
  await expect(caixa, 'antes do Iniciar, nenhuma caixa de desempate').toHaveCount(0)

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  const mesa = caixa.locator('.dados3d-mesa')
  // O clique do Iniciar monta a batalha inteira (faixa, menu, painel) numa tarefa só, com ou sem empate; a medida é a
  // do arremesso, que começa numa tarefa própria logo depois (o preço do clique sem e com empate está no PLANO, E9).
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(caixa, 'o desempate deveria rolar numa caixa com a mesa 3D').toBeVisible({ timeout: ESPERA })
  const medida = await medir(mestre, 'E9 desempate rolando', async () => {
    await expect(mesa).toHaveAttribute('data-assentado', '1', { timeout: ESPERA_DA_MESA })
  })
  expect(medida.longtaskMaxMs, 'nenhuma tarefa longa no arremesso do desempate').toBeLessThan(TAREFA_LONGA_MS)
  // Numa tela de 60 Hz o intervalo medido entre quadros é 16,8 a 16,9 ms até com NADA animando (o Iniciar sem empate,
  // medido em 07/12): a folga de meio milissegundo é a do relógio do vsync; um quadro perdido daria ~33 ms.
  expect(medida.frameP95Ms ?? 0, 'p95 do quadro do desempate').toBeLessThanOrEqual(QUADRO_MS + JITTER_DO_VSYNC_MS)

  const marcas = mestre.locator('.bt-marca--dado')
  await expect(marcas, 'as duas cartas empatadas ganham a marca "d20 N"').toHaveCount(2)
  // A marca diz "d20 13": o número é o que vem depois do "d20".
  const dasCartas = (await marcas.allInnerTexts()).map((texto) => Number(/d20\s+(\d+)/.exec(texto)?.[1] ?? Number.NaN)).sort((a, b) => a - b)
  const lidos = ((await mesa.getAttribute('data-leitura')) ?? '').split(' ').map(Number).sort((a, b) => a - b)
  expect(lidos, 'os d20 parados na mesa são os das cartas').toEqual(dasCartas)
  const conta = caixa.locator('.dados3d-rolagens__conta')
  await expect(conta).toContainText(IRIS)
  await expect(conta).toContainText(ORC)
  await expect(caixa).toContainText('Desempate')
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E9-01-mestre-desempate-1280.png` })
  await expect(caixa, 'a caixa sai sozinha').toHaveCount(0, { timeout: ESPERA })

  // E10 (sobra da E9): em batalha, a caixa do rolador livre fica no mapa livre, à esquerda do painel Dados (que encosta
  // na mesa da batalha, a coluna da direita). Antes ela ficava no meio da janela, embaixo da mesa e por cima do painel.
  // VERMELHO: com o dados3d.css de antes da E10; a saída está em tmp/dados-3d/vermelhos/E10-caixa-em-batalha.log.
  await mestre.getByRole('button', { name: 'Dados', exact: true }).click()
  const total = await rolarEEsperarALista(mestre, '1', 'd20')
  const livre = mestre.locator('.dados3d-rolagens--mestre:not(.dados3d-rolagens--desempate)[data-visivel="1"]')
  await expect(livre.locator('.dados3d-mesa[data-assentado="1"]')).toHaveAttribute('data-leitura', total, { timeout: ESPERA_DA_MESA })
  const daCaixa = await livre.boundingBox()
  const doPainel = await mestre.getByRole('region', { name: 'Dados' }).boundingBox()
  if (daCaixa === null || doPainel === null) throw new Error('a caixa e o painel Dados deveriam estar à vista')
  expect(daCaixa.x + daCaixa.width, 'a caixa do rolador termina antes do painel Dados').toBeLessThanOrEqual(doPainel.x)
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/E10-04-mestre-rolagem-em-batalha-1280.png` })
})
