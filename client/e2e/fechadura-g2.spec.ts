// G2 DAS FECHADURAS (docs/design/fechaduras/PLANO.md, seção "G2"): jornadas SÓ DE CLIQUES (e teclas no campo), sem
// setState, evaluate nem store direto.
//   1. A jogadora usa o campo de texto da Senha (o mesmo PlayerLockPad da fechadura do pino), erra e a porta trava POR
//      TEMPO; a porta recusa enquanto vale; passado o tempo, ela abre com a senha escrita com traço ("42-71").
//   2. O mestre, no editor da porta, troca o tempo da trava e escreve a "Combinação do mestre" do Cofre.
// Com LAB_FOLHA=1 grava os prints de layout a 1280x800 em docs/design/fechaduras/g2/ (o selo da fechadura na porta,
// no mapa do mestre e no da jogadora, e o campo de texto aberto).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Fechadura } from '../src/lib/fechaduras/tipos'
import type { MapData, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Fechaduras G2'
const ID_CENA = 'scene_g2'
const CHAVE_DO_MAPA = 'map_g2'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const PROVAS = '../docs/design/fechaduras/g2'
const GRAVA_PROVAS = process.env.LAB_FOLHA === '1'
/** A trava por tempo da prova: 1 erro trava a porta por 30 s. */
const TRAVA_S = 30
const SENHA: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '4271', travaApos: 1, travaS: TRAVA_S }
const COFRE: Fechadura = { tipo: 'cofre', dificuldade: 'normal' }

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

/** `comCofre`: a segunda porta, do Cofre, para o print dos selos (a lista "Neste mapa" do mestre mostra uma porta trancada só). */
function mapa(comCofre: boolean): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      parede('w-senha', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura: SENHA }),
      parede('w-meio', 5 * GRADE, 7 * GRADE, null),
      parede('w-cofre', 7 * GRADE, 8 * GRADE, comCofre ? { open: false, locked: true, kind: 'normal', fechadura: COFRE } : null),
      parede('w-baixo', 8 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(comCofre: boolean): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_g2', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(comCofre)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

async function abrirAMesa(mestre: Page, codigo: string, comCofre: boolean) {
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize(TELA)
  return mestreAbreAMesa(mestre, { arquivos: disco(comCofre), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
}

/** O mestre escolhe a porta trancada na lista "Neste mapa" do livro dele e abre a ficha "Fechadura". */
async function mestreAbreAFechadura(mestre: Page): Promise<void> {
  await mestre.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: /Porta/ }).filter({ hasText: 'Porta trancada' }).click()
  const ficha = mestre.getByRole('button', { name: /^Fechadura/ })
  await expect(ficha).toBeVisible({ timeout: ESPERA })
  if ((await ficha.getAttribute('aria-expanded')) !== 'true') await ficha.click()
  await expect(ficha).toHaveAttribute('aria-expanded', 'true')
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a Senha pelo campo de texto do pino: 1 erro trava por 30 s, a porta recusa, e depois abre com "42-71", só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await abrirAMesa(mestre, 'GDOIS1', true)
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  // A jogadora vê o selo na porta trancada que ela vê (a ficha cobre metade dele; afastar mostra o resto).
  await jogadora.getByRole('button', { name: 'Afastar' }).click()
  await jogadora.getByRole('button', { name: 'Afastar' }).click()
  if (GRAVA_PROVAS) {
    await mestre.screenshot({ path: `${PROVAS}/layout-1-selos-no-mapa-do-mestre-1280.png` })
    await jogadora.screenshot({ path: `${PROVAS}/layout-2-selo-no-mapa-da-jogadora-1280.png` })
  }
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Senha · Normal')

  // O campo de texto é o da fechadura do pino (PlayerLockPad), com o rótulo "Senha"; abrir põe o foco nele.
  const abrirCampo = moldura.getByRole('button', { name: 'Digitar num campo de texto' })
  await expect(abrirCampo, 'a tela da Senha deveria oferecer o campo de texto').toBeVisible({ timeout: ESPERA })
  await abrirCampo.click()
  await expect(abrirCampo).toHaveAttribute('aria-expanded', 'true')
  const campo = moldura.getByRole('textbox', { name: 'Senha', exact: true })
  await expect(campo).toBeFocused()
  if (GRAVA_PROVAS) await jogadora.screenshot({ path: `${PROVAS}/layout-3-campo-de-texto-da-senha-1280.png` })

  // Errada: 1 erro trava a porta por 30 s.
  await campo.pressSequentially('1111')
  await moldura.getByRole('button', { name: 'Tentar', exact: true }).click()
  await expect(moldura, 'a trava por tempo deveria dizer por quanto tempo').toContainText(`Senha errada. A fechadura travou por ${TRAVA_S} s.`, { timeout: ESPERA })
  await expect(moldura).toContainText('TRAVADO')
  await expect(mestre.getByText(`A fechadura travou por ${TRAVA_S} s (ou destrave no editor da porta).`).first(), 'o mestre lê a trava com o tempo').toBeVisible({ timeout: ESPERA })

  // Enquanto vale, a porta recusa.
  await moldura.getByRole('button', { name: 'Desistir' }).click()
  await tentarAbrir.click()
  await expect(moldura.getByText('Não dá agora', { exact: true })).toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A fechadura travou por um tempo. Espere e tente de novo.')
  await moldura.getByRole('button', { name: 'Fechar' }).click()

  // Passado o tempo (relógio de verdade do host), as tentativas voltam: a senha com traço abre (normalizeLockAnswer).
  await jogadora.waitForTimeout((TRAVA_S + 1) * 1000)
  await tentarAbrir.click()
  await moldura.getByRole('button', { name: 'Digitar num campo de texto' }).click()
  await moldura.getByRole('textbox', { name: 'Senha', exact: true }).pressSequentially('42-71')
  await moldura.getByRole('button', { name: 'Tentar', exact: true }).click()
  await expect(moldura.getByText('A porta abriu', { exact: true }), 'passado o tempo, a senha certa com traço deveria abrir').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText(/Bia abriu a porta\. Senha, Normal\./).first()).toBeVisible({ timeout: ESPERA })
})

