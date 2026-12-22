/**
 * PORTEIRA DE TÁBUA (22/12/2026, item 16 do goal, família "Horta e quintal"): a passagem que abre na linha da cerca: a folha de
 * tábua entre dois mourões, com a dobradiça de ferro de um lado e a argola de corda do outro. Esta é a versão FECHADA; as
 * outras três (aberta, dupla de carroça e caída) estão em `versoes/porteiraDeTabuaVersoes.ts`.
 *
 * COMO LÊ A 25% DE ZOOM: um traço bem mais claro que a cerca, entre dois botões redondos. Fechada, é a cor que diz "aqui abre";
 * aberta, é a diagonal e o arco raspado na terra.
 *
 * POR QUE É ASSIM: de cima, uma folha em pé é só a régua do alto. O que diz que ela é porteira, e não mais uma viga, são as três
 * travessas aparecendo dos dois lados da régua e a cinta de ferro presa num mourão só. A sombra dela encosta no chão (a da
 * viga da cerca passa solta por baixo): por aqui não se passa agachado.
 *
 * EMENDA: os mourões ficam nas pontas da pegada e a folha na linha do meio, como nas cercas da casa (`cerca`,
 * `cercaDeViga`). Esticada, a folha cresce e as travessas ficam do mesmo tamanho; em pé, ela é montada deitada e girada.
 *
 * Lugares: `madeira` (os mourões e a folha, que é a mesma madeira sem casca) e `ferragens` (a dobradiça).
 */
import { hash } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, type Cena, type Projecao } from './motor'
import { aoComprido, ESCURO_DA_CERCA, porCorda, porTopoDeTora, porViga, tonsDaCerca, type TonsDaCerca } from './apoioDasCercas'

export { aoComprido, ESCURO_DA_CERCA }

/** A altura dos mourões e a da folha, em casas. */
const ALTURA_DO_MOURAO = 0.52
export const ALTURA_DA_FOLHA = 0.4
/** O raio do mourão, a folga dele até a ponta da pegada (a corda cabe nela) e a grossura da folha (px). */
const RAIO_DO_MOURAO = 6.3
const FOLGA = 1.5
const GROSSURA = 7
/** Do mourão à folha (px): onde fica o pino da dobradiça. */
const VAO_DO_PINO = 1.7

/** Onde os dois mourões caem e quanto cabe de folha entre eles. */
export interface Vao {
  readonly mourao: number
  /** Da beira de dentro de um mourão à do outro (px). */
  readonly livre: number
}

export function vaoDaPorteira(c: Pick<ContextoDoMovel, 'hw'>): Vao {
  const mourao = c.hw - RAIO_DO_MOURAO - FOLGA
  return { mourao, livre: (mourao - RAIO_DO_MOURAO) * 2 }
}

/** O mourão: a tora fincada, de casca escura e topo claro. */
export function porMourao(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, x: number, y: number, sem: number): void {
  const forma = elipse(x, y, RAIO_DO_MOURAO, RAIO_DO_MOURAO)
  cena.sombras.push(contato(forma, 0.36), { forma, z: ALTURA_DO_MOURAO * c.g })
  porTopoDeTora(c, cena, tons, { x, y, r: RAIO_DO_MOURAO, sem, casca: 1.7, velho: 0.3, projeta: { dist: 2.4, forca: 0.46, suave: 1.2 } })
}

export interface Folha {
  /** Onde ela gira (px), para onde ela aponta (rad) e o comprimento. */
  readonly pino: Ponto
  readonly rumo: number
  readonly comprida: number
  /** A semente das beiras e dos veios da tábua. */
  readonly sem: number
  /** Px do chão ao alto dela, para a sombra. */
  readonly alto: number
}

/** A semente em que a viga sai de lado a lado com a mesma largura: folha de cintura fina lia como osso. */
export const TABUA_RETA = 64
/** De quanto em quanto vai uma travessa (px). */
const VAO_DAS_TRAVESSAS = 19
const NA_FOLHA: Projecao = { dist: 0.9, forca: 0.36, suave: 0.6 }

