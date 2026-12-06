// JORNADAS SÓ POR CLIQUES DA M3b-2 DAS TRANSFORMAÇÕES (docs/design/transformacoes/PLANO.md, pendências 10 e 27).
//
// 1. Os lobos (D4): no livro, o mestre abre a ficha do Kael Dragão, cria a Transformação "Caçada" (Ligar e manter, +1
//    ação) e põe a peça Invocação: o Lobo, no máximo 2 ao mesmo tempo, "enquanto a forma estiver ligada", "chama um a
//    cada ataque" e "O 1º golpe de cada um dá outro dano" (35; pendência 27). Na Arena de testes, o Kael liga a Caçada
//    pelo menu Transformação, bate duas vezes na Rosa (HP 450) com a Patada e os 2 Lobos entram no mapa; na vez do bando, o
//    1º golpe do Lobo 1 dá 35; de volta ao Kael, ele desfaz a forma e os Lobos somem.
// 2. O editor (D3, D6): a Transformação "Despertar do Dragão" pelo tipo Despertar ("Liga sozinha quando a vida cai abaixo
//    de N%", que o mestre sobe para 40%) e o Escudo da forma igual à Resistência. Salva: a aba Habilidades ganha a Passiva
//    "Despertar do Dragão: liga sozinha", com o chip "da forma Despertar do Dragão".
//
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts), o resto é clique e tecla.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacao-lobos.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/transformacoes/provas'
const KAEL = 'Kael Dragão'
const CACADA = 'Caçada'
const LOBO = 'Lobo'
const DESPERTAR = 'Despertar do Dragão'

test('o mestre monta a Caçada com o Lobo a cada ataque e, na Arena, os 2 Lobos entram e somem quando a forma é desfeita', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABM3B2')

  const ficha = await abrirAFichaEmEdicao(page)
  await ficha.getByRole('tab', { name: /^Transformações/ }).click()
  await ficha.getByRole('button', { name: '+ Transformação' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByLabel('Nome', { exact: true }).fill(CACADA)

  // Pôr peça › Invocação: o Lobo, 2 ao mesmo tempo, enquanto a forma, um a cada ataque, o 1º golpe com 35.
  await editor.getByRole('group', { name: 'Pôr peça' }).getByRole('button', { name: /^Invocação/ }).click()
  await editor.getByRole('textbox', { name: 'Nome da criatura' }).fill(LOBO)
  await editor.getByRole('spinbutton', { name: 'Quantas ao mesmo tempo' }).fill('2')
  await editor.getByRole('group', { name: 'Quanto dura' }).locator('label').filter({ hasText: 'enquanto a forma estiver ligada' }).click()
  await editor.getByRole('checkbox', { name: 'chama um a cada ataque com a forma ligada (até o máximo)' }).check()
  const primeiroGolpe = editor.getByRole('checkbox', { name: 'O 1º golpe de cada um dá outro dano' })
  await primeiroGolpe.check()
  await expect(primeiroGolpe).toBeChecked()
  const danoDoPrimeiro = editor.getByRole('spinbutton', { name: 'Dano do 1º golpe' })
  await danoDoPrimeiro.fill('35')
  await danoDoPrimeiro.press('Tab')
  await expect(editor.getByText('no 1º golpe; depois, o dano de cima')).toBeVisible()
  await primeiroGolpe.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/M3b2-01-editor-lobo-a-cada-ataque-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: o Kael Dragão contra a Rosa (HP 450: ela segue de pé para o Lobo); ele liga a Caçada e bate duas vezes (a forma dá +1 ação).
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${KAEL} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  await vezDe(page, KAEL)
  await abrirAForma(page)
  const painel = page.getByRole('form', { name: CACADA })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden()
  await golpearComAPatada(page)
  await golpearComAPatada(page)
  // Cada Patada chama 1 Lobo (o "a cada ataque"), e os 2 entram no mapa.
  const doKael = registro.getByRole('listitem').filter({ hasText: `${KAEL}: ${LOBO}` })
  await expect(doKael.filter({ hasText: `${LOBO} 1 entrou no mapa` })).toHaveCount(1)
  await expect(doKael.filter({ hasText: `${LOBO} 2 entrou no mapa` })).toHaveCount(1)
  await page.screenshot({ path: `${PROVAS}/M3b2-02-arena-dois-lobos-1280.png` })

  // O 1º golpe do Lobo 1 (pendência 27, D4): 35, o dano do 1º golpe, e não os 20 de cima.
  await vezDe(page, `Bando de ${KAEL}`)
  const bando = page.getByRole('region', { name: `Vez de Bando de ${KAEL}` })
  await expect(bando.getByRole('radio', { name: new RegExp(`^${LOBO} 1 `) })).toBeChecked()
  // Se a mira do bando abrir sem a Rosa na lista, o "Mostrar todos" a traz.
  const mostrarTodos = bando.getByRole('button', { name: /^Mostrar todos/ })
  if ((await mostrarTodos.count()) > 0) await mostrarTodos.click()
  const rosaNoBando = bando.getByRole('checkbox', { name: /Rosa/ })
  if (!(await rosaNoBando.isChecked())) await rosaNoBando.check()
  await bando.getByRole('button', { name: /^Atacar/ }).click()
  await semAlcanceNemReacao(page)
  await expect(registro.getByRole('listitem').filter({ hasText: new RegExp(`${LOBO} 1 usa .* em Rosa.*: 35 ·`) })).toHaveCount(1)
  await bando.getByRole('button', { name: 'Encerrar vez' }).click()

  // Desfeita a forma, os Lobos somem.
  await vezDe(page, KAEL)
  await abrirAForma(page)
  await painel.getByRole('button', { name: /^Desfazer a forma/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: `desfaz ${CACADA}` }).filter({ hasText: `${LOBO} 1, ${LOBO} 2 saíram do mapa` })).toHaveCount(1)
  await page.screenshot({ path: `${PROVAS}/M3b2-03-arena-lobos-somem-1280.png` })
})

