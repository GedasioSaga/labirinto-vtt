/**
 * ESTANTE DE QUINA, vista de cima (22/12/2026, item 16 do goal, família "Estantes que emendam"): o canto em L da
 * estante corrida. O TAMPO de 0,6 casa de fundo acompanha as duas paredes e dobra em meia-esquadria, com o risco da
 * emenda na diagonal; a fileira de LOMBADAS faz a mesma dobra do lado de dentro, virada para a sala, com um poste no
 * canto onde as duas se encontram.
 *
 * ONDE SE USA: as PAREDES ficam no alto e à esquerda da pegada; os outros três cantos saem com o quarto de volta. As
 * duas pontas emendam no trecho reto (a versão `trechoReto`) sem risco nem sobra, e assim a estante dá a volta na sala.
 * O fundo é sempre 0,6 casa: esticar a pegada compra braço, e não estante mais funda.
 *
 * A 25% DE ZOOM sobra a cantoneira de madeira com a franja de riscos coloridos por dentro.
 *
 * Material: `madeira`. As outras versões estão em `versoes/estanteDeQuinaVersoes.ts`.
 */
import { noTamanho } from './apoioDosLivrosEPapeis'
import {
  ALTURA, arrumar, ESCURO_DA_ESTANTE, FRANJA, FUNDO, madeiraDaEstante, porCorrida, sombraDaEstante, trechosNaParede, vaoComLivros, type Corrida, type Trecho,
} from './apoioDasEstantes'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { uniao, type Ponto } from './formas'
import type { Cena } from './motor'

/** Pegada menor que isto (px) não tem lugar para os dois braços: a estante inteira encolhe. */
const MENOR_PEGADA = 62

/** A linha das duas paredes, com a sala à direita de quem anda por ela: sobe pela esquerda e segue pelo alto. */
export const paredesDaQuina = ({ hw, hh }: ContextoDoMovel): readonly Ponto[] => [[-hw, hh], [-hw, -hh], [hw, -hh]]

/** A semente dos livros de cada braço. */
export const SEMENTE_DA_QUINA = 6400

/** Desenha na medida da pegada; na pegada miúda, desenha na menor medida e encolhe o desenho pronto. */
export function naPegadaDaQuina(c: ContextoDoMovel, cena: Cena, desenhar: (c: ContextoDoMovel, cena: Cena) => void): void {
  const k = Math.min(1, c.w / MENOR_PEGADA, c.h / MENOR_PEGADA)
  const [w, h] = [c.w / k, c.h / k]
  noTamanho(c, cena, [w, h], (solta) => {
    solta.corDoPiso = ESCURO_DA_ESTANTE
    desenhar({ ...c, w, h, hw: w / 2, hh: h / 2 }, solta)
  })
}

/** A sombra de todos os trechos juntos, uma só. */
export function sombraDosTrechos(c: ContextoDoMovel, cena: Cena, trechos: readonly Trecho[], fundo = FUNDO): void {
  const dentro = trechos.map((t) => t.dentro).reduce((a, b) => (x, y) => Math.min(a(x, y), b(x, y)))
  sombraDaEstante(c, cena, trechos.map((t) => t.corpo(fundo)).reduce(uniao), ALTURA, dentro)
}

/** A estante encostada na linha da parede, com a sombra dela. */
export function porNaParede(c: ContextoDoMovel, cena: Cena, parede: readonly Ponto[], q: Partial<Omit<Corrida, 'trechos'>> & { readonly sem?: number } = {}): Trecho[] {
  const trechos = trechosNaParede(parede, c.giro)
  const { sem = SEMENTE_DA_QUINA, ...resto } = q
  sombraDosTrechos(c, cena, trechos, q.fundo)
  porCorrida(c, cena, { trechos, fundo: FUNDO, franja: FRANJA, m: madeiraDaEstante(c.m.madeira), livros: (p, i) => arrumar(p, vaoComLivros(sem + i * 211)), ...resto })
  return trechos
}

export const montarEstanteDeQuina: MontarMovel = (c, movel) => {
  naPegadaDaQuina(c, movel, (m, cena) => {
    porNaParede(m, cena, paredesDaQuina(m))
  })
}
