// JORNADA SÓ POR CLIQUES DA MIRA TRAVADA NA MESA EM JANELA (pedido de 04/12/2026: "se eu dou lock in em um alvo porque
// que quando eu movo meu mouse ele tira seleção"; a trava do menu da vez, 6e26a4cae, levada à Mesa da batalha em 05/12;
// docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Mira travada (04/12)"). No mapa da aventura, o mestre joga a
// Presa (NPC) pela Mesa da batalha aberta em outra janela (o popup do navegador), com a linha de 1 casa que vira também
// na diagonal (a forma do Abraço Armado do dono, inventada). Antes da escolha a forma segue o mouse no mapa principal;
// escolhida a seta → na janela, o Brakka colado à direita fica marcado e o mouse passando pelo outro lado do mapa não
// vira a forma nem o desmarca. O clique numa casa vazia do mapa vira para o lado do clique e trava de novo.
//
// COMO PROVA: clique, mouse e o que a tela escreve. Nenhum setState, evaluate, dispatchEvent nem store: o mestre é o app
// inteiro com o disco de mentira (helpers/lanDeMentira.ts); a casa na tela sai do atributo `data-camera` do mapa.
//
// VERMELHO: sem a trava na Mesa (`batalhaJanela/MesaDaBatalha.tsx` sem o `travadaAgora` e sem o `cliqueNoMapa` do
// espelho), o mouse à esquerda desmarca o Brakka depois da seta →.
//
// COMO RODAR: LAB_PORTA=1466 LAB_NAVEGADOR=msedge npx playwright test e2e/mesa-trava-da-mira-em-janela.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Locator, type Page } from '@playwright/test'
import { brakka, comAs, comDano, presa, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'TRAVA2'
const AVENTURA = 'TESTE-CLAUDE Trava na Mesa'
const ID_CENA = 'scene_trava_mesa'
const CHAVE_DO_MAPA = 'map_trava_mesa'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const PRESA = 'Presa'
const ABRACO = 'Abraço de Teste'
const GRADE = 50
/** A Presa no meio do mapa; o Brakka colado à direita dela. */
const CASA_DA_PRESA = { col: 7, row: 5 }
/** Espera de tela comum (o espelho cruzar para a janela e a mesa pintar). */
const ESPERA = 10_000
/** A pausa de gente entre um gesto e outro (o tempo de reação das regras de teste). */
const PAUSA_DE_GENTE_MS = 250
/** Onde vai o print de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, linha: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-presa', presa.ficha.id, PRESA, CASA_DA_PRESA.col, CASA_DA_PRESA.row, '#3cff00'), token('tok-brakka', brakka.ficha.id, 'Brakka', CASA_DA_PRESA.col + 1, CASA_DA_PRESA.row, '#c0392b')],
  }
}

/** A Presa numa equipe do mestre: o Brakka, sem equipe, é o outro lado. */
const EQUIPE_DA_PRESA = { id: 'equipe_presa', nome: 'Lado da Presa', cor: '#336699', membros: [presa.ficha.id] }

function disco(): Record<string, string> {
  const abraco = tecnica(ABRACO, presa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'linha', casas: 1, diagonal: true } }, dano: comDano(golpe, 10) }))
  const personagens = [{ ...comAs(presa.ficha, [abraco]), tipo: 'npc' }, { ...brakka.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_trava_mesa', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA, equipes: [EQUIPE_DA_PRESA] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre passa a vez (Mesa da batalha encostada) até a de `nome`. */
async function vezDe(mestre: Page, nome: string): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

/** A câmera do mapa principal: "x y escala", lida do atributo que o mapa publica. */
async function camera(mestre: Page): Promise<string> {
  return (await mestre.locator('canvas[data-camera]').first().getAttribute('data-camera')) ?? ''
}

/** O centro da casa na tela (px da janela), com a câmera parada (duas leituras iguais a 250 ms). */
async function casaNaTela(mestre: Page, casa: { col: number; row: number }): Promise<{ x: number; y: number }> {
  await expect
    .poll(async () => {
      const antes = await camera(mestre)
      await mestre.waitForTimeout(PAUSA_DE_GENTE_MS)
      return antes !== '' && antes === (await camera(mestre))
    }, { timeout: ESPERA, message: 'a câmera do mapa principal não parou' })
    .toBe(true)
  const [x, y, escala] = (await camera(mestre)).split(' ').map(Number)
  const caixa = await mestre.locator('canvas[data-camera]').first().boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o mapa principal não está na tela')
  return { x: caixa.x + x + (casa.col + 0.5) * GRADE * escala, y: caixa.y + y + (casa.row + 0.5) * GRADE * escala }
}

/** O mouse anda até a casa do mapa principal em passos, como gente, e espera um instante. */
async function passarPor(mestre: Page, casa: { col: number; row: number }): Promise<void> {
  const ponto = await casaNaTela(mestre, casa)
  await mestre.mouse.move(ponto.x, ponto.y, { steps: 10 })
  await mestre.waitForTimeout(PAUSA_DE_GENTE_MS)
}

test('na Mesa da batalha em outra janela, a forma fica travada na seta escolhida e o clique no mapa vira e trava de novo', async ({ page: mestre }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  const mesaEncostada = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaEncostada).toBeVisible()
  await vezDe(mestre, PRESA)

  // A MESA NA JANELA À PARTE: Mais › Abrir em outra janela.
  const abriu = mestre.waitForEvent('popup')
  await mesaEncostada.getByRole('button', { name: 'Mais' }).click()
  await mestre.getByRole('menuitem', { name: 'Abrir em outra janela' }).click()
  const janela = await abriu
  janela.setDefaultTimeout(ESPERA)
  await janela.setViewportSize({ width: 1200, height: 800 })
  const mesa = janela.locator('section.mb[data-lugar="janela"]')
  await expect(mesa).toBeVisible()
  await expect(mestre.getByText('A mesa da batalha está na outra janela.')).toBeVisible()

  const abraco = mesa.getByRole('radio', { name: new RegExp(`^${ABRACO}`) })
  if (!(await abraco.isChecked())) await abraco.click()
  const lados = mesa.getByRole('group', { name: /Para onde a forma aponta/ })
  await expect(lados.getByRole('radio')).toHaveCount(8)
  const lado = (rotulo: string): Locator => lados.getByRole('radio', { name: rotulo, exact: true })
  const brakkaMarcado = mesa.locator('label.mb-op--alvo').filter({ hasText: 'Brakka' }).locator('input')
  const frase = mesa.locator('[data-forma-travada]')

  // Antes da escolha, a forma segue o mouse no mapa principal: à esquerda da Presa ela olha para a esquerda e o Brakka sai.
  await passarPor(mestre, { col: CASA_DA_PRESA.col - 2, row: CASA_DA_PRESA.row })
  await expect(lado('Esquerda'), 'antes da escolha, a forma da Mesa deveria seguir o mouse').toBeChecked()
  await expect(brakkaMarcado).not.toBeChecked()
  await expect(frase).toHaveCount(0)

  // A escolha: a seta → na janela marca o Brakka.
  await lados.getByTitle('Direita', { exact: true }).click()
  await expect(lado('Direita')).toBeChecked()
  await expect(brakkaMarcado).toBeChecked()
  // O mouse volta ao mapa principal pelo outro lado e passeia por ele: nada vira, nada desmarca.
  await passarPor(mestre, { col: CASA_DA_PRESA.col - 2, row: CASA_DA_PRESA.row })
  await passarPor(mestre, { col: CASA_DA_PRESA.col - 1, row: CASA_DA_PRESA.row + 2 })
  await passarPor(mestre, { col: CASA_DA_PRESA.col - 2, row: CASA_DA_PRESA.row - 2 })
  await expect(brakkaMarcado, 'o mouse do outro lado desmarcou o alvo travado na Mesa').toBeChecked()
  await expect(lado('Direita')).toBeChecked()
  await expect(frase).toHaveText('Travado para a direita · clique numa seta ou no mapa para virar')
  if (PROVAS !== '') {
    await mesa.screenshot({ path: `${PROVAS}/L7-mesa-travada-01-seta-e-mouse-do-outro-lado.png`, animations: 'disabled' })
  }

  // O clique numa casa vazia acima da Presa, no mapa principal, vira para cima e trava de novo: o mouse à direita não a vira.
  const acima = await casaNaTela(mestre, { col: CASA_DA_PRESA.col, row: CASA_DA_PRESA.row - 2 })
  await mestre.mouse.move(acima.x, acima.y, { steps: 10 })
  await mestre.waitForTimeout(PAUSA_DE_GENTE_MS)
  await mestre.mouse.click(acima.x, acima.y)
  await expect(lado('Cima'), 'o clique no mapa deveria virar a forma da Mesa para cima').toBeChecked()
  await expect(brakkaMarcado).not.toBeChecked()
  await passarPor(mestre, { col: CASA_DA_PRESA.col + 3, row: CASA_DA_PRESA.row })
  await expect(lado('Cima')).toBeChecked()
  await expect(frase).toHaveText('Travado para cima · clique numa seta ou no mapa para virar')
  if (PROVAS !== '') {
    await mesa.screenshot({ path: `${PROVAS}/L7-mesa-travada-02-clique-no-mapa-vira-para-cima.png`, animations: 'disabled' })
  }
})
