/**
 * As versões da CERCA DE VIGA GROSSA (22/12/2026, item 16 do goal, família "Cerca, paliçada e guarda-corpo"). A 1ª, de
 * mourão quadrado, é `montarCercaDeViga`; aqui ficam as outras quatro:
 *
 * - DE MOURÃO REDONDO: a tora fincada como veio do mato, com a casca e os anéis no topo; a viga é meia tora, lavrada só
 *   em cima, com a casca nas quinas;
 * - QUEBRADA: a viga partiu num solavanco. O toco ficou preso, o outro pedaço caiu torto, e o mourão de lá cedeu;
 * - CAÍDA: um mourão tombou de vez, com o buraco aberto no pé dele; o vizinho cedeu para fora, e a viga soltou dos dois e
 *   está no chão. Com os dois deitados e a viga por cima, lia como pilha de tábua;
 * - COM NEVE: a de sempre no inverno: um monte em cada mourão e a neve comida pelo vento ao longo da viga.
 *
 * Todas saem dos mourões da 1ª (`mouroesDaCerca`), no mesmo lugar: trocar a versão não mexe na emenda.
 */
import type { VersoesDesenhadas } from '.'
import type { ContextoDoMovel } from '../contexto'
import { aoComprido, ESCURO_DA_CERCA, faixaDeNeve, monteSolto, porBuraco, porCavacos, porCorteDeQuina, porLascas, porTopoDeTora, porViga, tonsDaCerca, type TonsDaCerca } from '../apoioDasCercas'
import { porNeveNaPedra } from '../apoioDaRuinaDePedra'
import { ESCURO_DO_FRIO } from '../caixoteNevado'
import { ALTURA_DO_MOURAO, LARGURA_DA_VIGA, mouroesDaCerca, porMourao, porVigas, type Mourao } from '../cercaDeViga'
import { elipse, poligono, type Ponto } from '../formas'
import { contato, type Cena } from '../motor'

// ---------- de mourão redondo ----------

function porMouraoRedondo(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, m: Mourao): void {
  const r = m.a * 1.02
  const forma = elipse(m.x, m.y, r, r)
  cena.sombras.push(contato(forma, 0.36), { forma, z: ALTURA_DO_MOURAO * c.g })
  porTopoDeTora(c, cena, tons, { x: m.x, y: m.y, r, sem: m.sem, casca: 2.3, projeta: { dist: 3.4, forca: 0.46, suave: 1.5 } })
}

const mouraoRedondo = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const mouroes = mouroesDaCerca(c)
  porVigas(c, cena, tons, mouroes, { casca: true, outra: 40 })
  for (const m of mouroes) porMouraoRedondo(c, cena, tons, { ...m, sem: m.sem + 70 })
})

// ---------- quebrada ----------

/** Onde a viga partiu, em fração do vão, e quanto o pedaço caído desceu na ponta solta (px). */
const ONDE_PARTIU = 0.36
const DESCEU = 6.6
/** A altura do pedaço caído, deitado no chão (px). */
const NO_CHAO = 9

const quebrada = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const mouroes = mouroesDaCerca(c)
  // O vão do meio é o que partiu; os outros continuam de pé.
  const k = Math.floor((mouroes.length - 2) / 2)
  porVigas(c, cena, tons, mouroes.slice(0, k + 1))
  porVigas(c, cena, tons, mouroes.slice(k + 1))
  const [a, b] = [mouroes[k], mouroes[k + 1]]
  const larg = LARGURA_DA_VIGA * c.g
  const toco: Ponto = [a.x + (b.x - a.x) * ONDE_PARTIU, a.y - 1.2]
  const solta: Ponto = [toco[0] + 17, b.y + DESCEU]
  const presa: Ponto = [b.x - 4, b.y + 0.6]
  const rumo = Math.atan2(presa[1] - solta[1], presa[0] - solta[0])
  porCavacos(c, cena, tons, [[toco[0] + 9, -4, 11, 6], [toco[0] + 2, 8.5, 9, 4]], 300)
  porLascas(c, cena, tons, { x: solta[0] + 6, y: solta[1] + Math.sin(rumo) * 6, rumo: rumo + Math.PI, meia: larg * 0.4, comprida: 10, sem: 63 })
  porViga(c, cena, tons, { de: solta, ate: presa, larg, z: NO_CHAO, sem: 57, partida: [true, false] })
  porLascas(c, cena, tons, { x: toco[0] - 6, y: toco[1], rumo: 0.05, meia: larg * 0.4, comprida: 14, sem: 71 })
  porViga(c, cena, tons, { de: [a.x, a.y], ate: toco, larg, z: 20, noAr: true, sem: 29, partida: [false, true] })
  mouroes.forEach((m, i) => porMourao(c, cena, tons, i === k + 1 ? { ...m, ang: m.ang + 0.13, a: m.a * 0.95, x: m.x - 0.6 } : m))
})

// ---------- caída ----------

/** Um mourão deitado: a grossura e o comprimento, quanto se vê do corte da ponta e quanto do pé ficava na terra (px). */
const DEITADO = { larg: 18.5, comprido: 38, corte: 8.5, pe: 11 } as const
/** Px de face que o mourão que cedeu mostra, e quanto a viga fica longe dele. */
const CEDEU = 13
const SOLTOU = 8
const TERRA_NO_PE = { classe: 'liso', rgb: [0x55, 0x44, 0x35] } as const

