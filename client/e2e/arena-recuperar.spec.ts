// JORNADA SÓ POR CLIQUES (pedido do dono de 30/11/2026: "na Arena não tem uma opção de só no teste o boneco recuperar a
// vida e SP e ESCUDO"). Na Arena de testes, Vincent G. e Siegfried lutam com o Golpe de Prova (30 SP, 80 de dano): o
// Vincent gasta SP e apanha (Escudo e HP). "Recuperar" no menu da carta dele enche os três (a linha no registro, e o item
// fica apagado com "Já está tudo cheio"); o Desfazer da linha volta; "Recuperar todos" na barra enche os dois. P5 (pedido
// de 30/11/2026, modo "Dois lados"): "Recupera tudo a cada rodada" no menu da carta do Vincent enche só ele na rodada nova;
// a chave "A cada rodada" da barra (a luta inteira) enche os dois numa linha. Nenhum setState, evaluate ou store: o disco
// é de mentira (helpers/mestreDeMentira.ts) com as duas fichas inventadas, o resto é clique e tecla.
import { test, expect, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import { comAs, comDano, tecnica } from '../src/lib/laboratorio/personas.testkit'
import type { Personagem } from '../src/lib/personagem'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { palcoDaArena } from './helpers/laboratorio'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = process.env.PROVAS_DO_RECUPERAR ?? ''
const AVENTURA = 'Recuperar na Arena'
const PASTA = 'C:/appdata/maps/map_recuperar'
const ID_CENA = 'scene_recuperar'
const PASTA_DE_MAPAS = 'pasta_recuperar'

/** A ficha com o Golpe de Prova: Ação Simples, 30 SP ao usar, 80 de dano, alcance 20 (o teto do editor; cobre a grade sem arrastar). */
function lutador(nome: string, agilidade: number, recursos: { hp: number; sp: number; escudo: number }): Personagem {
  const base = ficha(nome, { forca: 10, agilidade, resistencia: 10 }, recursos, {})
  const golpe = tecnica('Golpe de Prova', base, (modelo) => ({
    ...modelo,
    custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }],
    alvo: { ...modelo.alvo, alcance: 20 },
    dano: comDano(modelo, 80),
  }))
  return comAs(base, [golpe])
}

function disco(): Record<string, string> {
  const personagens = [lutador('Vincent G.', 60, { hp: 600, sp: 60, escudo: 20 }), lutador('Siegfried', 10, { hp: 900, sp: 140, escudo: 0 })]
  const aventura = { version: 1, id: 'adv_recuperar', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Recuperar' }], mapas: [{ chave: 'map_recuperar', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_recuperar', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

async function foto(page: Page, nome: string): Promise<void> {
  if (PROVAS === '') return
  // O menu da carta entra com um fade curto: a foto espera ele assentar.
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${PROVAS}/${nome}.png` })
}

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai da Agilidade. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 3; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

/** Na vez de `quem`, o Golpe de Prova em `alvo`, que não reage. */
async function golpeDeProva(page: Page, quem: string, alvo: string): Promise<void> {
  await vezDe(page, quem)
  await page.getByRole('list', { name: `Ações de ${quem}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Golpe de Prova/ }).first().click()
  const caixa = page.getByRole('checkbox', { name: new RegExp(alvo) })
  if (!(await caixa.isChecked())) await caixa.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await page.getByRole('button', { name: /^Não reagir/ }).first().click()
}

/** A carta de `nome` na ordem dos turnos ("1º Vincent G., equipe Lado A, …, HP 540 de 600, SP 30 de 60. Abre o menu da carta"). */
function cartaDe(page: Page, nome: string) {
  return page.getByRole('list', { name: 'Ordem dos turnos' }).getByRole('button', { name: new RegExp(`º ${nome.replace('.', '\\.')},`) }).first()
}

/** Abre o menu da carta de `nome` (o clique na carta). */
async function menuDaCarta(page: Page, nome: string) {
  await cartaDe(page, nome).click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  return menu
}

