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
/**
 * S0 (sobras do fechamento 4): um nome de criatura que passa da coluna de 280 px do painel do bando em 1280 (o campo
 * aceita até 24 letras, `NOME_CURTO_MAX`; em letra latina, 24 cabem). Em japonês, cada letra tem a largura de um "M":
 * o nome corta com reticências e o número do membro ("1", "2") fica à vista.
 */
const CRIATURA = '古代の鎧武者・黒鉄の守護神・百の盾'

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
  await editor.getByRole('textbox', { name: 'Nome da criatura' }).fill(CRIATURA)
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
  await expect(registro).toContainText(`Kael invocou 2 ${CRIATURA} com Armadura Viva`)
  await expect(registro).toContainText(`Kael: ${CRIATURA} 2 entrou no mapa`)

  // G1 (L2, "quem comanda: o dono"): a vez do bando de Kael joga pela TELA DO JOGADOR (o painel do bando no lugar do menu
  // da vez, sem o Dar dano do mestre): a Armadura 1 golpeia a Rosa e o dono encerra a vez do bando.
  await vezDe(page, 'Bando de Kael')
  const bando = page.locator('.pp-batalha-menu').getByRole('region', { name: /^Vez de / })
  await expect(bando).toBeVisible()
  await expect(bando.getByRole('button', { name: 'Dar dano' })).toHaveCount(0)
  const rosaNoBando = bando.getByRole('checkbox', { name: /Rosa/ })
  // A faixa "Vez de Bando de Kael" passa primeiro (os efeitos cobrem a tela); a leitura e o print são do painel depois dela.
  await expect(page.locator('.pp-batalha-efeitos[data-pulavel="sim"]')).toHaveCount(0)
  // S1 (sobras do S0): em 1280 x 800, sem rolar, o alvo da mira fica à vista acima do pé preso (Atacar e Encerrar
  // vez). Medido antes de marcar: o "check" rola o painel até o alvo e esconderia o defeito.
  await alvoAcimaDoPe(bando, 'Rosa')
  if (!(await rosaNoBando.isChecked())) await rosaNoBando.check()
  // S1: na carta do bando, na faixa da ordem, o nome comprido do membro corta e o número dele fica à vista.
  await numeroDoMembroNaCarta(page)
  // S0 (fechamento 4), em 1280 x 800 com o Registro aberto: o painel rola por dentro, mas o pé da mira (Atacar) e o
  // Encerrar vez ficam à vista em qualquer ponto da rolagem; as etiquetas do alvo ("OUTRO LADO", "vida 410/450") não
  // quebram ao meio nem vazam; o nome comprido do membro corta com reticências. `soft`: um vermelho não esconde o outro.
  await expect.soft(bando.getByRole('button', { name: /^Atacar/ }), 'o Atacar da mira do bando deveria estar à vista sem rolar').toBeInViewport({ ratio: 1 })
  await expect.soft(bando.getByRole('button', { name: 'Encerrar vez' }), 'o Encerrar vez do bando deveria estar à vista sem rolar').toBeInViewport({ ratio: 1 })
  await etiquetasInteiras(bando)
  await nomesCortados(bando)
  await page.screenshot({ path: `${PROVAS}/S0-01-bando-1280.png` })
  await bando.getByRole('button', { name: /^Atacar/ }).click()
  // A Rosa pode estar fora do alcance do Golpe: o "usar mesmo assim" da mira; e a caixa de reação dela, o mestre dispensa.
  const mesmoAssim = bando.getByRole('button', { name: 'Usar mesmo assim' })
  if (await mesmoAssim.waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false)) await mesmoAssim.click()
  const naoReagir = page.getByRole('button', { name: /^Não reagir/ }).first()
  if (await naoReagir.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await naoReagir.click()
  await expect(registro.getByRole('listitem').filter({ hasText: new RegExp(`${CRIATURA} 1\\b.*\\bRosa`) })).toHaveCount(1)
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
  // S0 (fechamento 4): o menu da vez normal, sem bando, também fica na coluna livre com o Registro aberto (as tiras e,
  // abaixo, a mira), como o painel do bando.
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const menuDaVez = page.locator('.pp-batalha-menu > .bt-vez')
  await expect(page.getByRole('list', { name: 'Ações de Rosa' })).toBeVisible()
  await longeDoRegistro(page, menuDaVez, 'o menu da vez (tiras)')
  const mira = await mirar(page, 'Rosa', 'Tiro Certeiro')
  await expect(mira.getByRole('checkbox', { name: new RegExp(`${CRIATURA} 2`) })).toBeVisible()
  const alvo = mira.getByRole('checkbox', { name: new RegExp(`${CRIATURA} 1`) })
  if (!(await alvo.isChecked())) await alvo.check()
  await longeDoRegistro(page, menuDaVez, 'a mira do menu da vez')
  // Na coluna de 280 px a mira normal também deixa as etiquetas inteiras (o "chega" desce para a linha de baixo).
  await etiquetasInteiras(mira)
  // S1: a prova que morde da regra do "chega" (arena.css, abaixo de 1444 px): ele fica embaixo do nome do alvo, que
  // assim tem a largura da linha. As etiquetas inteiras passavam mesmo com o "chega" ao lado do nome.
  await chegaEmbaixoDoNome(mira)
  await page.screenshot({ path: `${PROVAS}/S0-02-menu-da-vez-1280.png` })
  await page.getByRole('button', { name: /Enter/ }).click()
  // A linha do golpe traz o d20 dela com o + 5 da peça ("d20 13+5 = 18 · esquivou", medido no 1º verde).
  await expect(registro.getByRole('listitem').filter({ hasText: new RegExp(`Rosa usa Tiro Certeiro em ${CRIATURA} 1: .*d20 \\d+\\+5 = \\d+`) })).toHaveCount(1)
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
  await expect(miraDoUltra.getByRole('checkbox', { name: new RegExp(CRIATURA) })).toHaveCount(0)
  await page.screenshot({ path: `${PROVAS}/L2-03.png` })
})

