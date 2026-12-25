// JORNADA SÓ POR CLIQUES (P4, pedido do dono de 30/11 ~10h15, PEDIDOS.md): o botão "Técnicas" do "Achar os números".
// Em Livros › One Piece › Comparar e balancear › Testar a luta, o Zé e a Lia contra o Brutamontes, que bate 800 fixo com
// o Golpe Esmagador (lib/treino/balanceadorTecnicas.testkit.ts). Meta: os aliados vencem 60%, mexendo só em "Técnicas".
// A proposta mostra o Golpe Esmagador Hoje → Proposta e diz que ele pesa mais; o Aplicar cria a cópia com o golpe novo
// e a ficha original segue com 800. Nenhum setState, evaluate de store nem store direto: o disco é de mentira
// (helpers/mestreDeMentira.ts) só com as três fichas de teste, o resto é clique e texto.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1467 npx vite --config vite.recreate.config.ts --port 1467 --strictPort
// e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/p4-tecnicas-no-balanceador.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { brutamontesDe800 } from '../src/lib/treino/balanceadorTecnicas.testkit'
import { LIA, ze } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Balanceador das Tecnicas'
const PASTA = 'C:/appdata/maps/map_p4'
const ID_CENA = 'scene_p4'
const PASTA_DE_MAPAS = 'pasta_p4'

/** O disco de mentira: uma aventura e uma pasta One Piece só com o Zé, a Lia e o Brutamontes. */
function disco(): Record<string, string> {
  const personagens = [ze(60), LIA, brutamontesDe800()]
  const aventura = { version: 1, id: 'adv_p4', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_p4', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_p4', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'P4TEC')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('o botão Técnicas acha o dano do Golpe Esmagador: Hoje → Proposta, a técnica que pesa mais e o Aplicar cria a cópia', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirOBalanceador(page)

  // O Zé e a Lia nos Aliados (o clique põe no lado marcado, os Aliados de começo); o Brutamontes nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Zé$/ }).click()
  await acervo.getByRole('button', { name: /Lia$/ }).click()
  const inimigos = page.getByRole('region', { name: /^Inimigos/ })
  await inimigos.getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Brutamontes$/ }).click()
  await expect(inimigos).toContainText('golpe 800')

  // A meta: só a vitória dos aliados em 60%, mexendo só nas técnicas (o HP vem ligado: um clique desliga).
  const meta = page.getByRole('form', { name: 'Meta da luta' })
  await meta.getByRole('checkbox', { name: 'Usar a meta de duração' }).uncheck()
  await meta.getByRole('checkbox', { name: 'Usar a meta de vitória' }).check()
  await meta.getByLabel('e que os aliados vençam').fill('60')
  const botoes = meta.getByRole('group', { name: 'mexendo em' })
  await botoes.getByRole('button', { name: 'HP', exact: true }).click()
  await botoes.getByRole('button', { name: 'Técnicas', exact: true }).click()
  await expect(botoes.getByRole('button', { name: 'Técnicas', exact: true })).toHaveAttribute('aria-pressed', 'true')
  // B7d (a), 01/12: o mapa virou padrão. Esta conta é sem posição (com o mapa o Zé e a Lia atiram de longe e vencem
  // ~98% já de partida), então a jornada desliga o "Mapa" no "O que considerar", por clique, antes de achar.
  const considerar = page.locator('details.bl-considerar')
  await considerar.locator('summary').click()
  await considerar.getByRole('checkbox', { name: /Mapa/ }).click()
  await expect(considerar.getByRole('checkbox', { name: /Mapa/ })).not.toBeChecked()
  await page.getByRole('button', { name: 'Achar os números' }).click()

  // A proposta: o Golpe Esmagador Hoje 800 → a Proposta menor, e ele é a técnica que pesa mais.
  const proposta = page.getByRole('region', { name: /^Achei: Brutamontes com dano das técnicas ×/ })
  await expect(proposta).toBeVisible({ timeout: 240_000 })
  const linha = proposta.getByRole('table', { name: 'Técnicas' }).getByRole('row', { name: /Golpe Esmagador/ })
  await expect(linha.getByRole('cell').first()).toHaveText('800')
  const novo = ((await linha.getByRole('cell').nth(1).textContent()) ?? '').trim()
  expect(Number(novo.replace(/\./g, ''))).toBeLessThan(400)
  await expect(linha).toContainText('pesa mais')
  await expect(proposta).toContainText(/Pesa mais no resultado: Golpe Esmagador, usada [\d,]+ vez(es)? por luta/)
  await proposta.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/P4-tecnicas-01-proposta.png` })

  // O Aplicar: a cópia nova entra nos Inimigos com o golpe da proposta; a original, posta de novo, segue com 800.
  await proposta.getByRole('button', { name: /^Aplicar ao Brutamontes/ }).click()
  await expect(inimigos.getByRole('group', { name: /Cópias de Brutamontes \(60% de vitória\)/ })).toBeVisible()
  await expect(inimigos).toContainText(`golpe ${novo}`)
  await acervo.getByRole('button', { name: /Brutamontes$/ }).click()
  await expect(inimigos.getByRole('group', { name: 'Cópias de Brutamontes', exact: true })).toBeVisible()
  await expect(inimigos).toContainText('golpe 800')
  await inimigos.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/P4-tecnicas-02-copia-e-original.png` })
})
