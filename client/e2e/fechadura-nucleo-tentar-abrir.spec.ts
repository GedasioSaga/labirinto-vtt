// JORNADA SÓ POR CLIQUES DO NÚCLEO DAS FECHADURAS (docs/design/fechaduras/PLANO.md, F0; pedido de 30/11/2026:
// "adicionar um minigame para abrir portas trancadas"). A jogadora, na tela DELA pela LAN, com a ficha encostada numa
// porta trancada que tem fechadura, vê "Tentar abrir"; toca, joga (o tipo De mentira abre num clique), lê "A porta
// abriu", fecha, e a porta está aberta: o "Tentar abrir" e o "Espiar pela porta" somem. O mestre lê o aviso.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira
// (a porta trancada com a fechadura De mentira, a ficha da Bia encostada nela), a jogadora é o `player.html` inteiro
// noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem store direto: clique e texto.
//
// Vista VERMELHA antes do "Tentar abrir" existir na tela do jogador (a linha da falha está no retorno da F0).
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1470 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-nucleo-tentar-abrir.spec.ts --workers=1
import { test, expect } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'FECH01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Fechadura'
const ID_CENA = 'scene_fechadura'
const CHAVE_DO_MAPA = 'map_fechadura'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
/** A parede vertical que divide as duas salas, com a porta no meio. */
const X_DA_PAREDE = 8 * GRADE

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  // A ficha dela encostada na porta, do lado de cá.
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura: { tipo: 'mentira', dificuldade: 'normal' } }),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const personagens = [
    { id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } },
  ]
  const aventura = { version: 1, id: 'adv_fechadura', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora encostada na porta trancada toca "Tentar abrir", vence o minigame e a porta abre, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  // Na tela DELA: a porta trancada com fechadura dá "Tentar abrir" (e o "Espiar", como toda porta fechada).
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir, 'a jogadora encostada na porta trancada com fechadura deveria ver "Tentar abrir"').toBeVisible({ timeout: ESPERA })
  await expect(jogadora.getByRole('button', { name: 'Espiar pela porta' })).toBeVisible()
  await tentarAbrir.click()

  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toBeVisible()
  await expect(moldura).toContainText('De mentira (provas) · Normal')
  await moldura.getByRole('button', { name: 'Abrir', exact: true }).click()
  await expect(moldura, 'o host deveria confirmar e a moldura dizer que a porta abriu').toContainText('A porta abriu', { timeout: ESPERA })
  await expect(moldura).toContainText('A fechadura cedeu. A porta abriu.')

  // O mestre lê o aviso.
  await expect(mestre.getByText(/Bia abriu a porta\. De mentira \(provas\), Normal\./).first()).toBeVisible({ timeout: ESPERA })

  await moldura.getByRole('button', { name: 'Fechar' }).click()
  await expect(moldura).toBeHidden()
  // A porta abriu: aberta não se espia, e destrancada a fechadura não vem mais.
  await expect(jogadora.getByRole('button', { name: 'Espiar pela porta' }), 'a porta aberta não deveria oferecer "Espiar"').toBeHidden({ timeout: ESPERA })
  await expect(tentarAbrir).toBeHidden()
})
