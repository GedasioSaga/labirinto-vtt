// O "USAR" NA FICHA ABERTA DO MESTRE E A PILHA DE AVISOS (PLANO dos itens, §5, "T2", "Ficou" (a) e (b); linha 20 da
// fila do laboratório, bloco 17). A regra da T2 (`c23b1f124`, `components/Toast.tsx`, `useRecolherSobAJanela`): com a
// ficha aberta por cima da coluna da pilha, os avisos de ANTES recolhem na pílula "Avisos (N)", e o aviso que chega
// DEPOIS (a resposta ao que o mestre acabou de fazer na ficha, como o "Desfazer" do "Usar") abre a pilha sozinho.
//  (a) a 1280 px: o "Usar" da Poção Pequena na ficha da Lara mostra o aviso com o "Desfazer" (o aviso da mudança da mochila, de antes da ficha, recolheu na pílula; o do "Usar" chega depois e a abre);
//      a pílula recolhe; o 2º "Usar" abre a pilha sozinho, abaixo das abas (a regra da T1), e o "Desfazer" está lá;
//  (b) numa tela larga (1920 px), a pilha cabe ao lado da ficha: vai inteira para a direita dela, sem pílula.
//
// COMO PROVA: só cliques no mestre (o disco de mentira, helpers/mestreDeMentira.ts), sem setState nem evaluate. Prints em
// docs/qualidade-de-vida/depois/t2-0N-*.png.
//
// COMO RODAR: o vite numa porta própria (sem HMR), no Edge da máquina:
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/comigo-usar-abre-a-pilha-recolhida.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { guardarMecanica } from '../src/lib/batalha/mecanica/modelos'
import { mecanicaDoModeloDeItem } from '../src/lib/batalha/mecanica/modelosDeItem'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { paraJson } from '../src/lib/nuvem/json'
import { SISTEMA_DO_TESTE } from '../src/lib/treino/fichasDeTreino.testkit'
import type { MapData, PecasDoEfeito, Token } from '../src/types/map'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE pilha no Usar'
const CODIGO = 'PILHA2'
const ID_CENA = 'scene_pilha_usar'
const CHAVE_DO_MAPA = 'map_pilha_usar'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const LARA = 'Lara'
const POCAO = 'Poção Pequena'
const GRADE = 50
const PRINTS = '../docs/qualidade-de-vida/depois'

/** As peças da Poção Pequena como o Acervo as guarda na vaga (JSON puro), como em b5-itens-no-balanceador.spec.ts. */
function pecasDaPocao(): PecasDoEfeito {
  const json = paraJson(guardarMecanica(mecanicaDoModeloDeItem('pocaoPequena', SISTEMA_DO_TESTE)))
  if (json === null || typeof json !== 'object' || Array.isArray(json)) throw new Error('a Poção não virou peças')
  return json
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return { ...base, floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }], tokens: [lara] }
}