/** Um mourão tombado, da ponta do topo (`de`) ao pé (`ate`): a face de cima e a de lado, o corte claro na ponta e o pé sujo de terra. */
function porMouraoDeitado(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, de: Ponto, ate: Ponto, sem: number): void {
  porViga(c, cena, tons, { de, ate, larg: DEITADO.larg, z: DEITADO.larg * 0.9, sem, flanco: 0.3, tom: 0.88, projeta: { dist: 3, forca: 0.44, suave: 1.5 } })
  const l = Math.hypot(ate[0] - de[0], ate[1] - de[1])
  const [ex, ey] = [(ate[0] - de[0]) / l, (ate[1] - de[1]) / l]
  const em = (u: number, v: number): Ponto => [de[0] + u * ex - v * ey, de[1] + u * ey + v * ex]
  const h = DEITADO.larg / 2
  porCorteDeQuina(c, cena, tons, de[0], de[1], Math.atan2(-ey, -ex), h - 0.5, DEITADO.corte, sem + 1)
  // O pé, que ficava enterrado: escuro da terra.
  cena.partes.push(c.peca(poligono([em(l - DEITADO.pe, -h - 0.4), em(l - 0.4, -h - 0.2), em(l - 0.4, h + 0.2), em(l - DEITADO.pe + 4, h + 0.4)]), TERRA_NO_PE, { bisel: 0, contorno: 0, alfa: 0.6, suave: 5 }))
}

/** O mourão que cedeu para o lado `lado` (-1 = esquerda): a face que ele mostra, a terra aberta no pé e o topo, já fora do lugar. */
function porMouraoCedido(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, m: Mourao, lado: number): void {
  const pe = m.x - lado * (m.a + CEDEU - 3)
  porBuraco(c, cena, pe, m.y + 1.5, 7, 8.6, m.sem)
  porViga(c, cena, tons, { de: [m.x, m.y], ate: [pe, m.y + 1.4], larg: m.a * 1.94, z: 14, sem: m.sem + 3, flanco: 0.4, tom: 0.9 })
  porMourao(c, cena, tons, { ...m, ang: m.ang * 2 })
}

const caida = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const mouroes = mouroesDaCerca(c)
  const larg = LARGURA_DA_VIGA * c.g
  const n = mouroes.length
  // Um cede, o seguinte tomba: o das pontas vai sempre para fora.
  const lado = (i: number): number => (i < n / 2 ? -1 : 1)
  const topoDe = (i: number): number => (i === 0 || i === n - 1 ? lado(i) * (c.hw - 1.8) : mouroes[i].x + lado(i) * DEITADO.comprido * 0.5)
  for (let i = 1; i < n; i += 2) porBuraco(c, cena, topoDe(i) - lado(i) * (DEITADO.comprido + 9), -4.4, 9.5, 6.6, 91 + i)
  for (let i = 0; i + 1 < n; i += 1) {
    const [a, b] = [mouroes[i], mouroes[i + 1]]
    const desce = i % 2 === 0 ? 1 : -1
    porViga(c, cena, tons, { de: [a.x + a.a + (i % 2 === 0 ? CEDEU + SOLTOU - 3 : SOLTOU), -6.6 * desce], ate: [b.x - b.a * 0.2, 6.9 * desce], larg, z: NO_CHAO, tom: 0.97, sem: 11 + i * 7 })
  }
  mouroes.forEach((m, i) => {
    if (i % 2 === 0) porMouraoCedido(c, cena, tons, m, lado(i))
    else porMouraoDeitado(c, cena, tons, [topoDe(i), 2.6], [topoDe(i) - lado(i) * DEITADO.comprido, -4], 83 + i * 11)
  })
})

// ---------- com neve ----------

/** A madeira no frio: mais funda, para a neve ter de onde sair. */
const TOM_DO_FRIO = 0.88

const comNeve = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DO_FRIO
  const tons = tonsDaCerca(c.m.madeira)
  const mouroes = mouroesDaCerca(c)
  porVigas(c, cena, tons, mouroes, { tom: TOM_DO_FRIO })
  const w = (LARGURA_DA_VIGA * c.g) / 2
  for (let i = 0; i + 1 < mouroes.length; i += 1) {
    const [a, b] = [mouroes[i], mouroes[i + 1]]
    const [de, ate] = [a.x + a.a, b.x - b.a]
    const vao = ate - de
    porNeveNaPedra(c, cena, faixaDeNeve([de - 3, a.y], [de + vao * 0.5, a.y], w * 0.94, w * 0.22, 21 + i), 2, 400 + i)
    porNeveNaPedra(c, cena, faixaDeNeve([de + vao * 0.64, b.y], [ate + 3, b.y], w * 0.9, w * 0.36, 33 + i), 2, 410 + i)
  }
  mouroes.forEach((m, i) => {
    porMourao(c, cena, tons, m, TOM_DO_FRIO)
    porNeveNaPedra(c, cena, monteSolto(m.x - 0.9, m.y - 1.1, m.a * 0.74, m.a * 0.7, m.sem + 2, 0.62, true), 3.2, 420 + i)
  })
})

export const versoesDoCercaDeViga: VersoesDesenhadas = { mouraoRedondo, quebrada, caida, comNeve }
