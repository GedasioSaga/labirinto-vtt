// JORNADA SÓ POR CLIQUES ("Achar os números em situações extremas", pedido do dono de 04/12 ~23h, PEDIDOS.md): o caso do
// print dele, com as fichas copiadas só nos números (lib/treino/achar.casoDoDono.testkit.ts). Em Livros › One Piece ›
// Comparar e balancear › Testar a luta, o Pintor e o Pistoleiro contra a Armadura (HP 1.500, Escudo 200, golpe 120). Meta:
// 15 turnos e os aliados vencendo 50%, mexendo em HP, Escudo, Dano, Atributos e Técnicas. Antes do conserto a tela dizia
// "Não achei números melhores que os de hoje"; agora ela acha ("Achei: Armadura com ..."), mostra os botões que a procura
// mexeu (abaixo de ×1) e confere perto da meta. Nenhum setState, evaluate de store nem store direto: o disco é de mentira
// (helpers/mestreDeMentira.ts) só com as três fichas do caso, o resto é clique e texto.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   npx vite --config ../tmp/rel-sobras/vite-sem-hmr.config.ts --port 1486 --strictPort
// e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1486 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/achar-os-numeros-extremos.spec.ts --workers=1 --trace=off
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { bastiao, brakka, cleriga, kaelFera, mira, presa, rosa } from '../src/lib/laboratorio/personas.testkit'
import type { Personagem } from '../src/lib/personagem'
import { ARMADURA, PINTOR, PISTOLEIRO } from '../src/lib/treino/achar.casoDoDono.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 900 } })

const PROVAS = '../docs/design/balanceador-completo/provas'
const AVENTURA = 'Achar os numeros'
const PASTA = 'C:/appdata/maps/map_achar'
const ID_CENA = 'scene_achar'
const PASTA_DE_MAPAS = 'pasta_achar'
/** O "Achar os números" cabe em ~60 s na máquina parada; a jornada dá folga para a máquina disputada. */
const TEMPO_DA_PROCURA_MS = 300_000

