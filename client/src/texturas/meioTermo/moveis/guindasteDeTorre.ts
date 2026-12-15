/**
 * GUINDASTE DE TORRE (14/12/2026): o mastro quadrado de cantoneiras, o prato em que a lança gira, a lança treliçada com
 * a ponta para a direita, a cabine de vidro âmbar e o contrapeso de três blocos na outra ponta. Um carrinho corre na
 * lança e dele desce o cabo com o gancho.
 *
 * VERSÕES: `comCarga` (a primeira: um caixote amarrado em cruz, com a sombra bem longe dele) e `vazio` (só o gancho).
 * MATERIAIS: `trelica` (ferro) e `contrapeso` (cobre; o gancho e o tambor do cabo também).
 *
 * ESTICA: a grossura de tudo sai da altura da pegada; no comprimento a lança ganha painéis e o carrinho acompanha, sem
 * deformar. O mastro, a cabine e o contrapeso ficam do tamanho que são.
 *
 * AS DUAS VISTAS saem das mesmas peças no espaço (`daTrelica/ferro.ts`, `tubosEmDuasVistas.ts`): a peça lê `c.giro` e
 * `c.vista`. Com meia volta, a cabine e a carga passam para o outro lado da lança, para ficarem de frente. Perfil:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 2.8 * G }`.
 */
import { SOMBRA_X, SOMBRA_Y, type Cena, type Sombra } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { sombraDoFerro } from './daTrelica/ferro'
import { sombraDaBarra } from './doCorpoEmPe/barras'
import type { Ponto3 } from './doCorpoEmPe/corpo'
import { cabineNaVista, plantaDaCabine } from './doGuindasteDeTorre/cabine'
import { ALTURAS, facesDoBloco, type Canteiro, type CoresDoGuindaste, type LugaresDoGuindaste } from './doGuindasteDeTorre/canteiro'
import { blocoDoCaixote, cargaNaVista, carrinhoNaVista, lugarDaCarga } from './doGuindasteDeTorre/carga'
import { contrapesoNaVista, desenhoDaLanca, lancaNaVista, LONGARINA, longarinasDaLanca, pontaNaVista, ziguezagueDaLanca } from './doGuindasteDeTorre/lanca'
import { mastroNaVista, MEIA_TORRE, pratoNaVista } from './doGuindasteDeTorre/torre'
import { PISO_DE_AMEIXA, tonsDoMetalVelho } from './doTubulao/chapa'
import { poligono, type Ponto } from './formas'
import { montarNasDuasVistas, naTela, type Olhar } from './tubosEmDuasVistas'

/** A pegada do desenho: 3 casas de altura. Do começo da peça ao eixo da torre, e em que fração dela vai o carrinho. */
const LADO_DO_GUINDASTE = 168
const ATE_A_TORRE = 112
const LUGAR_DO_CARRINHO = 0.7
/** A que distância da carga cai a sombra dela (0,8 casa): é o que mostra a altura. */
const SOMBRA_DA_CARGA: Ponto = [35.4, 27.3]

function coresDoGuindaste(c: ContextoDoMovel): CoresDoGuindaste {
  return {
    longarina: tonsDoMetalVelho(c.m.trelica, 1.1),
    diagonal: tonsDoMetalVelho(c.m.trelica, 0.98),
    no: tonsDoMetalVelho(c.m.trelica, 1.18),
    cabo: tonsDoMetalVelho(c.m.trelica, 1.04),
    cobre: tonsDoMetalVelho(c.m.contrapeso, 1),
    cobreEscuro: tonsDoMetalVelho(c.m.contrapeso, 0.86),
  }
}

