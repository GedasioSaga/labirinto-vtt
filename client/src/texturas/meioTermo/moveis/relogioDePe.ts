/**
 * RELÓGIO DE PÉ (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; temas Torre do
 * relógio, Steampunk e Clockpunk, e qualquer sala de castelo ou casa rica): o relógio de caixa alta, de madeira
 * escura, visto de frente. De cima para baixo: a CORNIJA com as três pinhas de latão, o CAPITEL de arco com as duas
 * colunas torneadas e o MOSTRADOR esmaltado (os riscos das horas, os ponteiros em dez para as dez, o aro de latão), o
 * TRONCO com a porta de vidro (o fundo escuro da caixa e o PÊNDULO de latão lá dentro), a cinta e o PEDESTAL de
 * almofada, nos pés de bracket.
 *
 * DESENHADO DE FRENTE nas duas vistas (perfil `EM_PE`, como a estaca, o pilar de ossos e a peça de xadrez): de cima,
 * um relógio de pé é um retângulo de madeira; o que diz "relógio de pé" é a caixa alta com o mostrador no alto e o
 * pêndulo balançando atrás do vidro.
 *
 * A PEÇA QUE MEXE (contrato do I0-e, `lib/mobilia/animadores.ts`): `montarRelogioDePe` é a caixa inteira sem o
 * pêndulo (o fundo escuro e o brilho do vidro ficam nela); `montarRelogioDePeQueMexe` é a haste e o disco do pêndulo,
 * a prumo; `ANIMACAO_DO_RELOGIO_DE_PE` é o `oscilar` em volta da suspensão, 6° de cada lado em 2 s (o pêndulo de
 * segundos: um tique a cada meia ida). O disco não passa da beira da janela em nenhum ponto do balanço. A imagem
 * inteira da versão CLÁSSICO (a do catálogo e a de "menos movimento") é `montarRelogioDePeClassico`.
 *
 * QUEBRADO (`versoes/relogioDePeVersoes.ts`): a porta aberta, torta, sem o vidro; a haste partida e o disco caído no
 * fundo da caixa; o vidro do mostrador trincado, sem o ponteiro das horas e com o dos minutos pendurado no seis; a
 * pinha do meio quebrada (sobra o toco) e a da direita caída no chão; a racha na madeira do tronco e a teia no canto
 * do capitel. Não balança.
 *
 * O desenho é feito em 56 x 56 px (1 casa) e escala inteiro com o menor lado, centrado. Materiais: `madeira` (a
 * caixa) e `metal` (as pinhas, o aro, o pêndulo, as dobradiças e o espelho da fechadura). O esmalte, o vidro, o
 * fundo e a teia são fixos.
 */
