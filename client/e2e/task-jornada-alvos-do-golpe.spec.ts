// JORNADA SÓ POR CLIQUES DO "ALVOS DO GOLPE" DA HÍBRIDA (6e0129a7, bugs de 28/11/2026): o golpe da arma Híbrida
// ganhou o teto de alvos dele, que antes não existia (o Atacar com o golpe não tinha teto, só o tiro respeitava o
// "Alvos" do item). O mestre abre o editor da Pistola-Baioneta pelo livro (Livros › One Piece › Itens), põe
// "Alvos do golpe" = 3 e salva; na Arena de testes, a Rosa (com a pistola equipada) ataca com o golpe: a mira recusa
// 4 alvos e aceita 3.
//
// Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts, as personas do laboratório e um Acervo com a
// pistola, gravado como o app grava), o resto é clique e tecla. Vista VERMELHA duas vezes e verde com o conserto: com o
// campo "Alvos do golpe" tirado do ItemDoCatalogoDialog (o mestre não acha onde pôr o 3) e com o teto do golpe tirado
// da leitura da batalha (lib/batalha/leituraDaFicha.ts: a mira aceitava os 4, sem a recusa).
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1467 npx vite --config vite.recreate.config.ts --port 1467 --strictPort
// e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-alvos-do-golpe.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { acervoVazio, serializarAcervo, type ItemDoCatalogo } from '../src/lib/acervoDeItens'
import { FICHAS_DO_LABORATORIO, rosa } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { Personagem } from '../src/lib/personagem'
import type { CarriedItem } from '../src/types/map'
import { palcoDaArena } from './helpers/laboratorio'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'Laboratório do Golpe'
const PASTA = 'C:/appdata/maps/map_lab_golpe'
const ID_CENA = 'scene_lab_golpe'
// `ID_DE_PASTA` (lib/pastasDeMapas.ts): depois de "pasta_", só letra, número e hífen.
const PASTA_DE_MAPAS = 'pasta_lab-golpe'
const CODIGO = 'GOLP01'

/** A Híbrida como estava antes do campo: o golpe sem "Alvos" (segue o do tiro, 1). */
const PISTOLA: ItemDoCatalogo = {
  id: 'item_lab_pistola_baioneta',
  nome: 'Pistola-Baioneta',
  imagem: null,
  descricao: '',
  categoria: 'Armas',
  preco: null,
  empilhavel: false,
  tipo: 'hibrida',
  ataque: { dano: 20, soma: '', acao: 'Ação Simples', alvos: 1 },
  golpe: { dano: 30, soma: '', acao: 'Ação Simples' },
  pente: { capacidade: 6, aceita: [] },
}
const TETO = 3
/** Os 4 do Lado B: um a mais que o teto. */
const INIMIGOS = ['Bastião', 'Brakka', 'Lyra', 'Sombra'] as const

/** A Rosa do laboratório com a pistola equipada (a vaga aponta o item do Acervo: a batalha lê a regra de lá). */
function rosaComAPistola(): Personagem {
  const vaga: CarriedItem = { id: 'vaga-pistola', nome: PISTOLA.nome, tipo: 'hibrida', equipado: true, itemId: PISTOLA.id }
  return { ...rosa.ficha, mochila: [vaga] }
}

function disco(): Record<string, string> {
  const personagens = FICHAS_DO_LABORATORIO.map((ficha) => (ficha.id === rosa.ficha.id ? rosaComAPistola() : ficha))
  // `mochilaMigrada` na versão de agora: a mochila já mora na ficha. Sem a marca, a migração do boneco para a ficha roda ao abrir
  // e a ficha da Rosa (sem boneco no mapa) sai com a mochila vazia (medido no 1º vermelho desta jornada).
  const aventura = { version: 1, id: 'adv_lab_golpe', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Laboratório' }], mapas: [{ chave: 'map_lab_golpe', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  const vazio = acervoVazio()
  const acervo = { ...vazio, categorias: vazio.categorias.includes(PISTOLA.categoria) ? vazio.categorias : [...vazio.categorias, PISTOLA.categoria], itens: [PISTOLA] }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_lab_golpe', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
    'C:/appdata/itens/itens.json': serializarAcervo(acervo),
  }
}

