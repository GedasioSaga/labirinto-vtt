/**
 * CADINHO DE FUNDIÇÃO (14/12/2026): um pote de ferro fundido de 1,7 casa, de fundo redondo e beira grossa, com o bico de
 * derramar à direita e um munhão de cada lado (em cima e embaixo, vistos do alto), deitados nos braços de um suporte em
 * U de ferro, que se apoia em dois pés compridos. O pote vira nos munhões para derramar pelo bico.
 *
 * Duas versões: CHEIO (esta: o metal derretido em âmbar escuro, com a crosta cinza quebrada em cinco placas de beira
 * avermelhada em volta de uma poça aberta, o fio de metal no rego do bico e o calor na beira e na parede de cima) e VAZIO
 * (o fundo com a borra fria e um gancho largado em cima, a fuligem por dentro e a marca de até onde o metal chegava).
 * Nas duas, os escorridos de metal que endureceram embaixo do bico, a fuligem no chão e um respingo velho perto da ponta.
 *
 * TAMANHO. O menor lado da pegada manda na escala; a altura acompanha. AS DUAS VISTAS saem da mesma descrição
 * (`doCorpoEmPe/corpo.ts`, `tubosEmDuasVistas.ts`). Perfil da 3/4: `{ modo: 'derivado', espessura: 0, alturaSolta: 1.2 * G }`.
 * Material: `corpo` (o pote, o U, os munhões e as capas). O metal derretido, a borra e o respingo têm cor própria.
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Cena } from './motor'
import { montarNasDuasVistas, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'
import { PISO_DE_AMEIXA, tonsDoMetalVelho } from './doTubulao/chapa'
import { interior } from './doCadinho/conteudo'
import { barraDoU, beira, bico, ladoDoU, noChao, parede, sombrasDoCadinho } from './doCadinho/ferragem'
import { LADO_DA_PEGADA, noLugar, POTE, type Cadinho, type VersaoDoCadinho } from './doCadinho/obra'

/** Um grupo de peças que vai junto para a fila da 3/4: pelo y da planta já girada e, no empate, pela vez. */
interface Grupo {
  readonly y: number
  readonly vez: number
  readonly pecas: readonly PecaNaVista[]
}

/** O cadinho inteiro: de cima, por altura; na 3/4, de trás para a frente. */
function pecasDoCadinho(q: Cadinho, olhar: Olhar): PecaNaVista[] {
  const yDe = (x: number, y: number): number => noLugar(q, x, y, 0)[1]
  const pote = olhar === 0 ? [interior(q, olhar), beira(q, olhar), ...bico(q, olhar)] : [parede(q, olhar), interior(q, olhar), beira(q, olhar), ...bico(q, olhar)]
  const grupos: Grupo[] = [
    { y: yDe(POTE.x, -49.5), vez: 0, pecas: ladoDoU(q, olhar, -1) },
    { y: yDe(POTE.x, 49.5), vez: 0, pecas: ladoDoU(q, olhar, 1) },
    { y: yDe(POTE.x, POTE.y), vez: 1, pecas: [barraDoU(q, olhar)] },
    { y: yDe(POTE.x, POTE.y), vez: 2, pecas: pote },
  ]
  if (olhar === 0) return [...noChao(q), ...grupos[2].pecas, ...grupos[0].pecas, ...grupos[1].pecas, ...pote]
  grupos.sort((a, b) => a.y - b.y || a.vez - b.vez)
  return [...noChao(q), ...grupos.flatMap((g) => g.pecas)]
}

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: VersaoDoCadinho): void {
  const k = Math.min(c.w, c.h) / LADO_DA_PEGADA
  const base = {
    k,
    kd: Math.sqrt(k),
    versao,
    ferro: tonsDoMetalVelho(c.m.corpo, 0.94),
    escuro: tonsDoMetalVelho(c.m.corpo, 0.8),
    mat: c.m.corpo,
    semente: sementeDoObjeto(c),
  }
  montarNasDuasVistas(c, cena, (quartos) => {
    // Sem giro extra: o bico aponta para a direita e os munhões ficam em cima e embaixo (vistos do alto), presos no U que
    // abre para a direita junto com o bico, como pede a descrição. (Um quarto de volta a mais punha o bico para baixo.)
    const q: Cadinho = { ...base, quartos }
    return { corDoPiso: PISO_DE_AMEIXA, sombras: sombrasDoCadinho(q), pecas: (olhar) => pecasDoCadinho(q, olhar) }
  })
}

/** Cheio: o metal derretido com a crosta quebrada, o fio no bico e o calor na beira. */
export const montarCadinhoDeFundicao: MontarMovel = (c, cena) => montarVersao(c, cena, 'cheio')
/** Vazio: a borra fria no fundo, o gancho largado e a fuligem por dentro. */
export const montarCadinhoVazio: MontarMovel = (c, cena) => montarVersao(c, cena, 'vazio')
