// JORNADA SÓ POR CLIQUES DA LINHA 6 DA FILA DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §5 e §6 LC): a (g)
// do "Ficou da LC-3c" e o bloqueio de quem age. O mestre tem três condições criadas: a Névoa (tira vida por vez), o Pacto
// Oculto ("Não pode usar técnica") e o Segredo do Mestre. A Rosa da Bia leva a Pistola com a Bala Nebulosa, cujo "Ao
// acertar" põe a Névoa (a bala gravada antes, com 7 por vez), e a Clériga, atrás da parede, leva um amuleto com o Segredo.
// Na batalha, o mestre põe o Pacto na própria Rosa. Na vez dela, na tela da Bia: o Tiro Certeiro fica apagado com o motivo
// do Pacto; a mira da Pistola diz "Névoa (7 por vez)" sem nenhum selo de Névoa à vista; e a frase da Bala Nebulosa na
// mochila diz o que a Névoa faz ("perde 7 de vida"), não "o mestre narra". O Segredo do Mestre nunca chega à tela dela.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem store direto:
// clique, tecla e texto.
//
// COMO RODAR (vite sem HMR na porta da trilha, já de pé; o Edge da máquina):
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/comigo-bala-criada-pela-lan.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Page } from '@playwright/test'
import { brakka, cleriga, rosa } from '../src/lib/laboratorio/personas.testkit'
import { serializarCondicoes } from '../src/lib/condicoesNoDisco'
import { nomesNaFicha } from '../src/lib/condicoes/usos'
import { pecasDoItemGuardadas } from '../src/lib/itens/editorDoItem'
import type { RegraDaVaga } from '../src/lib/itens/modelo'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { CarriedItem, CondicaoPropria, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'BALA01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Bala criada'
const ID_CENA = 'scene_bala'
const CHAVE_DO_MAPA = 'map_bala'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ROSA = 'Rosa'
const BRAKKA = 'Brakka'
const CLERIGA = 'Clériga'
const NEVOA = 'Névoa'
const PACTO = 'Pacto Oculto'
const SEGREDO = 'Segredo do Mestre'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

const CONDICOES: CondicaoPropria[] = [
  { id: 'cond_nevoa', nome: NEVOA, cor: '#9aa5b1', simbolo: 'olho', regra: 'vida', n: 5 },
  { id: 'cond_pacto', nome: PACTO, cor: '#552244', simbolo: 'xis', tipo: 'negativa', pecas: [{ tipo: 'bloqueio', itens: { naoTecnica: true } }], prazo: { modo: 'ateTirar', deNovo: 'renova' } },
  { id: 'cond_segredo', nome: SEGREDO, cor: '#224455', simbolo: 'gota', regra: 'vida', n: 9 },
]

const BALA_ID = 'item_nevoa'
/** A Bala Nebulosa gravada antes das condições personalizáveis, com 7 por vez na peça; o nome pelo percurso do "Renomear". */
function regraDaBala(): RegraDaVaga {
  const deAntes: CarriedItem = { id: 'vaga_antes', nome: 'Bala Nebulosa', regra: { bala: { modo: 'soma', valor: 5 }, aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: 'Envenenado', duracao: 2, n: 7 }], 'acerto') } }
  const regra = nomesNaFicha({ ...rosa.ficha, mochila: [deAntes] }, (achado) => (achado.nome === 'Envenenado' ? NEVOA : null)).mochila?.[0]?.regra
  if (regra === undefined) throw new Error('a bala perdeu a regra')
  return regra
}

function mochilaDaRosa(): CarriedItem[] {
  const bala = regraDaBala()
  return [
    {
      id: 'vaga_pistola',
      nome: 'Pistola',
      tipo: 'fogo',
      equipado: true,
      pente: { balaId: BALA_ID, n: 6, regra: bala, nome: 'Bala Nebulosa' },
      regra: { ataque: { dano: 20, soma: 'percepcao', acao: 'Ação Simples', alvos: 1 }, pente: { capacidade: 6, aceita: [BALA_ID], recarga: { acao: 'Ação Simples', rodadas: 0 } } },
    },
    { id: 'vaga_bala', nome: 'Bala Nebulosa', itemId: BALA_ID, tipo: 'municao', quantidade: 6, empilhavel: true, regra: bala },
  ]
}

