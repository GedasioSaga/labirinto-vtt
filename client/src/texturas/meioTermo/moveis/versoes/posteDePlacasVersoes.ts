/**
 * As versões do POSTE DE PLACAS (22/12/2026, item 16 do goal, família "Feira e carga da vila"): o de quatro placas, o de
 * seis, da encruzilhada grande, o quebrado, com o toco lascado e as tábuas no chão, e o da neve.
 */
import type { VersoesDesenhadas } from '.'
import { hash, misturar, type Rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { elipse, poligono, type Ponto } from '../formas'
import { contato } from '../motor'
import { porNoLugar, prego, type Por } from '../apoioDosCaixotes'
import { liso } from '../apoioDosLivrosEPapeis'
import { faixaDeNeve, monteSolto, pauRolico, porCavacos, porLascas, porRolico, tonsDaCerca, type TonsDaCerca } from '../apoioDasCercas'
import { deitarNeve } from '../caixoteNevado'
import { ESCURO_DA_CARGA, NO_MEIO, tufoDeCapim } from '../apoioDaFeiraECargaDaVila'
import { grau, MEIA_PLACA, noPoste, porCalco, porPlaca, porPosteInteiro, porPregos, porTopoDoPoste, RAIO_DO_TRONCO, voltaDoPoste, type Placa } from '../posteDePlacas'

const quatro: MontarMovel = (c, cena) => {
  noPoste(c, cena, (partida) => {
    porPosteInteiro(
      c,
      partida,
      [
        { ang: grau(74), ate: 41, rabo: 9, alto: 40, idade: -0.7, fim: 'partido', palavras: [4, 2], sem: 2110 },
        { ang: grau(193), ate: 49, rabo: 11, alto: 46, idade: 0.1, fim: 'reto', palavras: [4, 4], sem: 2120 },
        { ang: grau(286), ate: 42, rabo: 9, alto: 52, idade: -0.35, fim: 'andorinha', palavras: [6], sem: 2130 },
        { ang: grau(12), ate: 48, rabo: 12, alto: 60, idade: 0.6, fim: 'reto', palavras: [3, 5], sem: 2140 },
      ],
      [0, 0],
      2100,
    )
  })
}

const seis: MontarMovel = (c, cena) => {
  noPoste(c, cena, (partida) => {
    porPosteInteiro(
      c,
      partida,
      [
        { ang: grau(98), ate: 42, rabo: 8, alto: 38, idade: -0.8, fim: 'partido', palavras: [4, 3], sem: 2210, degrau: 2 },
        { ang: grau(207), ate: 49, rabo: 9, alto: 43, idade: 0.5, fim: 'reto', palavras: [3, 5], sem: 2220, degrau: 2 },
        { ang: grau(292), ate: 40, rabo: 9, alto: 48, idade: -0.3, fim: 'andorinha', palavras: [5], sem: 2230, degrau: 2.2 },
        { ang: grau(37), ate: 46, rabo: 8, alto: 53, idade: -0.55, fim: 'reto', palavras: [2, 5], sem: 2240, degrau: 2.4 },
        { ang: grau(161), ate: 48, rabo: 11, alto: 58, idade: 0, fim: 'andorinha', palavras: [6], sem: 2250, degrau: 2.6 },
        { ang: grau(-13), ate: 50, rabo: 10, alto: 63, idade: 0.75, fim: 'reto', palavras: [4, 4], sem: 2260, degrau: 3 },
      ],
      [0, 0],
      2200,
    )
  })
}

/** A madeira de dentro, que a chuva ainda não escureceu. */
const FIBRA_NOVA: Rgb = [0xe6, 0xd0, 0xa4]

/** As farpas que ficaram de pé no toco: as compridas do lado em que o poste resistiu, tombadas para onde ele caiu. */
function porFarpas(por: Por, [x, y]: Ponto, tons: TonsDaCerca, rumo: number, sem: number): void {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  for (let i = 0; i < 8; i += 1) {
    const deLado = (i - 3.5) * 1.35 + (hash(i, sem, 1106) - 0.5) * 0.8
    const l = 4.4 + 5.8 * hash(i, sem, 1107)
    const de = -3.8 + 2.4 * hash(i, sem, 1108)
    const em = (ao: number, de2: number): Ponto => [x + ao * co - de2 * si, y + ao * si + de2 * co]
    const torta = (hash(i, sem, 1109) - 0.5) * 1.8
    por(poligono([em(de, deLado - 1.2), em(de + l * 0.55, deLado - 0.95 + torta * 0.5), em(de + l, deLado + torta), em(de + l * 0.5, deLado + 1 + torta * 0.4), em(de, deLado + 1.2)]), liso(misturar(tons.escada[3], FIBRA_NOVA, 0.45 + 0.5 * hash(i, sem, 1110))), { bisel: 0.6, contorno: 0.24, semente: sem + i, projeta: { dist: 1.8, forca: 0.42, suave: 0.6 } })
  }
}

/** O toco que sobrou (px) e o alto dele. */
const TOCO: Ponto = [-13.5, -3.5]
const ALTO_DO_TOCO = 21

const quebrado: MontarMovel = (c, cena) => {
  noPoste(c, cena, (partida) => {
    const tons = tonsDaCerca(c.m.poste)
    const por = porNoLugar(c, partida, NO_MEIO)
    const [tx, ty] = TOCO
    const noChao: Placa = { ang: grau(161), em: [31, 25.5], ate: 38, rabo: 13, alto: 3, idade: -0.55, fim: 'partido', palavras: [4, 3], sem: 2310 }
    const pendurada: Placa = { ang: grau(-52), em: [tx + 1.6, ty - 1.2], ate: 42, rabo: 9, alto: 13, idade: 0.35, fim: 'andorinha', palavras: [3, 4], sem: 2320, degrau: 3 }
    porCalco(c, partida, TOCO, [[60, 9, 2.8], [120, 9.4, 3.2], [185, 9, 2.6], [238, 8.8, 3]], 2350)
    // O pedaço que caiu: do pé do toco para a direita, com o topo claro na ponta.
    const [de, ate]: [Ponto, Ponto] = [[tx + 13, ty + 8.6], [42.4, 5.6]]
    const tora = pauRolico({ de, ate, r: RAIO_DO_TRONCO * 0.9, sem: 2330 })
    partida.sombras.push(contato(tora, 0.34), { forma: tora, z: 8, forca: 0.32 })
    porLascas(c, partida, tons, { x: de[0] + 1.4, y: de[1] - 0.2, rumo: Math.PI - 0.06, meia: 4.4, comprida: 9, sem: 2331 })
    porRolico(c, partida, tons, { de, ate, r: RAIO_DO_TRONCO * 0.9, sem: 2330 })
    partida.sombras.push(contato(elipse(ate[0], ate[1], 3, 5), 0.2))
    por(elipse(ate[0] + 1.2, ate[1], 2, RAIO_DO_TRONCO * 0.84), liso(tons.topo), { bisel: 0.8, contorno: 0.2, tom: 0.94, semente: 2334 })
    // A que caiu inteira, com o capim já por cima de uma ponta.
    porPlaca(c, partida, c.m.placas, noChao)
    const { x: px, y: py } = { x: 31, y: 25.5 }
    prego(por, px - 1.4, py - 1, 0.8)
    tufoDeCapim(por, -4.4, 40.6, 9, 11, 2341, -Math.PI / 2 + 0.2)
    tufoDeCapim(por, 41.6, 27.6, 7, 9, 2342, -Math.PI / 2 - 0.5, 1.9)
    porCavacos(c, partida, tons, [[tx + 12, ty + 3, 10, 9], [tx - 6, ty + 12, 7, 4]], 2345)
    // A que ficou presa por um prego só, na lateral do toco: girou e está com a ponta no chão.
    porPlaca(c, partida, c.m.placas, pendurada)
    prego(por, tx + 6.6, ty - 7.6, 1)
    // O toco: o corte lascado, com as farpas para o lado em que ele caiu.
    const pe = elipse(tx, ty, RAIO_DO_TRONCO, RAIO_DO_TRONCO)
    partida.sombras.push({ forma: pe, z: ALTO_DO_TOCO, suave: 1.4, forca: 0.34 }, contato(pe, 0.32))
    por(voltaDoPoste(TOCO, RAIO_DO_TRONCO + 0.6, 2360), liso(misturar(c.m.poste.rgb, ESCURO_DA_CARGA, 0.3)), { bisel: 1.5, contorno: 0.24, semente: 2360, projeta: { dist: 2.6, forca: 0.46, suave: 1 } })
    por(voltaDoPoste(TOCO, RAIO_DO_TRONCO - 0.9, 2361), liso(misturar(c.m.poste.rgb, ESCURO_DA_CARGA, 0.36)), { bisel: 0.6, contorno: 0.1, semente: 2361 })
    porFarpas(por, TOCO, tons, 0.36, 2361)
  })
}

/**
 * A neve de cada placa, nos px dela: de onde a onde vai cada pedaço e o quanto ele passa do meio da tábua para baixo. Nunca
 * a placa inteira: coberta de ponta a ponta ela lia como osso, e as letras têm de aparecer.
 */
const NEVE_DAS_PLACAS: readonly (readonly (readonly [de: number, ate: number, abaixo: number])[])[] = [
  [[9, 20, -0.4], [26, 35, 0.8]],
  [[9, 24, -0.8], [29, 38, 0.4]],
  [[9, 18, 0.6], [22, 38, -1]],
]

/** O contexto que pinta a neve um passo abaixo do branco: no alto das placas ela estourava. */
const daNeve = (c: ContextoDoMovel): ContextoDoMovel => ({ ...c, peca: (forma, material, o) => c.peca(forma, material, { ...o, tom: (o?.tom ?? 1) * 0.955 }) })

const neve: MontarMovel = (c, cena) => {
  const fria = daNeve(c)
  noPoste(c, cena, (partida) => {
    const onde: Ponto = [0.6, -5]
    const placas: readonly Placa[] = [
      { ang: grau(98), ate: 45, rabo: 9, alto: 42, idade: -0.6, fim: 'reto', palavras: [4, 3], sem: 2410 },
      { ang: grau(203), ate: 49, rabo: 11, alto: 50, idade: 0.2, fim: 'andorinha', palavras: [3, 4], sem: 2420 },
      { ang: grau(-23), ate: 49, rabo: 11, alto: 59, idade: 0.5, fim: 'reto', palavras: [5, 3], sem: 2430, degrau: 3 },
    ]
    // O monte que o vento juntou no pé, mais comprido para o lado da sombra dele, e os restos em volta.
    const monte = monteSolto(onde[0] + 3.4, onde[1] + 4, 21, 15, 2443, 0.42)
    const restos = [monteSolto(-21, 17, 6.4, 3.4, 2444, 0.5), monteSolto(30, 14, 5, 2.8, 2446, 0.5)]
    for (const forma of [monte, ...restos]) partida.sombras.push({ forma, z: 4, forca: 0.22 })
    deitarNeve(fria, partida, monte, 2441, 4.6)
    restos.forEach((forma, i) => deitarNeve(fria, partida, forma, 2447 + i, 1.8))
    placas.forEach((placa, i) => {
      const noLugar: Placa = { ...placa, em: onde }
      porPlaca(c, partida, c.m.placas, noLugar)
      porPregos(c, partida, noLugar)
      const ponto = (ao: number): Ponto => [onde[0] + ao * Math.cos(placa.ang), onde[1] + ao * Math.sin(placa.ang)]
      // A neve encosta na beira de cima da tela em toda placa: é de lá que o vento a trouxe.
      const praLa = Math.cos(placa.ang) >= 0
      for (const [de, ate, abaixo] of NEVE_DAS_PLACAS[i]) {
        const faixa = praLa ? faixaDeNeve(ponto(de), ponto(ate), MEIA_PLACA + 0.3, abaixo, 2450 + i * 7 + de) : faixaDeNeve(ponto(ate), ponto(de), MEIA_PLACA + 0.3, abaixo, 2450 + i * 7 + de)
        deitarNeve(fria, partida, faixa, 2460 + i * 7 + de, 1.5)
      }
    })
    porTopoDoPoste(c, partida, c.m.poste, onde, 2400)
    deitarNeve(fria, partida, monteSolto(onde[0] - 1.9, onde[1] - 1.7, 4.3, 3.9, 2480, 0.3), 2481, 2.4)
  })
}

export const versoesDoPosteDePlacas: VersoesDesenhadas = { quatro, seis, quebrado, neve }