test('o mestre troca o tempo da trava da Senha e escreve a combinação do Cofre no editor da porta, só com cliques', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  await abrirAMesa(mestre, 'GDOIS2', false)

  // Senha: a trava de 1 erro por 30 s veio do disco; o mestre passa para 1 min e depois para "até você destravar".
  await mestreAbreAFechadura(mestre)
  await expect(mestre.getByRole('combobox', { name: 'A fechadura trava' })).toHaveValue('1')
  const tempo = mestre.getByRole('combobox', { name: 'Trava por quanto tempo' })
  await expect(tempo, 'a trava por tempo deveria aparecer com o valor do disco').toHaveValue(String(TRAVA_S))
  await tempo.selectOption({ label: 'Por 1 min' })
  await expect(tempo).toHaveValue('60')
  await tempo.selectOption({ label: 'Até você destravar' })
  await expect(tempo).toHaveValue('0')

  // Cofre: o mestre troca a fechadura da mesma porta e escreve a combinação dele, com a nota que diz se vale.
  await mestre.getByRole('combobox', { name: 'Fechadura', exact: true }).selectOption({ label: 'Cofre de disco' })
  const combinacao = mestre.getByRole('textbox', { name: /^Combinação do mestre/ })
  await expect(combinacao).toHaveValue('')
  await expect(mestre.getByText(/Vazia: a combinação é sorteada para esta porta/)).toBeVisible()
  await combinacao.click()
  await combinacao.pressSequentially('5 17 30')
  await expect(mestre.getByText('O disco abre em 5-17-30, alternando o lado a cada número.'), 'a combinação válida deveria valer').toBeVisible({ timeout: ESPERA })
  await combinacao.press('Backspace')
  await combinacao.press('Backspace')
  await combinacao.pressSequentially('99')
  // Cada passo válido da digitação já vale ("5 17 9" valia); o 99 não existe no disco e fica o anterior.
  await expect(mestre.getByText(/Ainda não vale: .* Até lá fica a anterior \(5-17-9\)\./), 'o número fora do disco não deveria valer').toBeVisible({ timeout: ESPERA })
})

// G3 (PLANO das fechaduras, tabela da G2): a combinação do mestre jogada até abrir o Cofre, e o toggle "O atributo da
// ficha ajuda" do editor visto na tela da jogadora. Tudo por gestos: o editor do mestre e os botões do disco dela.

