// JORNADA SÓ POR CLIQUES DA "ARMA PADRÃO" PELA TELA DO JOGADOR (c1b24782, bug aberto de 28/11/2026): o dono via qual
// arma a técnica com "Dano da Arma" usa, mas não podia escolher (o toque era só do mestre). Agora a jogadora, na ficha
// dela (Mochila e equipamento), toca "Arma padrão" no Machado; o pedido `mochila.padrao` vai à mesa, o host confere que
// a ficha é dela e a arma está equipada, e a marca volta com a mochila.
//
// COMO ESTE ARQUIVO PROVA (a LAN de mentira mora em helpers/lanDeMentira.ts desde a LC-3): o mestre é o app inteiro em
// modo Tauri, com disco de mentira (a aventura com a ficha One Piece da Ana e as duas armas equipadas na mochila); a
// jogadora é o `player.html` inteiro, noutro contexto. Só o TRANSPORTE Rust é falsificado: o WebSocket da jogadora vira
// `net:message` no mestre e o `net_send` do mestre volta ao socket. Nenhum setState: o mestre abre a mesa e atribui a
// ficha por clique, a jogadora entra e marca por clique. O que o host gravou é só LIDO na store do mestre, pela mesma
// função que a batalha usa para escolher a arma do "Dano da Arma" (`armaPadraoNaBatalha`).
//
// Vista VERMELHA com o `onMarcarArmaPadrao` tirado de client/src/player/main.tsx (o cartão só mostra a padrão, sem o
// toque) e verde com ele.
//
// S0 (sobras do fechamento 4, 30/11): depois da marca, o mestre abre a batalha por clique e, na TELA DELA, a técnica
// "Corte Pesado" (Força + Dano da Arma) abre a mira já no Machado (90; a Espada daria 60). Na mesma
// tela, com o Registro aberto, o menu da vez e a mira ficam à esquerda dele (a régua da coluna livre em player.css).
//
// S1 (sobras do S0, 30/11): a mesma medida com o Painel aberto (o Registro começa depois da coluna do menu; vista
// VERMELHA com 51 px de sobreposição antes do player.css) e a técnica que pede a arma ("Golpe Escolhido", a peça do
// Dano "Pergunta qual arma na hora"): "Qual arma?" abre no Machado e a troca para a Espada leva o "chega" a 60. Vista
// VERMELHA com a pergunta da peça tirada de `golpesDeHabilidade` (dadosDoMenu.ts) só para a rodada.
// B38 (28/12): a pergunta aparece em toda técnica com "Dano da Arma" de quem leva mais de uma (`armaDaTecnica`), com ou sem a peça.
//
// O SITE (TelaFicha do Lobby) fica de fora: ele lê e grava a ficha pela nuvem (Worker + conta Google), e não há
// jornada do site com nuvem de mentira para montar em poucos passos; o lado do site tem o teste de unidade do commit
// (net/armaPadraoDoJogador.test.ts, o pedido do dono passa na permissão da nuvem).
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1467 npx vite --config vite.recreate.config.ts --port 1467 --strictPort
// e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-arma-padrao-do-jogador.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { CarriedItem, MapData, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

// Disco apertado nesta máquina: sem trace, sem vídeo e sem foto de falha.
test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'PADR01'
const ANA = 'Ana'
const AVENTURA = 'Arma Padrão'
const ID_CENA = 'scene_arma_padrao'
const PASTA = 'C:/appdata/maps/map_arma_padrao'
const TOKEN_ANA = 'Lanterna'
const ID_TOKEN = 'tok-lanterna'
const ID_PERSONAGEM = 'p-lanterna'
const VIDA_MAXIMA = 30
/** S0 (fechamento 4): a Força dela e o dano de cada arma, para o "Força + Dano da Arma" da técnica dar números diferentes. */
const FORCA = 40
const DANO_DA_ESPADA = 20
const DANO_DO_MACHADO = 50
const ESPADA: CarriedItem = { id: 'vaga-espada', nome: 'Espada', tipo: 'corpo', equipado: true, regra: { ataque: { dano: DANO_DA_ESPADA, soma: '', acao: 'Ação Simples', alvos: 1 } } }
const MACHADO: CarriedItem = { id: 'vaga-machado', nome: 'Machado', tipo: 'corpo', equipado: true, regra: { ataque: { dano: DANO_DO_MACHADO, soma: '', acao: 'Ação Simples', alvos: 1 } } }
/** A técnica dela com "Dano da Arma" (o cartão no formato da ficha, como as fichas da fatia F). */
const TECNICA = 'Corte Pesado'
/**
 * B38: com mais de uma arma, a mira pergunta "Qual arma?" com ou sem a peça antiga do Dano (`arma: 'perguntar'`), já na
 * Arma padrão que ela marca na ficha. Esta é a técnica salva com a peça (o formato de `lib/batalha/mecanica/arma.test.ts`).
 */
