// JORNADA SÓ POR CLIQUES DO ITEM 11 (laboratório de mecânicas, LC-3 parte 1; PENDENCIAS das condições personalizáveis
// nº 11): a jogadora, na tela dela pela LAN, ajusta o Envenenado da técnica dela ("Ajustar só nesta habilidade", CD 12
// para 15), manda ao mestre ("Mandar ao mestre", depois o Salvar da ficha: o `personagem.editar` leva a proposta); o
// mestre acha o pedido em Livros › Condições › Condições dos jogadores e aprova. A aprovada passa para "Aprovadas nas
// fichas" e a técnica deixa de ter proposta esperando.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de
// mentira (a pasta One Piece com a ficha de jogador da Bia), a jogadora é o `player.html` inteiro noutro contexto, e só
// o transporte Rust é falso. O disco guarda o que o mestre grava ao sair (a ficha com a proposta), e o Livros lê dali.
// Nenhum setState, evaluate de store nem store direto: clique, tecla e texto.
//
// Vista VERMELHA com a proposta da jogadora largada no host (`net/edicaoDoPersonagem.ts`, o `mecanicaProposta` que
// chega pelo fio não entra no cartão; devolvido depois): a linha da falha está no PLANO do laboratório, bloco LC-3b.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch, e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lc3-condicao-da-jogadora-pela-lan.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, servidorDeDev, TAREFA_LONGA_MS } from './helpers/medirNaJornada'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'COND11'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Pedido'
const ID_CENA = 'scene_pedido'
const CHAVE_DO_MAPA = 'map_pedido'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const PASTA_DE_MAPAS = 'pasta_pedido'
const FICHA = 'Hector'
const ID_PERSONAGEM = 'p-hector'
const PUNHO = 'Punho Tóxico'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

/** A técnica de hoje (versão 6) que põe o Envenenado de fábrica por 3 turnos (a mesma da jornada E8). */
const TECNICA_DO_PUNHO = { versao: 6, acao: 'simples', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: 'Envenenado', duracao: 3 }], dano: { base: { fixo: 20 } } }

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token: Token = { id: 'tok-hector', characterId: ID_PERSONAGEM, name: FICHA, x: 5 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 40, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const punho = { id: 'cart_punho', nome: PUNHO, campos: {}, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica: TECNICA_DO_PUNHO }
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos, recursos: { hp: 800, sp: 200 }, maximos: { hp: 800, sp: 200 }, abas: { habilidades: [punho] } }]
  const aventura = { version: 1, id: 'adv_pedido', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  // A pasta de mapas com o One Piece (é ela que o Livros abre e de onde o mapa herda as fichas).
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

test('11: a jogadora ajusta o Envenenado pela LAN e manda ao mestre; o mestre aprova em Condições dos jogadores, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: true })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  await jogadoraAjustaEManda(jogadora)
  expect(rede.pedidos, 'o Salvar da ficha deveria ter levado a proposta à mesa').toContain('personagem.editar')
  await mestreAprova(mestre)
})

async function jogadoraAjustaEManda(jogadora: Page): Promise<void> {
  await jogadora.getByRole('button', { name: 'Ficha de personagem' }).click()
  await jogadora.getByRole('button', { name: 'Editar', exact: true }).click()
  await jogadora.getByRole('tab', { name: 'Habilidades' }).click()
  await jogadora.getByRole('button', { name: `Abrir ${PUNHO} no editor` }).click()
  const editor = jogadora.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByRole('button', { name: 'Ajustar só nesta habilidade' }).click()
  const condicao = jogadora.getByRole('dialog', { name: /^Envenenado \(Punho Tóxico\)/ })
  const cd = condicao.getByRole('spinbutton', { name: 'CD', exact: true }).first()
  await expect(cd).toHaveValue('12')
  await cd.click()
  await cd.press('Control+A')
  await cd.pressSequentially('15', { delay: 60 })
  await expect(cd).toHaveValue('15')
  // O dono não grava na habilidade: o botão diz que vai ao mestre.
  await expect(condicao.getByRole('button', { name: 'Salvar só nesta habilidade' })).toHaveCount(0)
  const mandar = await medir(jogadora, 'jogadora: Mandar ao mestre', () => condicao.getByRole('button', { name: 'Mandar ao mestre' }).click())
  if (!(await servidorDeDev(jogadora))) expect(mandar.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
  await condicao.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(condicao).toBeHidden()
  await expect(editor).toContainText('Na carta: Envenenado (Punho Tóxi')
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await jogadora.getByRole('button', { name: 'Salvar', exact: true }).click()
  // A resposta da mesa: o cartão volta com a proposta esperando o mestre.
  await expect(jogadora.getByText('Proposta esperando o mestre'), 'a proposta deveria voltar da mesa com a ficha').toBeVisible({ timeout: ESPERA })
  await jogadora.screenshot({ path: `${PROVAS}/LC3-01-jogadora-manda-o-envenenado-1280.png` })
}

async function mestreAprova(mestre: Page): Promise<void> {
  await mestre.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await mestre.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(mestre)
  await mestre.getByRole('button', { name: /Livros/ }).first().click()
  await mestre.getByRole('button', { name: /One Piece/ }).first().click()
  await mestre.getByRole('tablist', { name: 'Partes do livro' }).getByRole('tab', { name: /^Condições/ }).click()
  const abas = mestre.getByRole('tablist').filter({ has: mestre.getByRole('tab', { name: /^De fábrica/ }) })
  await abas.getByRole('tab', { name: /Condições dos jogadores/ }).click()
  await expect(abas.getByRole('tab', { name: /Condições dos jogadores/ })).toHaveAttribute('aria-selected', 'true')
  const pedido = mestre.getByRole('button', { name: /Envenenado \(Punho Tóxi/ }).first()
  await expect(pedido, 'o pedido da jogadora deveria aparecer em Condições dos jogadores').toBeVisible({ timeout: ESPERA })
  await pedido.click()
  const lado = mestre.getByRole('complementary', { name: /^Envenenado \(Punho Tóxi/ })
  // Quem pede é quem a mesa conhece pela ficha (`nomeDoJogadorDaFicha`): a conta, o nome ligado em Livros › Jogadores,
  // ou o nome da ficha. O "Atribuir" da LAN vale só na sessão, e a ficha da Bia não está ligada a nome nenhum.
  await expect(lado).toContainText(`Pedido de ${FICHA}, na técnica ${PUNHO}`)
  await expect(lado).toContainText('CD 15')
  await mestre.screenshot({ path: `${PROVAS}/LC3-02-mestre-ve-o-pedido-1280.png` })
  const aprovar = await medir(mestre, 'mestre: Aprovar o pedido', () => lado.getByRole('button', { name: 'Aprovar', exact: true }).click())
  if (!(await servidorDeDev(mestre))) expect(aprovar.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
  // Aprovado: sai dos Pedidos e fica nas Aprovadas nas fichas, sem o Aprovar.
  await expect(mestre.getByText('Aprovadas nas fichas')).toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByRole('button', { name: 'Aprovar', exact: true })).toHaveCount(0)
  await expect(mestre.getByText('Pedidos', { exact: true })).toHaveCount(0)
}
