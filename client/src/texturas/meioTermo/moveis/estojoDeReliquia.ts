/**
 * ESTOJO DE PERGAMINHO OU RELÍQUIA visto de cima (22/12/2026, item 16, família Tesouro): o tubo de couro escuro, deitado, em
 * que se guarda o mapa, a carta selada ou o osso do santo. É item de missão: vai em cima do pedestal, da mesa ou no meio
 * das moedas, e tem de chamar o olho em qualquer um deles.
 *
 * O que o separa de um barril ou de um rolo de papel é a ordem das faixas ao longo dele: TAMPA de metal, couro, cinta
 * gravada, couro com o LACRE vermelho no meio, cinta, couro, tampa. Um clarão fino corre pelo dorso de ponta a ponta, quebrado
 * onde o metal é mais alto que o couro: é ele que conta o redondo. A CORREIA costurada, de tampa a tampa, diz que é coisa de
 * levar no ombro: sem ela, o tubo ainda lia como um barril deitado.
 *
 * A 25% de zoom lê um traço escuro com duas pontas de ouro e um pingo vermelho no meio.
 *
 * Material: `ferragens` (as tampas e as cintas) e, na versão do nicho, `pedra`. O couro, a cera e o papel são fixos. As outras
 * versões estão em `versoes/estojoDeReliquiaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { cadeia, caixa, elipse, uniao, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import { claridade, inclinacaoDoRolo, lacre, liso, noTamanho, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { coisaEm, type Coisa, type Posto } from './apoioDasMiudezasDeMesa'
import { claroDoMetal, conter, ferragem } from './apoioDoTesouro'

/** A medida de partida (px do protótipo): 0,8 x 0,5 casa. */
export const PEGADA_DO_ESTOJO: Ponto = [44.8, 28]

/** O escuro levantado: o pardo do couro na sombra. */
export const ESCURO_DO_ESTOJO: Rgb = [0x3f, 0x37, 0x36]
const COURO: MaterialDaPeca = liso([0x62, 0x55, 0x52])
export const DENTRO_DO_TUBO: MaterialDaPeca = liso([0x44, 0x3a, 0x38])
const PAPEL_DA_TIRA: MaterialDaPeca = liso([0xe2, 0xd6, 0xb8])

/** O raio do tubo de couro, o das cintas e o das tampas (px): o metal é mais alto que o couro. */
export const RAIO_DO_TUBO = 7
const RAIO_DA_CINTA = 7.7
export const RAIO_DA_TAMPA = 8.4
/** O comprimento de uma tampa, da boca ao fundo (px). */
export const TAMPA = 7
const CORREIA: MaterialDaPeca = liso([0x92, 0x70, 0x4c])

// ---------- o redondo ----------

/** A meia largura do clarão do dorso, em raios. */
const MEIO_CLARAO = 0.13

/**
 * A luz de um cilindro deitado no eixo x: o lado de cima claro, o de baixo escuro e, entre os dois, o clarão corrido. `cai` diz
 * quanto a ponta arredonda ali (px por px, para fora do lado direito).
 */
function noRedondo(luz: Ponto, r: number, forca: number, clarao: number, cai?: (px: number) => number, claro?: Rgb): Risco {
  const onde = luz[1] * 0.56
  return (px, py, s) => {
    const q = Math.max(-0.97, Math.min(0.97, py / r))
    s[3] += claridade(luz, cai === undefined ? 0 : cai(px), inclinacaoDoRolo(q)) * forca
    const d = (q - onde) / MEIO_CLARAO
    if (d > -3 && d < 3) s[3] += clarao * Math.exp(-d * d)
    if (claro !== undefined && s[3] > 0) {
      // O metal clareia para o pálido, e não para o amarelo.
      tingir(s, claro, Math.min(0.8, s[3] * 1.5))
      s[3] *= 0.4
    }
    conter(s)
  }
}

/** O metal do estojo: a cor do escolhido, sem o brilho pronto do motor. O clarão do dorso é desenhado, e os dois juntos estouravam. */
export const metalLiso = (c: ContextoDoMovel): MaterialDaPeca => ferragem(c.m.ferragens)

