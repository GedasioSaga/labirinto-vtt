// A JUNÇÃO DAS FECHADURAS (docs/design/fechaduras/PLANO.md, F7; pedido de 30/11/2026: "adicionar um minigame para abrir
// portas trancadas 1-lock pick ... 2-É tipo um maquinario ... 3-... porta tecnologia que tem que colocar uma senha e
// queria pelo menos mais 3 tipos você decide"). Os 6 tipos de ponta a ponta, na mesma porta e na mesma mesa:
// o MESTRE escolhe a porta trancada na lista "Neste mapa" do livro dele, escolhe a fechadura na ficha "Fechadura" (tipo, Fácil e a opção do tipo),
// testa no "Testar a fechadura" (a tela do tipo abre no editor dele) e a JOGADORA da LAN, na tela DELA, toca
// "Tentar abrir" e abre pela solução conhecida. O host confere, o mestre lê o aviso, a porta abre; o mestre fecha e
// tranca de novo e põe o tipo seguinte. Ordem: Lock pick (com o Lock pick na mochila), Mecanismo, Senha (a do mestre),
// Cofre de disco, Selo rúnico e Arrombar (por último: é o único que para o relógio da página dela).
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como as jornadas de cada tipo. SÓ cliques e gestos: o mestre
// clica no mapa e na ficha, a jogadora aperta, segura e solta. A montagem do Mecanismo e o caminho do Selo saem do que a
// tela MOSTRA (atributos), resolvidos pelo acharSolucao da lógica de cada tipo, como uma pessoa olhando. As únicas linhas
// de evaluate são as da MEDIDA de travada (helpers/medirNaJornada.ts), que não tocam o estado do app. O robô que joga
// como gente (reação de ~250 ms) fica nos testes de unidade de cada tipo.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1470 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-integracao-6-tipos.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { acharSolucao as montagemDoMecanismo, type Eixo, type Peca, type QuadroVisivel, type Sentido, type Tamanho } from '../src/fechaduras/mecanismo/logica'
import { acharSolucao as caminhoDoSelo, CONFIG_DAS_RUNAS } from '../src/fechaduras/runas/logica'
import { NOME_DA_FECHADURA } from '../src/lib/fechaduras/tipos'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS, type Medida } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'FECH07'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Fechaduras juntas'
const ID_CENA = 'scene_fechaduras'
const CHAVE_DO_MAPA = 'map_fechaduras'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
/** A porta: uma casa da parede do meio, com a ficha dela encostada. */
const Y1_DA_PORTA = 4 * GRADE
const Y2_DA_PORTA = 5 * GRADE
/** A senha que o MESTRE escreve no editor (a padrão é outra). */
const SENHA = '4271'
/** Camada 5 do teste de jogos: p95 do quadro durante a jogada. */
const P95_MAX_MS = 20
/** Arrombar: um quadro do relógio parado, o recuo de cada empurrão e a espera do fim (como fechadura-arrombar.spec.ts). */
const QUADRO_MS = 16
const DEPOIS_DO_RECUO_MS = 420
const DEPOIS_DO_FIM_MS = 800
/** Cofre: meia volta para a roda pegar e, no pior caso, uma volta inteira até o número. */
const ATE_O_CLIQUE = 6_000

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, Y1_DA_PORTA, null),
      // Trancada e SEM fechadura: quem põe a fechadura é o mestre, na jornada.
      parede('w-porta', Y1_DA_PORTA, Y2_DA_PORTA, { open: false, locked: true, kind: 'normal' }),
      parede('w-baixo', Y2_DA_PORTA, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const personagens = [
    {
      id: ID_PERSONAGEM,
      tipo: 'jogador',
      nome: FICHA,
      atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
      recursos: { hp: 100, sp: 50 },
      maximos: { hp: 100, sp: 50 },
      // O Lock pick na mochila dela (o item do núcleo, id fixo): sem ele o host recusa a fechadura de lock pick.
      mochila: [{ id: 'vaga_lockpick', itemId: 'item_lock_pick', nome: 'Lock pick', quantidade: 1 }],
    },
  ]
  const aventura = { version: 1, id: 'adv_fechaduras', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre fecha e tranca a porta (se a jogadora a abriu) e escolhe a fechadura `nome`, na Fácil. */
async function mestrePoe(mestre: Page, nome: string): Promise<void> {
  await mestre.getByRole('radiogroup', { name: 'Estado', exact: true }).getByRole('radio', { name: 'Fechada' }).click()
  const trancada = mestre.getByRole('checkbox', { name: 'Trancada', exact: true })
  if (!(await trancada.isChecked())) await trancada.click()
  await expect(trancada).toBeChecked()
  await mestre.getByRole('combobox', { name: 'Fechadura', exact: true }).selectOption({ label: nome })
  const facil = mestre.getByRole('radiogroup', { name: 'Dificuldade', exact: true }).getByRole('radio', { name: 'Fácil' })
  await facil.click()
  await expect(facil).toHaveAttribute('aria-checked', 'true')
}

/** "Testar a fechadura": a tela do tipo abre no editor do mestre (sem rede, sem consequência); ele desiste. */
async function mestreTesta(mestre: Page, nome: string, telaDoTipo: (moldura: Locator) => Locator): Promise<void> {
  await mestre.getByRole('button', { name: 'Testar a fechadura' }).click()
  const teste = mestre.getByRole('dialog', { name: 'Testar a fechadura' })
  await expect(teste).toContainText(`${nome} · Fácil`)
  await expect(telaDoTipo(teste).first(), `o "Testar a fechadura" do mestre deveria abrir a tela de ${nome}`).toBeVisible({ timeout: ESPERA })
  await teste.getByRole('button', { name: 'Desistir' }).click()
  await expect(teste).toBeHidden()
}

/** A jogadora toca "Tentar abrir" e a moldura abre com o tipo e a Fácil. */
async function jogadoraTenta(jogadora: Page, nome: string): Promise<Locator> {
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir, `com a fechadura ${nome} posta pelo mestre, a jogadora deveria ver "Tentar abrir"`).toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText(`${nome} · Fácil`)
  return moldura
}

/** O host confirmou, o mestre leu o aviso, ela fecha a moldura e a porta está aberta. */
async function portaAbriu(mestre: Page, jogadora: Page, moldura: Locator, nome: string): Promise<void> {
  await expect(moldura.getByText('A porta abriu', { exact: true }), `${nome}: o host deveria confirmar e a moldura dizer que a porta abriu`).toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A fechadura cedeu. A porta abriu.')
  await expect(mestre.getByText(new RegExp(`Bia abriu a porta\\. ${nome}, Fácil\\.`)).first(), `${nome}: o mestre deveria ler o aviso`).toBeVisible({ timeout: ESPERA })
  await moldura.getByRole('button', { name: 'Fechar' }).click()
  await expect(moldura).toBeHidden()
  await expect(jogadora.getByRole('button', { name: 'Tentar abrir' }), `${nome}: a porta aberta não oferece mais "Tentar abrir"`).toBeHidden({ timeout: ESPERA })
}

/** Lock pick: segura, solta no estalo ("Solte!"); se as folgas acabarem, "Tentar de novo" (o mestre desligou a quebra). */
async function abrirComOLockPick(jogadora: Page, moldura: Locator): Promise<void> {
  const segure = moldura.getByRole('button', { name: 'Segure para erguer o pino' })
  const solte = moldura.getByRole('button', { name: 'Solte!' })
  const abriu = moldura.getByText('A porta abriu', { exact: true })
  const deNovo = moldura.getByRole('button', { name: 'Tentar de novo' })
  await expect(segure, 'a tela do lock pick deveria ter o botão de segurar').toBeVisible({ timeout: ESPERA })
  for (let toque = 0; toque < 30 && !(await abriu.isVisible()); toque++) {
    if (await deNovo.isVisible()) {
      await deNovo.click()
      continue
    }
    if (!(await segure.isVisible())) {
      await segure.or(abriu).or(deNovo).first().waitFor({ state: 'visible', timeout: ESPERA })
      continue
    }
    await segure.hover()
    await jogadora.mouse.down()
    await solte.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined)
    await jogadora.mouse.up()
  }
  await abriu.waitFor({ state: 'visible', timeout: ESPERA })
}

