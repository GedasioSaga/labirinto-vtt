// G4 DAS FECHADURAS (docs/design/fechaduras/PLANO.md, seção "G4"): o lado do MESTRE, só com cliques.
// (a) Senha: o mestre escolhe a trava "Por 2 rodadas da batalha" e lê como ela conta (fora da batalha, até ele destravar);
//     voltar para "Por 30 s" tira as rodadas (as duas não andam juntas).
// (b) Arrombar com "Cansa": no "Testar a fechadura", o mestre falha (o fôlego acaba) e lê o que aconteceria no jogo: a
//     ficha sem fôlego por 10 s, e a recusa que o jogador leria antes disso. O relógio da página do mestre fica parado
//     para empurrar fora da zona (como fechadura-arrombar.spec.ts faz na página da jogadora).
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1470 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-g4.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Wall } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Fechaduras G4'
const ID_CENA = 'scene_g4'
const CHAVE_DO_MAPA = 'map_g4'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
/** Espera de tela comum (a tela pintar). */
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const Y1_DA_PORTA = 4 * GRADE
const Y2_DA_PORTA = 5 * GRADE
/** Arrombar com o relógio parado: um quadro, o recuo de cada empurrão e a espera do fim (como fechadura-arrombar.spec.ts). */
const QUADRO_MS = 16
const DEPOIS_DO_RECUO_MS = 420
const DEPOIS_DO_FIM_MS = 800

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  return {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-cima', 0, Y1_DA_PORTA, null), parede('w-porta', Y1_DA_PORTA, Y2_DA_PORTA, { open: false, locked: true, kind: 'normal' }), parede('w-baixo', Y2_DA_PORTA, 10 * GRADE, null)],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_g4', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre abre a mesa, escolhe a porta trancada em "Neste mapa" e abre a parte "Fechadura" da ficha dela. */
async function mestreNaFechadura(mestre: Page, codigo: string): Promise<void> {
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
  await escolherAPorta(mestre)
}

async function escolherAPorta(mestre: Page): Promise<void> {
  await mestre.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: /Porta/ }).filter({ hasText: 'Porta trancada' }).click()
  const fichaDaFechadura = mestre.getByRole('button', { name: /^Fechadura/ })
  await expect(fichaDaFechadura, 'escolher a porta deveria abrir a ficha da porta, com a parte "Fechadura"').toBeVisible({ timeout: ESPERA })
  if ((await fichaDaFechadura.getAttribute('aria-expanded')) !== 'true') await fichaDaFechadura.click()
  await expect(fichaDaFechadura).toHaveAttribute('aria-expanded', 'true')
}

async function escolherOTipo(mestre: Page, nome: string): Promise<void> {
  await mestre.getByRole('combobox', { name: 'Fechadura', exact: true }).selectOption({ label: nome })
  const facil = mestre.getByRole('radiogroup', { name: 'Dificuldade', exact: true }).getByRole('radio', { name: 'Fácil' })
  await facil.click()
  await expect(facil).toHaveAttribute('aria-checked', 'true')
}

/** Anda o relógio parado de quadro em quadro até o botão dizer `rotulo`. */
async function esperarOBotaoDizer(pagina: Page, botao: Locator, rotulo: 'Agora!' | 'Empurrar', tetoDeQuadros = 400): Promise<void> {
  for (let i = 0; i < tetoDeQuadros; i++) {
    if ((await botao.textContent()) === rotulo) return
    await pagina.clock.runFor(QUADRO_MS)
  }
  throw new Error(`o botão nunca disse "${rotulo}" em ${tetoDeQuadros} quadros`)
}

test('G4 (a): o mestre põe a trava da Senha por 2 rodadas da batalha e lê como ela conta, só com cliques', async ({ page: mestre }) => {
  test.setTimeout(300_000)
  await mestreNaFechadura(mestre, 'FG4A01')
  await escolherOTipo(mestre, 'Senha')
  await mestre.getByRole('combobox', { name: 'A fechadura trava' }).selectOption({ label: 'Depois de 2 erros' })
  const tempo = mestre.getByRole('combobox', { name: 'Trava por quanto tempo' })
  await expect(tempo).toHaveValue('0')
  await tempo.selectOption({ label: 'Por 2 rodadas da batalha' })
  await expect(tempo).toHaveValue('r2')
  await expect(mestre.getByText(/Conta as rodadas da batalha desta cena\. Fora da batalha não passam rodadas/), 'a trava por rodadas deveria dizer como conta').toBeVisible()

  // O campo mostra o que está na porta: voltar para o tempo tira as rodadas (as duas não andam juntas).
  await tempo.selectOption({ label: 'Por 30 s' })
  await expect(tempo).toHaveValue('30')
  await expect(mestre.getByText(/Conta as rodadas da batalha desta cena/)).toBeHidden()
})

test('G4 (b): no "Testar a fechadura" do Arrombar com "Cansa", o mestre falha e lê a recusa "sem fôlego" que o jogador teria, só com cliques', async ({ page: mestre }) => {
  test.setTimeout(300_000)
  await mestreNaFechadura(mestre, 'FG4B01')
  await escolherOTipo(mestre, 'Arrombar')
  await mestre.getByRole('checkbox', { name: 'Cansa (espera antes de tentar de novo)' }).click()
  await expect(mestre.getByRole('combobox', { name: 'Fôlego' })).toHaveValue('10')

  await mestre.getByRole('button', { name: 'Testar a fechadura' }).click()
  const teste = mestre.getByRole('dialog', { name: 'Testar a fechadura' })
  await expect(teste).toContainText('Arrombar · Fácil')
  const botao = teste.getByRole('button', { name: /^(Empurrar|Agora!)$/ })
  await expect(botao, 'o Testar deveria abrir a tela de Arrombar').toBeVisible({ timeout: ESPERA })
  await mestre.clock.install()
  await mestre.clock.pauseAt(Date.now() + 1_000)

  // Empurra FORA da zona até o fôlego acabar.
  for (let erro = 1; erro <= 3; erro++) {
    await esperarOBotaoDizer(mestre, botao, 'Empurrar')
    await botao.hover()
    await mestre.mouse.down()
    await mestre.mouse.up()
    if (erro < 3) await mestre.clock.runFor(DEPOIS_DO_RECUO_MS)
  }
  await mestre.clock.runFor(DEPOIS_DO_FIM_MS)
  await expect(teste.getByText('Não abriu', { exact: true })).toBeVisible({ timeout: ESPERA })
  await expect(teste, 'o Testar com "Cansa" deveria dizer que a ficha ficaria sem fôlego, e a recusa que o jogador leria').toContainText('a ficha ficaria sem fôlego nesta porta por 10 s')
  await expect(teste).toContainText('Você ainda está sem fôlego. Espere um pouco.')
  // E o barulho continua dito (o Arrombar faz barulho por padrão).
  await expect(teste).toContainText('faria barulho')
})