const TECNICA_QUE_PERGUNTA = 'Golpe Escolhido'
const MECANICA_QUE_PERGUNTA = {
  versao: 1,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  efeitos: [],
  dano: { base: { formula: 'Força + Dano da Arma' }, multiplicadores: { concentracao: true, surpresa: true }, arma: 'perguntar' },
}
const ID_NPC = 'p-boneco'
const NPC = 'Boneco'
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapaDoTeste(): MapData {
  const base = createEmptyMap('map_arma_padrao', AVENTURA, COLUNAS, LINHAS, GRADE)
  const ficha: Token = { id: ID_TOKEN, characterId: ID_PERSONAGEM, name: TOKEN_ANA, x: 10 * GRADE + GRADE / 2, y: 6 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  // S0: o alvo da batalha, colado nela (o golpe corpo a corpo alcança).
  const boneco: Token = { id: 'tok-boneco', characterId: ID_NPC, name: NPC, x: 11 * GRADE + GRADE / 2, y: 6 * GRADE + GRADE / 2, size: 1, image: null, color: '#c0392b' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [ficha, boneco],
  }
}

function discoDaAventura(mapa: MapData): Record<string, string> {
  const aventura = {
    version: 1,
    id: 'adv_arma_padrao',
    name: AVENTURA,
    startSceneId: ID_CENA,
    scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }],
    sistemaDeRpg: 'one-piece',
    // As duas armas equipadas na mochila DA FICHA, nenhuma marcada: a padrão é a primeira (a Espada).
    personagens: [
      {
        id: ID_PERSONAGEM,
        tipo: 'jogador',
        nome: TOKEN_ANA,
        // S0: Agilidade alta (a vez dela vem antes da do Boneco) e a técnica com "Dano da Arma".
        atributos: { forca: FORCA, agilidade: 60, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
        recursos: { hp: VIDA_MAXIMA, sp: 50 },
        maximos: { hp: VIDA_MAXIMA, sp: 50 },
        abas: {
          habilidades: [
            { id: 'cart_corte', nome: TECNICA, campos: { acao: 'Simples', dano: 'Força + Dano da Arma' }, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [] },
            // S1: a técnica montada com a peça do Dano "Pergunta qual arma na hora" (a mira pergunta nas duas, B38).
            { id: 'cart_escolha', nome: TECNICA_QUE_PERGUNTA, campos: { acao: 'Simples', dano: 'Força + Dano da Arma' }, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica: MECANICA_QUE_PERGUNTA },
          ],
        },
        mochila: [ESPADA, MACHADO],
      },
      { id: ID_NPC, tipo: 'npc', nome: NPC, atributos: { forca: 10, agilidade: 5, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }, recursos: { hp: 500, sp: 0 }, maximos: { hp: 500, sp: 0 } },
    ],
    // A mochila já mora na ficha (sem a marca, a migração do boneco para a ficha roda ao abrir).
    mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA,
  }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    // O acervo vazio (a batalha o lê; as armas valem pela `regra` da vaga).
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/**
 * O nome da arma que a técnica com "Dano da Arma" usa, na ficha como o mestre a tem agora: a MESMA função da batalha
 * (`armaPadraoNaBatalha`, components/batalha/dadosDoMenu.ts). Só lê a store do mestre, nunca escreve.
 */
async function armaDaTecnicaNoMestre(mestre: Page): Promise<string | null> {
  return mestre.evaluate(async (idPersonagem) => {
    const urlDe = (caminho: string): string => performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === caminho) ?? caminho
    const aventuras: typeof import('/src/stores/adventureStore.ts') = await import(/* @vite-ignore */ urlDe('/src/stores/adventureStore.ts'))
    const menu: typeof import('/src/components/batalha/dadosDoMenu.ts') = await import(/* @vite-ignore */ urlDe('/src/components/batalha/dadosDoMenu.ts'))
    const personagem = aventuras.personagensAtivos(aventuras.useAdventureStore.getState()).find((p) => p.id === idPersonagem) ?? null
    return menu.armaPadraoNaBatalha(personagem, undefined)?.nome ?? null
  }, ID_PERSONAGEM)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** O cartão da arma em uso na aba "Mochila e equipamento" da ficha aberta. */
function cartaoDaArma(jogadora: Page, nome: string): Locator {
  return jogadora.getByRole('list', { name: 'Armas e roupa em uso' }).getByRole('listitem').filter({ hasText: nome })
}

test('a jogadora marca o Machado como Arma padrão pela tela dela: a marca muda na tela e a técnica com Dano da Arma passa a usá-lo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: discoDaAventura(mapaDoTeste()), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  // Antes de tudo, a padrão é a primeira equipada (a Espada).
  await expect.poll(() => armaDaTecnicaNoMestre(mestre), { timeout: ESPERA }).toBe(ESPADA.nome)

  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: ANA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(ANA)
  await mestreAtribui(mestre, ANA, TOKEN_ANA)

  // A jogadora abre a ficha dela e a aba da mochila.
  await jogadora.getByRole('button', { name: 'Ficha de personagem' }).click()
  await jogadora.getByRole('tab', { name: 'Mochila e equipamento' }).click()
  const daEspada = cartaoDaArma(jogadora, ESPADA.nome).getByRole('button', { name: 'Arma padrão' })
  const doMachado = cartaoDaArma(jogadora, MACHADO.nome).getByRole('button', { name: 'Arma padrão' })
  await expect(daEspada, 'a jogadora deveria ter o toque "Arma padrão" no cartão de cada arma equipada').toHaveAttribute('aria-pressed', 'true')
  await expect(doMachado).toHaveAttribute('aria-pressed', 'false')

  // O toque no Machado: o pedido vai à mesa e a marca volta com a mochila.
  await doMachado.click()
  await expect(doMachado, 'a marca deveria passar para o Machado depois da resposta da mesa').toHaveAttribute('aria-pressed', 'true', { timeout: ESPERA })
  await expect(daEspada).toHaveAttribute('aria-pressed', 'false')
  await expect(cartaoDaArma(jogadora, MACHADO.nome)).toContainText('A técnica com "Dano da Arma" usa esta.')
  expect(rede.pedidos, 'o pedido da jogadora deveria ter saído para a mesa').toContain('mochila.padrao')
  // E na mesa: a técnica com "Dano da Arma" (a regra da batalha) agora usa o Machado.
  await expect.poll(() => armaDaTecnicaNoMestre(mestre), { timeout: ESPERA }).toBe(MACHADO.nome)

  // S0 (sobras do fechamento 4): a batalha abre na TELA DELA e o golpe com "Dano da Arma" já vem com o Machado.
  // Vista VERMELHA com a padrão tirada da frente das armas da mira (hoje `armaDaTecnica`, regras/batalha).
  await jogadora.getByRole('button', { name: 'Fechar a ficha' }).click()
  await expect(jogadora.getByRole('button', { name: 'Fechar a ficha' })).toBeHidden()
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()
  const menuDela = jogadora.getByRole('list', { name: `Ações de ${TOKEN_ANA}` })
  await ateAVezDela(mestre, menuDela)
  // A largura nova na tela do jogador pela LAN (player.css): com o Registro aberto, o menu da vez e a mira ficam na
  // coluna à esquerda da faixa da ordem, sem passar por baixo do Registro.
  // S1 (sobras do S0): primeiro com o Painel aberto (o padrão), em que a coluna entre ele e a faixa fica abaixo dos
  // 280 px do menu: o Registro aberto começa depois da coluna do menu. Depois com o Painel fechado, como na Arena.
  await expect(jogadora.getByRole('button', { name: 'Fechar painel' })).toBeVisible()
  const botaoDoRegistro = jogadora.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const lugarDoMenu = jogadora.locator('.pp-batalha-menu > .bt-vez')
  await longeDoRegistro(jogadora, lugarDoMenu, 'o menu da vez da jogadora, com o Painel aberto')
  await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  await jogadora.getByRole('button', { name: new RegExp(`^${TECNICA}`) }).first().click()
  // A mira abre com o Boneco marcado e a conta da técnica com o Machado: Força 40 + 50 = 90 (com a Espada, 60).
  const mira = jogadora.locator('form.bt-mira')
  const noBoneco = mira.locator('.bt-alvo').filter({ hasText: NPC })
  await expect(noBoneco.getByRole('checkbox')).toBeChecked()
  await expect.soft(noBoneco.locator('.bt-alvo__conta'), 'o golpe com "Dano da Arma" deveria usar a arma marcada (o Machado)').toHaveText(new RegExp(`^chega ${FORCA + DANO_DO_MACHADO}\\b`, 'i'))
  // B38: com duas armas a mira pergunta mesmo sem a peça, já na padrão da ficha.
  await expect(mira.getByRole('group', { name: 'Qual arma?' }).getByRole('radio', { name: new RegExp(`^${MACHADO.nome}`) })).toBeChecked()
  await longeDoRegistro(jogadora, lugarDoMenu, 'a mira da jogadora, com o Painel aberto')
  await jogadora.screenshot({ path: `${PROVAS}/S1-01-jogadora-lan-painel-1280.png` })
  await jogadora.getByRole('button', { name: 'Fechar painel' }).click()
  await expect(jogadora.getByRole('button', { name: 'Painel', exact: true })).toHaveAttribute('aria-expanded', 'false')
  await longeDoRegistro(jogadora, lugarDoMenu, 'a mira da jogadora')
  await jogadora.screenshot({ path: `${PROVAS}/S0-03-jogadora-lan-1280.png` })

  // S1 (item 4 das sobras do S0): a técnica que pede a arma abre a mira com "Qual arma?" já no Machado (a padrão dela)
  // e a jogadora troca ali mesmo: com a Espada, o "chega" passa a 60.
  await mira.getByRole('button', { name: /^Voltar/ }).click()
  const tecnicaQuePergunta = jogadora.getByRole('button', { name: new RegExp(`^${TECNICA_QUE_PERGUNTA}`) }).first()
  if (!(await tecnicaQuePergunta.isVisible())) await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  await tecnicaQuePergunta.click()
  const qualArma = mira.getByRole('group', { name: 'Qual arma?' })
  await expect(qualArma.getByRole('radio', { name: new RegExp(`^${MACHADO.nome}`) }), 'a mira da técnica que pergunta deveria abrir na arma padrão dela').toBeChecked()
  await expect(noBoneco.locator('.bt-alvo__conta')).toHaveText(new RegExp(`^chega ${FORCA + DANO_DO_MACHADO}\\b`, 'i'))
  await qualArma.getByText(new RegExp(`^${ESPADA.nome}`)).click()
  await expect(noBoneco.locator('.bt-alvo__conta'), 'trocar para a Espada na mira deveria mudar o golpe').toHaveText(new RegExp(`^chega ${FORCA + DANO_DA_ESPADA}\\b`, 'i'))
})