/**
 * O painel do bando (no lugar do menu da vez) termina antes de o Registro aberto começar e nada dele vaza para o lado:
 * a borda direita da caixa do painel fica à esquerda da borda esquerda da caixa do Registro, na janela de agora.
 */
async function painelLongeDoRegistro(page: Page, painel: Locator): Promise<void> {
  await longeDoRegistro(page, painel, 'o painel do bando')
  // Nome comprido corta com reticências: nada do painel pede rolagem para o lado.
  expect(await painel.evaluate((caixa) => caixa.scrollWidth - caixa.clientWidth)).toBeLessThanOrEqual(0)
}

/** As conferências do S0 seguem depois de um vermelho, para a rodada vermelha mostrar todos de uma vez. */
const suave = expect.configure({ soft: true })

/** A borda direita da caixa fica à esquerda da borda esquerda do Registro aberto, na janela de agora. */
async function longeDoRegistro(page: Page, caixa: Locator, oQue: string): Promise<void> {
  const caixaDoRegistro = page.locator('.bt-faixa__registro')
  await expect(caixaDoRegistro).toBeVisible()
  // `poll`: depois de mudar a janela, a faixa e o menu se medem de novo (ResizeObserver) antes de assentar.
  await suave
    .poll(async () => {
      const daCaixa = await caixa.boundingBox()
      const doRegistro = await caixaDoRegistro.boundingBox()
      if (daCaixa === null || doRegistro === null) return Number.POSITIVE_INFINITY
      return Math.round(daCaixa.x + daCaixa.width - doRegistro.x)
    }, { message: `a direita de "${oQue}" passa da esquerda do Registro (px)` })
    .toBeLessThanOrEqual(0)
}

/** "OUTRO LADO" e "vida 410/450" na mira: cada etiqueta numa linha só e inteira dentro do cartaz do alvo. */
async function etiquetasInteiras(caixa: Locator): Promise<void> {
  const etiquetas = caixa.locator('.bt-alvo__lado, .bt-alvo__vida-texto')
  await expect(etiquetas.first()).toBeVisible()
  const ruins = await etiquetas.evaluateAll((todas) =>
    todas.flatMap((etiqueta) => {
      const caixaDela = etiqueta.getBoundingClientRect()
      const doCartaz = etiqueta.closest('.bt-alvo__texto')?.getBoundingClientRect()
      const quebrou = caixaDela.height > Number.parseFloat(getComputedStyle(etiqueta).fontSize) * 1.8
      const vazou = doCartaz !== undefined && caixaDela.right > doCartaz.right + 1
      const cortou = etiqueta.scrollWidth > etiqueta.clientWidth
      return quebrou || vazou || cortou ? [`${etiqueta.textContent ?? ''} (${quebrou ? 'quebrou' : vazou ? 'vazou' : 'cortou'})`] : []
    }),
  )
  suave(ruins, 'etiqueta do alvo quebrada ao meio ou cortada').toEqual([])
}