test('o mestre põe Alvos do golpe = 3 na Híbrida e, na Arena, a mira do golpe recusa 4 alvos e aceita 3', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, CODIGO)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()

  // 1. O editor da pistola, pelo livro: Itens › a linha da pistola › Editar.
  await page.getByRole('tab', { name: 'Itens' }).click()
  // A linha é uma opção da lista "Itens". Um botão com o nome da pistola é o "Tirar" do "Nas mochilas" (o 1º vermelho
  // desta jornada clicou nele e esvaziou a mochila da Rosa).
  await page.getByRole('listbox', { name: 'Itens' }).getByRole('option', { name: new RegExp(`^${PISTOLA.nome}`) }).click()
  const escolhida = page.getByRole('complementary', { name: 'A escolhida' })
  await expect(escolhida.getByRole('heading', { name: 'Nas mochilas' })).toBeVisible()
  await expect(escolhida, 'a Rosa deveria ter a pistola na mochila').toContainText('Rosa')
  await escolhida.getByRole('button', { name: 'Editar', exact: true }).click()
  const editor = page.getByRole('dialog')
  // O CampoInteiro é um campo de texto (só dígitos), não um spinbutton.
  const campo = editor.getByRole('textbox', { name: 'Alvos do golpe' })
  await expect(campo, 'o editor da Híbrida deveria ter o campo "Alvos do golpe"').toBeVisible()
  await campo.click()
  await campo.press('Control+A')
  await campo.pressSequentially(String(TETO), { delay: 30 })
  await campo.press('Tab')
  await expect(campo).toHaveValue(String(TETO))
  const salvarItem = editor.getByRole('button', { name: 'Salvar', exact: true })
  await salvarItem.click()
  // O item do Acervo fica aberto depois de gravar: o Salvar apaga ("nada mudou" desde o gravado) e o Fechar sai.
  await expect(salvarItem).toBeDisabled()
  await expect(editor.getByText(`em até ${TETO} alvos`)).toBeVisible()
  await editor.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(editor).toHaveCount(0)

  // 2. A Arena: a Rosa no Lado A, os 4 no Lado B.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado A' }).click()
  for (const nome of INIMIGOS) await page.getByRole('button', { name: `Pôr ${nome} no Lado B` }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await vezDe(page, 'Rosa')

  // 3. O golpe da pistola no Atacar, os 4 marcados na mira: recusa, com o teto dito.
  await page.getByRole('list', { name: 'Ações de Rosa' }).getByRole('button', { name: /^Atacar/ }).click()
  await page.getByRole('button', { name: /Pistola-Baioneta \(golpe\)/ }).first().click()
  for (const nome of INIMIGOS) await marcar(page.getByRole('checkbox', { name: new RegExp(nome) }))
  for (const nome of INIMIGOS) await expect(page.getByRole('checkbox', { name: new RegExp(nome) }), `${nome} deveria seguir marcado (o golpe pega até ${TETO})`).toBeChecked()
  await lancar(page)
  await expect(page.getByText(`Pistola-Baioneta (golpe) acerta no máximo ${TETO} alvos.`)).toBeVisible()

  // 4. Desmarca o 4º e lança: com 3, a mira aceita (o registro ganha a linha do golpe).
  await page.getByRole('checkbox', { name: new RegExp(INIMIGOS[3]) }).uncheck()
  await lancar(page)
  await expect(page.getByText(`acerta no máximo ${TETO} alvos`)).toHaveCount(0)
  for (let i = 0; i < TETO; i += 1) {
    const naoReagir = page.getByRole('button', { name: /^Não reagir/ }).first()
    if (await naoReagir.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await naoReagir.click()
  }
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  for (const nome of INIMIGOS.slice(0, TETO)) await expect(registro, `o golpe deveria ter pego ${nome}`).toContainText(nome)
})

async function marcar(caixa: Locator): Promise<void> {
  if (!(await caixa.isChecked())) await caixa.check()
}

/** O Lançar da mira (o botão com o Enter); fora do alcance, o "Usar mesmo assim" que a mira oferece. */
async function lancar(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Enter/ }).click()
  const mesmoAssim = page.getByRole('button', { name: 'Usar mesmo assim' })
  if (await mesmoAssim.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) await mesmoAssim.click()
}

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < INIMIGOS.length + 1; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
