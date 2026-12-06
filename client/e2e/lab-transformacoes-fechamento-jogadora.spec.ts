// JORNADA SÓ POR CLIQUES DO FECHAMENTO DAS TRANSFORMAÇÕES (docs/design/transformacoes/PLANO.md, pendências 5 e 21): a
// jogadora, na tela dela pela LAN, lê a forma do Kael Fera (o Urso montado) no cartão único da ficha (o tipo embaixo do
// nome e o quadro MECÂNICA, sem o quadrado da inicial). Depois abre o Urso no editor pela ficha dela (o caminho da
// proposta, `mecanicaProposta`) e anda pelas partes da forma com o teclado: Enter no selo "Acaba" leva o foco ao título
// da parte "Como acaba", e o Tab seguinte cai num controle dessa parte.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de
// store nem dispatchEvent: clique, tecla e texto.
//
// SEM VERMELHO: é jornada de conferência do Fechamento (nenhum conserto atrás dela); passou na 1ª rodada, em 06/12.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch, e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacoes-fechamento-jogadora.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect } from '@playwright/test'
import { kaelFera } from '../src/lib/laboratorio/personas.testkit'
import type { Personagem } from '../src/lib/personagem'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'TRFECH'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Formas'
const ID_CENA = 'scene_formas'
const CHAVE_DO_MAPA = 'map_formas'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const PASTA_DE_MAPAS = 'pasta_formas'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/transformacoes/provas'
const FORMA = 'Urso'
/** O Kael Fera do laboratório (o Urso montado), como ficha de jogador da mesa. */
const FICHA: Personagem = { ...kaelFera.ficha, tipo: 'jogador' }

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token: Token = { id: 'tok-kael', characterId: FICHA.id, name: FICHA.nome, x: 5 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token],
  }
}

function disco(): Record<string, string> {
  const personagens = [FICHA]
  const aventura = { version: 1, id: 'adv_formas', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'TESTE-CLAUDE' }], mapas: [{ chave: CHAVE_DO_MAPA, pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora lê o Urso no cartão único pela LAN e, no editor da forma, o teclado leva o foco à parte escolhida', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  // A jornada só lê: o disco fica como o spec deu.
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA.nome)

  // Pendência 5: a ficha da jogadora pela LAN, aba Transformações: o Urso no cartão único.
  await jogadora.getByRole('button', { name: 'Ficha de personagem' }).click()
  await jogadora.getByRole('tab', { name: /^Transformações/ }).click()
  const urso = jogadora.locator('li.lb-cartao').filter({ has: jogadora.getByRole('heading', { name: FORMA, exact: true }) })
  await expect(urso.locator('.lb-cartao__tipo')).toHaveText('Transformação')
  await expect(urso.locator('.lb-mec__resumo-titulo')).toHaveText('Mecânica')
  await expect(urso.locator('.lb-cartao__imagem')).toHaveCount(0)
  await urso.scrollIntoViewIfNeeded()
  await jogadora.screenshot({ path: `${PROVAS}/F-01-ficha-da-jogadora-na-lan-forma-no-cartao-unico-1280.png` })

  // Pendência 21: Editar › o Urso no editor (pela ficha dela) › as partes da forma pelo teclado.
  await jogadora.getByRole('button', { name: 'Editar', exact: true }).click()
  await jogadora.getByRole('button', { name: `Abrir ${FORMA} no editor` }).click()
  const editor = jogadora.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByRole('navigation', { name: 'Partes da forma' }).getByRole('button', { name: 'Acaba' }).press('Enter')
  const comoAcaba = editor.getByRole('group', { name: 'Como acaba' })
  await expect(comoAcaba.getByText('Como acaba', { exact: true })).toBeFocused()
  await jogadora.keyboard.press('Tab')
  await expect(comoAcaba.locator(':focus')).toHaveCount(1)
  await jogadora.screenshot({ path: `${PROVAS}/F-02-editor-da-forma-da-jogadora-foco-em-como-acaba-1280.png` })
})