/**
 * O nome do membro maior que a coluna termina em reticências (corta, não quebra nem empurra a caixa) e o número dele
 * ("1", "2"), que é o que separa um membro do outro, fica inteiro à vista.
 */
async function nomesCortados(caixa: Locator): Promise<void> {
  const nomes = caixa.locator('.bt-opcao--membro .bt-opcao__nome')
  await expect(nomes.first()).toContainText(CRIATURA)
  const leitura = await nomes.evaluateAll((todos) =>
    todos.map((nome) => {
      const base = nome.querySelector<HTMLElement>('.bt-bando__base')
      const numero = nome.querySelector<HTMLElement>('.bt-bando__numero')
      const daLinha = nome.getBoundingClientRect()
      return {
        corta: base !== null && base.scrollWidth > base.clientWidth && getComputedStyle(base).textOverflow === 'ellipsis',
        numeroAVista: numero !== null && numero.getBoundingClientRect().width > 0 && numero.getBoundingClientRect().right <= daLinha.right + 1,
      }
    }),
  )
  suave(leitura, 'o nome comprido do membro deveria cortar com reticências e deixar o número à vista').toEqual(leitura.map(() => ({ corta: true, numeroAVista: true })))
}

/** S1: o cartaz do alvo termina acima do pé da mira (o Atacar preso), sem rolar o painel. */
async function alvoAcimaDoPe(painel: Locator, nomeDoAlvo: string): Promise<void> {
  const cartaz = painel.locator('.bt-mira .bt-alvo').filter({ hasText: nomeDoAlvo })
  const pe = painel.locator('.bt-mira__pe')
  await expect(cartaz).toBeVisible()
  await suave
    .poll(async () => {
      const doCartaz = await cartaz.boundingBox()
      const doPe = await pe.boundingBox()
      if (doCartaz === null || doPe === null) return Number.POSITIVE_INFINITY
      return Math.round(doCartaz.y + doCartaz.height - doPe.y)
    }, { message: 'o alvo da mira do bando passa por baixo do pé preso (px)' })
    .toBeLessThanOrEqual(0)
}

/** S1: na carta do bando da faixa, o nome de cada membro corta com reticências e o número dele fica inteiro à vista. */
async function numeroDoMembroNaCarta(page: Page): Promise<void> {
  const nomes = page.locator('.bt-carta[data-bando="sim"] .bt-carta__membro-nome')
  await expect(nomes.first()).toContainText(CRIATURA)
  const leitura = await nomes.evaluateAll((todos) =>
    todos.map((nome) => {
      const base = nome.querySelector<HTMLElement>('.bt-carta__membro-base')
      const numero = nome.querySelector<HTMLElement>('.bt-carta__membro-numero')
      const daLinha = nome.getBoundingClientRect()
      return {
        corta: base !== null && base.scrollWidth > base.clientWidth && getComputedStyle(base).textOverflow === 'ellipsis',
        numeroAVista: numero !== null && numero.getBoundingClientRect().width > 0 && numero.getBoundingClientRect().right <= daLinha.right + 1,
      }
    }),
  )
  suave(leitura, 'na carta do bando, o nome comprido do membro deveria cortar e deixar o número à vista').toEqual(leitura.map(() => ({ corta: true, numeroAVista: true })))
}

/**
 * S1: em cada alvo com conta, o "chega" começa abaixo do bloco do nome (nome, etiquetas e vida), na linha própria, e
 * não ao lado dele (centrado na altura do cartaz, ao lado, ele também ficava abaixo da 1ª linha do nome).
 */
async function chegaEmbaixoDoNome(mira: Locator): Promise<void> {
  const cartazes = mira.locator('.bt-alvo:has(.bt-alvo__conta)')
  await expect(cartazes.first()).toBeVisible()
  const aoLado = await cartazes.evaluateAll((todos) =>
    todos.flatMap((cartaz) => {
      const nome = cartaz.querySelector('.bt-alvo__texto')?.getBoundingClientRect()
      const conta = cartaz.querySelector('.bt-alvo__conta')?.getBoundingClientRect()
      if (nome === undefined || conta === undefined) return []
      return conta.top >= nome.bottom - 1 ? [] : [`${cartaz.querySelector('.bt-alvo__quem')?.textContent ?? ''} (chega ${Math.round(nome.bottom - conta.top)} px acima do pé do nome)`]
    }),
  )
  suave(aoLado, 'o "chega" da mira de 280 px deveria ficar embaixo do nome do alvo').toEqual([])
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
