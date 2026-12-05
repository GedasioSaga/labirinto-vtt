// JORNADA SÓ POR CLIQUES (linha 13c da fila do laboratório, B7d (c2) do balanceador completo,
// docs/design/balanceador-completo/PLANO.md, "Ficou da B7d"): o aviso "não têm rank de Agilidade" do resultado, num
// sistema do MESTRE. O mestre faz o sistema pela tela, como faria: Configurações do mapa › Sistema de RPG › Escolher
// sistema › Novo sistema › Copiar de One Piece › "Copiar e editar", o nome "Mar Sem Ventos", e na seção Atributos a
// Agilidade sem a tabela de rank; salva e escolhe o sistema para a aventura. O mundo do livro dele abre pelo editor
// (Grupo › Personagens › "Abrir o mundo do Mar Sem Ventos"); em Comparar e balancear › Testar a luta, Andarilho contra
// Saco (desarmados: o Atacar é de alcance 1, então os dois andam). Com o mapa (o padrão da tela), o resultado diz que os
// dois andaram pelo teto do robô. Nenhum setState: o disco é de mentira (helpers/mestreDeMentira.ts). Print 1 a 1280.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const AVENTURA = 'Aviso sem rank'
const PASTA = 'C:/appdata/maps/map_b7d'
const ID_CENA = 'scene_b7d'
const PASTA_DE_MAPAS = 'pasta_b7d'
const SISTEMA = 'Mar Sem Ventos'

/** Atributos de 20, sem arma (os do teste de tela `ResultadoDoBalanco.semLimite.test.tsx`). */
function desarmado(nome: string) {
  return ficha(nome, { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp: 400, sp: 200, escudo: 0 }, {})
}

/**
 * O disco de mentira: uma aventura numa pasta de mapas do One Piece (o mestre jogava nele), com o Andarilho e o Saco (fichas feitas no
 * One Piece). O "Abrir o mundo do…" do editor precisa da pasta (o mundo do livro é o da pasta).
 */
function disco(): Record<string, string> {
  const personagens = [desarmado('Andarilho'), desarmado('Saco')]
  const aventura = { version: 1, id: 'adv_b7d', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Mar Sem Ventos' }], mapas: [{ chave: 'map_b7d', pastaId: PASTA_DE_MAPAS }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_b7d', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify({ versao: 1, sistemaDeRpg: 'one-piece', personagens }, null, 2),
  }
}

/** O mestre faz o sistema dele pela tela: cópia do One Piece com a Agilidade sem a tabela de rank, e o escolhe. */
async function criarOSistemaDoMestre(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Configurações do mapa' }).click()
  const config = page.getByRole('dialog', { name: 'Configurações do mapa' })
  await config.getByRole('button', { name: 'Sistema de RPG' }).click()
  await config.getByRole('button', { name: /^(Escolher|Trocar) sistema/ }).click()
  await page.getByRole('button', { name: /Novo sistema/ }).click()
  await page.getByLabel('Copiar de…').selectOption({ label: 'One Piece' })
  await page.getByRole('button', { name: 'Copiar e editar' }).click()
  const editor = page.locator('.lb-sistema-editor')
  await editor.getByRole('textbox', { name: 'Nome' }).first().fill(SISTEMA)
  await editor.getByRole('button', { name: /^Atributos/ }).click()
  const agilidade = editor.locator('.lb-sistema-editor__linha').filter({ has: page.locator('input[value="Agilidade"]') })
  const rank = agilidade.getByRole('checkbox', { name: 'Tem rank (tabela de limiares)' })
  await expect(rank).toBeChecked()
  await rank.click()
  await expect(rank).not.toBeChecked()
  await editor.getByRole('button', { name: 'Salvar', exact: true }).click()
  // Salvo, o rascunho fica igual ao disco: o botão de sair volta a ser "Fechar" (sem pergunta).
  await editor.getByRole('button', { name: 'Fechar', exact: true }).last().click()
  await expect(editor).toHaveCount(0)
  // Na grade, o cartão do sistema novo escolhe ele para a aventura.
  await page.getByRole('button', { name: new RegExp(`^${SISTEMA}`) }).first().click()
  await expect(config.getByText(SISTEMA, { exact: true })).toBeVisible()
}

test('o sistema do mestre sem a tabela da Agilidade: o resultado do balanceador avisa quem andou pelo teto do robô', async ({ page }) => {
  test.setTimeout(400_000)
  page.setDefaultTimeout(30_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'B7DRNK')
  await criarOSistemaDoMestre(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Configurações do mapa' })).toHaveCount(0)

  // O mundo do livro do sistema do mestre, pelo editor: Grupo › Personagens.
  await page.getByRole('tab', { name: 'Grupo' }).click()
  // A seção "Jogadores" do livro da mesa vem recolhida: o clique a abre, e o botão do mundo fica dentro dela.
  await page.getByRole('button', { name: /^Jogadores/, expanded: false }).click()
  await page.getByRole('button', { name: `Abrir o mundo do ${SISTEMA}` }).click()
  await page.getByRole('tab', { name: /Comparar e balancear/ }).click()
  await page.getByRole('tab', { name: 'Testar a luta' }).click()

  // O Andarilho nos Aliados (o clique põe no lado marcado), o Saco nos Inimigos.
  const acervo = page.getByRole('complementary', { name: 'Fichas' })
  await acervo.getByRole('button', { name: /Andarilho/ }).click()
  await page.getByRole('region', { name: /^Inimigos/ }).getByRole('button', { name: 'Clicar põe aqui' }).click()
  await acervo.getByRole('button', { name: /Saco/ }).click()

  // O mapa vem ligado (padrão da B7d (a)); o teste roda e o resultado avisa.
  await page.getByRole('button', { name: /^Testar \d+ lutas/ }).click()
  await expect(page.getByRole('region', { name: /Técnicas mais usadas/ })).toBeVisible({ timeout: 180_000 })
  const aviso = page.getByText(/Andarilho, Saco não têm rank de Agilidade: no mapa, o robô andou até 6 casas por vez/)
  await expect(aviso).toBeVisible()
  await aviso.scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${PROVAS}/B7d-c2-01-aviso-sem-rank-1280.png` })
})
