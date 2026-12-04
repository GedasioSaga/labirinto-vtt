// JORNADA SÓ POR CLIQUES (B10g do balanceador, 04/12/2026; docs/design/balanceador-completo/PLANO.md, "Ficou da B10f" (b), que
// é o "Ficou da B10e" (d) e o "Ficou da B10b" (f)): em Livros › One Piece › Comparar e balancear › Testar a luta, a Lyra (o
// Pacto Caro: a 1ª resposta, Forte, custa 40 de HP e ela tem 35), a Rosa Guiada (o Ricochete Guiado, o salto que "quem usa
// escolhe") e o Siegfried (a Gram: Alvorada, a tabela à mão com a Pergunta "Imbuir fogo?") contra o Alvo, com a estratégia
// Simples escolhida no menu "O que considerar".
//   (1) "O que ficou de fora" não põe o Ricochete Guiado nem a Gram em "O robô ainda não faz": a linha `escolhe` e a tabela
//       `respostaDaTabela` são do robô (`coberturaDoRobo.ts`).
//   (2) A Simples troca a resposta de preço que não cabe pela 1ª que cabe (o Fraco): o Pacto Caro sai em "Técnicas mais
//       usadas" (antes da B10b o host recusava o Forte e a técnica nunca saía). É a mesma Simples do NPC do mestre e do treino
//       do site (`jogadaDoRobo`).
// Nenhum setState nem evaluate: o disco é de mentira (helpers/mestreDeMentira.ts), como na jornada da R1.
//
// COMO RODAR (de client/): o vite sem HMR numa porta da trilha e o teste reaproveitando esse servidor, no Edge:
//   LAB_PORTA=1471 npx vite --config ../tmp/rel-sobras/vite-sem-hmr.config.ts
//   LAB_PORTA=1471 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/b10g-o-que-ficou-de-fora-e-a-simples.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { PecaPergunta } from '../src/lib/batalha/mecanica/pecas'
import { comAs, comDano, rosaGuiada, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../src/lib/personagem'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/balanceador-completo/provas'
const AVENTURA = 'Balanceador da Simples'
const PASTA = 'C:/appdata/maps/map_b10g'
const ID_CENA = 'scene_b10g'
const PASTA_DE_MAPAS = 'pasta_b10g'
/** A Gram: Alvorada do Siegfried (o id da ficha real): a tabela à mão pergunta "Imbuir fogo? (+10 de dano)". */
const GRAM = 'cart_bce515c2-a102-4ee0-b0ac-748878dce49a'
const VIDA_DA_LYRA = 35

/** O Pacto Caro: o Forte (+40 HP) vem antes do Fraco (+10 HP); com 35 de vida, o Forte não cabe. */
const PACTO_CARO: PecaPergunta = {
  tipo: 'pergunta',
  npc: 'primeira',
  perguntas: [
    {
      texto: 'Quanto você paga?',
      respostas: [
        { nome: 'Forte', dano: 100, perfuracao: 0, custo: { recurso: 'hp', valor: 40 } },
        { nome: 'Fraco', dano: 20, perfuracao: 0, custo: { recurso: 'hp', valor: 10 } },
      ],
    },
  ],
}

function lutador(nome: string, hp: number, agilidade = 20): Personagem {
  return ficha(nome, { forca: 20, agilidade, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp: 200, escudo: 0 }, {})
}

/** As fichas: a Lyra com o Pacto Caro, a Rosa Guiada do laboratório, o Siegfried com a Gram e o Alvo. */
function fichas(): Personagem[] {
  const lyra = lutador('Lyra', VIDA_DA_LYRA, 90)
  const pacto = tecnica('Pacto Caro', lyra, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 30), pecas: [PACTO_CARO] }))
  const siegfried = lutador('Siegfried', 600, 60)
  const gram: CartaoDaFicha = { ...novoCartao('Gram: Alvorada'), id: GRAM, campos: { acao: 'Ação Simples', custo: '-10', tempo: '2', dano: 'Força + 20' } }
  return [comAs(lyra, [pacto]), rosaGuiada.ficha, { ...siegfried, abas: { ...siegfried.abas, habilidades: [gram] } }, lutador('Alvo', 900)]
}

/** O disco de mentira: uma aventura e uma pasta One Piece só com as quatro fichas. */
function disco(): Record<string, string> {
  const personagens = fichas()
  const aventura = { version: 1, id: 'adv_b10g', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Balanceador' }], mapas: [{ chave: 'map_b10g', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b10g', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** Sobe o app e abre Livros › One Piece › Comparar e balancear › Testar a luta, só com cliques (o caminho da B3). */
async function abrirOBalanceador(page: Page): Promise<void> {
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B10GSI')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  // Sem nada a salvar, o app volta direto ao início (sem a pergunta "Salvar e sair").
  const salvar = page.getByRole('alertdialog').getByRole('button', { name: 'Salvar e sair' })
  const livros = page.getByRole('button', { name: /Livros/ }).first()
  await expect(salvar.or(livros)).toBeVisible()
  if (await salvar.isVisible()) await salvar.click()
  await livros.click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()
}

test('"O que ficou de fora" sem o salto escolhido nem a tabela à mão, e a Simples usa o Pacto Caro pela resposta que cabe', async ({ page }) => {
  test.setTimeout(400_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirOBalanceador(page)

  // Os três nos Aliados (o clique põe no lado marcado), o Alvo nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Lyra/ }).click()
  await acervo.getByRole('button', { name: /Rosa Guiada/ }).click()
  await acervo.getByRole('button', { name: /Siegfried/ }).click()
  await page.getByRole('region', { name: /^Inimigos/ }).getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Alvo/ }).click()

  // A estratégia Simples no menu "O que considerar".
  const menu = page.locator('details.bl-considerar')
  await menu.locator('summary').click()
  await menu.getByRole('radio', { name: /Simples/ }).click()
  await expect(menu.locator('summary')).toContainText('Simples')

  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  const usadas = page.getByRole('region', { name: /Técnicas mais usadas/ })
  await expect(usadas).toBeVisible({ timeout: 180_000 })
  const fora = page.getByRole('region', { name: /O que ficou de fora/ })
  await expect(fora).toContainText('Estratégia: Simples')
  // (1) O salto escolhido e a tabela à mão não estão no "O robô ainda não faz" (o "onde" é "técnica (ficha)").
  await expect.soft(fora).not.toContainText('Ricochete Guiado (Rosa Guiada)')
  await expect.soft(fora).not.toContainText('Gram: Alvorada (Siegfried)')
  // (2) A Simples pagou o Fraco: o Pacto Caro saiu.
  await expect.soft(usadas).toContainText('Pacto Caro')
  await page.waitForTimeout(800)
  await fora.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/B10g-01-o-que-ficou-de-fora-e-a-simples-1280.png` })
})