import { hash, type Rgb } from '../../ruido'
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { anel, barra, cadeia, caixa, capsula, dentroDe, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'

/** O lado do desenho (px do protótipo): uma casa. Meio da pegada em 0, 0; y para baixo. */
const LADO_DO_DESENHO = 56
const GRAUS = Math.PI / 180

// ---------- as medidas (px do desenho) ----------

/** A cornija e o capitel: a meia largura e as alturas. */
const CORNIJA = { meia: 11, de: -24.2, ate: -21.6 } as const
const CAPITEL = { meia: 9.6, de: -21.6, ate: -4.6 } as const
/** O mostrador: o meio, o raio do esmalte e o do aro de latão. */
const MOSTRADOR = { y: -12.6, raio: 6.1, aro: 7.2 } as const
/** O tronco e a janela da porta (o vidro), com o topo em arco. */
const TRONCO = { meia: 7.6, de: -3.4, ate: 13 } as const
const JANELA = { meia: 4.7, de: -1.6, ate: 11.2 } as const
/** A cinta (moldura entre o tronco e o pedestal), o pedestal e os pés. */
const CINTA = { meia: 9.4, de: 13, ate: 15 } as const
const PEDESTAL = { meia: 9.8, de: 15, ate: 24.6 } as const
const PES = { x: 7.4, meia: 2.2, ate: 27.2 } as const
/** O pêndulo: a suspensão (o pivô), o comprimento da haste até o meio do disco e o raio do disco. */
const SUSPENSAO_Y = -2.2
const HASTE = 9.6
const DISCO = 2.9
/** O balanço: 6° de cada lado (o disco fica dentro da janela: 9,6 x sen 6° + 2,9 < 4,7) e o período de 2 s. */
const ABERTURA_EM_GRAUS = 6
const PERIODO_MS = 2000

/** O pêndulo para o animador `oscilar`: o pivô é a suspensão, no meio da largura (fração da pegada quadrada). */
export const ANIMACAO_DO_RELOGIO_DE_PE: AnimacaoDoMovel = {
  animador: 'oscilar',
  pivo: { x: 0.5, y: 0.5 + SUSPENSAO_Y / LADO_DO_DESENHO },
  periodoMs: PERIODO_MS,
  amplitudeGraus: ABERTURA_EM_GRAUS,
}

/** O esmalte do mostrador, a tinta dos riscos e dos ponteiros, o fundo da caixa e o vidro. */
const ESMALTE: MaterialDaPeca = { classe: 'liso', rgb: [0xe4, 0xdb, 0xc4] }
const TINTA: MaterialDaPeca = { classe: 'metal', rgb: [0x33, 0x2f, 0x2c] }
const FUNDO: MaterialDaPeca = { classe: 'liso', rgb: [0x2f, 0x27, 0x22] }
const VIDRO: MaterialDaPeca = { classe: 'liso', rgb: [0xc8, 0xd2, 0xd4] }
const TRINCA: MaterialDaPeca = { classe: 'liso', rgb: [0xf0, 0xec, 0xe2] }
const TEIA: MaterialDaPeca = { classe: 'liso', rgb: [0xd6, 0xd2, 0xca] }
/** O escuro em que o pixel escuro demais é levantado: o da nogueira velha (luminância 0,055, acima do piso de 0,043). */
const ESCURO_DA_CAIXA: Rgb = [0x4c, 0x40, 0x37]

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w, c.h) / LADO_DO_DESENHO

/** Uma tábua de pé (o veio de cima para baixo), com o chanfro e o contorno da caixa. */
function tabua(c: ContextoDoMovel, cena: Cena, forma: Forma, tom: number, semente: number, extra: { readonly bisel?: number; readonly projeta?: number } = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, c.m.madeira, { tabua: 0, eixo: QUARTO, bisel: (extra.bisel ?? 1) * k, tom, contorno: 0.3, projeta: extra.projeta === undefined ? undefined : { dist: extra.projeta * k, forca: 0.3 }, semente }))
}

/** Uma moldura deitada (o veio de lado): a cornija, a base do capitel, a cinta. */
function moldura(c: ContextoDoMovel, cena: Cena, meia: number, de: number, ate: number, tom: number, semente: number): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(caixa(-meia * k, de * k, meia * k, ate * k, 0.5 * k), c.m.madeira, { tabua: 0, eixo: 0, bisel: 0.8 * k, tom, contorno: 0.32, projeta: { dist: 0.8 * k, forca: 0.32 }, semente }))
  // O filete claro no alto da moldura (a aresta que pega a luz de cima).
  cena.partes.push(c.peca(caixa(-meia * k, de * k, meia * k, (de + 0.7) * k, 0.3 * k), c.m.madeira, { tabua: 0, eixo: 0, bisel: 0, tom: tom * 1.22, contorno: 0, alfa: 0.7, semente: semente + 1 }))
}

/** Uma pinha de latão no alto da cornija: o toco, o bojo e a ponta. */
function pinha(c: ContextoDoMovel, cena: Cena, x: number, base: number, tamanho: number, semente: number): void {
  const k = reguaDe(c)
  const P = c.peca
  cena.partes.push(P(caixa((x - 0.9 * tamanho) * k, (base - 1.2 * tamanho) * k, (x + 0.9 * tamanho) * k, base * k, 0.3 * k), c.m.metal, { tabua: 0, bisel: 0.4 * k, tom: 0.92, metal: 0.45, contorno: 0.3, semente }))
  cena.partes.push(P(elipse(x * k, (base - 2.4 * tamanho) * k, 1.45 * tamanho * k, 1.35 * tamanho * k), c.m.metal, { tabua: 0, bisel: 1.1 * tamanho * k, tom: 1.08, metal: 0.58, contorno: 0.3, semente: semente + 1 }))
  cena.partes.push(P(capsula(x * k, (base - 3.5 * tamanho) * k, x * k, (base - 4.6 * tamanho) * k, 0.45 * tamanho * k), c.m.metal, { tabua: 0, bisel: 0.3 * k, tom: 1.16, metal: 0.6, contorno: 0.26, semente: semente + 2 }))
}

