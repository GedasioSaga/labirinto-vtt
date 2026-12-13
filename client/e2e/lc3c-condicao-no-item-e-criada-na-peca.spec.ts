// JORNADAS SÓ POR CLIQUES DA LC-3c (laboratório de mecânicas, fila nº 7b; PENDENCIAS das condições personalizáveis
// nº 5): (1) o 5 no item: na peça Condição do "Ao acertar" da Bala Tóxica, o mestre põe "Aplica 3 pilhas", "Força × 2" e
// "Ajustar só neste item" (CD 12 para 15) e salva; ao reabrir, os três continuam lá. (2) O "+ Criar condição nova" na
// peça: na Pergunta do Corte Sujo (catálogo do livro), o mestre cria a Gosma na resposta, salva no catálogo e, ao
// reabrir, a peça continua com a criada.
//
// Nenhum setState, evaluate de store nem store direto: o disco é de mentira (helpers/mestreDeMentira.ts), o resto é
// clique, tecla e texto. Mapa só de teste (TESTE-CLAUDE).
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1467 npx vite --config vite.recreate.config.ts --port 1467 --strictPort
// e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lc3c-condicao-no-item-e-criada-na-peca.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { acervoVazio, serializarAcervo, type ItemDoCatalogo } from '../src/lib/acervoDeItens'
import { pecasDoItemGuardadas } from '../src/lib/itens/editorDoItem'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const AVENTURA = 'TESTE-CLAUDE LC3c'
const PASTA = 'C:/appdata/maps/map_testeclaude'
const ID_CENA = 'scene_testeclaude'
const PASTA_DE_MAPAS = 'pasta_testeclaude'
const BALA = 'Bala Tóxica'
const CORTE = 'Corte Sujo'
const GOSMA = 'Gosma'
const FOTOS = '../docs/design/laboratorio-de-mecanicas/provas'

const BALA_TOXICA: ItemDoCatalogo = {
  id: 'item_testeclaude_bala',
  nome: BALA,
  imagem: null,
  descricao: '',
  categoria: 'Munição',
  preco: null,
  empilhavel: true,
  tipo: 'municao',
  bala: { modo: 'soma', valor: 5 },
  aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: 'Envenenado', duracao: 3 }], 'acerto'),
}

/** O Corte Sujo do livro: a Pergunta põe o Envenenado na resposta "Sujo". */
const CORTE_SUJO = {
  versao: 10,
  acao: 'simples',
  custos: [],
  limite: {},
  alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
  teste: { tipo: 'naoErra' },
  dano: { base: { fixo: 20 } },
  efeitos: [],
  pecas: [{ tipo: 'pergunta', npc: 'primeira', perguntas: [{ texto: 'Como corta?', respostas: [{ nome: 'Sujo', dano: 0, condicao: { nome: 'Envenenado', turnos: 2 }, perfuracao: 0 }, { nome: 'Limpo', dano: 0, perfuracao: 0 }] }] }],
}

function disco(): Record<string, string> {
  const mapa = createEmptyMap('map_testeclaude', AVENTURA, 12, 8, 50)
  const aventura = { version: 1, id: 'adv_testeclaude', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'TESTE-CLAUDE' }], mapas: [{ chave: 'map_testeclaude', pastaId: PASTA_DE_MAPAS }] }
  const vazio = acervoVazio()
  const acervo = { ...vazio, categorias: vazio.categorias.includes(BALA_TOXICA.categoria) ? vazio.categorias : [...vazio.categorias, BALA_TOXICA.categoria], itens: [BALA_TOXICA] }
  const livro = { formato: 1, itens: [{ id: 'cat_corte_sujo', tipo: 'habilidade', nome: CORTE, texto: '', campos: {}, mecanica: CORTE_SUJO }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify({ versao: 1, sistemaDeRpg: 'one-piece', personagens: [] }, null, 2),
    'C:/appdata/itens/itens.json': serializarAcervo(acervo),
    'C:/appdata/livros/one-piece/catalogo.json': JSON.stringify(livro, null, 2),
  }
}

async function aoLivro(page: Page, codigo: string): Promise<void> {
  test.setTimeout(300_000)
  page.setDefaultTimeout(10_000)
  page.setDefaultNavigationTimeout(120_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, codigo)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  // A mesa abriu sem mudança: o "Voltar ao início" sai direto, sem o "Salvar e sair".
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
}

/** O CampoInteiro é um campo de texto (só dígitos), não um spinbutton. */
async function digitar(campo: Locator, valor: string): Promise<void> {
  await campo.click()
  await campo.press('Control+A')
  await campo.pressSequentially(valor, { delay: 30 })
  await campo.press('Tab')
  await expect(campo).toHaveValue(valor)
}

