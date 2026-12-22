/**
 * LONA SOBRE CAIXAS (22/12/2026, item 16 do goal, família "Pólvora, caixa e mochila", 2 x 1,6 casas): o pano cru jogado
 * por cima de carga e de sucata. É a tampa do que o mestre não quer mostrar ainda: a carga do porão, o contrabando do
 * cais, o corpo no beco, quem se escondeu.
 *
 * A 25% de zoom ela é uma estrela torta e clara, partida em planos de claro e escuro. Os PLANOS é que contam que há coisa
 * dura por baixo: sem eles a mesma estrela lia como poça de leite ou folha de papel. Eles saem do pano estendido de
 * verdade por cima dos tampos (`apoioDaLona.ts`), e não de vinco desenhado. O canto de caixote e a tábua que escapam pela
 * beira confirmam o que ela esconde, e dão a medida dela.
 *
 * Aqui fica a ESTRELA TORTA (o desenho de partida) e o que as outras três reusam (`versoes/lonaSobreCaixasVersoes.ts`).
 * Material: `pano`. A madeira que escapa é fixa: numa das versões não há madeira nenhuma.
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa, elipse, menos, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca } from './motor'
import { caixoteDeTravessas, levada, porNoLugar, sombraNoChao, type Lugar } from './apoioDosCaixotes'
import { liso, noLugar } from './apoioDosLivrosEPapeis'
import { FERRO } from './apoioDasMiudezasDeMesa'
import { caraDaLona, contornoDaLona, corDaLona, malhaDaLona, naLona, quina, type Aperto, type Gasto, type Malha, type Ponta, type Tampo, type Vinco } from './apoioDaLona'
import { tabuaCorrida } from './caixaComprida'

/** A madeira de caixote que aparece por baixo. */
const MADEIRA_DE_BAIXO: MaterialDaPeca = { classe: 'madeira', rgb: [0xb0, 0x83, 0x5b] }
const NO_MEIO: Lugar = { x: 0, y: 0, ang: 0 }

export interface LonaJogada {
  readonly pontas: readonly Ponta[]
  readonly tampos: readonly Tampo[]
  readonly vincos: readonly Vinco[]
  readonly apertos?: readonly Aperto[]
  readonly peso?: number
  readonly pregas: number
  readonly gasto: Gasto
  readonly sem: number
  /** A abertura por onde se vê o que há embaixo. */
  readonly rasgo?: Forma
  /** O alto da beira (px): o tanto de sombra que o pano sozinho faz. */
  readonly beira?: number
}

/** Põe a lona na cena, por cima do que já está nela: a sombra curta, o pano estendido e os ilhoses das pontas. */
export function porLona(c: ContextoDoMovel, cena: Cena, q: LonaJogada): Malha {
  const { pontas, tampos, vincos, apertos, peso, pregas, gasto, sem, rasgo } = q
  const inteira = contornoDaLona(pontas, sem)
  const malha = malhaDaLona(c, { beira: inteira, tampos, vincos, apertos, peso, pregas, sem })
  const forma = rasgo === undefined ? inteira : menos(inteira, rasgo)
  cena.sombras.push(contato(inteira, 0.34), { forma: inteira, z: q.beira ?? 5, forca: 0.32, suave: 1.4 })
  for (const t of tampos) cena.sombras.push({ forma: levada(caixa(-t.a, -t.b, t.a, t.b, 2), t), z: t.alto })
  cena.partes.push(c.peca(forma, liso(corDaLona(c.m.pano)), {
    tabua: 0,
    bisel: 0,
    contorno: 0.24,
    semente: sem,
    projeta: { dist: 3, forca: 0.5, suave: 1.4 },
    textura: noLugar(NO_MEIO, caraDaLona(malha, inteira, gasto, sem)),
  }))
  return malha
}

/** Um ilhós de ferro perto da ponta da lona, a `dentro` px dela, no rumo do meio. */
export function ilhos(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, dentro = 4): void {
  const l = Math.hypot(x, y) || 1
  const [cx, cy] = [x - (x / l) * dentro, y - (y / l) * dentro]
  const por = porNoLugar(c, cena, NO_MEIO)
  por(menos(elipse(cx, cy, 1.5, 1.5), elipse(cx, cy, 0.65, 0.65)), FERRO, { tabua: 0, bisel: 0.5, contorno: 0.24, metal: 0.16, tom: 1.2, projeta: { dist: 0.5, forca: 0.3, suave: 0.4 } })
}

/** O caixote que escapa pela beira: o mesmo tampo que ergue o pano, à mostra do lado de fora. */
export function caixoteQueEscapa(c: ContextoDoMovel, cena: Cena, t: Tampo, sem: number, tom = 0.98): void {
  caixoteDeTravessas(c, cena, { x: t.x, y: t.y, ang: t.ang, a: t.a, b: t.b, topo: t.alto, degrau: 0, mad: MADEIRA_DE_BAIXO, tom, sem })
}

/** A tábua solta que sai de baixo do pano, deitada no chão. */
export function tabuaQueEscapa(c: ContextoDoMovel, cena: Cena, lugar: Lugar, meia: number, larga: number, sem: number): void {
  sombraNoChao(cena, levada(caixa(-meia, -larga, meia, larga, 0.5), lugar), 3, true)
  tabuaCorrida(porNoLugar(c, cena, lugar), -meia, -larga, meia, larga, MADEIRA_DE_BAIXO, 0.92, sem, true)
}

export const montarLonaSobreCaixas: MontarMovel = (c, cena) => {
  naLona(c, cena, (alvo, { em }) => {
    const alta: Tampo = { x: 9, y: -7, ang: -0.2, a: 19, b: 14.5, alto: 27 }
    const baixa: Tampo = { x: -17.6, y: 10, ang: 0.42, a: 11.5, b: 10, alto: 16 }
    const deFora: Tampo = { x: 12, y: 30, ang: 0.24, a: 10.5, b: 9.5, alto: 13 }
    const [oeste, norte, leste, sul, sudoeste]: Ponto[] = [em(-0.97, -0.36), em(-0.3, -0.97), em(0.95, -0.76), em(0.86, 0.82), em(-0.42, 0.96)]
    tabuaQueEscapa(c, alvo, { x: -36, y: 20.6, ang: -0.52 }, 15, 3.3, 1310)
    caixoteQueEscapa(c, alvo, deFora, 1320)
    porLona(c, alvo, {
      pontas: [[...oeste, 8], [...norte, 9], [...leste, 9], [...sul, 13], [...sudoeste, 6]],
      tampos: [alta, baixa, deFora],
      vincos: [
        { de: quina(alta, -1, -1), alto: alta.alto, ate: norte },
        { de: quina(alta, 1, -1), alto: alta.alto, ate: leste },
        { de: quina(alta, 1, 1), alto: alta.alto, ate: sul },
        { de: quina(baixa, -1, -1), alto: baixa.alto, ate: oeste },
        { de: quina(baixa, -1, 1), alto: baixa.alto, ate: sudoeste },
        { de: quina(alta, -1, 1), alto: alta.alto, ate: quina(baixa, 1, -1), fim: baixa.alto, barriga: 1.5 },
      ],
      pregas: 1.5,
      gasto: { manchas: [[-13, 14, 15, 9], [31, -14, 8, 6]], furos: [[-33, -8, 1.7], [27, 12, 2.1], [-2, 30, 1.3]] },
      sem: 1300,
    })
    for (const p of [oeste, leste, sudoeste]) ilhos(c, alvo, p)
  })
}