/** As partes da caixa que as duas versões dividem: a sombra, os pés, o pedestal, a cinta, o tronco e o capitel. */
function caixaDoRelogio(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  const P = c.peca
  cena.corDoPiso = ESCURO_DA_CAIXA
  // A sombra no chão, do pé do pedestal, curta para baixo à direita.
  cena.sombras.push(contato(caixa(-PEDESTAL.meia * k, (PES.ate - 2) * k, PEDESTAL.meia * k, PES.ate * k, 1 * k), 0.34))
  // Os pés de bracket: dois de frente, com o recorte em curva por dentro.
  for (const lado of [-1, 1]) {
    const x = lado * PES.x * k
    const pe = menos(caixa(x - PES.meia * k, (PEDESTAL.ate - 0.4) * k, x + PES.meia * k, PES.ate * k, 0.5 * k), elipse(x - lado * 2.6 * k, PES.ate * k, 1.6 * k, 1.8 * k))
    tabua(c, cena, pe, 0.78, 42000 + lado)
  }
  // O pedestal com a almofada (o painel levantado) e o rodapé.
  tabua(c, cena, caixa(-PEDESTAL.meia * k, PEDESTAL.de * k, PEDESTAL.meia * k, PEDESTAL.ate * k, 0.6 * k), 0.9, 42010, { bisel: 1.1, projeta: 0.8 })
  cena.partes.push(P(caixa(-6.6 * k, (PEDESTAL.de + 2.2) * k, 6.6 * k, (PEDESTAL.ate - 2.6) * k, 0.8 * k), c.m.madeira, { tabua: 0, eixo: QUARTO, bisel: 1.3 * k, tom: 1.04, contorno: 0.22, projeta: { dist: 0.6 * k, forca: 0.26 }, semente: 42011 }))
  moldura(c, cena, PEDESTAL.meia + 0.6, PEDESTAL.ate - 1.4, PEDESTAL.ate, 0.84, 42012)
  moldura(c, cena, CINTA.meia, CINTA.de, CINTA.ate, 0.96, 42014)
  // O tronco: as duas ilhargas de pé e a porta com a janela de vidro em arco.
  tabua(c, cena, caixa(-TRONCO.meia * k, TRONCO.de * k, TRONCO.meia * k, TRONCO.ate * k, 0.4 * k), 0.84, 42020)
  // O capitel: a caixa em arco que segura o mostrador, as colunas torneadas e a base dele.
  const capitel = uniao(caixa(-CAPITEL.meia * k, (CAPITEL.de + 4) * k, CAPITEL.meia * k, CAPITEL.ate * k, 0.6 * k), elipse(0, (CAPITEL.de + 5.4) * k, CAPITEL.meia * k, 5.6 * k))
  tabua(c, cena, capitel, 0.92, 42030, { bisel: 1.2, projeta: 0.9 })
  moldura(c, cena, CAPITEL.meia + 0.7, CAPITEL.ate - 0.2, CAPITEL.ate + 1.4, 0.9, 42032)
  for (const lado of [-1, 1]) {
    const x = lado * (CAPITEL.meia - 1.2) * k
    cena.partes.push(P(capsula(x, (CAPITEL.de + 6) * k, x, (CAPITEL.ate - 1.2) * k, 0.95 * k), c.m.madeira, { tabua: 0, eixo: QUARTO, bisel: 0.9 * k, tom: 1.1, contorno: 0.3, semente: 42034 + lado }))
    for (const y of [CAPITEL.de + 5.6, CAPITEL.ate - 1.2]) cena.partes.push(P(elipse(x, y * k, 1.35 * k, 0.6 * k), c.m.metal, { tabua: 0, bisel: 0.4 * k, tom: 1.02, metal: 0.5, contorno: 0.26, semente: 42036 + lado + y }))
  }
}