async function abrirOItem(page: Page): Promise<Locator> {
  await page.getByRole('listbox', { name: 'Itens' }).getByRole('option', { name: new RegExp(`^${BALA}`) }).click()
  await page.getByRole('complementary', { name: 'A escolhida' }).getByRole('button', { name: 'Editar', exact: true }).click()
  return page.getByRole('dialog').filter({ has: page.getByRole('group', { name: 'Pôr efeito' }) })
}

test('LC-3c, o 5 no item: Aplica 3 pilhas, Força × 2 e Ajustar só neste item na condição da Bala Tóxica, e continuam ao reabrir', async ({ page }) => {
  await aoLivro(page, 'LC3C01')
  await page.getByRole('tablist', { name: 'Partes do livro' }).getByRole('tab', { name: /^Itens/ }).click()
  const editor = await abrirOItem(page)
  await digitar(editor.getByRole('textbox', { name: 'Aplica' }), '3')
  await digitar(editor.getByRole('textbox', { name: 'Força ×' }), '2')

  await editor.getByRole('button', { name: 'Ajustar só neste item' }).click()
  const condicao = page.getByRole('dialog', { name: new RegExp(`^Envenenado \\(${BALA}\\)`) })
  const cd = condicao.getByRole('spinbutton', { name: 'CD', exact: true }).first()
  await expect(cd).toHaveValue('12')
  await cd.click()
  await cd.press('Control+A')
  await cd.pressSequentially('15', { delay: 60 })
  await expect(cd).toHaveValue('15')
  // Aberto pelo item, o editor da condição salva "só neste item" desde 30/11 (831fa3a96); pela técnica, "só nesta habilidade".
  await condicao.getByRole('button', { name: 'Salvar só neste item' }).click()
  await condicao.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(condicao).toBeHidden()
  await expect(editor.getByRole('button', { name: `Ajustada: Envenenado (${BALA})` })).toBeVisible()
  await page.screenshot({ path: `${FOTOS}/LC3c-01-condicao-do-item-1280.png` })

  const salvar = editor.getByRole('button', { name: 'Salvar', exact: true })
  await salvar.click()
  await expect(salvar).toBeDisabled()
  await editor.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(editor).toHaveCount(0)

  // Reaberto: o que foi gravado volta pelo leitor (`pecaDoEfeitoGuardado`).
  const deNovo = await abrirOItem(page)
  await expect(deNovo.getByRole('textbox', { name: 'Aplica' })).toHaveValue('3')
  await expect(deNovo.getByRole('textbox', { name: 'Força ×' })).toHaveValue('2')
  await expect(deNovo.getByRole('button', { name: `Ajustada: Envenenado (${BALA})` })).toBeVisible()
})

test('LC-3c, o + Criar condição nova na peça: a Gosma criada na Pergunta do Corte Sujo continua na peça ao reabrir', async ({ page }) => {
  await aoLivro(page, 'LC3C02')
  await page.getByRole('tablist', { name: 'Partes do livro' }).getByRole('tab', { name: /^Habilidades/ }).click()
  await page.getByRole('option', { name: new RegExp(`^${CORTE}`) }).click()
  await page.getByRole('complementary', { name: 'A escolhida' }).getByRole('button', { name: 'Editar', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByRole('button', { name: '+ Criar condição nova' }).click()
  const nova = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Salvar só nesta habilidade' }) })
  await nova.getByRole('textbox', { name: 'Nome', exact: true }).fill(GOSMA)
  await nova.getByRole('button', { name: 'Salvar só nesta habilidade' }).click()
  await nova.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(nova).toBeHidden()
  const criada = editor.getByRole('button', { name: `Criada nesta habilidade: ${GOSMA}` })
  await expect(criada).toBeVisible()
  // O cartão ao lado já diz "Sujo deixa Gosma": a prova mostra o botão da peça e a frase juntos.
  await criada.scrollIntoViewIfNeeded()
  await expect(editor).toContainText(`Sujo deixa ${GOSMA}`)
  await page.screenshot({ path: `${FOTOS}/LC3c-02-criada-na-pergunta-1280.png` })
  await editor.getByRole('button', { name: /^Salvar no catálogo/ }).click()
  await expect(editor).toBeHidden()

  // Reaberta: a peça volta com a criada (o leitor da mecânica aceita a `propria` na condição da peça).
  await page.getByRole('complementary', { name: 'A escolhida' }).getByRole('button', { name: 'Editar', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Editor da habilidade' }).getByRole('button', { name: `Criada nesta habilidade: ${GOSMA}` })).toBeVisible()
})
