/**
 * VERSÕES DO SOFÁ DE COURO (22/12/2026): o de dois lugares, de braços mais grossos e gomos largos; o CURVO, em meia-roda,
 * virado para a lareira; o velho, com o rasgo claro numa ponta, o remendo no assento e uma almofada fora do lugar; e o
 * verde-garrafa, de capitonê num rolo só. O de três lugares é o `sofaDeCouro.ts`. O id de cada um é o que o mapa grava.
 */
import { liso, noTamanho } from '../apoioDosLivrosEPapeis'
import { contato } from '../motor'
import type { MontarMovel } from '../contexto'
import { caixa, elipse } from '../formas'
import { porNoLugar } from '../apoioDosCaixotes'
import type { Altura } from '../apoioDosFardosSacosEVasos'
import {
  afundado, cheioNoArco, estofar, frouxa, MARROM, MARROM_GASTO, porAssento, porBraco, porCapitone, porEncosto, porRasgo, porRemendo, prega, ralado, recheio, somar, VERDE_GARRAFA, vivo,
  type NoArco, type Trilho,
} from '../apoioDoCouroEAlmofada'
import { ALTO_DAS_COSTAS, ALTO_DOS_BRACOS } from '../poltronaDeCouro'
import { FOLGA_DO_SOFA, noComprimento, PEGADA_DO_SOFA, porSofa, sombrasDoSofa } from '../sofaDeCouro'

/** O botão no meio de cada lugar, com as quatro pregas que ele repuxa. */
const FUNDO_DO_BOTAO = -1.4
const comBotao = (a: number): Altura =>
  somar(afundado(0, FUNDO_DO_BOTAO, 4.4, 2.6), ...([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sy], i) => prega([0, FUNDO_DO_BOTAO], [sx * a * (0.5 + 0.06 * (i % 2)), FUNDO_DO_BOTAO + sy * (11.4 - (i % 2))], 1.2, 1.7)))

const deDoisLugares: MontarMovel = (c, movel) => {
  noComprimento(c, movel, (cena, meia) => {
    const lugares = porSofa(c, cena, meia, { tons: MARROM, sem: 9831, lugares: 2, braco: 7.2, gomo: 25, amassa: (_i, a) => comBotao(a) })
    for (const { x, y } of lugares) porNoLugar(c, cena, { x, y: y + FUNDO_DO_BOTAO, ang: 0 })(elipse(0, 0, 1.3, 1.3), liso(MARROM.escada[2]), { tabua: 0, bisel: 0.9, contorno: 0.24, semente: 9839 })
  })
}

/** A meia-roda: o centro dela, o raio de fora, o rumo de cada braço a partir do meio das costas e a frente do assento. */
const RODA = { cy: 24.8, fora: 48.4, braco: 1.2, dentro: 16.6 } as const
const MEIO_BRACO = 5.2
const MEIA_COSTA = 5.7
const LUGARES_DA_RODA = 4
const GOMOS_DA_RODA = 8

const curvo: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DO_SOFA, (cena) => {
    const tons = MARROM
    cena.corDoPiso = tons.fundo
    const arco = (r: number, ang = 0): NoArco => ({ cx: 0, cy: RODA.cy, r, ang: ang - Math.PI / 2 })
    const doMeio = (RODA.fora + RODA.dentro) / 2
    const roda = cheioNoArco(arco(doMeio), doMeio * RODA.braco, (RODA.fora - RODA.dentro) / 2, 8).forma
    const costas = cheioNoArco(arco(RODA.fora - MEIA_COSTA), (RODA.fora - MEIA_COSTA) * (RODA.braco + 0.08), MEIA_COSTA, 8).forma
    cena.sombras.push(contato(roda, 0.34), { forma: roda, z: ALTO_DOS_BRACOS }, { forma: costas, z: ALTO_DAS_COSTAS, solta: true, forca: 0.24 })
    const naOrigem = { x: 0, y: 0, ang: 0 }
    const por = porNoLugar(c, cena, naOrigem)
    por(roda, liso(tons.escada[0]), { tabua: 0, bisel: 0, contorno: 0, semente: 9841 })
    // Os lugares: fatias da roda, estufadas, com a ponta estreita na frente.
    const [de, ate] = [RODA.dentro, RODA.fora - MEIA_COSTA * 1.5]
    const raio = (de + ate) / 2
    const abre = 2 * (RODA.braco - (MEIO_BRACO - 0.7) / raio)
    for (let i = 0; i < LUGARES_DA_RODA; i += 1) {
      const passo = abre / LUGARES_DA_RODA
      const [doLugar, a, b] = [arco(raio, (i - (LUGARES_DA_RODA - 1) / 2) * passo), (passo * raio) / 2 + 0.1, (ate - de) / 2] as const
      const [fatia, redonda] = [cheioNoArco(doLugar, a, b, 6), cheioNoArco(doLugar, a, b, 4)]
      estofar(c, por, naOrigem, fatia.forma, { tons, altura: somar(recheio(redonda.norma, 6.4), frouxa(9843 + i * 9, 0.9)), topo: 6.4, sem: 9843 + i, base: 0.53, riscos: [vivo(fatia.forma)] }, { projeta: { dist: 0.9, forca: 0.3, suave: 0.8 } })
    }
    const [fim, comeco] = [RODA.dentro - 1, RODA.fora - MEIA_COSTA]
    for (const lado of [-1, 1]) {
      const g = lado * RODA.braco
      const r = (fim + comeco) / 2
      porBraco(c, cena, { x: r * Math.sin(g), y: RODA.cy - r * Math.cos(g), ang: g, m: MEIO_BRACO, l: (comeco - fim) / 2, tons, sem: 9851 + lado })
    }
    porEncosto(c, cena, { arco: arco(RODA.fora - MEIA_COSTA), gomos: GOMOS_DA_RODA, passo: (2 * (RODA.braco + 0.1)) / GOMOS_DA_RODA, m: MEIA_COSTA, tons, sem: 9855 })
  })
}