/** A janela da porta: o fundo escuro da caixa, a moldura da porta e o brilho do vidro (embaixo do pêndulo). */
function janela(c: ContextoDoMovel, cena: Cena, comVidro: boolean): void {
  const k = reguaDe(c)
  const P = c.peca
  const arco = uniao(caixa(-JANELA.meia * k, (JANELA.de + 3) * k, JANELA.meia * k, JANELA.ate * k, 0.4 * k), elipse(0, (JANELA.de + 3) * k, JANELA.meia * k, 3 * k))
  const molduraDaPorta = menos(inchar(arco, 1.3 * k), arco)
  cena.partes.push(P(arco, FUNDO, { tabua: 0, bisel: 0, contorno: 0.2, recesso: { k: 1.6 * k, forca: 0.36 }, semente: 42040 }))
  cena.partes.push(P(molduraDaPorta, c.m.madeira, { tabua: 0, eixo: QUARTO, bisel: 0.7 * k, tom: 1.06, contorno: 0.3, projeta: { dist: 0.7 * k, forca: 0.32 }, semente: 42041 }))
  if (comVidro) {
    // O brilho do vidro: a faixa clara em diagonal, rala, só no alto à esquerda (luz de cima e da esquerda).
    const brilho = poligono([[-JANELA.meia * k, (JANELA.de + 3.4) * k], [(-JANELA.meia + 2.6) * k, (JANELA.de + 1) * k], [(-JANELA.meia + 4.2) * k, (JANELA.de + 2.2) * k], [-JANELA.meia * k, (JANELA.de + 7.4) * k]])
    cena.partes.push(P(brilho, VIDRO, { bisel: 0, contorno: 0, alfa: 0.16, suave: 0.6 * k, semente: 42042 }))
  }
  // As dobradiças à esquerda e o espelho da fechadura à direita, de metal.
  for (const y of [JANELA.de + 2, JANELA.ate - 1.6]) cena.partes.push(P(caixa((-JANELA.meia - 1.7) * k, (y - 0.9) * k, (-JANELA.meia - 0.5) * k, (y + 0.9) * k, 0.2 * k), c.m.metal, { tabua: 0, bisel: 0.3 * k, tom: 1, metal: 0.5, contorno: 0.26, semente: 42043 + y }))
  cena.partes.push(P(elipse((JANELA.meia + 1.1) * k, ((JANELA.de + JANELA.ate) / 2 + 1) * k, 0.75 * k, 1.1 * k), c.m.metal, { tabua: 0, bisel: 0.4 * k, tom: 1.08, metal: 0.55, contorno: 0.28, semente: 42049 }))
}

/** A forma aumentada de `folga` px em volta. */
function inchar(f: Forma, folga: number): Forma {
  return { b: [f.b[0] - folga, f.b[1] - folga, f.b[2] + folga, f.b[3] + folga], d: (x, y) => f.d(x, y) - folga }
}

/** O mostrador: o aro de latão, o esmalte, os riscos das horas e o miolo; os ponteiros à parte (o quebrado muda). */
function mostrador(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  const P = c.peca
  const y = MOSTRADOR.y * k
  cena.partes.push(P(elipse(0, y, MOSTRADOR.aro * k, MOSTRADOR.aro * k), c.m.metal, { tabua: 0, bisel: 1 * k, tom: 1.02, metal: 0.55, contorno: 0.3, projeta: { dist: 0.6 * k, forca: 0.3 }, semente: 42050 }))
  cena.partes.push(P(elipse(0, y, MOSTRADOR.raio * k, MOSTRADOR.raio * k), ESMALTE, { tabua: 0, bisel: 0.5 * k, contorno: 0.2, recesso: { k: 0.7 * k, forca: 0.22 }, semente: 42051 }))
  // Os riscos: doze, os das 12, 3, 6 e 9 mais grossos; o anel fino dos minutos por dentro deles.
  cena.partes.push(P(anel(0, y, 4.75 * k, 4.75 * k, 4.45 * k, 4.45 * k), TINTA, { bisel: 0, contorno: 0, alfa: 0.55, semente: 42052 }))
  for (let h = 0; h < 12; h += 1) {
    const a = h * 30 * GRAUS - Math.PI / 2
    const grosso = h % 3 === 0
    const [r0, r1] = [(grosso ? 3.9 : 4.45) * k, 5.45 * k]
    cena.partes.push(P(capsula(Math.cos(a) * r0, y + Math.sin(a) * r0, Math.cos(a) * r1, y + Math.sin(a) * r1, (grosso ? 0.42 : 0.26) * k), TINTA, { bisel: 0, contorno: 0, alfa: 0.9, semente: 42053 + h }))
  }
}