test('o mestre monta o Despertar do Dragão pelo tipo Despertar, com o Escudo igual à Resistência, e a Passiva por baixo aparece', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABM3B2D')

  const ficha = await abrirAFichaEmEdicao(page)
  await ficha.getByRole('tab', { name: /^Transformações/ }).click()
  await ficha.getByRole('button', { name: '+ Transformação' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByLabel('Nome', { exact: true }).fill(DESPERTAR)

  // O tipo Despertar: liga sozinha com a vida abaixo de 30%, 1 vez por batalha; o mestre sobe para 40%.
  const despertar = editor.getByRole('group', { name: 'Começar de um tipo' }).getByRole('button', { name: 'Despertar', exact: true })
  await despertar.click()
  await expect(despertar).toHaveAttribute('aria-pressed', 'true')
  await expect(editor.getByRole('combobox', { name: 'Liga sozinha quando' })).toHaveValue('vidaAbaixo')
  const abaixoDe = editor.getByRole('spinbutton', { name: 'Vida abaixo de (%)' })
  await expect(abaixoDe).toHaveValue('30')
  await abaixoDe.fill('40')
  await abaixoDe.press('Tab')
  await expect(editor.getByRole('group', { name: 'Quantas vezes liga sozinha' }).getByRole('radio', { name: '1 vez por batalha' })).toBeChecked()

  // Status temporário: o Escudo da forma igual à Resistência de quem liga.
  await editor.getByRole('checkbox', { name: 'Escudo da forma' }).check()
  await editor.getByRole('group', { name: 'Quanto de Escudo vem de' }).locator('label').filter({ hasText: 'um atributo' }).click()
  await editor.getByRole('combobox', { name: 'Escudo igual a' }).selectOption({ label: 'Resistência' })
  const frase = editor.getByRole('region', { name: 'O que o app vai fazer' })
  // VERMELHO (visto em 06/12, antes do conserto em resumo.ts): a frase dizia só "liga sozinha pelo gatilho dela (a Passiva
  // por baixo)", sem o quando (`Expected substring: "...abaixo de 40%..."`).
  await expect(frase).toContainText('liga sozinha quando a vida do dono cair abaixo de 40% (uma vez por batalha)')
  await expect(frase).toContainText('Escudo da forma igual a Resistência de quem liga')
  await editor.getByRole('combobox', { name: 'Escudo igual a' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/M3b2-04-editor-despertar-escudo-da-resistencia-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()

  // A Passiva por baixo, na aba Habilidades, com o chip da forma.
  await ficha.getByRole('tab', { name: /^Habilidades/ }).click()
  const passiva = ficha.getByRole('listitem').filter({ hasText: `${DESPERTAR}: liga sozinha` })
  await expect(passiva).toHaveCount(1)
  await expect(passiva).toContainText(`da forma ${DESPERTAR}`)
})

/** Jogadores › Kael Dragão › Abrir ficha › Editar: a ficha em edição. */
async function abrirAFichaEmEdicao(page: Page) {
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  return ficha
}

/** Abre o painel da Caçada pelo menu Transformação. */
async function abrirAForma(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Transformação/ }).first().click()
  await page.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${CACADA}`) }).click()
}

/** Habilidades › Patada › a Rosa marcada › Enter; o "usar mesmo assim" do alcance e o "não reagir" da Rosa, se vierem. */
async function golpearComAPatada(page: Page): Promise<void> {
  await page.getByRole('list', { name: `Ações de ${KAEL}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Patada/ }).first().click()
  const mira = page.locator('form').filter({ has: page.getByRole('checkbox') }).first()
  const rosa = mira.getByRole('checkbox', { name: /Rosa/ })
  if (!(await rosa.isChecked())) await rosa.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await semAlcanceNemReacao(page)
}

/** O "usar mesmo assim" da mira (a Rosa longe) e a caixa de reação dela, que o mestre dispensa, quando aparecem. */
async function semAlcanceNemReacao(page: Page): Promise<void> {
  const mesmoAssim = page.getByRole('button', { name: 'Usar mesmo assim' })
  if (await mesmoAssim.waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false)) await mesmoAssim.click()
  const naoReagir = page.getByRole('button', { name: /^Não reagir/ }).first()
  if (await naoReagir.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await naoReagir.click()
}

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
