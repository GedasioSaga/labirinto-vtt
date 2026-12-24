// A SALA SECRETA MOBILIADA (item 17, 24/12/2026), SÓ POR GESTO: o mestre mobilia um quarto secreto com a janela aberta
// para o corredor, onde está a Nara da Ana. Enquanto a sala é secreta, nenhum móvel chega à Ana, em 3 versões do Quarto
// cheio; tirado o segredo, os móveis chegam. A segunda metade é o que prova que a primeira não passou no vazio.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts) e o que saiu no fio do mestre para a Ana. Nenhum setState.
//
// COMO RODAR: cd client; npx playwright test e2e/mobiliar-sala-secreta.spec.ts
import { test, expect, type Page } from '@playwright/test'
import { criarMovel } from '../src/lib/doMobilia/catalogo'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { DoorState, MapData, Region, Wall } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const GRADE = 64
const LADO = 4
const SALA = { x: 6 * GRADE, y: 2 * GRADE }
const NOME_DA_SALA = 'Quarto secreto'
const AVENTURA = 'TESTE-CLAUDE Sala secreta'
const PASTA = 'C:/appdata/maps/map_secreta'
const ESPERA = 60_000
const VERSOES = 3
/** O que a Ana vê pela janela depois de tirado o segredo, medido em 24/12/2026. */
const TIPOS_PELA_JANELA = 3

/** Um ponto da sala, em casas a partir do canto dela. */
const naSala = (c: number, l: number): { x: number; y: number } => ({ x: SALA.x + c * GRADE, y: SALA.y + l * GRADE })

function parede(id: string, de: readonly [number, number], ate: readonly [number, number], door: DoorState | null = null): Wall {
  const a = naSala(...de)
  const b = naSala(...ate)
  return { id, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: true, blocksMove: true, door, material: 'madeira', thickness: 'medium', regionId: 'sala' }
}

function mapa(): MapData {
  const sala: Region = {
    id: 'sala',
    tag: 'sala',
    fillColor: '#8a6a44',
    fillPattern: 'solid',
    secret: true,
    data: {},
    room: { shape: 'rect', name: NOME_DA_SALA },
    points: [naSala(0, 0), naSala(LADO, 0), naSala(LADO, LADO), naSala(0, LADO)],
  }
  return {
    ...createEmptyMap('map_secreta', AVENTURA, 18, 13, GRADE),
    regions: [sala],
    walls: [
      parede('norte', [0, 0], [LADO, 0]),
      parede('leste-1', [LADO, 0], [LADO, 1.5]),
      parede('janela', [LADO, 1.5], [LADO, 2.5], { open: true, locked: false, kind: 'normal' }),
      parede('leste-2', [LADO, 2.5], [LADO, LADO]),
      parede('sul', [LADO, LADO], [1, LADO]),
      parede('porta', [1, LADO], [0, LADO], { open: false, locked: false, kind: 'normal', secret: true }),
      parede('oeste', [0, LADO], [0, 0]),
    ],
    props: [
      { ...criarMovel('bau', naSala(3.5, 3.5), GRADE, 'do-mestre'), playerLabel: 'Baú do capitão', secret: true },
      criarMovel('caixa', naSala(1.5, 1.5), GRADE, 'solta'),
    ],
    tokens: [{ id: 'nara', characterId: null, name: 'Nara', x: 12.5 * GRADE, y: 4 * GRADE, size: 1, image: null }],
  }
}

function disco(): Record<string, string> {
  const dados = { version: 1, id: 'adv_secreta', name: AVENTURA, startSceneId: 's', scenes: [{ id: 's', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(dados),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Guarda tudo o que o mestre manda às jogadoras; tem de vir antes de a primeira entrar. */
function ouvirOFio(rede: RedeDeMentira): string[] {
  const fio: string[] = []
  const guardar = rede.sockets.set.bind(rede.sockets)
  rede.sockets.set = (id, ws) => {
    const mandar = ws.send.bind(ws)
    ws.send = (texto) => {
      fio.push(String(texto))
      mandar(texto)
    }
    return guardar(id, ws)
  }
  return fio
}

const tiposNoFio = (fio: readonly string[]): string[] => [...new Set(fio.join('').match(/"mobilia":"[a-zA-Z]+"/g) ?? [])]

async function mestreEscolheASala(mestre: Page, c: number, l: number): Promise<void> {
  const chao = naSala(c, l)
  const ponto = await naTela(mestre, chao.x, chao.y)
  await mestre.mouse.click(ponto.x, ponto.y)
  await expect(mestre.locator('#lb-room-name')).toHaveValue(NOME_DA_SALA)
}

const marcar = (mestre: Page, grupo: string, opcao: string): Promise<void> => mestre.getByRole('radiogroup', { name: grupo, exact: true }).getByRole('radio', { name: opcao, exact: true }).click()

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Mobiliar um quarto secreto: nenhum móvel chega à jogadora; tirado o segredo, eles chegam', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'MOB017', guardaAsGravacoes: true })
  const fio = ouvirOFio(rede)
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: { width: 1200, height: 850 }, espera: ESPERA })
  await mestreAtribui(mestre, 'Ana', 'Nara')
  await expect(ana.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  await ana.waitForTimeout(3_000)

  await pickTool(mestre, 'Selecionar')
  await mestreEscolheASala(mestre, 0.4, 0.4)
  await mestre.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await mestre.getByText('Ajustes do arranjo').first().click()
  await marcar(mestre, 'Quantidade de móveis', 'Cheia')
  await marcar(mestre, 'Riqueza', 'Médio')
  await marcar(mestre, 'Época', 'Medieval')
  for (let versao = 1; versao <= VERSOES; versao += 1) {
    fio.length = 0
    if (versao === 1) await marcar(mestre, 'Modelos', 'Quarto')
    else await mestre.getByRole('button', { name: 'Outra versão', exact: true }).click()
    await ana.waitForTimeout(1_500)
    expect(tiposNoFio(fio), `versão ${versao}, com o segredo`).toEqual([])
  }

  // Fechada a escolha, o mestre clica no chão livre da sala (na cama, a ficha seria a da cama) e tira o segredo.
  await mestre.keyboard.press('Escape')
  await mestre.keyboard.press('Escape')
  await mestreEscolheASala(mestre, 3.55, 2.6)
  const rotulo = mestre.getByText('Oculto para jogadores', { exact: true })
  const cabecalho = mestre.locator('.gr-ficha', { has: rotulo }).locator('.gr-ficha__cab').first()
  if ((await cabecalho.getAttribute('aria-expanded')) === 'false') await cabecalho.click()
  fio.length = 0
  await rotulo.first().click()
  await expect.poll(() => tiposNoFio(fio).length, { timeout: ESPERA, message: 'sem o segredo, os móveis vistos pela janela deveriam chegar à Ana' }).toBeGreaterThanOrEqual(TIPOS_PELA_JANELA)
})