/** Um ponteiro de relógio no ângulo da tela `a` (rad; -90° é o 12), com a ponta de lança. */
function ponteiro(c: ContextoDoMovel, cena: Cena, a: number, comprimento: number, grossura: number, semente: number): void {
  const k = reguaDe(c)
  const y = MOSTRADOR.y * k
  const [ux, uy] = [Math.cos(a), Math.sin(a)]
  const haste = capsula(-ux * 1 * k, y - uy * 1 * k, ux * comprimento * 0.8 * k, y + uy * comprimento * 0.8 * k, grossura * k)
  const lanca = poligono([
    [ux * comprimento * k, y + uy * comprimento * k],
    [ux * comprimento * 0.68 * k - uy * grossura * 2.2 * k, y + uy * comprimento * 0.68 * k + ux * grossura * 2.2 * k],
    [ux * comprimento * 0.6 * k, y + uy * comprimento * 0.6 * k],
    [ux * comprimento * 0.68 * k + uy * grossura * 2.2 * k, y + uy * comprimento * 0.68 * k - ux * grossura * 2.2 * k],
  ])
  cena.partes.push(c.peca(uniao(haste, lanca), TINTA, { tabua: 0, bisel: 0, contorno: 0.1, projeta: { dist: 0.45 * k, forca: 0.26 }, semente }))
}

/** O miolo dos ponteiros, de latão. */
function miolo(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(elipse(0, MOSTRADOR.y * k, 0.8 * k, 0.8 * k), c.m.metal, { tabua: 0, bisel: 0.5 * k, tom: 1.2, metal: 0.6, contorno: 0.3, semente: 42070 }))
}

/** A cornija e as três pinhas (a do meio mais alta). */
function cornija(c: ContextoDoMovel, cena: Cena, quebrada: boolean): void {
  moldura(c, cena, CORNIJA.meia, CORNIJA.de, CORNIJA.ate, 0.94, 42080)
  const k = reguaDe(c)
  // O soclo do meio da cornija, onde a pinha grande assenta.
  cena.partes.push(c.peca(caixa(-2.4 * k, (CORNIJA.de - 1.2) * k, 2.4 * k, CORNIJA.de * k, 0.3 * k), c.m.madeira, { tabua: 0, eixo: 0, bisel: 0.5 * k, tom: 1, contorno: 0.3, semente: 42082 }))
  pinha(c, cena, -9.2, CORNIJA.de, 0.8, 42084)
  if (quebrada) {
    // A pinha do meio partida: sobra o toco torto, com a quebra clara.
    cena.partes.push(c.peca(poligono([[-1 * k, (CORNIJA.de - 1.2) * k], [1 * k, (CORNIJA.de - 1.2) * k], [0.8 * k, (CORNIJA.de - 2.6) * k], [-0.2 * k, (CORNIJA.de - 2.1) * k], [-0.9 * k, (CORNIJA.de - 2.5) * k]]), c.m.metal, { tabua: 0, bisel: 0.3 * k, tom: 1.05, metal: 0.5, contorno: 0.3, semente: 42090 }))
  } else {
    pinha(c, cena, 0, CORNIJA.de - 1.2, 1, 42087)
    pinha(c, cena, 9.2, CORNIJA.de, 0.8, 42094)
  }
}

// ---------- a versão CLÁSSICO ----------

