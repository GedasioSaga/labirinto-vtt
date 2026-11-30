// JORNADA SÓ POR CLIQUES (LC-2, docs/design/laboratorio-de-mecanicas/PLANO.md LC; PENDENCIAS das condições
// personalizáveis nº 6, 7, 8 e 17): o mestre abre Livros › Condições › Condições do Mestre e acha a variação cuja
// original saiu do catálogo, com a marca (8); "Abrir a habilidade" abre a ficha do Hector em Editar com a técnica dela à
// vista (7); na técnica com a regra própria de antes, o "Ver a regra de antes" leva até o "Usar só a condição", que
// libera o "Ajustar" (6). As telas são medidas pela jornada (17: o ux-driver não instala o disco de mentira). Nenhum
// setState: o disco é de mentira (helpers/mestreDeMentira.ts), o resto é clique. Mapa só de teste (TESTE-CLAUDE).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData } from '../src/types/map'
import { medir, servidorDeDev, TAREFA_LONGA_MS } from './helpers/medirNaJornada'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const AVENTURA = 'TESTE-CLAUDE LC2'
const PASTA = 'C:/appdata/maps/map_testeclaude'
const ID_CENA = 'scene_testeclaude'
const PASTA_DE_MAPAS = 'pasta_testeclaude'
const HEROI = 'Hector'
const ANTIGO = 'Punho Antigo'
const VELHO = 'Golpe Velho'
const FOTOS = '../docs/design/laboratorio-de-mecanicas/provas'

const BASE = { versao: 7, acao: 'simples', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, dano: { base: { fixo: 20 } } }
// A variação de uma condição que não existe mais no catálogo (a "Gosma Antiga" foi apagada).
const TECNICA_SEM_ORIGINAL = { ...BASE, efeitos: [{ tipo: 'selo', nome: 'Gosma Antiga', duracao: 2, ajuste: { rotulo: ANTIGO, tipo: 'negativa' } }] }
// O selo de antes do rework, com número próprio (tira 15 por vez): a "Regra própria (de antes)".
const TECNICA_DE_ANTES = { ...BASE, versao: 2, efeitos: [{ tipo: 'selo', nome: 'Envenenado', duracao: 3, natureza: 'debuff', porTurno: { recurso: 'hp', quanto: { fixo: 15 }, direto: true } }] }

function cartao(id: string, nome: string, mecanica: object): Record<string, unknown> {
  return { id, nome, campos: {}, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

function disco(): Record<string, string> {
  const base = createEmptyMap('map_testeclaude', AVENTURA, 12, 8, 50)
  const mapa: MapData = { ...base, floor: [{ id: 'chao', shape: { kind: 'rect', cx: 300, cy: 200, w: 580, h: 380 }, op: 'add', modifiers: {} }] }
  const atributos = { forca: 40, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const habilidades = [cartao('cart_antigo', ANTIGO, TECNICA_SEM_ORIGINAL), cartao('cart_velho', VELHO, TECNICA_DE_ANTES)]
  const personagens = [{ id: 'p-heroi', tipo: 'npc', nome: HEROI, atributos, recursos: { hp: 800, sp: 200 }, maximos: { hp: 800, sp: 200 }, abas: { habilidades } }]
  const aventura = { version: 1, id: 'adv_testeclaude', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'TESTE-CLAUDE' }], mapas: [{ chave: 'map_testeclaude', pastaId: PASTA_DE_MAPAS }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify({ versao: 1, sistemaDeRpg: 'one-piece', personagens }, null, 2),
  }
}

async function aCondicoesDoMestre(page: Page): Promise<void> {
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Salvar e sair' }).click()
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tablist', { name: 'Partes do livro' }).getByRole('tab', { name: /^Condições/ }).click()
  await page.getByRole('tab', { name: /Condições do Mestre/ }).click()
}

test('LC-2: a variação sem a original aparece com a marca, Abrir a habilidade leva à técnica e a regra de antes tem saída por clique', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(10_000)
  page.setDefaultNavigationTimeout(120_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'LC2C01')
  await aCondicoesDoMestre(page)

  // (8) A variação cuja original saiu: listada sob o título dela, com a marca, e o lado diz o que vale.
  await expect(page.getByRole('heading', { name: 'A original saiu do catálogo' })).toBeVisible()
  const linha = page.getByRole('button', { name: /Gosma Antiga \(Punho Antigo\)/ })
  await expect(linha).toContainText('A original saiu')
  const lista = await medir(page, 'lc2 escolher a variação sem original', () => linha.click())
  const lado = page.getByRole('complementary', { name: 'Gosma Antiga (Punho Antigo)' })
  await expect(lado).toContainText('A original (Gosma Antiga) saiu do catálogo')
  await expect(lado.getByRole('button', { name: 'Guardar no catálogo' })).toBeDisabled()
  await page.screenshot({ path: `${FOTOS}/LC2-01-sem-original-1280.png` })

  // (7) "Abrir a habilidade": a ficha do Hector abre em Editar, com o Punho Antigo aberto (o botão do editor dele à vista).
  const abrir = await medir(page, 'lc2 abrir a habilidade', () => lado.getByRole('button', { name: 'Abrir a habilidade' }).click())
  const ficha = page.getByRole('dialog', { name: HEROI })
  await expect(ficha.getByRole('button', { name: `Abrir ${ANTIGO} no editor` })).toBeInViewport()
  await page.screenshot({ path: `${FOTOS}/LC2-02-abrir-a-habilidade-1280.png` })

  // (6) Na técnica de antes, o Ajustar está apagado; "Ver a regra de antes" leva até a saída, que o libera.
  await ficha.getByRole('button', { name: `Abrir ${VELHO} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  const ajustar = editor.getByRole('button', { name: 'Ajustar só nesta habilidade' })
  await expect(ajustar).toBeDisabled()
  await editor.getByRole('button', { name: 'Ver a regra de antes' }).click()
  const usar = editor.getByRole('button', { name: 'Usar só a condição' })
  await expect(usar).toBeFocused()
  await page.screenshot({ path: `${FOTOS}/LC2-03-regra-de-antes-1280.png` })
  await usar.click()
  await expect(ajustar).toBeEnabled()

  // (17) As medidas, pelos mesmos sinais do ux-driver; reprova só no build (no dev mede o React de desenvolvimento).
  if (!(await servidorDeDev(page))) for (const medida of [lista, abrir]) expect(medida.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
})