test('G3: o mestre escreve a combinação do Cofre e desliga o atributo no editor; a Bia vê a ajuda sumir e joga a combinação dele até abrir', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await abrirAMesa(mestre, 'GTRES1', false)
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  // O mestre troca a fechadura da porta para o Cofre e escreve a combinação dele.
  await mestreAbreAFechadura(mestre)
  await mestre.getByRole('combobox', { name: 'Fechadura', exact: true }).selectOption({ label: 'Cofre de disco' })
  const combinacao = mestre.getByRole('textbox', { name: /^Combinação do mestre/ })
  await combinacao.click()
  await combinacao.pressSequentially('5 17 30')
  await expect(mestre.getByText('O disco abre em 5-17-30, alternando o lado a cada número.')).toBeVisible({ timeout: ESPERA })
  // Fácil: a janela do clique de 440 ms e 3 folgas. No Normal (275 ms, 2 folgas) a latência dos gestos do Playwright às
  // vezes deixava escapar dois números e o cofre travava (visto 2 vezes em 4 rodadas).
  await mestre.getByRole('radiogroup', { name: 'Dificuldade' }).getByRole('radio', { name: 'Fácil' }).click()
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await tentarAbrir.click({ timeout: ESPERA })
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Cofre de disco · Fácil', { timeout: ESPERA })
  await expect(moldura, 'com o atributo ligado, a moldura diz o que a Percepção faz').toContainText('Percepção 20 (R1): janela 2,5% maior.')
  await moldura.getByRole('button', { name: 'Desistir' }).click()
  await expect(moldura).toBeHidden()

  // O mestre desliga "O atributo da ficha ajuda": na tentativa seguinte, a linha some.
  const ajuda = mestre.getByRole('checkbox', { name: 'O atributo da ficha ajuda' })
  await expect(ajuda).toBeChecked()
  await ajuda.click()
  await expect(ajuda).not.toBeChecked()
  // A porta mudada chega à jogadora pela sincronia do mapa (LAN de mentira, milissegundos): 1 s de folga antes de tocar.
  await jogadora.waitForTimeout(1_000)
  await tentarAbrir.click({ timeout: ESPERA })
  await expect(moldura).toContainText('Cofre de disco · Fácil', { timeout: ESPERA })
  await expect(moldura, 'com o atributo desligado no editor, a moldura não fala de janela maior').not.toContainText('janela 2,5% maior')

  // A combinação dele: o disco para no 5, depois no 17, e o 30 abre.
  const abriu = moldura.getByText('A porta abriu', { exact: true })
  const vistos: string[] = []
  for (let giro = 0; giro < 12 && !(await abriu.isVisible()); giro++) {
    const vez = moldura.getByText(/^Gire para a (direita|esquerda)/)
    if (!(await vez.isVisible())) {
      await abriu.waitFor({ state: 'visible', timeout: ESPERA }).catch(() => undefined)
      continue
    }
    // Antes de girar o próximo, o disco mostra onde o último encaixou (o desenho já assentou).
    const disco = await moldura.getByRole('img', { name: /números encaixados/ }).getAttribute('aria-label', { timeout: 2_000 }).catch(() => null)
    if (disco !== null && vistos.at(-1) !== disco) vistos.push(disco)
    const lado = (await vez.innerText()).includes('direita') ? 'Direita ↻' : '↺ Esquerda'
    await moldura.getByRole('button', { name: lado, exact: true }).hover()
    await jogadora.mouse.down()
    await moldura.getByRole('button', { name: 'Solte!' }).waitFor({ state: 'visible', timeout: 6_000 }).catch(() => undefined)
    await jogadora.mouse.up()
  }
  expect(vistos.join(' | '), 'o disco deveria parar no 5 e no 17, os números que o mestre escreveu').toMatch(/no 5\. 1 de 3 números encaixados.*no 17\. 2 de 3 números encaixados/)
  await expect(abriu, 'o 30 fecha a combinação do mestre e a porta abre').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText(/Bia abriu a porta\. Cofre de disco, Fácil\./).first()).toBeVisible({ timeout: ESPERA })
})