test('na Arena, Recuperar na carta enche HP, SP e Escudo com Desfazer, e Recuperar todos enche os dois lados', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'REC01')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  const salvarESair = page.getByRole('alertdialog').getByRole('button', { name: 'Salvar e sair' })
  if (await salvarESair.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await salvarESair.click()
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: 'Pôr Vincent G. no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Siegfried no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  // Exato: o Desfazer da linha "Recuperar todos: …" também tem o texto no nome.
  const recuperarTodos = page.getByRole('button', { name: 'Recuperar todos', exact: true })

  // 0) Todos cheios: "Recuperar todos" apagado.
  await expect(recuperarTodos).toHaveAttribute('aria-disabled', 'true')

  // 1) A luta: o Vincent gasta 30 SP no Siegfried; o Siegfried gasta 30 SP no Vincent (Escudo e HP descem).
  await golpeDeProva(page, 'Vincent G.', 'Siegfried')
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await golpeDeProva(page, 'Siegfried', 'Vincent G.')
  await expect(recuperarTodos).not.toHaveAttribute('aria-disabled', 'true')

  // 2) "Recuperar" na carta do Vincent: os três ao máximo, numa linha.
  const cartaDoVincent = cartaDe(page, 'Vincent G.')
  await expect(cartaDoVincent).not.toHaveAccessibleName(/HP 600 de 600, SP 60 de 60/)
  const antes = (await cartaDoVincent.getAttribute('aria-label')) ?? ''
  let menu = await menuDaCarta(page, 'Vincent G.')
  await foto(page, 'arena-recuperar-01-menu-da-carta')
  await menu.getByRole('menuitem', { name: /^Recuperar/ }).click()
  const linha = registro.getByRole('listitem').filter({ hasText: 'Vincent G. recuperou: HP 600/600, SP 60/60, Escudo 20/20' })
  await expect(linha).toBeVisible()
  await expect(cartaDoVincent).toHaveAccessibleName(/HP 600 de 600, SP 60 de 60/)
  menu = await menuDaCarta(page, 'Vincent G.')
  await expect(menu.getByRole('menuitem', { name: /^Recuperar/ })).toBeDisabled()
  await expect(menu.getByRole('menuitem', { name: /^Recuperar/ })).toContainText('Já está tudo cheio')
  await page.keyboard.press('Escape')

  // 3) O Desfazer da linha volta: o Vincent fica de novo abaixo do máximo.
  await linha.getByRole('button', { name: /^Desfazer/ }).click()
  await expect(cartaDoVincent).toHaveAttribute('aria-label', antes)
  menu = await menuDaCarta(page, 'Vincent G.')
  await expect(menu.getByRole('menuitem', { name: /^Recuperar/ })).toBeEnabled()
  await page.keyboard.press('Escape')

  // 4) "Recuperar todos": os dois lados cheios, numa linha; o botão apaga.
  await recuperarTodos.click()
  await expect(registro.getByRole('listitem').filter({ hasText: 'Recuperar todos: Vincent G. (HP 600/600, SP 60/60, Escudo 20/20) · Siegfried (HP 900/900, SP 140/140)' })).toBeVisible()
  await expect(recuperarTodos).toHaveAttribute('aria-disabled', 'true')
  await foto(page, 'arena-recuperar-02-recuperar-todos')

  // 5) P5: a chave do Vincent no menu da carta. A rodada 2 começa com ele cheio (nada); o Siegfried gasta 30 SP e bate
  // nele; a rodada 3 enche só o Vincent, numa linha curta, e o SP do Siegfried fica.
  menu = await menuDaCarta(page, 'Vincent G.')
  // L6 (sobra nº 3 da AGR): a chave é um "menuitemcheckbox" com o mesmo rótulo; ligada, a carta do Vincent mostra a marca.
  await expect(menu.getByRole('menuitemcheckbox', { name: /^Recupera tudo a cada rodada/ })).toHaveAttribute('aria-checked', 'false')
  await menu.getByRole('menuitemcheckbox', { name: /^Recupera tudo a cada rodada/ }).click()
  menu = await menuDaCarta(page, 'Vincent G.')
  await expect(menu.getByRole('menuitemcheckbox', { name: /^Recupera tudo a cada rodada/ })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /º Vincent G\., .*recupera tudo a cada rodada/ })).toBeVisible()
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await golpeDeProva(page, 'Siegfried', 'Vincent G.')
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: 'Vincent G. recuperou tudo no começo da rodada 3' })).toBeVisible()
  await expect(cartaDoVincent).toHaveAccessibleName(/HP 600 de 600, SP 60 de 60/)
  await expect(cartaDe(page, 'Siegfried')).toHaveAccessibleName(/SP 110 de 140/)

  // 6) A luta inteira: a chave "A cada rodada" da barra. Os dois gastam e apanham; a rodada 4 enche os dois numa linha.
  const aCadaRodada = page.getByRole('switch', { name: 'Recuperar todos a cada rodada' })
  await page.getByText('A cada rodada', { exact: true }).click()
  await expect(aCadaRodada).toBeChecked()
  await golpeDeProva(page, 'Vincent G.', 'Siegfried')
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await golpeDeProva(page, 'Siegfried', 'Vincent G.')
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: 'Vincent G., Siegfried recuperaram tudo no começo da rodada 4' })).toBeVisible()
  await expect(recuperarTodos).toHaveAttribute('aria-disabled', 'true')

  // 7) A chave da luta inteira mora na montagem: de volta a ela, a mesma chave está ligada.
  await page.getByRole('button', { name: 'Voltar à montagem' }).click()
  await expect(page.getByRole('switch', { name: 'Recupera tudo no começo de cada rodada' })).toBeChecked()
  await foto(page, 'arena-recuperar-03-montagem-a-cada-rodada')
})
