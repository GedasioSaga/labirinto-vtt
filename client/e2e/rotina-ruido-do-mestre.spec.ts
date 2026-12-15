// O RUÍDO DO MESTRE NUMA CENA COM VIDA (rotina de NPC, R3.3; docs/design/imersao/rotina/DESENHO.md §3): só com cliques.
// A cena abre com a linha "Ruído do mestre" em Não. O mestre põe a linha em Ouvem na página Cena, arma o Ruído na página
// Mesa e clica no mapa, no pátio onde o guarda está. O mesmo barulho vai à Bia (a direção, na tela dela) e ao guarda:
// ele ouviu claro e vai ver, e o aviso do mestre diz isso e quem ouviu, com o texto de components/vida/rotulosDoRuido.ts.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de
// store nem store direto. O clique no mapa cai no meio do canvas, e o guarda anda pelo pátio enquanto o mestre clica.
// O guarda só vai ver se ouviu CLARO: custo de som até a metade do alcance (`regras/vida/onda.ts`, `quemOuviu`). Com
// "Longe" (24 casas, claro até 12) o guarda num canto do pátio 20x14 ouvia e só olhava ("Guarda Rui ouviu e só olhou.
// Bia ouviu.", 2 de 8 rodadas em 15/12): o programa certo, o roteiro não. "A cena toda" (60, claro até 30) cobre o
// pátio inteiro de qualquer ponto, então o guarda vai ver onde quer que ele esteja e o meio da tela caia.
//
// COMO RODAR: o vite numa porta própria, sem HMR, no navegador da máquina:
//   LAB_PORTA=1473 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/rotina-ruido-do-mestre.spec.ts --workers=1
import { test, expect } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'RUID33'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Ruido do mestre'
const ID_CENA = 'scene_ruido'
const CHAVE_DO_MAPA = 'map_ruido'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GUARDA = 'Guarda Rui'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 14
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000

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
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...centro(8, 7), size: 1, image: null, color: '#3cff00' }
  const guarda: Token = { id: 'tok-guarda', characterId: null, name: GUARDA, ...centro(11, 7), size: 1, image: null, color: '#a33', npc: true, vida: { sala: 'r-patio', jeito: 'guarda' } }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: largura / 2, cy: altura / 2, w: largura - 20, h: altura - 20 }, op: 'add', modifiers: {} }],
    regions: [patio],
    tokens: [lara, guarda],
    // A cena abre com a linha em Não: o clique em Ouvem é o que faz o guarda reagir.
    vidaDaCena: { ruido: 'nao' },
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_ruido', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Ruído do mestre: com a Cena em Ouvem, o clique no mapa chega à Bia e ao guarda, que vai ver, e o aviso diz isso, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.locator('canvas').first()).toBeVisible({ timeout: ESPERA })

  // 1) Página Cena: a linha "Ruído do mestre" sai de Não para Ouvem.
  await abrirPaginaDoLivro(mestre, 'Cena')
  const linha = mestre.getByRole('radiogroup', { name: 'Ruído do mestre' })
  await expect(linha.getByRole('radio', { name: 'Não', exact: true })).toHaveAttribute('aria-checked', 'true')
  await linha.getByRole('radio', { name: 'Ouvem', exact: true }).click()
  await expect(linha.getByRole('radio', { name: 'Ouvem', exact: true }), 'a linha deveria ficar em Ouvem').toHaveAttribute('aria-checked', 'true')

  // 2) Página Mesa: o Ruído, alcance "A cena toda", armado; o clique no meio do mapa.
  await mestre.getByRole('tab', { name: 'Mesa', exact: true }).click()
  // O cabeçalho da ficha Ruído (recolhível) e o botão que arma (aria-pressed) têm o mesmo nome: cada um pelo seu atributo.
  const cabecalho = mestre.locator('button[aria-expanded]').filter({ hasText: /^Ruído/ }).first()
  if ((await cabecalho.getAttribute('aria-expanded')) !== 'true') await cabecalho.click()
  await expect(cabecalho, 'a ficha Ruído deveria abrir').toHaveAttribute('aria-expanded', 'true')
  await mestre.getByLabel('Alcance do ruído').selectOption({ label: 'A cena toda (60 casas)' })
  const armar = mestre.locator('button[aria-pressed]').filter({ hasText: /^Ruído$/ })
  await armar.click()
  await expect(armar, 'o Ruído deveria ficar armado').toHaveAttribute('aria-pressed', 'true')
  // Um erro do app no clique some sem aviso nenhum: guardado aqui, ele vira a falha.
  const errosDoMestre: string[] = []
  mestre.on('pageerror', (e) => errosDoMestre.push(e.message))
  // O clique do locator (e não o `mouse.click` em coordenada): o Playwright espera o canvas ser quem recebe o clique no
  // meio dele. Em coordenada solta, algo por cima do mapa leva o clique e o Ruído nem dispara.
  await mestre.locator('canvas').first().click()
  await expect(armar, 'o clique no mapa deveria disparar o Ruído (ele desarma)').toHaveAttribute('aria-pressed', 'false')

  // 3) O aviso do mestre: o guarda ouviu claro e vai ver, e a Bia ouviu. A Bia recebe a direção na tela dela.
  // Todo aviso que passou pela tela fica anotado: o aviso vive 4 s, e na falha o erro mostra o texto real, não "".
  const avisos = mestre.locator('.lb-toast')
  const vistos = new Set<string>()
  const avisosVistos = async (): Promise<string> => {
    for (const texto of await avisos.allInnerTexts()) vistos.add(texto.trim())
    return [...vistos].join(' | ')
  }
  await expect.poll(avisosVistos, { timeout: ESPERA, message: 'o aviso deveria dizer que o guarda vai ver e quem ouviu' }).toContain(`${GUARDA} ouviu claro e vai ver. ${BIA} ouviu.`)
  await expect(jogadora.getByText(/Um ruído/).first(), 'a Bia deveria receber o mesmo barulho, só a direção').toBeVisible({ timeout: ESPERA })
  expect(errosDoMestre, 'o app do mestre não deveria dar erro no Ruído').toEqual([])
})
