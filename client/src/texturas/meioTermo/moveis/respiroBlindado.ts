/**
 * RESPIRO BLINDADO (14/12/2026): a saída de ar da muralha, baixa e grossa, aparafusada no ferro.
 *
 * VERSÕES: `redondo` (a primeira: um anel com quatro barras cruzadas), `persiana` (uma caixa de lâminas inclinadas com
 * capelo) e `soltandoGas` (a mesma persiana, com a baforada roxa subindo e a borra escorrendo embaixo).
 * MATERIAIS: `grade` (cobre) e `moldura` (ferro). Os parafusos do redondo são vermelho-ferrugem em qualquer metal.
 *
 * O TAMANHO: o redondo cresce com o lado menor da pegada; a persiana tem 0,95 da largura e enche a altura numa pegada
 * larga. Nos dois, o grande ganha barras, lâminas e rebites, e não peças gordas.
 *
 * AS DUAS VISTAS saem das mesmas peças no espaço: a peça lê `c.giro` e `c.vista`. O respiro é baixo (0,16 casa) e se vê
 * de face nas duas. No giro 0 a boca da persiana olha para baixo na tela; a baforada sobe sempre na tela. Perfil:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 0.6 * G }` (a folga é da baforada).
 *
 * A ANIMAÇÃO é o `vapor` que já existe (`lib/mobilia/animadores.ts`), só em `soltandoGas`: sai do meio das lâminas e sobe
 * por cima da baforada pintada, que é o que fica com "menos movimento".
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Ponto3 } from './doCorpoEmPe/corpo'
import { baforadaNaVista, borraNaVista, meioDaBaforada } from './doRespiro/gas'
import type { Obra } from './doRespiro/obra'
import { alturaDaPersiana, caixaDaPersiana, persianaNaVista, sombraDaPersiana } from './doRespiro/persiana'
import { redondoNaVista, sombraDoRedondo } from './doRespiro/redondo'
import { PISO_DE_AMEIXA, tonsDoMetalVelho } from './doTubulao/chapa'
import type { Cena, Sombra } from './motor'
import { pregar, quartosDoGiro } from './pipaDeitada'
import { montarNasDuasVistas, naTela, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

/** O gás que sai das lâminas, no meio da pegada. */
export const ANIMACAO_DO_RESPIRO_BLINDADO: AnimacaoDoMovel = { animador: 'vapor', pivo: { x: 0.5, y: 0.5 }, periodoMs: 2600 }

const LADO = 56

/** O que uma versão desenha: a sombra dela no chão e as peças, de baixo para cima. */
interface Desenho {
  readonly sombras: (o: Obra) => Sombra[]
  readonly pecas: (o: Obra) => PecaNaVista[]
}

/** Monta um respiro com a grossura de detalhe `d`. */
function montarRespiro(c: ContextoDoMovel, cena: Cena, d: number, desenho: Desenho): void {
  const semente = sementeDoObjeto(c) + c.variante * 1009
  const moldura = { mat: c.m.moldura, tons: tonsDoMetalVelho(c.m.moldura, 1.06) }
  const grade = { mat: c.m.grade, tons: tonsDoMetalVelho(c.m.grade, 0.96) }
  montarNasDuasVistas(c, cena, (quartos) => {
    const girado = (q: Ponto3): Ponto3 => [...naTela(quartos, q[0], q[1]), q[2]]
    const obra = (olhar: Olhar): Obra => ({ d, olhar, semente, girado, moldura, grade })
    return { corDoPiso: PISO_DE_AMEIXA, sombras: desenho.sombras(obra(0)), pecas: (olhar) => desenho.pecas(obra(olhar)) }
  })
}

/** O respiro redondo. */
export const montarRespiroBlindado: MontarMovel = (c, cena) => {
  const k = Math.min(c.w, c.h) / LADO
  montarRespiro(c, cena, Math.sqrt(k), { sombras: (o) => sombraDoRedondo(o, k), pecas: (o) => redondoNaVista(o, k) })
}

/** A persiana. */
export const montarRespiroBlindadoPersiana: MontarMovel = (c, cena) => {
  const caixa = caixaDaPersiana(c.hw, c.hh)
  montarRespiro(c, cena, caixa.d, { sombras: (o) => sombraDaPersiana(o, caixa), pecas: (o) => persianaNaVista(o, caixa, false) })
}

/** A persiana soltando gás. Com o gás desligado na ficha, é a persiana. */
export const montarRespiroBlindadoSoltandoGas: MontarMovel = (c, cena) => {
  if (c.apagada === true) return montarRespiroBlindadoPersiana(c, cena)
  const caixa = caixaDaPersiana(c.hw, c.hh)
  montarRespiro(c, cena, caixa.d, {
    sombras: (o) => sombraDaPersiana(o, caixa),
    pecas(o) {
      const { poca, fios } = borraNaVista(o, caixa)
      return [...poca, ...persianaNaVista(o, caixa, true, fios), baforadaNaVista(o, caixa)]
    },
  })
  // A altura da boca, para o vapor do programa: a baforada é a última peça da vista de cima, e o meio dela está neste pino.
  if (c.vista === undefined && quartosDoGiro(c.giro) === 0) pregar(cena, { x: 0, y: meioDaBaforada(caixa), z: alturaDaPersiana(caixa.d), ordem: -c.hh })
}