/** A placa do Mecanismo como a jogadora a vê: os atributos dos eixos, da manivela, da trava e da bandeja. */
async function lerAPlaca(moldura: Locator): Promise<QuadroVisivel> {
  const caixa = moldura.locator('.fch-mec__placa-caixa')
  const numero = async (nome: string): Promise<number> => Number(await caixa.getAttribute(nome))
  const colunas = await numero('data-colunas')
  const eixos: Eixo[] = []
  for (const alvo of await moldura.locator('.fch-mec__alvo').all()) {
    eixos.push({ id: String(await alvo.getAttribute('data-eixo')), col: Number(await alvo.getAttribute('data-col')), lin: Number(await alvo.getAttribute('data-lin')) })
  }
  const pecas: Peca[] = []
  for (const [i, peca] of (await moldura.locator('.fch-mec__peca').all()).entries()) {
    pecas.push({ id: `p${i}`, tamanho: Number(await peca.getAttribute('data-peca-tamanho')) as Tamanho }) // o atributo é o tamanho que a tela desenha (1, 2 ou 3)
  }
  return {
    colunas,
    linhas: await numero('data-linhas'),
    eixos,
    manivela: { eixo: { id: 'manivela', col: 0, lin: await numero('data-manivela-lin') }, tamanho: (await numero('data-manivela-tamanho')) as Tamanho }, // idem
    trava: { eixo: { id: 'trava', col: colunas - 1, lin: await numero('data-trava-lin') }, tamanho: (await numero('data-trava-tamanho')) as Tamanho, sentido: (await numero('data-trava-sentido')) as Sentido }, // idem; o sentido é 1 ou -1
    pecas,
    // Fácil, sem a peça que falta: não há encaixe tracejado.
    encaixe: null,
  }
}