const AMULETO: CarriedItem = { id: 'vaga_amuleto', nome: 'Amuleto', tipo: 'corpo', equipado: true, regra: { aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: SEGREDO, duracao: 2 }], 'acerto') } }

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    // A Clériga fica atrás desta parede: a Bia não a vê.
    walls: [{ id: 'parede', x1: 11 * GRADE, y1: 0, x2: 11 * GRADE, y2: 10 * GRADE, blocksLight: true, blocksMove: true, door: null }],
    tokens: [token('tok-rosa', rosa.ficha.id, ROSA, 5, '#3cff00'), token('tok-brakka', brakka.ficha.id, BRAKKA, 8, '#c0392b'), token('tok-cleriga', cleriga.ficha.id, CLERIGA, 13, '#8e44ad')],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ ...rosa.ficha, tipo: 'jogador', mochila: mochilaDaRosa() }, { ...brakka.ficha, tipo: 'npc' }, { ...cleriga.ficha, tipo: 'npc', mochila: [AMULETO] }]
  const aventura = { version: 1, id: 'adv_bala', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    [`${PASTA}/condicoes.json`]: serializarCondicoes(CONDICOES),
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

/** O mestre põe a condição criada `condicao` na carta de `nome`, pelo "Pôr selo" da Mesa da batalha. */
async function porSelo(mestre: Page, nome: string, condicao: string): Promise<void> {
  const mesa = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  const carta = mesa.getByRole('button', { name: new RegExp(`^${nome} .*: menu da carta$`) })
  await carta.click()
  await mestre.getByRole('menuitem', { name: /^Pôr selo/ }).click()
  const dialogo = mestre.getByRole('dialog', { name: `Pôr selo em ${nome}` })
  await dialogo.getByRole('button', { name: /^Condição/ }).click()
  await dialogo.getByRole('dialog', { name: 'Escolher a condição' }).getByRole('option', { name: new RegExp(`^${condicao}`) }).click()
  await dialogo.getByRole('button', { name: /^Pôr / }).click()
  await expect(dialogo).toBeHidden()
  // A carta da vez (a Rosa, no cabeçalho) não leva os selos no nome: o registro da mesa diz que o selo entrou.
  await expect(mesa.getByText(`Mestre pôs ${condicao} em ${nome}`).first()).toBeVisible()
}

test('a bala da Rosa com a Névoa criada: a mira e a mochila da Bia dizem o que ela faz; o Pacto na Rosa apaga a técnica', async ({ page: mestre, browser, baseURL }) => {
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
  await livro.getByRole('button', { name: /^Iniciar com 3/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()

  // O mestre põe o Pacto Oculto (criado) na própria Rosa; nenhum selo de Névoa em ninguém.
  await porSelo(mestre, ROSA, PACTO)
  await vezDe(mestre, ROSA)
  const acoes = jogadora.getByRole('list', { name: `Ações de ${ROSA}` })

  // 1. O bloqueio de quem age: o Tiro Certeiro apagado com o motivo do Pacto, como o host recusaria.
  await acoes.getByRole('button', { name: /^Habilidades/ }).click({ timeout: ESPERA })
  await expect(jogadora.getByRole('button', { name: /^Tiro Certeiro/ }).first(), 'o Pacto Oculto na Rosa deveria apagar o Tiro Certeiro').toBeDisabled({ timeout: ESPERA })
  await expect(jogadora.getByText(`${PACTO}: não pode usar técnica`).first()).toBeVisible()
  await jogadora.screenshot({ path: `${PROVAS}/L6-01-bia-tiro-apagado-pelo-pacto-1280.png`, animations: 'disabled' })
  await jogadora.keyboard.press('Escape')

  // 2. A (g): a mira da Pistola diz a Névoa com o número como a criada o usa, sem selo de Névoa à vista.
  await acoes.getByRole('button', { name: /^Atacar/ }).click({ timeout: ESPERA })
  await jogadora.getByRole('button', { name: /^Pistola/ }).first().click()
  await expect(jogadora.getByText(`Ao acertar: ${NEVOA} (7 por vez) por 2 turnos`).first(), 'a mira deveria dizer a Névoa como a criada a usa').toBeVisible({ timeout: ESPERA })
  await jogadora.screenshot({ path: `${PROVAS}/L6-02-bia-mira-bala-nevoa-1280.png`, animations: 'disabled' })
  await jogadora.keyboard.press('Escape')

  // 3. A (g): na mochila (tecla I), a frase da Bala Nebulosa diz o que a Névoa faz.
  await jogadora.keyboard.press('Escape')
  await jogadora.keyboard.press('i')
  const inventario = jogadora.getByRole('dialog', { name: 'Inventário' })
  await expect(inventario, 'a tecla I deveria abrir a tela grande').toBeVisible({ timeout: ESPERA })
  await inventario.getByRole('grid', { name: `Itens de ${ROSA}` }).getByRole('button', { name: /^Bala Nebulosa/ }).click()
  const daNevoa = inventario.locator('.pp-inv__regras li', { hasText: NEVOA })
  await expect(daNevoa, 'a frase da bala deveria dizer o que a Névoa faz').toContainText('7 de vida', { timeout: ESPERA })
  await expect(daNevoa).not.toContainText('o mestre narra')
  await jogadora.screenshot({ path: `${PROVAS}/L6-03-bia-mochila-bala-nevoa-1280.png`, animations: 'disabled' })

  // A nevoa: o Segredo do Mestre (só a ficha da Clériga, fora da vista, o nomeia) nunca chega à tela da Bia.
  expect(await jogadora.content(), 'o Segredo da Clériga, fora da vista, não chega à tela da Bia').not.toContain(SEGREDO)
})
