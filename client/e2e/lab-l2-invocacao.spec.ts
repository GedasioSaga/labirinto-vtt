// JORNADA SÓ POR CLIQUES (L2 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §3 e §6): no
// livro, o mestre abre a ficha do Kael e muda a Armadura Viva no editor (imagem própria, 2x2, 2 por uso, desvia
// sozinho com d20 + 5, Ultra "3 vezes o comum" chamado Colosso, com imagem própria) e salva. Na Arena de testes, Kael
// invoca e as Armaduras nascem sem clique; a Rosa atira numa e ela desvia sozinha (o d20 + 5 no registro); Kael
// concentra 3 vezes e chama o Colosso, e os comuns saem. Nenhum setState: o disco é de mentira (helpers/laboratorio.ts,
// as personas do laboratório), o resto é clique, arrasto, tecla e arquivo escolhido.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
/** Duas imagens de verdade do repositório (capturas antigas do editor), só para o token ter foto própria. */
const IMAGEM_DA_ARMADURA = 'e2e/task-camadas-golden.spec.ts-snapshots/editor-casa-win32.png'
const IMAGEM_DO_COLOSSO = 'e2e/task-camadas-golden.spec.ts-snapshots/jogador-390-pincel-win32.png'
/** A carga que o Ultra da Armadura Viva exige (a peça do laboratório nasce com carga 3). */
const CONCENTRAR_ATE_O_ULTRA = 3