/** A caixa inteira sem o pêndulo (o fundo da janela e o brilho do vidro incluídos): a parte parada. */
export const montarRelogioDePe: MontarMovel = (c, cena) => {
  caixaDoRelogio(c, cena)
  janela(c, cena, true)
  mostrador(c, cena)
  ponteiro(c, cena, -150 * GRAUS, 3.4, 0.42, 42060)
  ponteiro(c, cena, -30 * GRAUS, 4.9, 0.3, 42061)
  miolo(c, cena)
  cornija(c, cena, false)
}

/** O pêndulo, a prumo: a haste de latão, o disco e o brilho dele. A peça do `oscilar`. */
export const montarRelogioDePeQueMexe: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  const P = c.peca
  cena.corDoPiso = ESCURO_DA_CAIXA
  const yDisco = (SUSPENSAO_Y + HASTE) * k
  cena.partes.push(P(capsula(0, SUSPENSAO_Y * k, 0, yDisco, 0.42 * k), c.m.metal, { tabua: 0, eixo: QUARTO, bisel: 0.3 * k, tom: 0.96, metal: 0.5, contorno: 0.22, semente: 42100 }))
  cena.partes.push(P(elipse(0, yDisco, DISCO * k, DISCO * k), c.m.metal, { tabua: 0, bisel: 1.2 * k, tom: 1.08, metal: 0.62, contorno: 0.3, semente: 42101 }))
  cena.partes.push(P(anel(0, yDisco, DISCO * 0.62 * k, DISCO * 0.62 * k, DISCO * 0.4 * k, DISCO * 0.4 * k), c.m.metal, { tabua: 0, bisel: 0.2 * k, tom: 0.86, metal: 0.5, contorno: 0, alfa: 0.6, semente: 42102 }))
}

/** A versão CLÁSSICO (a 1ª, a de `MONTADORES`): a caixa e o pêndulo a prumo numa imagem só. */
export const montarRelogioDePeClassico: MontarMovel = (c, cena) => {
  montarRelogioDePe(c, cena)
  montarRelogioDePeQueMexe(c, cena)
}

// ---------- a versão QUEBRADO ----------

/** As trincas do vidro do mostrador: raios tortos que saem do ponto da pancada. */
function trincas(c: ContextoDoMovel, cena: Cena, x: number, y: number, raio: number, semente: number): void {
  const k = reguaDe(c)
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * 2 * Math.PI + hash(i, semente, 1) * 0.8
    const meio = raio * (0.45 + 0.2 * hash(i, semente, 2))
    const dobra = a + (hash(i, semente, 3) - 0.5) * 0.7
    const pontos: Ponto[] = [[x * k, y * k], [(x + Math.cos(a) * meio) * k, (y + Math.sin(a) * meio) * k], [(x + Math.cos(a) * meio + Math.cos(dobra) * raio * 0.5) * k, (y + Math.sin(a) * meio + Math.sin(dobra) * raio * 0.5) * k]]
    cena.partes.push(c.peca(cadeia(pontos, 0.17 * k), TRINCA, { bisel: 0, contorno: 0, alfa: 0.75, semente: semente + i }))
  }
}

