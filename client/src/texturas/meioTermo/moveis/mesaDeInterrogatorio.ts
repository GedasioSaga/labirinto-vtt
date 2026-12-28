/**
 * MESA DE INTERROGATÓRIO vista de cima (lote M1 da Cidade viva, 28/12/2026): o tampo de aço escovado, os quatro pés chumbados
 * no chão e, no meio, a BARRA DE ALGEMA, o varão de aço soldado em dois calços. De partida, o gravador ligado virado para quem
 * pergunta, o microfone, a pasta e um copo de água.
 *
 * Como lê de longe: uma chapa clara e lisa com um varão no meio. A `mesaDeFerro` da masmorra é escura e tem rebite. Esticada, o
 * tampo cresce e as coisas guardam o tamanho. Material: `metal`. As outras versões moram em `versoes/mesaDeInterrogatorioVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import {
  ALTURA_DA_MESA, CINZA_CLARO, CROMADO, GRAFITE, naMedida, PASTA_PARDA, porCaneta, porPasta, RENTE, SOB_A_COISA, SOB_A_FOLHA, sobreOsPes, VERDE_ACESO,
} from './apoioDaDelegacia'
import { ESCURO_NEUTRO, PRETO_FOSCO } from './apoioDaPericia'
import { porNoLugar, type Lugar } from './apoioDosCaixotes'
import { liso } from './apoioDosLivrosEPapeis'
import { texEscovado } from './apoioDoNecroterio'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, menos, type Ponto } from './formas'
import type { Cena } from './motor'

const PEGADA: Ponto = [1.6 * G, 0.8 * G]
const VERMELHO_ACESO: Rgb = [0xc0, 0x66, 0x5a]
/** A barra de algema: a altura dela na mesa e meio comprimento (px). */
export const BARRA_DE_ALGEMA = { y: -5.4, meia: 12.5 } as const

/** O varão, com os dois calços aparafusados e a sombra que ele deixa no tampo. */
function porBarra(c: ContextoDoMovel, cena: Cena): void {
  const { y, meia } = BARRA_DE_ALGEMA
  for (const lado of [-1, 1]) {
    const x = lado * meia
    cena.partes.push(c.peca(caixa(x - 3, y - 3, x + 3, y + 3, 0.7), c.m.metal, { tabua: 0, bisel: 0.7, contorno: 0.34, tom: 0.9, semente: 10 + lado, projeta: SOB_A_FOLHA }))
    for (const dy of [-1.9, 1.9]) cena.partes.push(c.peca(elipse(x + lado * 1.7, y + dy, 0.6, 0.6), liso(GRAFITE), { tabua: 0, bisel: 0.3, contorno: 0.2, semente: 12 }))
  }
  cena.partes.push(c.peca(capsula(-meia, y, meia, y, 1.35), CROMADO, { tabua: 0, bisel: 1.2, contorno: 0.36, metal: 0.6, semente: 14, projeta: { dist: 2, forca: 0.42, suave: 1 } }))
}

export const comMesaDeAco = (desenhar: (c: ContextoDoMovel, cena: Cena, a: number, b: number) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA, (daqui, a, b) => {
    const tampo = caixa(-a, -b, a, b, 2)
    const pes = [-1, 1].flatMap((lx) => [-1, 1].map((ly) => caixa(lx * (a - 5) - 1.7, ly * (b - 4.4) - 1.7, lx * (a - 5) + 1.7, ly * (b - 4.4) + 1.7, 0.3)))
    sobreOsPes(daqui, tampo, ALTURA_DA_MESA, pes)
    daqui.partes.push(
      c.peca(tampo, c.m.metal, { tabua: 0, bisel: 1.6, contorno: 0.32, metal: 0.3, textura: texEscovado, semente: 1 }),
      c.peca(menos(caixa(-a + 2.4, -b + 2.4, a - 2.4, b - 2.4, 1.2), caixa(-a + 2.9, -b + 2.9, a - 2.9, b - 2.9, 1)), liso(GRAFITE), { ...RENTE, alfa: 0.26, semente: 2 }),
    )
    porBarra(c, daqui)
    desenhar(c, daqui, a, b)
  })
}