test('Kael muda a Armadura Viva no editor e, na Arena, as Armaduras nascem, desviam sozinhas e viram o Colosso', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB02')

  // O livro: Jogadores › Kael › Abrir ficha › Editar › Armadura Viva no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: 'Kael' }).getByRole('button', { name: 'Abrir ficha' }).click()
  const ficha = page.getByRole('dialog', { name: 'Kael' })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Armadura Viva no editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByLabel('Imagem do token', { exact: true }).setInputFiles(IMAGEM_DA_ARMADURA)
  await expect(editor.getByRole('button', { name: 'Tirar imagem do token' })).toBeVisible()
  await editor.getByRole('group', { name: 'Tamanho do token' }).getByText('2x2', { exact: true }).click()
  await editor.getByRole('spinbutton', { name: 'Quantas ao mesmo tempo' }).fill('2')
  await editor.getByRole('spinbutton', { name: 'Quantas nascem por uso' }).fill('2')
  await editor.getByRole('group', { name: 'Como desvia' }).getByText('sozinho, d20 + N', { exact: true }).click()
  await expect(editor.getByRole('spinbutton', { name: 'O N do d20 + N' })).toHaveValue('5')
  await editor.getByRole('checkbox', { name: 'Tem Ultra' }).check()
  await editor.getByRole('group', { name: 'Força do Ultra' }).getByText('N vezes o comum', { exact: true }).click()
  await editor.getByRole('textbox', { name: 'Nome do Ultra' }).fill('Colosso')
  await editor.getByLabel('Imagem do Ultra', { exact: true }).setInputFiles(IMAGEM_DO_COLOSSO)
  await expect(editor.getByRole('button', { name: 'Tirar imagem do ultra' })).toBeVisible()
  // O resto do §3.1: a Armadura nasce com a ficha de Kael (a cópia de quem invoca). Em "só estas", nada a marcar: a única
  // técnica da ficha é a própria Armadura Viva, e invocação não entra no molde. Volta para "todas" e o dono comanda.
  await editor.getByRole('group', { name: 'Molde' }).getByText('cópia de quem invoca', { exact: true }).click()
  await editor.getByRole('group', { name: 'Técnicas do molde' }).getByText('só estas', { exact: true }).click()
  await expect(editor).toContainText('A ficha do molde não tem técnica para levar (outra invocação não entra).')
  await editor.getByRole('group', { name: 'Técnicas do molde' }).getByText('todas as técnicas dela', { exact: true }).click()
  await expect(editor).not.toContainText('A ficha do molde não tem técnica para levar')
  await editor.getByRole('group', { name: 'Quem comanda' }).getByText('o dono', { exact: true }).click()
  await expect(editor).toContainText('de dano (o Golpe; 0 = só as técnicas do molde)')
  // A prévia calculada na ficha aberta: o comum tem 150 de vida e 40 de dano; o Colosso, 3 vezes isso.
  await expect(editor).toContainText('Ultra: 450 de vida, 120 de dano')
  await page.screenshot({ path: `${PROVAS}/L2-01.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(ficha).toBeHidden()

  // A Arena: Kael contra a Rosa. Ela nasce na borda da direita (10,3) e o mestre a traz ao alcance do Tiro Certeiro.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: 'Pôr Kael no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 6, row: 3 })
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // Kael invoca: as 2 Armaduras nascem no palco sem clique nenhum (a Arena as põe coladas nele).
  await vezDe(page, 'Kael')
  await invocar(page, 'Kael', /^Armadura Viva/)
  await expect(registro).toContainText('Kael invocou 2 Armadura com Armadura Viva')
  await expect(registro).toContainText('Kael: Armadura 2 entrou no mapa')

  // G1 (L2, "quem comanda: o dono"): a vez do bando de Kael joga pela TELA DO JOGADOR (o painel do bando no lugar do menu
  // da vez, sem o Dar dano do mestre): a Armadura 1 golpeia a Rosa e o dono encerra a vez do bando.
  await vezDe(page, 'Bando de Kael')
  const bando = page.locator('.pp-batalha-menu').getByRole('region', { name: /^Vez de / })
  await expect(bando).toBeVisible()
  await expect(bando.getByRole('button', { name: 'Dar dano' })).toHaveCount(0)
  const rosaNoBando = bando.getByRole('checkbox', { name: /Rosa/ })
  if (!(await rosaNoBando.isChecked())) await rosaNoBando.check()
  await bando.getByRole('button', { name: /^Atacar/ }).click()
  // A Rosa pode estar fora do alcance do Golpe: o "usar mesmo assim" da mira; e a caixa de reação dela, o mestre dispensa.
  const mesmoAssim = bando.getByRole('button', { name: 'Usar mesmo assim' })
  if (await mesmoAssim.waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false)) await mesmoAssim.click()
  const naoReagir = page.getByRole('button', { name: /^Não reagir/ }).first()
  if (await naoReagir.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await naoReagir.click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Armadura 1\b.*\bRosa/ })).toHaveCount(1)
  // H1 (fechamento 3): com o Registro aberto, o painel do bando ficava com ~576 px e a linha "Armadura 2" caía em cima
  // do texto do Registro. Agora ele tem a largura do menu da vez, presa à coluna livre à esquerda da faixa da ordem.
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  // Em 1280x800 o painel rola na altura do lugar (o clique no Atacar desceu até ele): a roda do mouse volta ao alto,
  // onde a linha "Armadura 2" caía em cima do Registro.
  await bando.hover({ position: { x: 8, y: 8 } })
  await page.mouse.wheel(0, -2000)
  await expect(bando.getByText(/^Vez de /)).toBeInViewport()
  await painelLongeDoRegistro(page, bando)
  await page.screenshot({ path: `${PROVAS}/L2-04.png` })
  await page.setViewportSize({ width: 1920, height: 1080 })
  await painelLongeDoRegistro(page, bando)
  await page.screenshot({ path: `${PROVAS}/L2-04-1920.png` })
  await page.setViewportSize({ width: 1280, height: 800 })
  await bando.getByRole('button', { name: 'Encerrar vez' }).click()
  await expect(page.locator('.bt-turno__quem')).not.toHaveText(/Bando de Kael/)

  // A Rosa atira na Armadura 1, que só existe se nasceu no palco; ela desvia sozinha com d20 + 5, sem caixa para o mestre.
  await vezDe(page, 'Rosa')
  const mira = await mirar(page, 'Rosa', 'Tiro Certeiro')
  await expect(mira.getByRole('checkbox', { name: /Armadura 2/ })).toBeVisible()
  const alvo = mira.getByRole('checkbox', { name: /Armadura 1/ })
  if (!(await alvo.isChecked())) await alvo.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  // A linha do golpe traz o d20 dela com o + 5 da peça ("d20 13+5 = 18 · esquivou", medido no 1º verde).
  await expect(registro.getByRole('listitem').filter({ hasText: /Rosa usa Tiro Certeiro em Armadura 1: .*d20 \d+\+5 = \d+/ })).toHaveCount(1)
  await page.screenshot({ path: `${PROVAS}/L2-02.png` })

  // Concentrar 3 vezes (uma por vez de Kael) e, na 4ª, o Colosso: os comuns saem da mira da Rosa.
  for (let vez = 1; vez <= CONCENTRAR_ATE_O_ULTRA; vez += 1) {
    await vezDe(page, 'Kael')
    await page.getByRole('list', { name: 'Ações de Kael' }).getByRole('button', { name: /^Concentrar/ }).click()
    await passarAVez(page)
  }
  await vezDe(page, 'Kael')
  await invocar(page, 'Kael', /^Colosso/)
  await expect(registro).toContainText('Kael invocou 1 Colosso com Armadura Viva')
  await vezDe(page, 'Rosa')
  const miraDoUltra = await mirar(page, 'Rosa', 'Tiro Certeiro')
  await expect(miraDoUltra.getByRole('checkbox', { name: /Colosso/ })).toBeVisible()
  await expect(miraDoUltra.getByRole('checkbox', { name: /Armadura/ })).toHaveCount(0)
  await page.screenshot({ path: `${PROVAS}/L2-03.png` })
})

/**
 * O painel do bando (no lugar do menu da vez) termina antes de o Registro aberto começar e nada dele vaza para o lado:
 * a borda direita da caixa do painel fica à esquerda da borda esquerda da caixa do Registro, na janela de agora.
 */
async function painelLongeDoRegistro(page: Page, painel: Locator): Promise<void> {
  const caixaDoRegistro = page.locator('.bt-faixa__registro')
  await expect(caixaDoRegistro).toBeVisible()
  // `poll`: depois de mudar a janela, a faixa e o menu se medem de novo (ResizeObserver) antes de assentar.
  await expect
    .poll(async () => {
      const doPainel = await painel.boundingBox()
      const doRegistro = await caixaDoRegistro.boundingBox()
      if (doPainel === null || doRegistro === null) return Number.POSITIVE_INFINITY
      return Math.round(doPainel.x + doPainel.width - doRegistro.x)
    }, { message: 'a direita do painel do bando passa da esquerda do Registro (px)' })
    .toBeLessThanOrEqual(0)
  // Nome comprido corta com reticências: nada do painel pede rolagem para o lado.
  expect(await painel.evaluate((caixa) => caixa.scrollWidth - caixa.clientWidth)).toBeLessThanOrEqual(0)
}

/** Passa a vez (o botão do mestre) e espera a ordem andar. */
async function passarAVez(page: Page): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  const agora = (await quem.textContent()) ?? ''
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await expect(quem).not.toHaveText(agora)
}

/** Passa a vez até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 3; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    // O bando tem vez própria ("▸ Bando de Kael"): a vez de Kael é a que começa pelo nome dele.
    if (((await quem.textContent()) ?? '').replace(/^▸\s*/, '').startsWith(nome)) return
    await passarAVez(page)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

/** Habilidades no menu da vez, a técnica de invocação na lista, a opção marcada e o Invocar. */
async function invocar(page: Page, quem: string, opcao: RegExp): Promise<void> {
  await page.getByRole('list', { name: `Ações de ${quem}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Armadura Viva/ }).first().click()
  // A opção é o rótulo do botão de rádio (o círculo é só para leitor de tela): o clique vai no texto, como o do mestre.
  await page.locator('label.bt-escolha__chip').filter({ hasText: opcao }).click()
  await page.getByRole('button', { name: /^Invocar/ }).click()
}

/** Habilidades no menu da vez e a técnica na lista: devolve a mira aberta (os alvos marcáveis). */
async function mirar(page: Page, quem: string, tecnica: string): Promise<Locator> {
  await page.getByRole('list', { name: `Ações de ${quem}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^${tecnica}`) }).first().click()
  return page.locator('form').filter({ has: page.getByRole('checkbox') }).first()
}