/** A folha vista do alto: a régua clara e as travessas de topo. */
export function porFolhaDaPorteira(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, q: Folha): void {
  const [co, si] = [Math.cos(q.rumo), Math.sin(q.rumo)]
  const em = (u: number, v: number): Ponto => [q.pino[0] + u * co - v * si, q.pino[1] + u * si + v * co]
  const { comprida, sem } = q
  porViga(c, cena, tons, { de: em(VAO_DO_PINO, 0), ate: em(comprida, 0), larg: GROSSURA, z: q.alto, sem, claro: 0.55, projeta: { dist: 1.6, forca: 0.4, suave: 1 } })
  // As travessas: o topo delas sobra dos dois lados da régua.
  const quantas = Math.max(2, Math.round(comprida / VAO_DAS_TRAVESSAS))
  for (let i = 0; i < quantas; i += 1) {
    const u = 4.6 + ((comprida - 8.4) * i) / (quantas - 1) + (i === 0 || i === quantas - 1 ? 0 : (hash(i, sem, 791) - 0.5) * 4)
    const meia = GROSSURA / 2 + 1.15
    porViga(c, cena, tons, { de: em(u, -meia), ate: em(u + 0.15, meia), larg: 3.5, z: q.alto, sem: sem + 5 + i, claro: 0.2, tom: 0.93, projeta: NA_FOLHA })
    for (const v of [-1.5, 1.5]) cena.partes.push(c.peca(elipse(...em(u, v), 0.62, 0.62), c.m.ferragens, { bisel: 0.6, contorno: 0, metal: 0.2, tom: 0.7, semente: 11 }))
  }
}

/** A dobradiça: a cinta de ferro em ponta de lança, do pino para o meio da folha (`ate`, em px), e o olhal do pino. */
export function porDobradica(c: ContextoDoMovel, cena: Cena, q: Pick<Folha, 'pino' | 'rumo'>, ate = 15.5): void {
  const [co, si] = [Math.cos(q.rumo), Math.sin(q.rumo)]
  const em = (u: number, v: number): Ponto => [q.pino[0] + u * co - v * si, q.pino[1] + u * si + v * co]
  const ferro = c.m.ferragens
  const cinta: Forma = poligono([em(-0.4, -1.35), em(ate - 4.4, -1.2), em(ate - 3.2, -2.1), em(ate, 0), em(ate - 3.2, 2.1), em(ate - 4.4, 1.2), em(-0.4, 1.35)])
  cena.partes.push(c.peca(cinta, ferro, { bisel: 0.8, contorno: 0.24, tom: 0.92, metal: 0.24, eixo: q.rumo, semente: 12, projeta: { dist: 0.8, forca: 0.44, suave: 0.6 } }))
  for (const u of [5.4, ate - 5.6]) cena.partes.push(c.peca(elipse(...em(u, 0), 0.66, 0.66), ferro, { bisel: 0.6, contorno: 0.1, tom: 1.2, metal: 0.4, semente: 13 }))
  // O pino, em pé: o olhal redondo por onde a folha gira.
  cena.partes.push(c.peca(elipse(q.pino[0], q.pino[1], 2.2, 2.2), ferro, { bisel: 1.2, contorno: 0.26, tom: 0.86, metal: 0.3, semente: 14, projeta: { dist: 1, forca: 0.46, suave: 0.7 } }))
  cena.partes.push(c.peca(elipse(q.pino[0], q.pino[1], 0.95, 0.95), ferro, { bisel: 0.7, contorno: 0.1, tom: 1.25, metal: 0.4, semente: 15 }))
}

/** A argola de corda, largada em volta do mourão da direita e, fechada, da ponta da folha: `ate` = quanto ela alcança para dentro (px). */
export function porArgola(c: ContextoDoMovel, cena: Cena, x: number, y: number, ate: number, sem: number): void {
  const PASSOS = 22
  const fora = RAIO_DO_MOURAO + 0.35
  const pontos = Array.from({ length: PASSOS + 1 }, (_, i): Ponto => {
    const a = (i / PASSOS) * Math.PI * 2
    const [co, si] = [Math.cos(a), Math.sin(a)]
    // De um lado abraça o mourão; do outro estica até a folha.
    const alcance = co < 0 ? ate : fora
    return [x + co * alcance, y + si * (fora - 0.6 * (co < 0 ? Math.abs(co) : 0)) + 0.5 * Math.sin(a * 3 + sem)]
  })
  porCorda(c, cena, pontos, 1.05, 0.4, sem)
  porCorda(c, cena, pontos.slice(3, 10).map(([px, py]): Ponto => [px + 0.2, py + 1.5]), 0.95, 0.3, sem + 1)
}

export const montarPorteiraDeTabua: MontarMovel = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const { mourao, livre } = vaoDaPorteira(c)
  const pino: Ponto = [-livre / 2 + 0.6, 0]
  const folha: Folha = { pino, rumo: 0, comprida: livre - 2, sem: TABUA_RETA, alto: ALTURA_DA_FOLHA * c.g }
  porFolhaDaPorteira(c, cena, tons, folha)
  porDobradica(c, cena, folha)
  porMourao(c, cena, tons, -mourao, 0, 33)
  porMourao(c, cena, tons, mourao, 0.3, 47)
  porArgola(c, cena, mourao, 0.3, 11.5, 2)
})
