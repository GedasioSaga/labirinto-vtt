// JORNADA SÓ POR CLIQUES DA F2 NO SITE DO LOBBY (docs/design/transformacoes/PLANO.md, pendências 5 e 4): a jogadora abre
// a ficha dela no site (TelaFicha) e lê as formas no cartão único, como na ficha do mestre e na tela da LAN:
//  - 5: na aba Transformações, o Urso montado tem o tipo "Transformação" embaixo do nome, o quadro MECÂNICA e nenhum
//    quadrado com a inicial; a Pele de Ferro (forma de texto) lê as linhas "Rótulo: valor".
//  - 4: na aba Habilidades, a técnica de texto e a forma de texto começam o valor de cada linha no mesmo x.
//
// COMO PROVA: o site de verdade, com a fonte real, e a nuvem falsa NA REDE do navegador (helpers/nuvemDeMentira.ts), como
// e2e/lc3-site-arma-padrao.spec.ts. Nem o Worker nem o login Google são tocados. Nenhum setState, evaluate nem store
// direto: clique e texto; as medidas são as caixas que o navegador desenhou.
//
// SEM VERMELHO DE CONSERTO: é jornada de conferência (a T1 já tinha posto o cartão único no componente que o site usa).
// O passo da coluna foi visto vermelho por mutação (ver o PLANO, "F2 de tela: o que entrou").
//
// COMO RODAR: o vite do SITE numa porta própria, sem HMR nem watch, e o teste reaproveitando esse servidor, no Edge:
//   LAB_PORTA=1466 npx vite --config vite.lobby.recreate.config.ts
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/ficha-transformacao-site.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect } from '@playwright/test'
import { cartaoLido, esperaAColunaFixa, fichaDoCartaoUnico, FORMA_DE_TEXTO, FORMA_MONTADA } from './helpers/cartaoUnico'
import { montarNuvemDeMentira } from './helpers/nuvemDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CAMPANHA = 'camp_f2'
const ANA = { contaId: 'conta_ana', nome: 'Ana', papel: 'jogador' as const }
const MESTRE = { contaId: 'conta_mestre', nome: 'Mestre', papel: 'mestre' as const }
const PROVAS = '../docs/design/transformacoes/provas'
const FICHA = fichaDoCartaoUnico()

/** A ficha como o app a grava, com a Ana como dona (o que o site lê da nuvem). */
function fichaDaAna(): Record<string, unknown> {
  const doc: Record<string, unknown> = JSON.parse(JSON.stringify({ ...FICHA, dono: ANA.contaId }))
  return doc
}

test('site: a jogadora lê as formas no cartão único e a técnica e a forma de texto com a coluna fixa', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o site na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await montarNuvemDeMentira(page, {
    campanhaId: CAMPANHA,
    nomeDaCampanha: 'Mesa da F2',
    email: 'ana@example.com',
    eu: ANA,
    membros: [MESTRE, ANA],
    fichas: [{ doc: fichaDaAna(), ehMinha: true, nomeDoDono: ANA.nome }],
  })
  await page.goto(`/c/${CAMPANHA}/f/${FICHA.id}`)
  const corpo = page.locator('body')

  // Pendência 5: Transformações › o Urso montado no cartão único, a Pele de Ferro com as linhas.
  await page.getByRole('tab', { name: /^Transformações/ }).click()
  const urso = cartaoLido(corpo, FORMA_MONTADA)
  await expect(urso.locator('.lb-cartao__tipo')).toHaveText('Transformação')
  await expect(urso.locator('.lb-mec__resumo-titulo')).toHaveText('Mecânica')
  await expect(urso.locator('.lb-cartao__imagem')).toHaveCount(0)
  const peleDeFerro = cartaoLido(corpo, FORMA_DE_TEXTO)
  await expect(peleDeFerro.locator('.lb-cartao__tipo')).toHaveText('Transformação')
  await expect(peleDeFerro.locator('.lb-cartao__linha dt')).toHaveText(['Ação:', 'Custo:', 'Duração:', 'Dano recebido:'])
  await page.screenshot({ path: `${PROVAS}/F2-03-site-formas-no-cartao-unico-1280.png` })

  // Pendência 4: Habilidades › a técnica e a forma de texto, cada valor no mesmo x.
  await page.getByRole('tab', { name: /^Habilidades/ }).click()
  await esperaAColunaFixa(corpo)
  await page.screenshot({ path: `${PROVAS}/F2-04-site-tecnica-e-forma-de-texto-coluna-fixa-1280.png` })
})
