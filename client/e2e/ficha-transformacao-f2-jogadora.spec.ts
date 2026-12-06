// JORNADA SÓ POR CLIQUES DA F2 DE TELA (docs/design/transformacoes/PLANO.md, pendências 4 e 23), na tela da jogadora
// pela LAN:
//  - 4: a ficha dela tem uma técnica de texto (Corte Largo) e uma forma de texto (Pele de Ferro) na lista Habilidades; o
//    valor de cada linha "Rótulo: valor" começa no mesmo x nos dois cartões (a coluna dos rótulos é fixa).
//  - 23: ela abre o Urso no editor pela ficha dela; na parte "Como acaba", os segmentos "alguns turnos | até desligar"
//    não mostram o círculo do rádio (o rádio de verdade fica por baixo, escondido, como na tela do mestre).
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de
// store nem dispatchEvent: clique e texto; as medidas são as caixas que o navegador desenhou.
//
// VERMELHO (antes do conserto da 23): ver o comentário do passo da 23 e o PLANO ("F2 de tela: o que entrou").
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch, e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/ficha-transformacao-f2-jogadora.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Locator } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { esperaAColunaFixa, fichaDoCartaoUnico, FORMA_MONTADA } from './helpers/cartaoUnico'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'TRFF2T'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Cartao Unico'
const ID_CENA = 'scene_cartao'
const CHAVE_DO_MAPA = 'map_cartao'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const PASTA_DE_MAPAS = 'pasta_cartao'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/transformacoes/provas'
const FICHA = fichaDoCartaoUnico()
/** O rádio escondido para o leitor de tela é uma caixa de 1 px (`.lb-sr-only`); o círculo à vista tem uns 13 px. */
const LADO_DO_ESCONDIDO = 1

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
  const aventura = { version: 1, id: 'adv_cartao', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'TESTE-CLAUDE' }], mapas: [{ chave: CHAVE_DO_MAPA, pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** A caixa que o navegador desenhou para o controle cabe em 1 px (escondida para a vista, presente para o leitor). */
async function esperaEscondido(controle: Locator, oQue: string): Promise<void> {
  const caixa = await controle.boundingBox()
  if (caixa === null) throw new Error(`${oQue}: sem caixa na tela`)
  expect(Math.max(caixa.width, caixa.height), `${oQue} deveria ficar escondido (caixa de ${caixa.width}×${caixa.height} px)`).toBeLessThanOrEqual(LADO_DO_ESCONDIDO)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora lê a técnica e a forma de texto com a coluna fixa e, no editor da forma, os segmentos não mostram o rádio', async ({ page: mestre, browser, baseURL }) => {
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

  // Pendência 4: Ficha › Habilidades: a técnica e a forma de texto, cada valor no mesmo x.
  await jogadora.getByRole('button', { name: 'Ficha de personagem' }).click()
  await jogadora.getByRole('tab', { name: /^Habilidades/ }).click()
  await esperaAColunaFixa(jogadora.locator('body'))
  await jogadora.screenshot({ path: `${PROVAS}/F2-01-jogadora-tecnica-e-forma-de-texto-coluna-fixa-1280.png` })

  // Pendência 23: Editar › o Urso no editor › Acaba: os segmentos sem o círculo do rádio, e a legenda escondida.
  await jogadora.getByRole('button', { name: 'Editar', exact: true }).click()
  await jogadora.getByRole('button', { name: `Abrir ${FORMA_MONTADA} no editor` }).click()
  const editor = jogadora.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByRole('navigation', { name: 'Partes da forma' }).getByRole('button', { name: 'Acaba' }).click()
  const comoAcaba = editor.getByRole('group', { name: 'Como acaba' })
  const algunsTurnos = comoAcaba.getByRole('radio', { name: 'alguns turnos' })
  await expect(algunsTurnos).toBeAttached()
  await esperaEscondido(algunsTurnos, 'o rádio de "alguns turnos"')
  await esperaEscondido(comoAcaba.getByRole('radio', { name: 'até desligar' }), 'o rádio de "até desligar"')
  // O clique no texto do segmento continua escolhendo (o rádio escondido segue de verdade por baixo).
  await comoAcaba.getByText('alguns turnos', { exact: true }).click()
  await expect(algunsTurnos).toBeChecked()
  await jogadora.screenshot({ path: `${PROVAS}/F2-02-editor-da-jogadora-segmentos-sem-radio-1280.png` })
})
