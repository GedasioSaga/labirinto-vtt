// O GUARDA QUE INVESTIGA E O CARTÃO DO MESTRE (rotina de NPC, R4.1 e R4.2; docs/design/imersao/rotina/DESENHO.md §4): só
// com cliques. A Lara, ficha da Bia, está colada no Guarda Rui (encostada, o cone não importa). A suspeita dele enche,
// ele flagra ("!"), corre e a alcança: o cartão dos guardas aparece no canto do mapa com "Guarda Rui alcançou Lara".
// Até aqui a Bia não sabe de nada ("foi pega" só chega depois da decisão). O mestre clica "Prender Lara": a ficha fica
// congelada (a Bia vê o aviso de congelada) e o cartão diz "prendeu". Depois "Soltar Lara": ela anda de novo.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de
// store nem store direto. Nenhum clique cai no mapa (só nos botões do cartão), então não há ponto a conferir no canvas.
//
// COMO RODAR: o vite numa porta própria, sem HMR, no navegador da máquina:
//   LAB_PORTA=1474 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/rotina-guarda-alcanca.spec.ts --workers=1
import { test, expect } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'GUAR41'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Guarda alcanca'
const ID_CENA = 'scene_guarda'
const CHAVE_DO_MAPA = 'map_guarda'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GUARDA = 'Guarda Rui'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 14
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
/** Encher a suspeita (parada e colada, Atenção Esperto), o flagra de 2 s e o alcance cabem nisto com folga. */
const ESPERA_DO_ALCANCE = 40_000

const centro = (col: number, row: number) => ({ x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2 })

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const largura = COLUNAS * GRADE
  const altura = LINHAS * GRADE
  const patio: Region = {
    id: 'r-patio',
    points: [{ x: 0, y: 0 }, { x: largura, y: 0 }, { x: largura, y: altura }, { x: 0, y: altura }],
    tag: '',
    fillColor: '#1e8c8c',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Pátio' },
  }
  const posto = centro(10, 7)
  const fica = { faz: 'fica' as const, onde: { t: 'ponto' as const, ...posto } }
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...centro(11, 7), size: 1, image: null, color: '#3cff00' }
  const guarda: Token = {
    id: 'tok-guarda',
    characterId: null,
    name: GUARDA,
    ...posto,
    size: 1,
    image: null,
    color: '#a33',
    npc: true,
    // De vigia no posto (não passeia para longe dela), esperto e com o "Ao flagrar" de fábrica: corre atrás.
    vida: { sala: 'r-patio', jeito: 'guarda', atencao: 'esperto', dia: { dia: fica, tarde: fica, noite: fica } },
  }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: largura / 2, cy: altura / 2, w: largura - 20, h: altura - 20 }, op: 'add', modifiers: {} }],
    regions: [patio],
    tokens: [lara, guarda],
    // R5.1: com a Furtividade desligada (o padrão) o guarda só avisa; esta jornada é a do alcance.
    vidaDaCena: { furtividade: { ligada: true } },
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_guarda', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Guarda: flagra, corre, alcança; o cartão aparece, "Prender Lara" congela a ficha e "Soltar Lara" solta, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const errosDoMestre: string[] = []
  mestre.on('pageerror', (e) => errosDoMestre.push(e.message))
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.locator('canvas').first()).toBeVisible({ timeout: ESPERA })

  // 1) O guarda flagra, corre e alcança: o cartão aparece com o alcance, e a Bia ainda não vê nada de "pega".
  const cartao = mestre.getByRole('region', { name: 'Guardas' })
  await expect(cartao.getByText(`${GUARDA} alcançou ${FICHA}`), 'o cartão deveria mostrar o alcance').toBeVisible({ timeout: ESPERA_DO_ALCANCE })
  for (const botao of [`Prender ${FICHA}`, 'Deixar escapar', 'Abrir batalha', 'Conversar']) await expect(cartao.getByRole('button', { name: botao, exact: true })).toBeVisible()
  await expect(jogadora.getByText(/Congelad/), 'a Bia não deveria saber de nada antes da decisão do mestre').toHaveCount(0)

  // 2) "Prender Lara": a ficha fica presa (a Bia vê o aviso de congelada) e o cartão diz "prendeu".
  await cartao.getByRole('button', { name: `Prender ${FICHA}`, exact: true }).click()
  await expect(cartao.getByText(`${GUARDA} prendeu ${FICHA}`), 'o cartão deveria dizer que ele prendeu').toBeVisible({ timeout: ESPERA })
  await expect(jogadora.getByText(/Congelad/).first(), 'a Bia deveria ver a ficha presa').toBeVisible({ timeout: ESPERA })

  // 3) "Soltar Lara": a ficha anda de novo e o guarda volta (sai do cartão).
  await cartao.getByRole('button', { name: `Soltar ${FICHA}`, exact: true }).click()
  await expect(jogadora.getByText(/Congelad/), 'a Bia deveria ver a ficha solta').toHaveCount(0, { timeout: ESPERA })
  await expect(mestre.getByText(`${GUARDA} prendeu ${FICHA}`), 'o cartão não deveria mais dizer "prendeu"').toHaveCount(0, { timeout: ESPERA })
  expect(errosDoMestre, 'o app do mestre não deveria dar erro').toEqual([])
})
