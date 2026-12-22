/**
 * VELAS EM PUNHADO vistas de cima (22/12/2026, família "Fogo e vela" do item 16 do goal): três tocos de vela quase
 * encostados, direto no chão ou na mesa, de alturas diferentes, com a cera derretida emendada numa poça só. Vão rente à
 * parede, em volta do ídolo, nos pontos do círculo, em cima do altar e na mesa da adivinha.
 *
 * A 25% de zoom sobram os pontos de chama dentro de um clarão quente, em cima de uma mancha creme: "tem velas acesas
 * ali". A vela no pires é uma só, com o prato redondo; aqui não há prato e nenhuma está sozinha.
 *
 * As outras versões (seis, doze, fileira, apagadas) estão em `versoes/velasEmPunhadoVersoes.ts`. Com o fogo apagado pelo
 * painel (a variante 1, a dos móveis que acendem) qualquer uma delas perde a chama e o clarão. A cera é fixa: a peça não
 * tem lugar de material.
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Ponto } from './formas'
import type { Cena } from './motor'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { paraCimaNaTela } from './lampiaoDeMesa'
import { CERA_DE_ABELHA, clarao, derramada, ESCURO_DA_CERA, fogoDaVela, pocaDeCera, toco, type Gota, type Vela } from './apoioDoFogoEVela'

/** A medida de partida (px do protótipo): 0,5 x 0,45 casa. */
export const PEGADA_DAS_VELAS: Ponto = [28, 25.2]

export interface Punhado {
  readonly velas: readonly Vela[]
  /** Por onde a poça escorreu mais longe, e os pingos soltos em volta. */
  readonly pingos: readonly Gota[]
  /** Quanto a cera passou do pé das velas (px). */
  readonly sobra: number
  /** O clarão no chão: o meio, os dois raios (px) e a força. */
  readonly clarao: readonly [number, number, number, number, number]
  readonly sem: number
}

/** O punhado inteiro: o clarão no chão, a poça, os tocos, do mais baixo para o mais alto, e por cima as chamas. */
export function punhado(c: ContextoDoMovel, cena: Cena, q: Punhado, acesas: boolean): void {
  const [hx, hy, rx, ry, alfa] = q.clarao
  // O clarão vai por baixo de tudo: por cima ele dourava a cera, e as velas sumiam nele.
  if (acesas) clarao(c, cena, [hx, hy], rx, ry, alfa, q.sem)
  derramada(c, cena, pocaDeCera(q.velas, q.sobra, q.pingos, q.sem), q.sem + 1)
  if (acesas) clarao(c, cena, [hx, hy], rx * 0.6, ry * 0.6, 0.3, q.sem + 2)
  const doBaixo = [...q.velas].sort((a, b) => a.alta - b.alta)
  doBaixo.forEach((v, i) => toco(c, cena, v, { acesa: acesas }, q.sem + 10 + i * 10))
  if (!acesas) return
  // Da mais longe para a mais perto na tela: a chama da frente tapa o pé da de trás.
  const [ux, uy] = paraCimaNaTela(c.giro)
  const doFundo = [...q.velas].sort((a, b) => (b.x - a.x) * ux + (b.y - a.y) * uy)
  doFundo.forEach((v, i) => fogoDaVela(c, cena, v, q.sem + 300 + i * 10))
}

const TRES: Punhado = {
  velas: [
    { x: -4.8, y: -1, r: 5.1, alta: 7, escorre: 2.5, derretida: 0.6 },
    { x: 4.7, y: -3.2, r: 3.9, alta: 11, escorre: -0.3, cera: CERA_DE_ABELHA },
    { x: 3, y: 5.6, r: 3.6, alta: 3.4, escorre: 0.9, derretida: 0.85 },
  ],
  pingos: [[-9.6, 6.4, 1.5], [-10.8, 8.4, 1.1], [-3.4, 8.4, 1.5], [10.4, 2, 1.3], [9.2, 10.2, 0.9]],
  sobra: 1.3,
  clarao: [0.4, -0.6, 22, 21, 0.62],
  sem: 8200,
}

export const montarVelasEmPunhado: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERA
  noTamanho(c, cena, PEGADA_DAS_VELAS, (alvo) => punhado(c, alvo, TRES, c.variante !== 1))
}