/** Mecanismo: monta a corrente lendo a placa (toca a peça na bandeja e depois o eixo) e puxa a alavanca. */
async function abrirOMecanismo(moldura: Locator): Promise<void> {
  await expect(moldura.locator('.fch-mec__alvo').first(), 'a tela do Mecanismo deveria mostrar a placa com os eixos').toBeVisible({ timeout: ESPERA })
  const montagem = montagemDoMecanismo(await lerAPlaca(moldura))
  expect(montagem, 'a placa que a jogadora vê deveria ter uma montagem que abre').not.toBeNull()
  for (const [eixo, tamanho] of Object.entries(montagem ?? {})) {
    await moldura.locator(`.fch-mec__peca[data-peca-tamanho="${tamanho}"]`).first().click()
    await moldura.locator(`.fch-mec__alvo[data-eixo="${eixo}"]`).click()
    await expect(moldura.locator(`.fch-mec__alvo[data-eixo="${eixo}"]`)).toHaveAttribute('data-ocupado', '')
  }
  await moldura.getByRole('button', { name: 'Puxar a alavanca' }).click()
  await moldura.getByText('A porta abriu', { exact: true }).waitFor({ state: 'visible', timeout: ESPERA })
}

/** Senha: clica as teclas do painel e confirma; quem confere é o host. */
async function digitarASenha(moldura: Locator, senha: string): Promise<void> {
  for (const tecla of senha) await moldura.getByRole('button', { name: tecla, exact: true }).click()
  await moldura.getByRole('button', { name: 'Confirmar a senha' }).click()
}