/** Um sulco de través no tubo (px): o risco escuro e o lábio claro ao lado. */
const sulcoEm = (x: number, forca = 0.3): Risco => (px, _py, s, escala) => {
  s[3] -= forca * traco(px - x, 0.42, escala)
  s[3] += forca * 0.5 * traco(px - x - 0.95, 0.4, escala)
}

/** O couro: o grão, o vinco de anos e a costura que corre embaixo. */
const couro = (luz: Ponto, sem: number): Risco => {
  const redondo = noRedondo(luz, RAIO_DO_TUBO, 0.86, 0.3)
  return (px, py, s, escala) => {
    redondo(px, py, s, escala)
    s[3] += 0.16 * ruido(px * 0.5 + sem, py * 0.8) + 0.12 * ruido(px * 0.14, py * 0.4 + sem)
    const naCostura = traco(py - RAIO_DO_TUBO * 0.56, 0.36, escala)
    if (naCostura > 0) s[3] += naCostura * (Math.floor(px / 1.5) % 2 === 0 ? 0.3 : -0.2)
  }
}

/** A cinta gravada: a fiada de losangos cavados, que se apertam para os lados como em volta de um tubo. */
const gravada = (luz: Ponto, x: number, claro: Rgb): Risco => {
  const redondo = noRedondo(luz, RAIO_DA_CINTA, 1.05, 0.42, undefined, claro)
  return (px, py, s, escala) => {
    redondo(px, py, s, escala)
    const emVolta = (Math.asin(Math.max(-0.99, Math.min(0.99, py / RAIO_DA_CINTA))) * RAIO_DA_CINTA) / 3.7
    const d = Math.abs(px - x) / 1.25 + Math.abs(emVolta - Math.round(emVolta)) * 3.1 - 1
    s[3] -= 0.36 * Math.max(0, Math.min(1, -d * escala * 0.8 + 0.3))
  }
}

export interface Tubo {
  /** De onde até onde vai o couro (px). */
  readonly x0: number
  readonly x1: number
  readonly sem: number
}

/** O corpo de couro, entre `x0` e `x1`. */
export function porCouro(coisa: Coisa, { x0, x1, sem }: Tubo): void {
  coisa.por(caixa(x0, -RAIO_DO_TUBO, x1, RAIO_DO_TUBO, 0.5), COURO, { tabua: 0, bisel: 0.5, contorno: 0.2, semente: sem, textura: coisa.pintada(couro(coisa.luz, sem)) })
}

/** Uma cinta de metal gravada, em volta do tubo. */
export function porCinta(coisa: Coisa, metal: MaterialDaPeca, x: number, sem: number): void {
  coisa.por(caixa(x - 2.1, -RAIO_DA_CINTA, x + 2.1, RAIO_DA_CINTA, 0.7), metal, { tabua: 0, bisel: 0.6, contorno: 0.24, semente: sem, projeta: { dist: 0.9, forca: 0.36, suave: 0.5 }, textura: coisa.pintada(gravada(coisa.luz, x, claroDoMetal(metal))) })
}

/** A tampa de metal numa ponta: o anel da boca, o corpo, dois sulcos e o fundo arredondado. `lado` = -1 à esquerda, 1 à direita. */
export function porTampa(coisa: Coisa, metal: MaterialDaPeca, boca: number, lado: 1 | -1, sem: number): void {
  const fundo = boca + lado * TAMPA
  const [a, b] = lado > 0 ? [boca, fundo] : [fundo, boca]
  const comeca = fundo - lado * 2.6
  const cai = (px: number): number => { const t = ((px - comeca) * lado) / 2.6; return t <= 0 ? 0 : -lado * 1.5 * t * t }
  const redondo = noRedondo(coisa.luz, RAIO_DA_TAMPA, 1.05, 0.46, cai, claroDoMetal(metal))
  const [s1, s2] = [sulcoEm(boca + lado * 2), sulcoEm(boca + lado * 4.1, 0.22)]
  coisa.por(uniao(caixa(a, -RAIO_DA_TAMPA, b, RAIO_DA_TAMPA, 2.4), elipse(fundo - lado * 0.6, 0, 1.9, RAIO_DA_TAMPA * 0.62)), metal, {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.24,
    semente: sem,
    projeta: { dist: 1.2, forca: 0.4, suave: 0.6 },
    textura: coisa.pintada((px, py, s, escala) => {
      redondo(px, py, s, escala)
      s1(px, py, s, escala)
      s2(px, py, s, escala)
    }),
  })
  // O anel da boca, um degrau acima do resto.
  const [c0, c1] = lado > 0 ? [boca - 0.5, boca + 1.3] : [boca - 1.3, boca + 0.5]
  coisa.por(caixa(c0, -RAIO_DA_TAMPA - 0.6, c1, RAIO_DA_TAMPA + 0.6, 0.7), metal, { tabua: 0, bisel: 0.6, contorno: 0.2, tom: 1.06, semente: sem + 1, projeta: { dist: 0.8, forca: 0.36, suave: 0.5 }, textura: coisa.pintada(noRedondo(coisa.luz, RAIO_DA_TAMPA + 0.6, 1, 0.5, undefined, claroDoMetal(metal))) })
}