/** QUEBRADO: a porta aberta, o pêndulo caído, o vidro trincado, o ponteiro pendurado, a pinha no chão e a teia. */
export const montarRelogioDePeQuebrado: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  const P = c.peca
  caixaDoRelogio(c, cena)
  janela(c, cena, false)
  // A racha no tronco, de baixo para cima, à direita da janela.
  const racha: Ponto[] = [[6.4 * k, 12.6 * k], [5.9 * k, 8 * k], [6.5 * k, 4.4 * k], [6 * k, 1 * k]]
  cena.partes.push(P(cadeia(racha, 0.24 * k), FUNDO, { bisel: 0, contorno: 0, alfa: 0.7, semente: 42200 }))
  // O pêndulo caído: a haste partida torta no fundo e o disco deitado no pé da caixa.
  cena.partes.push(P(barra(-2.6 * k, 10.4 * k, 1.8 * k, 3 * k, 0.8 * k), c.m.metal, { tabua: 0, bisel: 0.3 * k, tom: 0.86, metal: 0.45, contorno: 0.26, semente: 42201 }))
  cena.partes.push(P(elipse(1.4 * k, 9.9 * k, DISCO * k, DISCO * 0.62 * k), c.m.metal, { tabua: 0, bisel: 0.9 * k, tom: 0.98, metal: 0.55, contorno: 0.3, semente: 42202 }))
  // O pedaço da haste que ficou na suspensão, curto e entortado.
  cena.partes.push(P(barra(0, SUSPENSAO_Y * k, 0.9 * k, (SUSPENSAO_Y + 3.4) * k, 0.8 * k), c.m.metal, { tabua: 0, bisel: 0.3 * k, tom: 0.94, metal: 0.5, contorno: 0.24, semente: 42203 }))
  // A porta aberta, de lado, presa nas dobradiças da esquerda: a moldura vazia (sem vidro) vista de quina.
  const porta = poligono([[(-JANELA.meia - 1.6) * k, (JANELA.de - 0.6) * k], [(-JANELA.meia - 5.6) * k, (JANELA.de + 1.4) * k], [(-JANELA.meia - 5.6) * k, (JANELA.ate + 1.8) * k], [(-JANELA.meia - 1.6) * k, (JANELA.ate + 0.4) * k]])
  const vao = poligono([[(-JANELA.meia - 2.5) * k, (JANELA.de + 1.3) * k], [(-JANELA.meia - 4.7) * k, (JANELA.de + 2.4) * k], [(-JANELA.meia - 4.7) * k, (JANELA.ate + 0.6) * k], [(-JANELA.meia - 2.5) * k, (JANELA.ate - 0.5) * k]])
  cena.partes.push(P(menos(porta, vao), c.m.madeira, { tabua: 0, eixo: QUARTO, bisel: 0.5 * k, tom: 1.02, contorno: 0.32, projeta: { dist: 0.8 * k, forca: 0.32 }, semente: 42204 }))
  // O mostrador trincado: o ponteiro das horas sumiu, o dos minutos pende no seis.
  mostrador(c, cena)
  ponteiro(c, cena, 96 * GRAUS, 4.6, 0.3, 42205)
  miolo(c, cena)
  trincas(c, cena, 2.2, MOSTRADOR.y - 2, 5, 42210)
  cornija(c, cena, true)
  // A pinha da direita caída no chão, ao pé do relógio, e o canto do capitel com teia.
  cena.partes.push(P(elipse(13.4 * k, 25.6 * k, 1.3 * k, 1.2 * k), c.m.metal, { tabua: 0, bisel: 1 * k, tom: 1.04, metal: 0.55, contorno: 0.3, semente: 42220 }))
  cena.partes.push(P(capsula(14.6 * k, 25.9 * k, 15.9 * k, 26.3 * k, 0.4 * k), c.m.metal, { tabua: 0, bisel: 0.3 * k, tom: 0.95, metal: 0.5, contorno: 0.26, semente: 42221 }))
  cena.sombras.push(contato(elipse(14 * k, 26.4 * k, 2.4 * k, 0.9 * k), 0.3))
  // A teia no canto de cima à direita do capitel: os fios que saem do canto e os arcos só dentro do leque deles.
  const canto: Ponto = [(CAPITEL.meia - 2.4) * k, (CAPITEL.de + 5.8) * k]
  const leque = poligono([canto, [canto[0], canto[1] + 4 * k], [canto[0] - 4.2 * k, canto[1] + 0.3 * k]])
  for (let i = 0; i < 4; i += 1) {
    const a = (92 + i * 29) * GRAUS
    cena.partes.push(P(cadeia([canto, [canto[0] + Math.cos(a) * 3.8 * k, canto[1] + Math.sin(a) * 3.8 * k]], 0.1 * k), TEIA, { bisel: 0, contorno: 0, alfa: 0.5, semente: 42230 + i }))
  }
  for (const r of [1.5, 2.7]) cena.partes.push(P(dentroDe(anel(canto[0], canto[1], r * k, r * k, (r - 0.2) * k, (r - 0.2) * k), leque), TEIA, { bisel: 0, contorno: 0, alfa: 0.42, semente: 42236 + r }))
}
