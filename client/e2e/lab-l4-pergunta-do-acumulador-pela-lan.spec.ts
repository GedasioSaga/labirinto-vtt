// JORNADA SÓ POR CLIQUES (L4 do laboratório de mecânicas, nº 9b, achado 5 do auditor do bloco 4; o pedido do dono de
// 27-28/11: "coloque uma opção de perguntar na batalha pois um jogador queria que só subisse quando ele acertasse o golpe
// e o personagem tivesse algo magnético"). A jogadora, na tela DELA pela LAN, vê a pergunta da Carga Magnética na mira do
// Soco Magnético, com o padrão Não marcado; responde Sim, lança, e o registro do mestre diz "+1" com a resposta dela.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira
// (a Vagna, ficha de jogador da Bia, com o Soco e a Carga; o Boneco colado), a jogadora é o `player.html` inteiro noutro
// contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem store direto: clique e texto.
//
// Vista VERMELHA com a pergunta tirada do menu (`perguntasDasSubidasNoMenu`, components/batalha/dadosDoMenu.ts, devolvido
// depois): a linha da falha está no PLANO do laboratório, bloco "Ficou da L4-ACU".
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l4-pergunta-do-acumulador-pela-lan.spec.ts --workers=1
import { test, expect, type Locator } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'ACUL05'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Carga'
const ID_CENA = 'scene_carga'
const CHAVE_DO_MAPA = 'map_carga'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Vagna'
const ID_PERSONAGEM = 'p-vagna'
const ID_NPC = 'p-boneco'
const NPC = 'Boneco'
const SOCO = 'Soco Magnético'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const PERGUNTA = /O alvo tem algo magnético\? \(Carga Magnética\)/

/** O Soco Magnético (versão 1, não erra, 25) e a Carga Magnética do kit (a mesma do Vagn das personas do laboratório). */
const MECANICA_DO_SOCO = { versao: 1, acao: 'simples', custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], dano: { base: { fixo: 25 } } }
const CARGA = {
  v: 1,
  id: 'acu_carga_magnetica',
  nome: 'Carga Magnética',
  maximo: 3,
  sobe: [{ quando: 'acerta', quanto: 1, porRodada: 1, pergunta: { texto: 'O alvo tem algo magnético?', padrao: false } }],
  desce: [{ quando: 'fimDaBatalha' }],
  ganho: { ganho: 'nada' },
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const vagna: Token = { id: 'tok-vagna', characterId: ID_PERSONAGEM, name: FICHA, x: 5 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  const boneco: Token = { id: 'tok-boneco', characterId: ID_NPC, name: NPC, x: 6 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#c0392b' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [vagna, boneco],
  }
}

function disco(): Record<string, string> {
  const soco = { id: 'cart_soco', nome: SOCO, campos: {}, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica: MECANICA_DO_SOCO, acumulador: CARGA }
  const personagens = [
    // Agilidade alta: a vez dela vem antes da do Boneco.
    { id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 40, agilidade: 60, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 500, sp: 100 }, maximos: { hp: 500, sp: 100 }, abas: { habilidades: [soco] } },
    { id: ID_NPC, tipo: 'npc', nome: NPC, atributos: { forca: 10, agilidade: 5, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }, recursos: { hp: 500, sp: 0 }, maximos: { hp: 500, sp: 0 } },
  ]
  const aventura = { version: 1, id: 'adv_carga', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora vê a pergunta da Carga na tela dela pela LAN, responde Sim, e o registro do mestre diz +1, só com cliques', async ({ page: mestre, browser, baseURL }) => {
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

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()
  const menuDela = jogadora.getByRole('list', { name: `Ações de ${FICHA}` })
  await ateAVezDela(mesaDaBatalha, menuDela)

  // Na tela DELA: Habilidades, o Soco, e a mira pergunta com o padrão (Não) marcado.
  await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  await jogadora.getByRole('button', { name: new RegExp(`^${SOCO}`) }).first().click()
  const mira = jogadora.locator('form.bt-mira')
  const pergunta = mira.getByRole('group', { name: PERGUNTA })
  await expect(pergunta, 'a jogadora deveria ver a pergunta do acumulador na mira dela').toBeVisible()
  await expect(pergunta.getByRole('radio', { name: 'Não' })).toBeChecked()
  // ACU 5 (o achado da prova L4-ACU-01): o golpe que não erra nos inimigos não é Buff na mira, nem "você e aliados".
  await expect(mira, 'o Soco (não erra, nos inimigos) não deveria virar Buff na mira').not.toContainText('Buff: ninguém reage')
  await expect(mira).toContainText('Não erra: o alvo não reage')
  await pergunta.getByText('Sim', { exact: true }).click()
  await expect(pergunta.getByRole('radio', { name: 'Sim' })).toBeChecked()
  await jogadora.waitForTimeout(600)
  await jogadora.screenshot({ path: `${PROVAS}/L4-ACU-03-jogadora-lan-pergunta-1280.png` })
  await mira.getByRole('button', { name: /Enter/ }).click()

  // No mestre: a última linha do registro, na Mesa da batalha, diz +1 com a resposta dela.
  const linha = mesaDaBatalha.getByText(/Vagna usa Soco Magnético em Boneco: .*\(Carga Magnética \+1 \(«O alvo tem algo magnético\?» Sim\)\)/).first()
  await expect(linha, 'o registro do mestre deveria dizer +1 com o Sim da jogadora').toBeVisible({ timeout: ESPERA })
})

/** Passa a vez pela Mesa da batalha do mestre até o menu da vez dela aparecer (a ordem sai das iniciativas). */
async function ateAVezDela(mesaDaBatalha: Locator, menuDela: Locator): Promise<void> {
  const passar = mesaDaBatalha.getByRole('button', { name: 'Passar a vez' })
  for (let vezes = 0; vezes < 3; vezes += 1) {
    if (await menuDela.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) return
    await passar.click()
  }
  await expect(menuDela).toBeVisible({ timeout: ESPERA })
}