/** A Lara (jogadora) ferida, com 3 Poções Pequenas na mochila: cada "Usar" cura e gasta 1. */
function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const pocoes = { id: 'vaga_pocao', nome: POCAO, quantidade: 3, tipo: 'consumivel', efeito: { mecanica: pecasDaPocao(), gasta: 'um', onde: 'sempre' } }
  const lara = { id: 'p-lara', tipo: 'jogador', nome: LARA, atributos, recursos: { hp: 20, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [pocoes] }
  const aventura = { version: 1, id: 'adv_pilha_usar', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [lara], mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Abre a ficha da Lara pelo token (Cena > Buscar objeto > Personagem > Abrir ficha) e o item da Poção na aba da mochila. */
async function abrirAPocaoNaFicha(mestre: Page): Promise<{ ficha: Locator; usar: Locator }> {
  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('searchbox', { name: 'Buscar objeto' }).fill(LARA)
  await mestre.getByRole('button', { name: LARA, exact: true }).first().click()
  await mestre.getByRole('button', { name: /^Personagem/ }).click()
  await mestre.getByRole('button', { name: 'Abrir ficha' }).click()
  const ficha = mestre.getByRole('dialog').filter({ hasText: LARA }).last()
  await ficha.getByRole('tab', { name: /^(Mochila e equipamento|Itens)/ }).click()
  // A grade diz a quantidade no nome ("Poção Pequena, 3").
  await ficha.getByRole('button', { name: new RegExp(`^${POCAO}`) }).first().click()
  return { ficha, usar: ficha.getByRole('region', { name: new RegExp(`^Item: ${POCAO}`) }).getByRole('button', { name: `Usar ${POCAO}`, exact: true }) }
}

async function print(pagina: Page, nome: string): Promise<void> {
  // Sem animação: o aviso entra com fade e o print pegava a linha a meio caminho.
  await pagina.screenshot({ path: `${PRINTS}/${nome}.png`, animations: 'disabled' })
}

test('(a) 1280 px: o aviso do "Usar" aparece com o "Desfazer", e com a pilha recolhida o 2º "Usar" a abre sozinho, abaixo das abas', async ({ page: mestre }) => {
  test.setTimeout(180_000)
  mestre.setDefaultTimeout(15_000)
  await mestre.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(mestre, disco(), AVENTURA, CODIGO)
  const { ficha, usar } = await abrirAPocaoNaFicha(mestre)
  const pilha = mestre.locator('.lb-toaststack')
  const desfazer = pilha.getByRole('button', { name: 'Desfazer' })
  const pilula = mestre.getByRole('button', { name: /^Avisos \(\d+\)$/ })

  // 1. O aviso de antes da ficha (os itens que passaram a morar na mochila) recolheu na pílula; o do "Usar" chega depois e abre a pilha.
  await usar.click()
  await expect(desfazer.first(), 'o aviso do 1º "Usar" deveria aparecer com o Desfazer').toBeVisible()
  await expect(pilula, 'a pílula fica aberta').toHaveAttribute('aria-expanded', 'true')

  // 2. O mestre recolhe na pílula: o aviso some da frente da ficha.
  await pilula.click()
  await expect(pilula).toHaveAttribute('aria-expanded', 'false')
  await expect(desfazer.first(), 'recolhida, nenhum aviso cobre a ficha').toBeHidden()

  // 3. Com a pilha recolhida, o 2º "Usar": o aviso novo abre a pilha sozinho, abaixo das abas, com o "Desfazer".
  await usar.click()
  await expect(pilula, 'o aviso novo abre a pilha sozinho').toHaveAttribute('aria-expanded', 'true')
  await expect(desfazer.last(), 'o Desfazer do 2º "Usar" está na tela').toBeVisible()
  const abas = await ficha.getByRole('tablist').first().boundingBox()
  const avisos = await pilha.boundingBox()
  expect(abas !== null && avisos !== null && avisos.y >= abas.y + abas.height, `a pilha ${JSON.stringify(avisos)} cobre as abas ${JSON.stringify(abas)}`).toBe(true)
  await print(mestre, 't2-01-usar-abre-a-pilha-recolhida-1280')
})

test('(b) 1920 px: a pilha cabe ao lado da ficha e vai inteira para a direita dela, sem pílula', async ({ page: mestre }) => {
  test.setTimeout(180_000)
  mestre.setDefaultTimeout(15_000)
  await mestre.setViewportSize({ width: 1920, height: 1080 })
  await abrirAventuraDeMentira(mestre, disco(), AVENTURA, CODIGO)
  const { ficha, usar } = await abrirAPocaoNaFicha(mestre)
  const pilha = mestre.locator('.lb-toaststack')
  await usar.click()
  await expect(pilha.getByRole('button', { name: 'Desfazer' }).first(), 'o aviso do "Usar" aparece').toBeVisible()
  await expect(mestre.getByRole('button', { name: /^Avisos \(\d+\)$/ }), 'ao lado, sem pílula').toHaveCount(0)
  const daFicha = await ficha.boundingBox()
  const daPilha = await pilha.boundingBox()
  expect(daFicha !== null && daPilha !== null && daPilha.x >= daFicha.x + daFicha.width, `a pilha ${JSON.stringify(daPilha)} cobre a ficha ${JSON.stringify(daFicha)}`).toBe(true)
  await print(mestre, 't2-02-pilha-ao-lado-da-ficha-1920')
})