/** Passa a vez pela Mesa da batalha do mestre até o menu da vez dela aparecer (a ordem sai das iniciativas). */
async function ateAVezDela(mestre: Page, menuDela: Locator): Promise<void> {
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let vezes = 0; vezes < 3; vezes += 1) {
    // O `isVisible` não espera (o `timeout` dele é ignorado): o `waitFor` dá os 3 s ao menu antes de passar a vez dela.
    if (await menuDela.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) return
    await passar.click()
  }
  await expect(menuDela).toBeVisible({ timeout: ESPERA })
}

/** A borda direita da caixa fica à esquerda da borda esquerda do Registro aberto (o mesmo da jornada L2). */
async function longeDoRegistro(page: Page, caixa: Locator, oQue: string): Promise<void> {
  const caixaDoRegistro = page.locator('.bt-registro-fixo')
  await expect(caixaDoRegistro).toBeVisible()
  await expect
    .configure({ soft: true })
    .poll(async () => {
      const daCaixa = await caixa.boundingBox()
      const doRegistro = await caixaDoRegistro.boundingBox()
      if (daCaixa === null || doRegistro === null) return Number.POSITIVE_INFINITY
      return Math.round(daCaixa.x + daCaixa.width - doRegistro.x)
    }, { message: `a direita de "${oQue}" passa da esquerda do Registro (px)` })
    .toBeLessThanOrEqual(0)
}
