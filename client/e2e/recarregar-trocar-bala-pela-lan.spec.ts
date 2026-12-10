// JORNADA SÓ POR CLIQUES DO RECARREGAR / TROCAR BALA NA VEZ (docs/design/itens-rework/PLANO.md, E6a: "trocar de bala
// conta como recarga"). Pedido da sessão de 09/12/2026: o Vincent tinha bala perfurante na mochila e nada na batalha
// deixava recarregar com ela (a mira só lista a bala do pente). A Rosa da Bia leva a Pistola com 3 Bala de Prata no pente
// e, na mochila, 10 Prata e 8 Bala Perfurante (a bala perfurante liga o Perfurante). Na vez dela, na tela da Bia: Atacar,
// "Recarregar / Trocar bala" da Pistola, a Bala Perfurante; o pente passa a "6 de 6 · Bala Perfurante" e a Ação Simples
// é gasta (a Pistola apaga). Na vez seguinte dela, a mira da Pistola lista a Perfurante, marcada, com o Perfurante
// ligado. O registro da mesa do mestre diz a troca.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem store direto:
// clique, tecla e texto. Fichas e itens inventados.
//
// COMO RODAR (vite sem HMR na porta da trilha, já de pé; o Edge da máquina):
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/recarregar-trocar-bala-pela-lan.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Page } from '@playwright/test'
import { brakka, rosa } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { CarriedItem, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'RECA01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Trocar bala'
const ID_CENA = 'scene_trocar_bala'
const CHAVE_DO_MAPA = 'map_trocar_bala'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ROSA = 'Rosa'
const BRAKKA = 'Brakka'
const PRATA = 'item_prata_teste'
const PERFURANTE = 'item_perfurante_teste'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000

function mochilaDaRosa(): CarriedItem[] {
  return [
    {
      id: 'vaga_pistola',
      nome: 'Pistola',
      tipo: 'fogo',
      equipado: true,
      pente: { balaId: PRATA, n: 3, nome: 'Bala de Prata' },
      regra: { ataque: { dano: 20, soma: 'percepcao', acao: 'Ação Simples', alvos: 1 }, pente: { capacidade: 6, aceita: [PRATA, PERFURANTE], recarga: { acao: 'Ação Simples', rodadas: 0 } } },
    },
    { id: 'vaga_prata', nome: 'Bala de Prata', itemId: PRATA, tipo: 'municao', quantidade: 10, empilhavel: true, regra: { bala: { modo: 'soma', valor: 5 } } },
    { id: 'vaga_perfurante', nome: 'Bala Perfurante', itemId: PERFURANTE, tipo: 'municao', quantidade: 8, empilhavel: true, regra: { bala: { modo: 'soma', valor: 5, perfurante: true } } },
  ]
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-rosa', rosa.ficha.id, ROSA, 5, '#3cff00'), token('tok-brakka', brakka.ficha.id, BRAKKA, 8, '#c0392b')],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ ...rosa.ficha, tipo: 'jogador', mochila: mochilaDaRosa() }, { ...brakka.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_trocar_bala', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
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
  for (let passe = 0; passe < 5; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('na vez da Rosa, a Bia troca a Prata pela Bala Perfurante: o pente leva 6 Perfurante e a mira da Pistola lista a nova, com o Perfurante ligado', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, ROSA)

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()
  await vezDe(mestre, ROSA)

  // 1. A Bia abre o Atacar: a Pistola mostra o pente e o Recarregar / Trocar bala.
  const acoes = jogadora.getByRole('list', { name: `Ações de ${ROSA}` })
  await acoes.getByRole('button', { name: /^Atacar/ }).click({ timeout: ESPERA })
  const recargas = jogadora.getByRole('list', { name: /^Recarregar ou trocar a bala/ })
  await expect(recargas.getByText('Pente 3 de 6 · Bala de Prata'), 'o pé do Atacar deveria mostrar o pente da Pistola').toBeVisible({ timeout: ESPERA })
  await recargas.getByRole('button', { name: 'Recarregar ou trocar a bala de Pistola' }).click()

  // 2. Escolhe a Bala Perfurante (8 na mochila): o pente leva 6 dela e a Simples é gasta.
  const balas = jogadora.getByRole('list', { name: /^Bala para o pente de Pistola/ })
  await expect(balas.getByRole('button', { name: 'Bala de Prata, 10 na mochila, no pente' })).toBeVisible()
  await balas.getByRole('button', { name: 'Bala Perfurante, 8 na mochila' }).click()
  await expect(recargas.getByText('Pente 6 de 6 · Bala Perfurante'), 'o pente deveria passar à Bala Perfurante').toBeVisible({ timeout: ESPERA })

  // A recarga gastou a Ação Simples: a Pistola fica apagada até a próxima vez dela.
  const pistola = jogadora.getByRole('button', { name: /^Pistola/ }).first()
  await expect(pistola, 'a recarga deveria gastar a Ação Simples').toBeDisabled()

  // 3. Na vez seguinte da Rosa, a mira da Pistola lista a Bala Perfurante, marcada, e ela liga o Perfurante.
  await vezDe(mestre, BRAKKA)
  await vezDe(mestre, ROSA)
  await acoes.getByRole('button', { name: /^Atacar/ }).click({ timeout: ESPERA })
  await pistola.click()
  await expect(jogadora.getByRole('radio', { name: /Bala Perfurante/ }), 'a mira deveria listar a bala nova').toBeChecked({ timeout: ESPERA })
  await expect(jogadora.getByRole('radio', { name: /Bala de Prata/ })).toHaveCount(0)
  await jogadora.getByRole('button', { name: 'Ajustar' }).click()
  await expect(jogadora.getByRole('switch', { name: 'Perfurante' }), 'a bala perfurante deveria ligar o Perfurante').toBeChecked()

  // 4. O registro da mesa do mestre diz a troca.
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  const botaoDoRegistro = mesaDaBatalha.getByRole('button', { name: /^Registro/ })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = mesaDaBatalha.getByRole('list', { name: /^Registro da batalha/ })
  await expect(registro.getByRole('listitem').filter({ hasText: 'Rosa trocou a bala de Pistola: 3 Bala de Prata voltaram à mochila' }).first()).toBeVisible({ timeout: ESPERA })
})
