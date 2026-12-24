/*
 * A TABELA DE TAMANHOS DA PLANTA: a sala ideal (em casas) de cada variante que o programa usa, com a chave
 * `modelo/variante`. É cópia do `ideal` das variantes de hoje (`regras/interior/modelos/variantes/*.ts`, 18/12/2026) e
 * dos 3 modelos novos do P4b como propostos no plano (Estábulo 8x6, Paiol 6x6, Quintal 8x6). Mora aqui, e não lida dos
 * modelos, porque a pasta da planta não importa valor de `modelos.ts` nem das variantes (o P4 está mexendo neles): o
 * robô do P5 (`tetosCalibrados.robo.test.ts`) confere a tabela contra os modelos quando eles pararem de mudar.
 */

/** Um tamanho de sala em casas, um lado e o outro. */
export type TamanhoDaSala = readonly [number, number]

/** A sala ideal de cada `modelo/variante`. A base de todo modelo é 6x5 (`variantes.ts`, `IDEAL_DA_BASE`). */
export const IDEAL_DA_VARIANTE: Readonly<Record<string, TamanhoDaSala>> = {
  'salaDeEstar/base': [6, 5],
  'salaDeEstar/salaoDaCasa': [8, 6],
  'salaDeEstar/salaVitoriana': [7, 6],
  'salaDeEstar/salaDaTv': [6, 5],
  'salaDeEstar/casaDeUmComodo': [4, 4],
  'cozinha/base': [6, 5],
  'cozinha/cozinhaDeCastelo': [8, 7],
  'cozinha/cozinhaDoCampones': [4, 4],
  'cozinha/cozinhaCorredor': [3, 6],
  'cozinha/cozinhaEmU': [5, 5],
  'cozinha/cozinhaComIlha': [6, 5],
  'cozinha/cozinhaDeFazenda': [6, 5],
  'quarto/base': [6, 5],
  'quarto/casalComLareira': [6, 5],
  'quarto/catreEBau': [3, 3],
  'quarto/camaraDoNobre': [7, 6],
  'quarto/quartoDeCrianca': [5, 4],
  'quarto/casalModerno': [5, 5],
  'banheiro/banhoDeTina': [5, 5],
  'banheiro/banheiroEmLinha': [2, 4],
  'banheiro/suite': [5, 4],
  'deposito/base': [6, 5],
  'deposito/adega': [5, 7],
  'deposito/despensa': [3, 4],
  'deposito/poraoDeRaizes': [3, 4],
  'deposito/armazemDoMercador': [7, 7],
  'deposito/garagem': [5, 4],
  'escritorio/casaDeContas': [8, 6],
  'escritorio/scriptorium': [10, 7],
  'escritorio/detetive': [6, 5],
  'ferraria/ferrariaDeVila': [8, 7],
  'ferraria/ferrador': [9, 7],
  'ferraria/oficinaMecanica': [10, 8],
  'ferraria/oficinaDeBanca': [4, 4],
  'templo/capelaSemBancos': [6, 10],
  'loja/base': [6, 5],
  'loja/boticario': [7, 5],
  'loja/armasEArmaduras': [8, 6],
  'estabulo/base': [8, 6],
  'paiol/base': [6, 6],
  'quintal/base': [8, 6],
}

/** O hall de entrada não tem modelo: a sala ideal dele é 2x2 (o teto é `hallMaximo`). */
export const IDEAL_DO_HALL: TamanhoDaSala = [2, 2]

/** A área ideal, em casas, de `modelo/variante`; desconhecida = `undefined`. */
export function areaIdeal(modelo: string, variante: string): number | undefined {
  const t = IDEAL_DA_VARIANTE[`${modelo}/${variante}`]
  return t === undefined ? undefined : t[0] * t[1]
}
