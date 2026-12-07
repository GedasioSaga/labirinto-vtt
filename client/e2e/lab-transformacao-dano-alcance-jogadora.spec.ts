// JORNADA SÓ POR CLIQUES DA LACUNA 1 DA FILA 0.6.27 (item 35 das transformações, docs/design/transformacoes/PLANO.md): a
// prévia da JOGADORA pela LAN com a forma ligada. A Bia joga o Kael (o Kael Dragão do laboratório, com a forma "Fúria
// Rubra": Dano +20 e Alcance +2, montada como o editor monta). Na vez dele, ela liga a forma pelo menu dela e abre a
// Patada (20 de dano) na Rosa, a 3 casas: a prévia diz "chega 40" e a mira avisa o Alcance 2 casas maior pela forma. A mira
// da tela dela conta o Alcance pela mesma função do host e do mestre (`mudancasDoAlcanceNaTela`, em BatalhaDoJogador.tsx).
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate, dispatchEvent nem
// store: clique, tecla e texto. Fichas e números inventados (as personas do laboratório).
//
// VERMELHO: por mutação (a tela da jogadora sem o Alcance da forma), log em tmp/fila-0627/vermelhos/ (fora do git).
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch, e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1747 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacao-dano-alcance-jogadora.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Page } from '@playwright/test'
import { formaMontada, kaelDragao, rosa } from '../src/lib/laboratorio/personas.testkit'
import type { Personagem } from '../src/lib/personagem'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'TR35JG'
const BIA = 'Bia'
const KAEL = 'Kael'
const NPC = 'Rosa'
const FORMA = 'Fúria Rubra'
const AVENTURA = 'TESTE-CLAUDE Forma da jogadora'
const ID_CENA = 'scene_forma_jogadora'
const CHAVE_DO_MAPA = 'map_forma_jogadora'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/transformacoes/provas'

/** O Kael Dragão do laboratório como ficha de jogador "Kael", com a Fúria Rubra no lugar do Fogo 1 e 2 e sem o Sopro (que pede o Fogo 1). */
function kael(): Personagem {
  const dragao = kaelDragao.ficha
  const pecas = formaMontada(FORMA, dragao, { mods: [{ atributo: 'dano', valor: 20 }, { atributo: 'alcance', valor: 2 }] })
  // O `formaMontada` não grava os modificadores no cartão; o Salvar do editor grava (`modificadoresDaPecaDaForma`): aqui, à mão, os mesmos.
  const furia = { ...pecas, modificadores: [{ atributo: 'dano', delta: 20 }, { atributo: 'alcance', delta: 2 }] }
  const abas = Object.fromEntries(Object.entries(dragao.abas).map(([aba, cartoes]) => [aba, cartoes.filter((cartao) => cartao.nome !== 'Sopro')]))
  return { ...dragao, nome: KAEL, tipo: 'jogador', abas: { ...abas, transformacoes: [furia] }, cartoesAtivos: [] }
}

/** O Kael na casa 5 e a Rosa na 8, na mesma linha: 3 casas, fora da Patada sem a forma. */
function mapa(ficha: Personagem): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const doKael: Token = { id: 'tok-kael', characterId: ficha.id, name: KAEL, x: 5 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  const daRosa: Token = { id: 'tok-rosa', characterId: rosa.ficha.id, name: NPC, x: 8 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#c0392b' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [doKael, daRosa],
  }
}

function disco(ficha: Personagem): Record<string, string> {
  const doMestre = { ...rosa.ficha, tipo: 'npc' }
  const aventura = { version: 1, id: 'adv_forma_jogadora', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [ficha, doMestre], mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(ficha)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** O mestre passa a vez (Mesa da batalha) até a de `nome`. */
async function vezDe(mestre: Page, nome: string): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('a jogadora liga a Fúria Rubra pela LAN e a prévia da Patada chega a 40, com o Alcance 2 casas maior pela forma', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(kael()), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, KAEL)

  // O mestre começa a batalha com as duas fichas do mapa e passa até a vez do Kael.
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()
  await vezDe(mestre, KAEL)
  const acoes = jogadora.getByRole('list', { name: `Ações de ${KAEL}` })
  await expect(acoes).toBeVisible({ timeout: ESPERA })

  // A Bia liga a Fúria Rubra pelo menu dela.
  await acoes.getByRole('button', { name: /^Transformação/ }).click()
  await jogadora.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${FORMA}`) }).click()
  const painel = jogadora.getByRole('form', { name: FORMA })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden({ timeout: ESPERA })

  // A Patada com a forma ligada, na tela dela: a prévia com o +20 da forma e o Alcance 2 casas maior.
  await expect(acoes).toBeVisible({ timeout: ESPERA })
  await acoes.getByRole('button', { name: /^Habilidades/ }).click()
  await jogadora.getByRole('button', { name: /^Patada/ }).first().click()
  const mira = jogadora.locator('form').filter({ has: jogadora.getByRole('checkbox') }).first()
  const daRosa = mira.getByRole('checkbox', { name: new RegExp(NPC) })
  if (!(await daRosa.isChecked())) await daRosa.check()
  // As duas provas são `soft`: o vermelho diz de uma vez se falta o Dano, o Alcance ou os dois.
  await expect.soft(mira.getByText(/chega 40$/), 'a prévia da jogadora deveria somar o Dano +20 da forma na Patada de 20').toBeVisible({ timeout: ESPERA })
  const aviso = jogadora.locator('.bt-mira__alcance-aviso')
  await expect.soft(aviso, 'a mira da jogadora deveria avisar o Alcance maior pela forma').toHaveText(new RegExp(`^Alcance \\d+ → \\d+ \\(${FORMA}\\)$`))
  const [antes, depois] = ((await aviso.textContent()) ?? '').match(/\d+/g)?.map(Number) ?? []
  expect(depois - antes, 'a forma de Alcance +2 deveria levar a Patada 2 casas mais longe').toBe(2)
  await jogadora.screenshot({ path: `${PROVAS}/item35-03-jogadora-previa-e-alcance-pela-lan-1280.png` })
})
