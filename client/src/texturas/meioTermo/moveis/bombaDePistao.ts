/**
 * BOMBA DE PISTÃO (14/12/2026): uma chapa de ferro de 3 x 2 casas com dois cilindros de latão em pé (0,8 casa), lado a
 * lado ao longo do balancim (com um vão entre eles), e por cima o balancim de 2,4 casas num cavalete de pernas abertas. Na ponta esquerda, a cruzeta puxa as hastes
 * dos dois pistões; na direita, a biela desce até o pino de um volante de 1,2 casa com seis raios. O volante fica
 * deitado, num pé curto, para os seis raios aparecerem na vista de cima, que é a do mapa. Em volta: o copo de óleo no
 * mancal do eixo, o manômetro numa haste, a alavanca de partida e uma poça roxa pequena que escorreu da junta do cilindro
 * da esquerda.
 *
 * Duas versões: BATENDO (esta: o balancim pego no meio do curso, a ponta dos cilindros embaixo, o ponteiro no fim da
 * escala) e PARADA (o balancim inclinado para o outro lado, o ponteiro no zero e um trapo cru, encardido de graxa, amarrado na alavanca).
 *
 * O BALANCIM BALANÇA (animador `oscilar`, que já existe): `montarBombaDePistaoSemBalancim` é a parte parada e
 * `montarBombaDePistaoQueMexe` é o balancim com a cruzeta, as hastes, a biela, os mancais e o copo de óleo. O desenho do
 * catálogo (`montarBombaDePistao`) tem os dois juntos, na mesma ordem das camadas.
 *
 * TAMANHO. O menor lado da pegada manda na escala; a altura acompanha. AS DUAS VISTAS saem da mesma descrição; a base, a
 * viga e os suportes são sólidos de faces planas (`doBombaDePistao/solido.ts`). Perfil da 3/4:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 1.9 * G }`. Materiais: `corpo` (o ferro) e `cilindro` (o latão).
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Cena } from './motor'
import { montarNasDuasVistas, sementeDoObjeto } from './tubosEmDuasVistas'
import { PISO_DE_AMEIXA, tonsDoMetalVelho } from './doTubulao/chapa'
import { pregar, quartosDoGiro } from './pipaDeitada'
import { partesDoBalancim } from './doBombaDePistao/balancim'
import { partesParadas, sombrasDaBomba } from './doBombaDePistao/partes'
import { EIXO, emOrdem, GRAUS, INCLINACAO, LADO_DA_PEGADA, MEIA_PEGADA, type Bomba, type VersaoDaBomba } from './doBombaDePistao/obra'

/**
 * O balancim balança 4 graus para cada lado em volta do eixo. O pivô é o eixo visto de cima; na 3/4 ele fica 96 px do
 * protótipo (1,7 casa) acima do chão, e o pino posto com `pregar` no fim de `montarVersao` dá essa altura ao encaixe.
 */
export const ANIMACAO_DA_BOMBA_DE_PISTAO: AnimacaoDoMovel = {
  animador: 'oscilar',
  pivo: { x: (MEIA_PEGADA.x + EIXO.x) / (2 * MEIA_PEGADA.x), y: 0.5 },
  periodoMs: 1600,
  amplitudeGraus: 4,
}

type Partes = 'tudo' | 'parada' | 'balancim'

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: VersaoDaBomba, partes: Partes): void {
  const k = Math.min(c.w, c.h) / LADO_DA_PEGADA
  const base = {
    k,
    kd: Math.sqrt(k),
    versao,
    inclinacao: INCLINACAO[versao] * GRAUS,
    ferro: tonsDoMetalVelho(c.m.corpo, 0.9),
    escuro: tonsDoMetalVelho(c.m.corpo, 0.76),
    latao: tonsDoMetalVelho(c.m.cilindro, 0.84),
    matFerro: c.m.corpo,
    matLatao: c.m.cilindro,
    semente: sementeDoObjeto(c),
  }
  montarNasDuasVistas(c, cena, (quartos) => {
    const q: Bomba = { ...base, quartos }
    return {
      corDoPiso: PISO_DE_AMEIXA,
      sombras: partes === 'balancim' ? [] : sombrasDaBomba(q),
      pecas: (olhar) => [
        ...(partes === 'balancim' ? [] : emOrdem(q, olhar, partesParadas(q, olhar))),
        ...(partes === 'parada' ? [] : emOrdem(q, olhar, partesDoBalancim(q, olhar))),
      ],
    }
  })
  // O pino do pivô, como no destilador: a 3/4 lê dele a altura do eixo, para a viga balançar em volta dele e não do chão.
  if (versao === 'batendo' && c.vista === undefined && quartosDoGiro(c.giro) === 0) pregar(cena, { x: EIXO.x * k, y: 0, z: EIXO.z * k, ordem: -c.hh })
}

/** Batendo, inteira (o desenho do catálogo). */
export const montarBombaDePistao: MontarMovel = (c, cena) => montarVersao(c, cena, 'batendo', 'tudo')
/** Batendo, sem o balancim: a parte parada, para a tela balançar o balancim por cima. */
export const montarBombaDePistaoSemBalancim: MontarMovel = (c, cena) => montarVersao(c, cena, 'batendo', 'parada')
/** Só o balancim e o que balança com ele, na pose do desenho. */
export const montarBombaDePistaoQueMexe: MontarMovel = (c, cena) => montarVersao(c, cena, 'batendo', 'balancim')
/** Parada: o balancim do outro lado, o ponteiro no zero e o trapo amarrado na alavanca. */
export const montarBombaParada: MontarMovel = (c, cena) => montarVersao(c, cena, 'parada', 'tudo')
