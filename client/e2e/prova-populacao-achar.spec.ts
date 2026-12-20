// O ACHAR DO CENSO (Cidade viva, parte 6, fatia e1, 20/12/2026; plano docs/planos/cidade-viva/PARTE-6-POPULACAO-COMANDA-TUDO.md
// seção 6). O consultado guarda só a zona; o Achar leva o mapa à sala da cena aberta que segue essa zona.
//
// A campanha vem do DISCO com a vila, a zona Centro e uma pessoa que o grupo já conheceu (ninguém no app consulta o censo
// ainda: isso é da B7). O resto é só clique:
//   1. População › Censo: a pessoa aparece, e o Achar está CINZA (nenhuma sala desta cena segue a zona), com o porquê.
//   2. O pincel Zona pinta a Praça (vazia: ela ganha a gente da zona).
//   3. Volta ao Censo: o Achar está ligado; o clique leva a câmera até a Praça e a escolhe.
//
// COMO RODAR (de client/): npx playwright test e2e/prova-populacao-achar.spec.ts
import { test, expect } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { abrirPaginaDoLivro, livroDoMestre } from './helpers/livroDoMestre'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off' })

const G = 50
const AVENTURA = 'TESTE-CLAUDE Achar no censo'
const CHAVE_DO_MAPA = 'map_achar_no_censo'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_achar_no_censo'
const LADO = 5 * G
const TOPO = G
/** A Praça fica à direita, longe do meio da tela: o enquadrar tem de mover a câmera. */
const SALAS = [
  { id: 'r-mercado', nome: 'Mercado', x: 50 },
  { id: 'r-praca', nome: 'Praça', x: 650 },
] as const

function sala(id: string, nome: string, x: number): Region {
  return { id, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [{ x, y: TOPO }, { x: x + LADO, y: TOPO }, { x: x + LADO, y: TOPO + LADO }, { x, y: TOPO + LADO }] }
}

function disco(): Record<string, string> {
  const mapa: MapData = { ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 20, 7, G), regions: SALAS.map((s) => sala(s.id, s.nome, s.x)) }
  const populacao = {
    sessao: 2,
    cidades: [
      {
        id: 'cid_vila',
        nome: 'Vila do Teste',
        semente: 'vila-achar',
        epoca: 'medieval',
        moradores: 10,
        zonas: [{ id: 'zona_centro', nome: 'Centro', uso: 'moradia', padrao: 'medio', moradores: 10 }],
        consultados: [{ zona: 'zona_centro', n: 3, oficio: 'Padeiro', desde: 1, vista: 1, memorias: [] }],
        cenas: [],
      },
    ],
  }
  const aventura = { version: 1, id: 'adv_achar', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [], populacao }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test('Achar: cinza sem sala da zona nesta cena; depois do pincel, leva o mapa à Praça e a escolhe', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'ACHAR1')
  const livro = livroDoMestre(page)
  const canvas = page.locator('canvas[data-camera]').first()

  // 1. A pessoa no Censo, com o Achar cinza e o porquê no balão.
  await livro.getByRole('tab', { name: 'População', exact: true }).click()
  const pessoas = livro.getByRole('list', { name: 'Quem tem nome', exact: true })
  await expect(pessoas.getByRole('listitem')).toHaveCount(1)
  const achar = pessoas.getByRole('button', { name: /^Achar .+ no mapa$/ })
  await expect(achar).toBeDisabled()
  await expect(achar).toHaveAttribute('title', 'Nenhuma sala desta cena segue a zona Centro')

  // 2. O pincel Zona na Praça.
  await pickTool(page, 'Zona')
  await abrirPaginaDoLivro(page, 'Ficha')
  await livro.getByRole('combobox', { name: 'Zona do pincel', exact: true }).selectOption({ label: 'Centro · médio' })
  const meio = await naTela(page, SALAS[1].x + LADO / 2, TOPO + LADO / 2)
  await page.mouse.click(meio.x, meio.y)
  await expect(livro.getByText('1 sala desta cena segue esta zona.', { exact: true })).toBeVisible()
  await pickTool(page, 'Selecionar')

  // 3. O Achar ligado leva a câmera até a Praça e a escolhe.
  await livro.getByRole('tab', { name: 'População', exact: true }).click()
  await expect(achar).toBeEnabled()
  await expect(achar).toHaveAttribute('title', 'Leva o mapa a Praça, sala da zona Centro')
  const antes = await canvas.getAttribute('data-camera')
  await achar.click()
  await expect.poll(() => canvas.getAttribute('data-camera'), { message: 'a câmera deveria ir até a Praça' }).not.toBe(antes)
  // A Praça no meio da área livre: o centro dela, em px da tela, fica dentro do canvas e longe da borda.
  await expect
    .poll(async () => {
      const p = await naTela(page, SALAS[1].x + LADO / 2, TOPO + LADO / 2)
      const caixa = await canvas.boundingBox()
      return caixa !== null && p.x > caixa.x + 100 && p.x < caixa.x + caixa.width - 100 && p.y > caixa.y + 50 && p.y < caixa.y + caixa.height - 50
    }, { message: 'a Praça deveria estar à vista depois do Achar' })
    .toBe(true)
  await abrirPaginaDoLivro(page, 'Ficha')
  await expect(page.locator('#lb-room-name')).toHaveValue('Praça')
})
