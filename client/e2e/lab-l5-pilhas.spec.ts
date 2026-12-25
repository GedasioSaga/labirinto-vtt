// JORNADA SÓ POR CLIQUES (L5 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, PIL): o
// mestre abre Livros › Condições, usa o Envenenado de fábrica (soma pilha, teto 5) como modelo, chama a cópia de Toxina
// Cumulativa e põe a peça "Depois de X turnos ou N pilhas" em "ao chegar a N pilhas": 5, Paralisado por 1 turno, e some.
// Na batalha, põe a Toxina no Pirata 5 vezes: a 5ª estoura na hora (o registro diz, o Pirata fica Paralisado e sem a
// Toxina), e o Desfazer da linha volta as 4 pilhas. Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts).
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'Febre no Porto'
const PASTA = 'C:/appdata/maps/map_febre'
const ID_CENA = 'scene_febre'
const PASTA_DE_MAPAS = 'pasta_porto'
const HEROI = 'Hector'
const PIRATA = 'Pirata'
const TOXINA = 'Toxina Cumulativa'
const PILHAS = 5
const GRADE = 50
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

function mapa(): MapData {
  const base = createEmptyMap('map_febre', AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, x: number, color: string): Token => ({ id, characterId, name, x, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-heroi', 'p-heroi', HEROI, 5 * GRADE + GRADE / 2, '#3cff00'), token('tok-pirata', 'p-pirata', PIRATA, 7 * GRADE + GRADE / 2, '#ff5533')],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 40, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const personagens = [
    { id: 'p-heroi', tipo: 'npc', nome: HEROI, atributos, recursos: { hp: 800, sp: 200 }, maximos: { hp: 800, sp: 200 } },
    { id: 'p-pirata', tipo: 'npc', nome: PIRATA, atributos: { ...atributos, agilidade: 10 }, recursos: { hp: 2000, sp: 50 }, maximos: { hp: 2000, sp: 50 } },
  ]
  const aventura = { version: 1, id: 'adv_febre', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Porto' }], mapas: [{ chave: 'map_febre', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

test('o mestre faz a Toxina Cumulativa (5 pilhas: Paralisado, e some) e a 5ª pilha estoura na hora, só com cliques', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'PIL05')
  await page.getByRole('button', { name: 'Dispensar aviso' }).click()
  await criarAToxina(page)
  await estourarNaBatalha(page)
})

async function criarAToxina(page: Page): Promise<void> {
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Condições' }).click()
  const lista = page.getByRole('list', { name: 'Catálogo de condições' })
  await lista.getByRole('button', { name: /^Envenenado/ }).click()
  await page.getByRole('button', { name: 'Usar como modelo' }).first().click()
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill(TOXINA)

  // A peça do gatilho, no "ao chegar a N pilhas": nasce no teto da condição (5) e dispara uma vez.
  // O botão do "Pôr peça" (o filtro do catálogo tem o mesmo nome no começo).
  await page.getByRole('button', { name: /^Depois de X turnos ou N pilhas Conta/ }).click()
  const peca = page.getByRole('region', { name: 'Depois de X turnos ou N pilhas', exact: true })
  await peca.locator('label').filter({ hasText: 'ao chegar a N pilhas' }).click()
  await expect(peca.getByRole('spinbutton', { name: 'Pilhas até estourar' })).toHaveValue(String(PILHAS))
  await peca.getByRole('combobox', { name: 'O que faz' }).selectOption({ label: 'Põe condição' })
  await peca.getByRole('combobox', { name: 'Qual condição' }).selectOption({ label: 'Paralisado' })
  await expect(page.getByRole('article', { name: `Cartão de ${TOXINA}` })).toContainText(`Ao chegar a ${PILHAS} pilhas`)
  await page.screenshot({ path: `${PROVAS}/L5-PIL-01-editor-ao-chegar-a-5-pilhas-1280.png` })
  await page.getByRole('button', { name: /^Salvar no catálogo/ }).click()
  await expect(lista.getByRole('button', { name: new RegExp(`^${TOXINA}`) })).toBeVisible()
}

async function estourarNaBatalha(page: Page): Promise<void> {
  await page.getByRole('dialog', { name: TOXINA }).getByRole('button', { name: 'Fechar', exact: true }).click()
  await page.getByRole('button', { name: 'Outros livros' }).click()
  await page.getByRole('button', { name: /Voltar/ }).first().click()
  await page.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await page.getByRole('button', { name: new RegExp(AVENTURA) }).click()
  await page.waitForSelector('canvas')
  const livro = page.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('combobox', { name: `De que lado ${HEROI} luta` }).selectOption({ label: 'Do lado dos jogadores' })
  await livro.getByRole('button', { name: 'Iniciar com 2' }).click()
  const mesa = page.getByRole('complementary', { name: 'Mesa da batalha' })
  const cartaDoPirata = mesa.getByRole('button', { name: /^Pirata .*: menu da carta$/ })

  // Cinco vezes a Toxina no Pirata, pelo "Pôr selo" do mestre: a 5ª pilha estoura.
  for (let vez = 1; vez <= PILHAS; vez += 1) {
    await cartaDoPirata.click()
    await page.getByRole('menuitem', { name: /^Pôr selo/ }).click()
    const dialogo = page.getByRole('dialog', { name: `Pôr selo em ${PIRATA}` })
    await dialogo.getByRole('button', { name: /^Condição/ }).click()
    await dialogo.getByRole('dialog', { name: 'Escolher a condição' }).getByRole('option', { name: new RegExp(`^${TOXINA}`) }).click()
    await dialogo.getByRole('button', { name: /^Pôr / }).click()
    await expect(dialogo).toBeHidden()
  }
  await expect(cartaDoPirata).toHaveAccessibleName(/Paralisado/)
  await expect(cartaDoPirata).not.toHaveAccessibleName(new RegExp(TOXINA))

  // A última linha da mesa (a faixa de baixo, com o Desfazer dela ao lado) diz que estourou.
  const linha = `Mestre pôs mais ${TOXINA} em ${PIRATA} (${PILHAS} pilhas) · ${TOXINA} estourou (${PILHAS} pilhas): Paralisado por 1 turno; ${TOXINA} saiu`
  await expect(mesa.getByRole('paragraph').filter({ hasText: linha }).first()).toBeVisible()
  // R0 (auditor do bloco 6, print L5-PIL-02): com o mouse parado na linha do Pirata, o "Dar a vez" dela não cobre a vida dele.
  const linhaDoPirata = mesa.locator('.mb-linha').filter({ has: page.getByRole('button', { name: /^Pirata .*: menu da carta$/ }) })
  await linhaDoPirata.hover()
  const darAVez = linhaDoPirata.getByRole('button', { name: `Dar a vez a ${PIRATA}` })
  await expect(darAVez).toBeVisible()
  await expect(semCobrir(darAVez, linhaDoPirata.locator('.mb-mini'))).resolves.toBe(true)
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L5-PIL-02-toxina-estoura-na-5a-pilha-1280.png` })

  // O Desfazer da linha volta a Toxina com as 4 pilhas, sem o Paralisado.
  await mesa.getByRole('button', { name: 'Desfazer', exact: true }).click()
  await expect(cartaDoPirata).toHaveAccessibleName(/×4/)
  await expect(cartaDoPirata).toHaveAccessibleName(new RegExp(TOXINA))
  await expect(cartaDoPirata).not.toHaveAccessibleName(/Paralisado/)
}

/** As duas caixas não se cruzam na tela (uma acaba antes de a outra começar, na largura ou na altura). */
async function semCobrir(de: Locator, sobre: Locator): Promise<boolean> {
  const [a, b] = await Promise.all([de.boundingBox(), sobre.boundingBox()])
  if (a === null || b === null) return false
  return a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
}