/** A correia de levar nas costas, largada no chão ao lado dele, de uma tampa à outra: é ela que tira o tubo do barril. */
function porCorreia(coisa: Coisa, x0: number, x1: number, cai: number): void {
  const meio = (x0 + x1) / 2
  const pontos = Array.from({ length: 13 }, (_, i): Ponto => {
    const t = i / 12
    const alto = Math.sin(Math.PI * t) ** 0.62
    return [x0 + (x1 - x0) * t + 1.6 * Math.sin(Math.PI * 2 * t), RAIO_DO_TUBO * 0.5 + (cai - RAIO_DO_TUBO * 0.5) * alto + 0.5 * Math.sin(t * 9)]
  })
  const forma = cadeia(pontos, 1.05)
  coisa.sombra(forma, 1.6)
  coisa.por(forma, CORREIA, { tabua: 0, bisel: 0.5, contorno: 0.24, semente: 27, textura: coisa.pintada((px, py, s) => {
    // Os pontos da costura, que correm pelo meio dela.
    s[3] += (forma.d(px, py) < -0.66 && Math.floor((px - meio) / 1.3) % 2 === 0 ? 0.34 : 0) + 0.14 * ruido(px * 0.4, py * 0.4)
  }) })
}

/** A sombra curta e colada do estojo. */
export function sombraDoTubo(coisa: Coisa, x0: number, x1: number): void {
  coisa.sombra(caixa(x0, -RAIO_DO_TUBO, x1, RAIO_DO_TUBO, 2), 8.4)
}

// ---------- fechado e lacrado ----------

/** Quanto ele fica fora do esquadro da mesa. */
const TORTO = -0.09

/** O estojo fechado, no posto dele: as duas tampas, as duas cintas e o lacre na tira de papel. */
export function porEstojoFechado(c: ContextoDoMovel, cena: Cena, posto: Posto): void {
  const coisa = coisaEm(c, cena, posto)
  const metal = metalLiso(c)
  porCorreia(coisa, -15.5, 15.5, 12.6)
  sombraDoTubo(coisa, -20, 20)
  porCouro(coisa, { x0: -15, x1: 15, sem: 3 })
  porCinta(coisa, metal, -8.2, 5)
  porCinta(coisa, metal, 8.2, 6)
  porTampa(coisa, metal, -14, -1, 7)
  porTampa(coisa, metal, 14, 1, 9)
  // A tira de papel que fecha o estojo, e a cera por cima dela.
  coisa.por(caixa(-1.5, -RAIO_DO_TUBO - 0.2, 1.7, RAIO_DO_TUBO + 0.2, 0.3), PAPEL_DA_TIRA, { tabua: 0, bisel: 0.3, contorno: 0.2, semente: 13, projeta: { dist: 0.6, forca: 0.3, suave: 0.4 }, textura: coisa.pintada(noRedondo(coisa.luz, RAIO_DO_TUBO, 0.8, 0)) })
  lacre(coisa.por, 0.1, 0.4, 4.1, 17)
}

export const montarEstojoDeReliquia: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_ESTOJO
  noTamanho(c, cena, PEGADA_DO_ESTOJO, (alvo) => porEstojoFechado(c, alvo, { x: 0, y: -2.4, ang: TORTO }))
}
