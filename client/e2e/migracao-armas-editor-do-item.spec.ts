// JORNADA SÓ POR CLIQUES da etapa Armas da migração das habilidades (docs/design/migracao-habilidades/PLANO.md, rodada 2):
// no editor do item do Acervo, o mestre liga "Usos por combate" (2) e "Golpe furtivo" (×4) no ataque da Adaga Inventada,
// vê as duas frases no "O que acontece", salva e, ao reabrir, as duas regras continuam lá com os números.
//
// Nenhum setState, evaluate de store nem store direto: o disco é de mentira (helpers/mestreDeMentira.ts), o resto é
// clique, tecla e texto. Item inventado; mapa só de teste (TESTE-CLAUDE).
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch (tmp/rel-sobras/vite-sem-hmr.config.ts), e
//   LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-armas-editor-do-item.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { acervoVazio, serializarAcervo, type ItemDoCatalogo } from '../src/lib/acervoDeItens'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const AVENTURA = 'TESTE-CLAUDE Armas'
const PASTA = 'C:/appdata/maps/map_testeclaude'
const ID_CENA = 'scene_testeclaude'
const PASTA_DE_MAPAS = 'pasta_testeclaude'
const ADAGA = 'Adaga Inventada'
const FOTOS = '../docs/design/migracao-habilidades/provas'

const ADAGA_INVENTADA: ItemDoCatalogo = {
  id: 'item_testeclaude_adaga',
  nome: ADAGA,
  imagem: null,
  descricao: '',
  categoria: 'Arma',
  preco: null,
  empilhavel: false,
  tipo: 'corpo',
  ataque: { dano: 20, soma: '', acao: 'Ação Simples', alvos: 1 },
}

function disco(): Record<string, string> {
  const mapa = createEmptyMap('map_testeclaude', AVENTURA, 12, 8, 50)
  const aventura = { version: 1, id: 'adv_testeclaude', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'TESTE-CLAUDE' }], mapas: [{ chave: 'map_testeclaude', pastaId: PASTA_DE_MAPAS }] }
  const vazio = acervoVazio()
  const acervo = { ...vazio, categorias: vazio.categorias.includes(ADAGA_INVENTADA.categoria) ? vazio.categorias : [...vazio.categorias, ADAGA_INVENTADA.categoria], itens: [ADAGA_INVENTADA] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify({ versao: 1, sistemaDeRpg: 'one-piece', personagens: [] }, null, 2),
    'C:/appdata/itens/itens.json': serializarAcervo(acervo),
  }
}

/** O CampoInteiro é um campo de texto (só dígitos), não um spinbutton. */
async function digitar(campo: Locator, valor: string): Promise<void> {
  await campo.click()
  await campo.press('Control+A')
  await campo.pressSequentially(valor, { delay: 30 })
  await campo.press('Tab')
  await expect(campo).toHaveValue(valor)
}

async function abrirAAdaga(page: Page): Promise<Locator> {
  await page.getByRole('listbox', { name: 'Itens' }).getByRole('option', { name: new RegExp(`^${ADAGA}`) }).click()
  await page.getByRole('complementary', { name: 'A escolhida' }).getByRole('button', { name: 'Editar', exact: true }).click()
  return page.getByRole('dialog').filter({ has: page.getByRole('checkbox', { name: /^Usos por combate/ }) })
}

test('etapa Armas: Usos por combate 2 e Golpe furtivo ×4 no ataque da Adaga Inventada, com as frases, e continuam ao reabrir', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(10_000)
  page.setDefaultNavigationTimeout(120_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'ARMAS01')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tablist', { name: 'Partes do livro' }).getByRole('tab', { name: /^Itens/ }).click()

  const editor = await abrirAAdaga(page)
  await editor.getByRole('checkbox', { name: /^Usos por combate/ }).click()
  await digitar(editor.getByRole('textbox', { name: 'Usos', exact: true }), '2')
  await editor.getByRole('checkbox', { name: /^Golpe furtivo/ }).click()
  await digitar(editor.getByRole('textbox', { name: 'Multiplica por', exact: true }), '4')
  await expect(editor.getByText('Ataca 2 vezes por batalha; depois, só na próxima.')).toBeVisible()
  await expect(editor.getByText('No golpe furtivo (com Surpresa), o dano multiplica por 4, depois do ×1,5 da Surpresa.')).toBeVisible()
  await page.screenshot({ path: `${FOTOS}/armas-01-editor-do-item-1280.png` })

  const salvar = editor.getByRole('button', { name: 'Salvar', exact: true })
  await salvar.click()
  await expect(salvar).toBeDisabled()
  await editor.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(editor).toHaveCount(0)

  // Reaberto: o que foi gravado volta pelo leitor do Acervo (`ataqueLido`).
  const deNovo = await abrirAAdaga(page)
  await expect(deNovo.getByRole('checkbox', { name: /^Usos por combate/ })).toBeChecked()
  await expect(deNovo.getByRole('textbox', { name: 'Usos', exact: true })).toHaveValue('2')
  await expect(deNovo.getByRole('checkbox', { name: /^Golpe furtivo/ })).toBeChecked()
  await expect(deNovo.getByRole('textbox', { name: 'Multiplica por', exact: true })).toHaveValue('4')
})