/** Cofre: segura o lado que a tela pede até o clique ("Solte!") e solta, número a número. */
async function abrirOCofre(jogadora: Page, moldura: Locator): Promise<void> {
  const vez = moldura.getByText(/^Gire para a (direita|esquerda)/)
  const abriu = moldura.getByText('A porta abriu', { exact: true })
  const deNovo = moldura.getByRole('button', { name: 'Tentar de novo' })
  await expect(vez, 'a tela do cofre deveria pedir o 1º número').toBeVisible({ timeout: ESPERA })
  for (let giro = 0; giro < 20 && !(await abriu.isVisible()); giro++) {
    if (await deNovo.isVisible()) {
      await deNovo.click()
      continue
    }
    if (!(await vez.isVisible())) {
      await vez.or(abriu).or(deNovo).first().waitFor({ state: 'visible', timeout: ESPERA })
      continue
    }
    const lado = (await vez.innerText()).includes('direita') ? 'Direita ↻' : '↺ Esquerda'
    await moldura.getByRole('button', { name: lado, exact: true }).hover()
    await jogadora.mouse.down()
    await moldura.getByRole('button', { name: 'Solte!' }).waitFor({ state: 'visible', timeout: ATE_O_CLIQUE }).catch(() => undefined)
    await jogadora.mouse.up()
  }
  await abriu.waitFor({ state: 'visible', timeout: ESPERA })
}

/** Selo rúnico: lê o giro de cada anel (data-posicao) e toca ↺/↻ pelo caminho mais curto até a coluna de ᛟ. */
async function abrirOSelo(moldura: Locator): Promise<void> {
  const aneis = moldura.locator('li[data-anel]')
  await expect(aneis, 'a tela do selo deveria mostrar os 3 anéis da Fácil').toHaveCount(3, { timeout: ESPERA })
  const giros: number[] = []
  for (let anel = 0; anel < 3; anel++) giros.push(Number(await moldura.locator(`li[data-anel="${anel}"]`).getAttribute('data-posicao')))
  const caminho = caminhoDoSelo(CONFIG_DAS_RUNAS.facil, giros)
  expect(caminho.length, 'o selo começa sem nenhuma ᛟ na marca: há giros a fazer').toBeGreaterThan(0)
  for (const giro of caminho) await moldura.locator(`button[data-anel="${giro.anel}"][data-sentido="${giro.sentido}"]`).click()
  await moldura.getByText('A porta abriu', { exact: true }).waitFor({ state: 'visible', timeout: ESPERA })
}

