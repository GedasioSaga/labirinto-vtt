/**
 * TUBULÃO EM PÉ (14/12/2026): o cano gigante que atravessa os andares, o mesmo do tubulão deitado (`tubulao.ts`), mas em
 * pé. De cima é um anel grosso de 3,6 casas com 24 porcas e quatro pés soldados no chão em cruz; na 3/4 é uma coluna que
 * sobe três casas e some no teto.
 *
 * Três versões: FECHADO (esta: a tampa em seis gomos, com argola e seta em relevo), ABERTO (a boca escura, com um brilho
 * roxo fosco no fundo) e COM ESCADA (a boca com cinco degraus de ferro e a beira gasta de mão). Na 3/4 o alto do cano
 * não se vê: ali quem conta a versão é a escotilha da parede da frente (`doTubulaoVertical/bocas.ts`).
 *
 * TAMANHO. Tudo acompanha o menor lado da pegada, e o cano fica no meio dela.
 *
 * AS DUAS VISTAS saem da mesma descrição (`doCorpoEmPe/corpo.ts`, `tubosEmDuasVistas.ts`). Perfil da 3/4:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 3 * G }`.
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Cena } from './motor'
import { montarNasDuasVistas, naTela, sementeDoObjeto, type PecaNaVista } from './tubosEmDuasVistas'
import { PISO_DE_AMEIXA, tonsDoMetalVelho } from './doTubulao/chapa'
import { bocaDeCima, emVoltaDaEscotilha, escotilha, escotilhaDeLado } from './doTubulaoVertical/bocas'
import { anelDeCima, anelDoPe, cinta, corpo, LADO_DA_PEGADA, pes, sombrasDaPrumada, sumindoNoTeto, type Prumada, type VersaoDoTubulaoVertical } from './doTubulaoVertical/coluna'
import { argola, LUZ_DE_CIMA, setaEmRelevo, tampaEmGomos } from './doTubulaoVertical/tampa'

/** O raio da tampa deitada: ela tapa a beira do cano e encosta no anel. */
const RAIO_DA_TAMPA = 86.6

/** A tampa vista de cima, com a argola no meio e a seta no gomo da frente. */
function tampaDeCima(q: Prumada): PecaNaVista[] {
  const { k } = q
  const [fx, fy] = naTela(q.quartos, 0, 1)
  const vira = Math.atan2(fx, fy)
  return [
    tampaEmGomos({ cx: 0, cy: 0, raio: RAIO_DA_TAMPA * k, luz: LUZ_DE_CIMA, vira, tons: q.corpo, detalhe: q.kd, semente: 65750 + q.semente, projeta: { dist: 2.4 * k, forca: 0.36, suave: 1.2 * k } }, q.matCorpo),
    setaEmRelevo([fx * 30 * k, fy * 30 * k], [-fx, -fy], 40 * k, q.porca, q.matCorpo, 65760, q.kd, 0.6),
    ...argola({ cx: 0, cy: 0, raio: 17 * k, grossura: 5.6 * k, luz: LUZ_DE_CIMA, tons: q.cinta, semente: 65770, grampo: [-fx, -fy] }, q.matCinta),
  ]
}

/** De cima: os pés, o anel com as porcas e o que há na boca. */
function pecasDeCima(q: Prumada): PecaNaVista[] {
  const { atras, frente } = pes(q, 0)
  return [...atras, ...frente, ...anelDeCima(q), ...(q.versao === 'fechado' ? tampaDeCima(q) : bocaDeCima(q))]
}

/** Na 3/4: o pé, a coluna com a escotilha, a emenda e o pedaço que some no teto. */
function pecasDeFrente(q: Prumada): PecaNaVista[] {
  const { k } = q
  const { atras, frente } = pes(q, 1)
  const seta = q.versao === 'fechado' ? [setaEmRelevo([0, -104 * k], [0, -1], 36 * k, q.porca, q.matCorpo, 65780, q.kd, 0.46)] : []
  const pecas = [
    ...atras,
    ...anelDoPe(q),
    ...frente,
    ...escotilhaDeLado(q),
    corpo(q, 0, emVoltaDaEscotilha(q)),
    ...escotilha(q),
    ...cinta(q, 0),
    corpo(q, 1),
    ...seta,
    ...cinta(q, 1),
    corpo(q, 2),
  ]
  return pecas.flatMap((p) => sumindoNoTeto(p, k))
}

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: VersaoDoTubulaoVertical): void {
  const k = Math.min(c.w, c.h) / LADO_DA_PEGADA
  const semente = sementeDoObjeto(c)
  montarNasDuasVistas(c, cena, (quartos) => {
    const q: Prumada = {
      versao,
      k,
      kd: Math.sqrt(k),
      corpo: tonsDoMetalVelho(c.m.corpo),
      cinta: tonsDoMetalVelho(c.m.cinta, 0.98),
      porca: tonsDoMetalVelho(c.m.corpo, 1.14),
      matCorpo: c.m.corpo,
      matCinta: c.m.cinta,
      semente,
      quartos,
    }
    return { corDoPiso: PISO_DE_AMEIXA, sombras: sombrasDaPrumada(q), pecas: (olhar) => (olhar === 0 ? pecasDeCima(q) : pecasDeFrente(q)) }
  })
}

/** O cano tampado: a tampa em seis gomos, a argola e a seta em relevo. */
export const montarTubulaoVertical: MontarMovel = (c, cena) => montarVersao(c, cena, 'fechado')
/** O cano aberto: a boca escura, com o brilho roxo fosco no fundo. */
export const montarTubulaoVerticalAberto: MontarMovel = (c, cena) => montarVersao(c, cena, 'aberto')
/** O cano aberto por onde se desce: cinco degraus de ferro e a beira gasta de mão. */
export const montarTubulaoVerticalComEscada: MontarMovel = (c, cena) => montarVersao(c, cena, 'comEscada')