/** O disco de mentira: uma aventura e uma pasta One Piece só com as fichas dadas (de começo, as três do caso do dono). */
function disco(personagens: readonly Personagem[] = [PINTOR, PISTOLEIRO, ARMADURA]): Record<string, string> {
  const aventura = { version: 1, id: 'adv_achar', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_achar', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_achar', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page, personagens?: readonly Personagem[]): Promise<void> {
  await abrirAventuraDeMentira(page, disco(personagens), AVENTURA, 'ACHAR')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('o caso do dono: 15 turnos e 50% com tudo ligado acha números e mostra o que mexeu', async ({ page }) => {
  test.setTimeout(TEMPO_DA_PROCURA_MS + 180_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirOBalanceador(page)

  // O Pintor e o Pistoleiro nos Aliados (o clique põe no lado marcado, os Aliados de começo); a Armadura nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Pintor$/ }).click()
  await acervo.getByRole('button', { name: /Pistoleiro$/ }).click()
  const inimigos = page.getByRole('region', { name: /^Inimigos/ })
  await inimigos.getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Armadura$/ }).click()
  await expect(inimigos).toContainText('golpe 120')

  // A meta do print: 15 turnos e 50%, mexendo nos cinco botões (o HP vem ligado; os outros, um clique cada).
  const meta = page.getByRole('form', { name: 'Meta da luta' })
  await meta.getByRole('checkbox', { name: 'Usar a meta de duração' }).check()
  await meta.getByLabel('Quero que a luta dure').fill('15')
  await meta.getByRole('checkbox', { name: 'Usar a meta de vitória' }).check()
  await meta.getByLabel('e que os aliados vençam').fill('50')
  const botoes = meta.getByRole('group', { name: 'mexendo em' })
  for (const nome of ['HP', 'Escudo', 'Dano', 'Atributos', 'Técnicas']) {
    const botao = botoes.getByRole('button', { name: nome, exact: true })
    if ((await botao.getAttribute('aria-pressed')) !== 'true') await botao.click()
    await expect(botao).toHaveAttribute('aria-pressed', 'true')
  }
  await page.getByRole('button', { name: 'Achar os números' }).click()

  // A proposta acha números (não "Não achei números melhores que os de hoje") e enfraquece a Armadura.
  const proposta = page.getByRole('region', { name: /^(Achei: Armadura com |Não achei números)/ })
  await expect(proposta).toBeVisible({ timeout: TEMPO_DA_PROCURA_MS })
  await expect(proposta.getByRole('heading', { level: 3 })).toHaveText(/^Achei: Armadura com /)
  const mexidos = proposta.getByRole('list', { name: 'Botões que a procura mexeu' })
  await expect(mexidos).toBeVisible()
  await expect(mexidos).toContainText(/×0,\d/)
  // A conferência: a mediana a até 1,5 turno de 15 e a vitória a até 10 pontos de 50%, lidas no texto da tela.
  const conferencia = (await proposta.getByText(/^Em \d+ lutas novas com estes números/).textContent()) ?? ''
  const turnos = Number((/dura ([\d,]+) turnos/.exec(conferencia)?.[1] ?? 'NaN').replace(',', '.'))
  const vitoria = Number(/vencem (\d+)%/.exec(conferencia)?.[1] ?? 'NaN')
  expect(Math.abs(turnos - 15), conferencia).toBeLessThanOrEqual(1.5)
  expect(Math.abs(vitoria - 50), conferencia).toBeLessThanOrEqual(10)
  await proposta.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/achar-os-numeros-01-caso-do-dono.png` })
  await proposta.locator('figure.bl-como').scrollIntoViewIfNeeded()
  await proposta.locator('figure.bl-como').screenshot({ path: `${PROVAS}/achar-os-numeros-02-como-achei.png` })
})

/** A meta do dono para o "Achar" na tela: o 3×3 abaixo de 1 minuto (bloco 18, etapa achar-3x3-abaixo-de-60s). */
const TEMPO_DO_3X3_MS = 60_000

// O (i) da bateria (achar.extremos.test.ts) na tela: o Brakka, a Rosa e o Bastião contra a Clériga (cura), a Mira (com a
// loba Presa de companion) e o Kael Fera (o Urso de Escudo 150), 15 turnos e 50% com tudo ligado. O
// tempo é o que a tela mostra embaixo do título (o "· 37,3 s" das tentativas, medido da procura no worker). Antes desta
// etapa (4 workers) levava 40 a 45 s na máquina sem outra carga e 58,4 s com uma bateria rodando ao lado.
test('o 3×3 com cura, Escudo e companion acha os números em menos de 1 minuto', async ({ page }) => {
  test.setTimeout(TEMPO_DA_PROCURA_MS + 180_000)
  page.setDefaultTimeout(30_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirOBalanceador(page, [brakka.ficha, rosa.ficha, bastiao.ficha, cleriga.ficha, mira.ficha, kaelFera.ficha, presa.ficha])

  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  for (const nome of [/Brakka$/, /Rosa$/, /Bastião$/]) await acervo.getByRole('button', { name: nome }).click()
  const inimigos = page.getByRole('region', { name: /^Inimigos/ })
  await inimigos.getByRole('button', { name: 'Clicar põe aqui' }).click()
  for (const nome of [/Clériga$/, /Mira$/, /Kael Fera$/]) await acervo.getByRole('button', { name: nome }).click()
  await expect(inimigos).toContainText('Kael Fera')

  const meta = page.getByRole('form', { name: 'Meta da luta' })
  await meta.getByRole('checkbox', { name: 'Usar a meta de duração' }).check()
  await meta.getByLabel('Quero que a luta dure').fill('15')
  await meta.getByRole('checkbox', { name: 'Usar a meta de vitória' }).check()
  await meta.getByLabel('e que os aliados vençam').fill('50')
  const botoes = meta.getByRole('group', { name: 'mexendo em' })
  for (const nome of ['HP', 'Escudo', 'Dano', 'Atributos', 'Técnicas']) {
    const botao = botoes.getByRole('button', { name: nome, exact: true })
    if ((await botao.getAttribute('aria-pressed')) !== 'true') await botao.click()
    await expect(botao).toHaveAttribute('aria-pressed', 'true')
  }
  const inicio = Date.now()
  await page.getByRole('button', { name: 'Achar os números' }).click()
  const proposta = page.getByRole('region', { name: /^(Achei: |Não achei números)/ })
  await expect(proposta).toBeVisible({ timeout: TEMPO_DA_PROCURA_MS })
  const ms = Date.now() - inicio
  const linhaDoTempo = (await proposta.getByText(/^\d+ tentativas \(/).textContent()) ?? ''
  const segundosNaTela = Number((/· ([\d,]+) s$/.exec(linhaDoTempo)?.[1] ?? 'NaN').replace(',', '.'))
  const conferencia = (await proposta.getByText(/^Em \d+ lutas novas com estes números/).textContent()) ?? ''
  const tentativas = await proposta.locator('figure.bl-como').textContent()
  test.info().annotations.push({ type: 'tempo do 3×3', description: `${segundosNaTela} s na tela (${(ms / 1000).toFixed(1)} s do clique) | ${conferencia}` })
  console.log(`[3x3] ${segundosNaTela} s na tela, ${(ms / 1000).toFixed(1)} s do clique | ${linhaDoTempo} | ${conferencia} | ${tentativas ?? ''}`)
  await expect(proposta.getByRole('heading', { level: 3 })).toHaveText(/^Achei: /)
  await proposta.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/achar-os-numeros-03-tres-contra-tres.png` })
  expect(segundosNaTela * 1000, `o 3×3 levou ${segundosNaTela} s na tela: ${linhaDoTempo}`).toBeLessThan(TEMPO_DO_3X3_MS)
  // Bloco 19 (achar-3x3-semente-2026): com a semente da tela, a conferência dentro da régua do pedido e sem o "Não
  // cheguei". Antes a tela dizia 14,1 turnos e 64%, "Confiança baixa" e "Não cheguei a 50% de vitória: o mais perto foi 67%".
  const turnos = Number((/dura ([\d,]+) turnos/.exec(conferencia)?.[1] ?? 'NaN').replace(',', '.'))
  const vitoria = Number(/vencem (\d+)%/.exec(conferencia)?.[1] ?? 'NaN')
  expect(Math.abs(turnos - 15), conferencia).toBeLessThanOrEqual(1.5)
  expect(Math.abs(vitoria - 50), conferencia).toBeLessThanOrEqual(10)
  await expect(proposta.getByText(/Não cheguei a/)).toHaveCount(0)
})