/** Arrombar (relógio da página dela parado): anda de quadro em quadro até o botão dizer "Agora!" e empurra, 3 vezes. */
async function arrombar(jogadora: Page, moldura: Locator): Promise<void> {
  const botao = moldura.getByRole('button', { name: /^(Empurrar|Agora!)$/ })
  await expect(botao, 'a tela de Arrombar deveria ter o botão de empurrar').toBeVisible({ timeout: ESPERA })
  for (let golpe = 1; golpe <= 3; golpe++) {
    let quadros = 0
    while ((await botao.textContent()) !== 'Agora!') {
      if (++quadros > 400) throw new Error('o botão nunca disse "Agora!" em 400 quadros')
      await jogadora.clock.runFor(QUADRO_MS)
    }
    await botao.hover()
    await jogadora.mouse.down()
    await jogadora.mouse.up()
    if (golpe < 3) {
      await expect(moldura.getByRole('img', { name: `Golpes seguidos: ${golpe} de 3` }), 'na zona deveria contar um golpe certo').toBeVisible()
      await jogadora.clock.runFor(DEPOIS_DO_RECUO_MS)
    }
  }
  await expect(moldura.getByRole('button', { name: 'Cedeu!' })).toBeVisible()
  await jogadora.clock.runFor(DEPOIS_DO_FIM_MS)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre põe cada uma das 6 fechaduras na porta, testa, e a jogadora da LAN abre cada uma, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(900_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  // Sem fechadura, a porta trancada é só do mestre: ela espia, mas não tenta abrir.
  await expect(jogadora.getByRole('button', { name: 'Espiar pela porta' })).toBeVisible({ timeout: ESPERA })
  await expect(jogadora.getByRole('button', { name: 'Tentar abrir' }), 'sem fechadura, a jogadora não deveria ver "Tentar abrir"').toBeHidden()

  // O mestre escolhe a porta na lista "Neste mapa" do livro dele (Ficha, nada selecionado): a ficha da porta abre.
  await mestre.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: /Porta/ }).filter({ hasText: 'Porta trancada' }).click()
  const fichaDaFechadura = mestre.getByRole('button', { name: /^Fechadura/ })
  await expect(fichaDaFechadura, 'escolher a porta deveria abrir a ficha da porta, com a parte "Fechadura"').toBeVisible({ timeout: ESPERA })
  if ((await fichaDaFechadura.getAttribute('aria-expanded')) !== 'true') await fichaDaFechadura.click()
  await expect(fichaDaFechadura).toHaveAttribute('aria-expanded', 'true')

  const medidas: { tipo: string; medida: Medida }[] = []

  // 1. LOCK PICK (porta de madeira): o mestre desliga a quebra e o Lock pick entra sozinho no Acervo; ela tem um na mochila.
  await mestrePoe(mestre, NOME_DA_FECHADURA.lockpick)
  const podeQuebrar = mestre.getByRole('checkbox', { name: 'O lock pick pode quebrar ao falhar' })
  await expect(podeQuebrar, 'a quebra do lock pick vem ligada por padrão').toBeChecked()
  await podeQuebrar.click()
  await expect(podeQuebrar).not.toBeChecked()
  // Desde 203cd0d67 o Lock pick entra sozinho no Acervo ao escolher o tipo; o botão virou nota.
  await expect(mestre.getByText('O Lock pick está no Acervo: dê ao jogador como qualquer item.')).toBeVisible({ timeout: ESPERA })
  await mestreTesta(mestre, NOME_DA_FECHADURA.lockpick, (teste) => teste.getByRole('button', { name: 'Segure para erguer o pino' }))
  let moldura = await jogadoraTenta(jogadora, NOME_DA_FECHADURA.lockpick)
  medidas.push({ tipo: 'lockpick', medida: await medir(jogadora, 'integração: lock pick', () => abrirComOLockPick(jogadora, moldura)) })
  await portaAbriu(mestre, jogadora, moldura, NOME_DA_FECHADURA.lockpick)

  // 2. MECANISMO (porta de ferro): o mestre fecha e tranca de novo e troca o tipo.
  await mestrePoe(mestre, NOME_DA_FECHADURA.mecanismo)
  await expect(mestre.getByRole('checkbox', { name: 'Falta uma peça' }), 'a peça que falta vem desligada por padrão').not.toBeChecked()
  await mestreTesta(mestre, NOME_DA_FECHADURA.mecanismo, (teste) => teste.locator('.fch-mec__alvo'))
  moldura = await jogadoraTenta(jogadora, NOME_DA_FECHADURA.mecanismo)
  medidas.push({ tipo: 'mecanismo', medida: await medir(jogadora, 'integração: mecanismo', () => abrirOMecanismo(moldura)) })
  await portaAbriu(mestre, jogadora, moldura, NOME_DA_FECHADURA.mecanismo)

  // 3. SENHA (porta de tecnologia): o mestre escreve a senha dele e a confere no "Testar a fechadura".
  await mestrePoe(mestre, NOME_DA_FECHADURA.senha)
  await mestre.getByRole('textbox', { name: 'Senha (letras e números, até 12)' }).fill(SENHA)
  await mestre.getByRole('button', { name: 'Testar a fechadura' }).click()
  const testeDaSenha = mestre.getByRole('dialog', { name: 'Testar a fechadura' })
  await expect(testeDaSenha).toContainText(`${NOME_DA_FECHADURA.senha} · Fácil`)
  await digitarASenha(testeDaSenha, SENHA)
  await expect(testeDaSenha, 'no teste do mestre, a senha dele confere').toContainText('Senha certa. No teste, nada muda no mapa.', { timeout: ESPERA })
  await testeDaSenha.getByRole('button', { name: 'Fechar' }).click()
  await expect(testeDaSenha).toBeHidden()
  moldura = await jogadoraTenta(jogadora, NOME_DA_FECHADURA.senha)
  medidas.push({
    tipo: 'senha',
    medida: await medir(jogadora, 'integração: senha', async () => {
      await digitarASenha(moldura, SENHA)
      await moldura.getByText('A porta abriu', { exact: true }).waitFor({ state: 'visible', timeout: ESPERA })
    }),
  })
  await portaAbriu(mestre, jogadora, moldura, NOME_DA_FECHADURA.senha)

  // 4. COFRE DE DISCO (porta de cofre).
  await mestrePoe(mestre, NOME_DA_FECHADURA.cofre)
  await mestreTesta(mestre, NOME_DA_FECHADURA.cofre, (teste) => teste.getByText(/^Gire para a direita/))
  moldura = await jogadoraTenta(jogadora, NOME_DA_FECHADURA.cofre)
  medidas.push({ tipo: 'cofre', medida: await medir(jogadora, 'integração: cofre de disco', () => abrirOCofre(jogadora, moldura)) })
  await portaAbriu(mestre, jogadora, moldura, NOME_DA_FECHADURA.cofre)

  // 5. SELO RÚNICO (porta de pedra antiga).
  await mestrePoe(mestre, NOME_DA_FECHADURA.runas)
  await mestreTesta(mestre, NOME_DA_FECHADURA.runas, (teste) => teste.locator('li[data-anel]'))
  moldura = await jogadoraTenta(jogadora, NOME_DA_FECHADURA.runas)
  medidas.push({ tipo: 'runas', medida: await medir(jogadora, 'integração: selo rúnico', () => abrirOSelo(moldura)) })
  await portaAbriu(mestre, jogadora, moldura, NOME_DA_FECHADURA.runas)

  // 6. ARROMBAR (qualquer porta, sem ferramenta), por último: o relógio da página dela fica parado daqui em diante.
  await mestrePoe(mestre, NOME_DA_FECHADURA.arrombar)
  await expect(mestre.getByRole('checkbox', { name: 'Faz barulho (você lê no aviso)' }), 'o barulho vem ligado por padrão').toBeChecked()
  await mestreTesta(mestre, NOME_DA_FECHADURA.arrombar, (teste) => teste.getByRole('button', { name: /^(Empurrar|Agora!)$/ }))
  await expect(jogadora.getByRole('button', { name: 'Tentar abrir' })).toBeVisible({ timeout: ESPERA })
  await jogadora.clock.install()
  await jogadora.clock.pauseAt(Date.now() + 1_000)
  moldura = await jogadoraTenta(jogadora, NOME_DA_FECHADURA.arrombar)
  await arrombar(jogadora, moldura)
  await portaAbriu(mestre, jogadora, moldura, NOME_DA_FECHADURA.arrombar)

  // TRAVADA (camada 5) durante cada jogada em tempo real (o Arrombar mede no spec dele: aqui o relógio dela está parado).
  for (const { tipo, medida } of medidas) {
    expect(medida.longtaskMaxMs, `${tipo}: nenhuma tarefa longa >= 200 ms durante a jogada`).toBeLessThan(TAREFA_LONGA_MS)
    if (medida.frameP95Ms !== null) expect(medida.frameP95Ms, `${tipo}: p95 do quadro durante a jogada`).toBeLessThanOrEqual(P95_MAX_MS)
  }
})