/** O gravador: o alto-falante furado, o visor aceso, as teclas e a luz vermelha de quem grava. */
export function porGravador(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  por(caixa(-8, -4.8, 8, 4.8, 0.9), liso(GRAFITE), { tabua: 0, bisel: 1, contorno: 0.3, semente: 20, projeta: SOB_A_COISA })
  por(caixa(-7, -3.8, -0.4, 3.8, 0.4), liso([0x4c, 0x50, 0x54]), { ...RENTE, contorno: 0.16, semente: 21 })
  for (let i = 0; i < 4; i += 1) por(capsula(-6.2, -2.7 + i * 1.8, -1.2, -2.7 + i * 1.8, 0.34), liso(PRETO_FOSCO), { ...RENTE, semente: 22 })
  por(caixa(0.8, -3.6, 6.8, -0.5, 0.3), liso([0xa2, 0xb4, 0xa2]), { ...RENTE, contorno: 0.2, semente: 23 })
  por(capsula(1.8, -2, 4.8, -2, 0.3), liso([0x56, 0x64, 0x5a]), { ...RENTE, semente: 24 })
  for (let i = 0; i < 4; i += 1) por(caixa(0.8 + i * 1.6, 1, 2 + i * 1.6, 3.4, 0.25), liso(i === 0 ? VERMELHO_ACESO : CINZA_CLARO), { tabua: 0, bisel: 0.25, contorno: 0.16, semente: 25 + i })
  por(elipse(5.9, -4.2, 0.55, 0.55), liso(VERDE_ACESO), { ...RENTE, contorno: 0.14, semente: 29 })
}

/** O microfone de mesa: a base, a haste e a cabeça de espuma, com o fio até o gravador. */
export function porMicrofone(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, fio: readonly Ponto[]): void {
  const por = porNoLugar(c, cena, { x: 0, y: 0, ang: 0 })
  por(cadeia(fio, 0.36), liso(PRETO_FOSCO), { ...RENTE, contorno: 0.1, semente: 30, projeta: SOB_A_FOLHA })
  por(elipse(x, y, 3, 2.8), liso(GRAFITE), { tabua: 0, bisel: 0.9, contorno: 0.28, semente: 31, projeta: SOB_A_COISA })
  por(capsula(x, y, x + 1.6, y - 5, 0.5), CROMADO, { tabua: 0, bisel: 0.4, contorno: 0.24, semente: 32, projeta: SOB_A_COISA })
  por(capsula(x + 1.7, y - 5.4, x + 2.4, y - 7.6, 1.5), liso(PRETO_FOSCO), { tabua: 0, bisel: 1.2, contorno: 0.22, ruga: 0.5, luz: 0.05, semente: 33, projeta: SOB_A_COISA })
}

/** O copo de água, de plástico claro. */
export function porCopo(c: ContextoDoMovel, cena: Cena, x: number, y: number): void {
  const por = porNoLugar(c, cena, { x, y, ang: 0 })
  por(elipse(0, 0, 2.6, 2.6), liso([0xd4, 0xdc, 0xdc]), { tabua: 0, bisel: 0.7, contorno: 0.26, semente: 36, projeta: SOB_A_COISA })
  por(elipse(0, 0, 1.9, 1.9), liso([0x9e, 0xb6, 0xbe]), { ...RENTE, contorno: 0.16, semente: 37 })
  por(elipse(-0.6, -0.7, 0.55, 0.4), liso([0xe6, 0xee, 0xee]), { ...RENTE, alfa: 0.8, semente: 38 })
}

export const montarMesaDeInterrogatorio = comMesaDeAco((c, cena, a, b) => {
  porMicrofone(c, cena, [-4.4, 6.6], [[-15, 9.6], [-11.4, 11.4], [-7.4, 9.4], [-4.8, 7]])
  porGravador(c, cena, { x: -a + 21, y: b - 11.6, ang: 0.08 })
  porPasta(c, cena, { x: a - 19, y: b - 11, ang: -0.1, a: 8.4, b: 6.2, cor: PASTA_PARDA, sem: 40 })
  porCaneta(c, cena, { x: a - 17, y: b - 9.4, ang: -0.6 }, PRETO_FOSCO)
  porCopo(c, cena, a - 21, -b + 8.6)
})