const velho: MontarMovel = (c, movel) => {
  noComprimento(c, movel, (cena, meia) => {
    const claro = MARROM_GASTO.escada[4]
    const lugares = porSofa(c, cena, meia, {
      tons: MARROM_GASTO,
      sem: 9861,
      lugares: 3,
      braco: 5.7,
      // O do meio é o mais usado: afundou mais que os das pontas.
      amassa: (i) => (i === 1 ? afundado(-1, 1, 11, 2.8) : afundado(1.5 * i, 2 + i, 10, 1.5)),
      sai: [[0, 0, 0], [0.5, 1.2, 0.06], [0, 0, 0]],
      noAssento: (i) => [ralado((x, y) => Math.max(0, (y - 4) / 10) * (Math.abs(x) < 12 ? 1 : 0) + 0.7 * Math.exp(-((x + 4 - 4 * i) * (x + 4 - 4 * i) + (y + 3 + i) * (y + 3 + i)) / 30), claro, 9862 + i, 0.45)],
      nosBracos: [ralado((x, y) => Math.max(0, 1 - Math.abs(x) / 4.4) * Math.min(1, Math.max(0, (y + 8) / 6)), claro, 9866, 0.7)],
      noEncosto: () => [ralado((_x, y) => Math.max(0, 1 - Math.abs(y + 18) / 3), claro, 9867, 0.5)],
    })
    const [primeiro, ultimo] = [lugares[0], lugares[lugares.length - 1]]
    porRasgo(c, cena, { x: primeiro.x - 0.6, y: 12, ang: -0.42, a: 9.6, b: 2.9, tons: MARROM_GASTO, sem: 9871 })
    porRemendo(c, cena, { x: ultimo.x - 1, y: 9.4, ang: -0.16, a: 5.6, b: 5, sem: 9872, sobre: (x, y) => ultimo.alto(x - ultimo.x, y - ultimo.y) })
  })
}

const verdeGarrafa: MontarMovel = (c, movel) => {
  noComprimento(c, movel, (cena, meia) => {
    const tons = VERDE_GARRAFA
    cena.corDoPiso = tons.fundo
    sombrasDoSofa(cena, meia)
    const [m, r] = [6, 10.6]
    const trilho: Trilho = { reto: meia - FOLGA_DO_SOFA - m - r, r, cy: -6.4, ate: 14.4, m }
    const dentro = trilho.reto + r - m + 0.8
    const por = porNoLugar(c, cena, { x: 0, y: 0, ang: 0 })
    por(caixa(-dentro - 2, -14, dentro + 2, 19.6, 5), liso(tons.escada[0]), { tabua: 0, bisel: 0, contorno: 0, semente: 9881 })
    for (const lado of [-1, 1]) porAssento(c, cena, { x: (lado * dentro) / 2, y: 4.8, ang: 0, a: dentro / 2 + 0.1, b: 17.2, alto: 5, tons, sem: 9883 + lado * 3, amassa: afundado(lado * -3, 2, 12, 1.2) })
    porCapitone(c, cena, trilho, tons, 8.4, 9887)
  })
}

export const versoesDoSofaDeCouro: Readonly<Record<string, MontarMovel>> = { deDoisLugares, curvo, velho, verdeGarrafa }