function sombrasDoGuindaste(a: Canteiro, comCarga: boolean): Sombra[] {
  const { k, lugares } = a
  const d = desenhoDaLanca(a)
  const cai = (p: Ponto3, q: Ponto3, larg: number, forca: number, suave: number): Sombra => sombraDoFerro(a.girado(p), a.girado(q), larg, forca, suave * k)
  const plana = (pontos: readonly Ponto3[], anda: Ponto, forca: number, suave: number): Sombra => ({
    forma: poligono(pontos.map(a.girado).map((p): Ponto => [p[0] + anda[0] * k, p[1] + anda[1] * k])),
    z: 0,
    forca,
    suave: suave * k,
  })
  const [tx, ty] = a.girado([lugares.torre, 0, 0])
  const m = MEIA_TORRE * k
  // O mastro, do pé ao prato: uma faixa só, que vai do chão para baixo à direita.
  const longe: Ponto = [SOMBRA_X * ALTURAS.prato * k, SOMBRA_Y * ALTURAS.prato * k]
  const mastro = poligono([[tx - m, ty + m], [tx - m, ty - m], [tx + m, ty - m], [tx + m + longe[0], ty - m + longe[1]], [tx + m + longe[0], ty + m + longe[1]], [tx - m + longe[0], ty + m + longe[1]]])
  const doCabo = lugarDaCarga(a)
  const doContrapeso = (ALTURAS.deCima - 34) * k
  return [
    { forma: mastro, z: 0, forca: 0.44, suave: 2.6 * k },
    ...longarinasDaLanca(a, d, ALTURAS.deCima, lugares.comeco + 58 * k).map((b) => cai(b.a, b.b, LONGARINA.larg * k, 0.34, 3)),
    ...ziguezagueDaLanca(d, k, ALTURAS.deCima, 1).map((b) => cai(b.a, b.b, b.larg, 0.28, 2.8)),
    cai([lugares.comeco + 1 * k, 0, doContrapeso], [lugares.comeco + 64 * k, 0, doContrapeso], 64 * k, 0.4, 4),
    plana(plantaDaCabine(a), [SOMBRA_X * 140, SOMBRA_Y * 140], 0.36, 3.4),
    ...(comCarga
      ? [plana(facesDoBloco(blocoDoCaixote(a))[4].contorno, SOMBRA_DA_CARGA, 0.44, 4.2)]
      : [sombraDaBarra(a.girado([doCabo[0], doCabo[1], 84 * k]), a.girado([doCabo[0], doCabo[1] + a.lado * 12 * k, 68 * k]), 4.6 * k, 0.34)]),
  ]
}

function montarGuindaste(c: ContextoDoMovel, cena: Cena, comCarga: boolean): void {
  const k = c.h / LADO_DO_GUINDASTE
  const cores = coresDoGuindaste(c)
  const torre = -c.hw + ATE_A_TORRE * k
  const lugares: LugaresDoGuindaste = { comeco: -c.hw, torre, carrinho: Math.max(torre + 130 * k, -c.hw + LUGAR_DO_CARRINHO * c.w), fim: c.hw }
  montarNasDuasVistas(c, cena, (quartos) => {
    const girado = (q: Ponto3): Ponto3 => [...naTela(quartos, q[0], q[1]), q[2]]
    const canteiro = (olhar: Olhar): Canteiro => ({ k, olhar, lado: quartos === 2 ? -1 : 1, girado, cores, ferro: c.m.trelica, cobre: c.m.contrapeso, lugares })
    return {
      corDoPiso: PISO_DE_AMEIXA,
      sombras: sombrasDoGuindaste(canteiro(0), comCarga),
      pecas(olhar) {
        const a = canteiro(olhar)
        const d = desenhoDaLanca(a)
        // De baixo para cima, que aqui é também de trás para a frente: a lança passa por cima de tudo o que pende dela.
        return [...mastroNaVista(a), ...pratoNaVista(a), ...cargaNaVista(a, comCarga), ...lancaNaVista(a, d), ...contrapesoNaVista(a), ...carrinhoNaVista(a), ...cabineNaVista(a), ...pontaNaVista(a, d)]
      },
    }
  })
}

/** O guindaste com o caixote pendurado. */
export const montarGuindasteDeTorre: MontarMovel = (c, cena) => montarGuindaste(c, cena, true)

/** O guindaste parado, só com o gancho. */
export const montarGuindasteDeTorreVazio: MontarMovel = (c, cena) => montarGuindaste(c, cena, false)
