// JORNADA SÓ POR CLIQUES DAS CONDIÇÕES ESCONDIDAS (pedido de 04/12/2026: "eu tinha feito uma condição chamado Agarrado, você
// excluiu? eu fiz na parte de condição feitas pelo mestre."; docs/design/condicoes-rework/PLANO.md, "Condições escondidas
// (04/12)"). A campanha (a pasta do laboratório) só tem o Encharcado no condicoes.json; o computador tem o Agarrado na lista
// dele. No editor da técnica do Brakka, o selo Agarrado diz que a condição está neste computador, com o "Trazer para esta
// campanha"; em Livros › Condições, o aviso mostra o Agarrado e o "Trazer" o põe nas Condições do Mestre, junto do
// Encharcado; de volta ao editor, o selo usa a condição trazida.
//
// COMO PROVA: só cliques e o que a tela escreve. O disco é de mentira (helpers/mestreDeMentira.ts) e o localStorage da lista
// do computador é semeado por addInitScript só no estado inicial (antes da 1ª carga), como o helper faz com o disco. Nenhum
// setState, evaluate nem store direto. UMA gravação só: o disco de mentira não tem o 'plugin:fs|rename' da gravação segura,
// então a 2ª gravação partiria do arquivo de antes (no app de verdade, não; o "sem perder as que já estavam" é o teste da
// store, stores/condicoesPropriasStore.test.ts).
//
// VERMELHO: sem o aviso (o `useCondicaoSoNoComputador` no PecasDoSelo e o `CondicoesSoNoComputador` na PaginaCondicoes), o
// editor diz "Nome fora do catálogo" no lugar de "A condição «Agarrado» está neste computador, não nesta campanha.".
//
// COMO RODAR: LAB_PORTA=1492 LAB_NAVEGADOR=msedge npx playwright test e2e/condicoes-escondidas-no-computador.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Page } from '@playwright/test'
import { serializarCondicoes } from '../src/lib/condicoesNoDisco'
import { brakka, comAs, FICHAS_DO_LABORATORIO, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { CondicaoPropria } from '../src/types/map'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/condicoes-rework/provas'
const AVENTURA = 'Laboratório de Mecânicas'
const PASTA = 'C:/appdata/maps/map_laboratorio'
const PASTA_DE_MAPAS = 'pasta_laboratorio'
const TECNICA = 'Abraço de Teste'
const AGARRADO: CondicaoPropria = { id: 'cond_agarrado_do_pc', nome: 'Agarrado', cor: '#c07a3a', simbolo: 'rede' }
const ENCHARCADO: CondicaoPropria = { id: 'cond_encharcado', nome: 'Encharcado', cor: '#3a7ac0', simbolo: 'gota' }

/** As personas do laboratório numa campanha que só tem o Encharcado; o Brakka com uma técnica que põe o selo Agarrado. */
function disco(): Record<string, string> {
  const abraco = tecnica(TECNICA, brakka.ficha, (golpe) => ({ ...golpe, custos: [], efeitos: [{ tipo: 'selo', nome: AGARRADO.nome, duracao: 2 }] }))
  const personagens = FICHAS_DO_LABORATORIO.map((ficha) => (ficha.id === brakka.ficha.id ? comAs(brakka.ficha, [abraco]) : ficha))
  const aventura = { version: 1, id: 'adv_laboratorio', name: AVENTURA, startSceneId: 'scene_laboratorio', scenes: [{ id: 'scene_laboratorio', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Laboratório' }], mapas: [{ chave: 'map_laboratorio', pastaId: PASTA_DE_MAPAS }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_laboratorio', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify({ versao: 1, sistemaDeRpg: 'one-piece', personagens }, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/condicoes.json`]: serializarCondicoes([ENCHARCADO]),
  }
}

/** O estado inicial da lista "neste computador": só antes da 1ª carga (depois, o app é que manda nela). */
async function semearOComputador(page: Page): Promise<void> {
  await page.addInitScript((lista: string) => {
    if (window.localStorage.getItem('lb-condicoes-proprias') === null) window.localStorage.setItem('lb-condicoes-proprias', lista)
  }, JSON.stringify([AGARRADO]))
}

/** Livros › Jogadores › Brakka › Editar › a técnica no editor. */
async function abrirATecnica(page: Page) {
  await page.getByRole('tab', { name: /^Jogadores/ }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: 'Brakka' }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: 'Brakka' })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: `Abrir ${TECNICA} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()
  return { ficha, editor }
}

test('a condição que ficou neste computador aparece no editor da técnica e em Livros › Condições, e o Trazer a põe na campanha', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await semearOComputador(page)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'ESCON')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()

  // O editor da técnica do Brakka: o selo Agarrado diz que está neste computador, com o Trazer.
  const antes = await abrirATecnica(page)
  await expect(antes.editor.getByText('A condição «Agarrado» está neste computador, não nesta campanha.')).toBeVisible()
  await expect(antes.editor.getByRole('button', { name: 'Trazer para esta campanha' })).toBeVisible()
  await expect(antes.editor.getByText(/Nome fora do catálogo/)).toHaveCount(0)
  await page.screenshot({ path: `${PROVAS}/escondidas-01-editor-da-tecnica-1280.png` })
  await antes.editor.getByRole('button', { name: 'Fechar', exact: true }).click()
  await antes.ficha.getByRole('button', { name: 'Fechar' }).first().click()

  // Livros › Condições: o aviso com o Agarrado; o Trazer o põe nas Condições do Mestre, junto do Encharcado.
  await page.getByRole('tab', { name: /^Condições/ }).click()
  const aviso = page.getByRole('region', { name: '1 condição está neste computador e não nesta campanha' })
  await expect(aviso).toBeVisible()
  await expect(aviso.getByRole('listitem')).toHaveText([/Agarrado/])
  await page.screenshot({ path: `${PROVAS}/escondidas-02-aviso-em-condicoes-1280.png` })
  await aviso.getByRole('button', { name: 'Trazer Agarrado' }).click()
  await expect(aviso).toBeHidden()
  await page.getByRole('tab', { name: 'Condições do Mestre' }).click()
  await expect(page.getByRole('tabpanel').getByText('Agarrado', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('tabpanel').getByText('Encharcado', { exact: true }).first()).toBeVisible()

  // De volta ao editor: o selo acha a condição trazida (o seletor a mostra e diz o que ela faz).
  const depois = await abrirATecnica(page)
  await expect(depois.editor.getByRole('button', { name: 'Condição Agarrado' })).toBeVisible()
  await expect(depois.editor.getByText(/está neste computador/)).toHaveCount(0)
})
