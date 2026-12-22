/**
 * PANELA, CANECA E COLHER SOLTAS (22/12/2026, família "Balcão e fogo da taverna" do item 16 do goal): a miudeza de
 * cozinha avulsa, para o chão ao lado da fogueira, a mesa, o balcão ou a bancada. No desenho base é a panela de ferro de
 * cabo reto, com o caldo laranja e dois pedaços boiando. O conjunto `panelasEBacias` é de louça branca e vem todo junto.
 *
 * A 25% de zoom sobra um ponto escuro de miolo laranja com um risco saindo de um lado: "panela no fogo". É a peça mais
 * miúda da família (0,4 casa): por isso o cabo é mais grosso do que na vida, com a pega de pau clara contra o ferro, e o
 * caldo ocupa quase toda a boca.
 *
 * As outras versões (de duas alças, a caneca de estanho, a colher de pau, o trio de acampamento) estão em
 * `versoes/panelasSoltasVersoes.ts` e usam as peças daqui e do ajudante da família. Dois lugares de material: `metal` (a
 * panela e, misturado no estanho, a caneca) e `madeira` (a pega do cabo e a colher). A sombra é curta e colada: são
 * coisas de um palmo de altura.
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { elipse, menos, poligono, type Ponto } from './formas'
import { ruido, texturaDaClasse, type Cena, type Textura } from './motor'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { coisaEm } from './apoioDasMiudezasDeMesa'
import {
  BATATA, beicoDaPanela, bojoDaPanela, CALDO_DE_SOPA, caldoNaBoca, CENOURA, ESCURO_DA_PANELA, folhaNaSopa, noRaio, pedacoNaSopa, type Boca, type Panela, type PedacoNaSopa,
} from './apoioDoBalcaoEFogo'

/** A medida de partida (px do protótipo): 0,6 x 0,45 casa. */
export const PEGADA_DAS_PANELAS: Ponto = [33.6, 25.2]
/** Um décimo de casa de altura (px): a sombra curta. */
export const ALTURA_DA_PANELA = 5.6

/** A panela rasa: a parede quase a prumo, com pouco bojo de fora. */
export function panelaRasa(c: ContextoDoMovel, meio: Ponto, bojo: number, sem: number): Panela {
  return { meio, bojo, beico: bojo * 0.96, boca: bojo * 0.8, alta: ALTURA_DA_PANELA, metal: c.m.metal, sem }
}

/** O cabo reto, do beiço à ponta: a distância ao longo e a meia largura (px). */
const HASTE_DO_CABO: readonly Ponto[] = [[-1.4, 2.5], [0.8, 1.6], [4, 1.2], [4.6, 1.2]]
const PEGA_DO_CABO: readonly Ponto[] = [[3.2, 1.3], [4, 1.85], [6.4, 1.6], [9.4, 1.85], [11, 1.75], [11.6, 0.9]]

const dosDoisLados = (perfil: readonly Ponto[]): Ponto[] => [...perfil, ...[...perfil].reverse().map(([ao, de]): Ponto => [ao, -de])]

/** O cabo reto da panela: a haste de ferro que nasce do beiço e a pega de pau, com o furo de pendurar. */
function caboReto(c: ContextoDoMovel, cena: Cena, q: Panela, ang: number, sem: number): void {
  const [x, y] = noRaio(q.meio, ang, q.bojo)
  const { por, sombra } = coisaEm(c, cena, { x, y, ang })
  const pega = menos(poligono(dosDoisLados(PEGA_DO_CABO)), elipse(10, 0, 0.62, 0.62))
  sombra(poligono(dosDoisLados([...HASTE_DO_CABO, ...PEGA_DO_CABO.slice(1)])), ALTURA_DA_PANELA * 0.9, 0.34)
  por(poligono(dosDoisLados(HASTE_DO_CABO)), q.metal, { tabua: 0, bisel: 1, contorno: 0.24, metal: 0.24, tom: 1.02, semente: sem })
  const veio = texturaDaClasse(c.m.madeira.classe)
  const textura: Textura = (u, v, px, py, p, s, escala) => {
    veio?.(u, v, px, py, p, s, escala)
    s[3] += ruido(px * 0.6 + sem, py * 0.6) * 0.1
  }
  por(pega, c.m.madeira, { tabua: 0, bisel: 1.2, contorno: 0.26, tom: 1.06, textura, semente: sem + 1, projeta: { dist: 0.8, forca: 0.34, suave: 0.6 } })
}

/** Os dois pedaços que boiam, juntos e fora do meio. */
const DOIS_PEDACOS: readonly PedacoNaSopa[] = [[BATATA, 168, 0.34, 2.6, 2.1, 0.5], [CENOURA, 62, 0.44, 2.2, 1.9, 1.7]]

/** O caldo laranja com os dois pedaços e as folhinhas. */
export function caldoComDoisPedacos(c: ContextoDoMovel, cena: Cena, boca: Boca, k: number, sem: number): void {
  caldoNaBoca(c, cena, boca, CALDO_DE_SOPA, { jeito: 'parado' }, sem)
  DOIS_PEDACOS.forEach(([cor, graus, longe, a, b, ang], i) => pedacoNaSopa(c, cena, boca, [cor, graus, longe, a * k, b * k, ang], sem + 3 + i))
  folhaNaSopa(c, cena, boca, [-58, 0.56, 0.7], sem + 6)
  folhaNaSopa(c, cena, boca, [116, 0.78, 2.4], sem + 7)
}

export const montarPanelasSoltas: MontarMovel = (c, cena) => noTamanho(c, cena, PEGADA_DAS_PANELAS, (alvo) => {
  alvo.corDoPiso = ESCURO_DA_PANELA
  const panela = panelaRasa(c, [-5.4, 1], 11.1, 10401)
  caboReto(c, alvo, panela, -0.24, 10410)
  bojoDaPanela(c, alvo, panela)
  caldoComDoisPedacos(c, alvo, { meio: panela.meio, r: panela.boca }, 1, 10420)
  beicoDaPanela(c, alvo, panela, 1.9)
})
