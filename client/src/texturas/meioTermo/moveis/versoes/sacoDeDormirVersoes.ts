/**
 * As VERSÕES do saco de dormir (22/12/2026, família "Acampamento" do item 16 do goal): a 1ª, o arrumado, é o desenho de
 * `../sacoDeDormir.ts`. As outras:
 *
 * - ABERTO, de quem levantou correndo: a lona torta com a marca do corpo, o travesseiro fora do lugar e a manta jogada
 *   para o lado, com as dobras saindo da ponta por onde a mão a puxou.
 * - ENROLADO: o fardo de quem já vai embora, com duas correias e a alça, no tamanho que ele tem de verdade. Ele não
 *   enche a pegada: esticado até a beira, virava um tapete enrolado.
 * - DE PELES: o leito do caçador, com a pele de baixo, a coberta de pelo com um canto dobrado, que mostra o forro da cor
 *   da manta, e o mesmo rolo.
 */
import type { Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { cadeia, caixa, elipse, menos, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import { avesso, corDaCoberta, lisoDe } from '../apoioDaCamaDesfeita'
import { corda } from '../apoioDosFardosSacosEVasos'
import { porNoLugar } from '../apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, luzNaCoisa, noLugar } from '../apoioDosLivrosEPapeis'
import { formaGuardada, segurarLuz, TETO_SEM_CHANFRO } from '../apoioDosTapetes'
import { curvaFechada, pentear, plantarMechas, type Mecha, type Pelagem, type Pelo, type Pente, type TomDoLugar } from '../apoioDasPeles'
import { amarrarRolo, corDaLona, noLeito, porLona, porManta, porRolo, type Leito, type Rolo } from '../sacoDeDormir'
import type { VersoesDesenhadas } from '.'

// ---------- aberto ----------

/** A corda caída passa pelos pontos sem fazer quina: a curva fechada, sem o trecho que a fecha. */
const cordaCaida = (pontos: readonly Ponto[]): Ponto[] => curvaFechada(pontos, 5).slice(0, (pontos.length - 1) * 5 + 1)

/** A cova que o corpo deixou: os ombros e o quadril, mais fundos que o resto (px). */
function covaDoCorpo(px: number, py: number): number {
  const ombro = Math.exp(-(((px + 5) / 9) ** 2) - ((py + 14) / 9) ** 2)
  const quadril = Math.exp(-(((px + 4) / 8) ** 2) - ((py - 12) / 11) ** 2)
  return -3.6 * ombro - 3.2 * quadril
}

function aberto(c: ContextoDoMovel, cena: Cena): void {
  noLeito(c, cena, (L, { hw, hh, em }) => {
    porLona(c, L, {
      pontos: [
        em(-0.93, -0.86), em(-0.86, -0.93), em(-0.3, -0.945), em(0.3, -0.97), em(0.6, -0.965), em(0.665, -0.9), em(0.66, -0.4), em(0.64, 0.1), em(0.6, 0.6), em(0.58, 0.92),
        em(0.5, 0.965), em(0, 0.955), em(-0.6, 0.975), em(-0.92, 0.965), em(-0.98, 0.9), em(-0.965, 0.4), em(-0.985, 0), em(-0.955, -0.45),
      ],
      rugas: [
        { a: em(-0.98, -0.42), m: em(-0.6, -0.36), b: em(-0.36, -0.12), l0: 2.4, l1: 4.4, alto: 2 },
        { a: em(-0.98, 0.02), m: em(-0.66, 0), b: em(-0.4, 0.14), l0: 2.4, l1: 4, alto: 1.9 },
        { a: em(-0.96, 0.52), m: em(-0.6, 0.42), b: em(-0.36, 0.26), l0: 2.6, l1: 4.4, alto: 2 },
        { a: em(0.1, -0.66), m: em(0.04, -0.48), b: em(0.16, -0.3), l0: 2.2, l1: 4, alto: 1.7 },
      ],
      cova: covaDoCorpo,
      sem: 3201,
    })
    const cor = corDaCoberta(c.m.manta, 0.18)
    // O travesseiro ficou de lado, com a marca da cabeça, e só uma corda ainda segura.
    const rolo: Rolo = {
      x: -0.6, y: -hh + 11.7, ang: -0.27, a: hw * 0.86, r: 7, amarras: [hw * 0.47], cor: corDaLona(c.m.lona), miolo: cor, sem: 3220,
      cova: (px, py) => -4.6 * Math.exp(-(((px + 3) / 6.4) ** 2) - (py / 5) ** 2),
    }
    L.sombras.push({ forma: porRolo(c, L, rolo), z: 11, forca: 0.26 })
    amarrarRolo(c, L, rolo)
    // A corda que soltou, caída na lona.
    corda(c, porNoLugar(c, L, { x: 0, y: 0, ang: 0 }), { x: 0, y: 0, ang: 0 }, cordaCaida([em(-0.6, -0.57), em(-0.76, -0.48), em(-0.6, -0.4), em(-0.38, -0.42), em(-0.27, -0.34), em(-0.4, -0.27)]), 0.85, {})

    // ---- a manta: a mão pegou na ponta de cima e jogou para a direita ----
    const beira = [em(0.2, -0.33), em(0.13, -0.12), em(-0.04, 0.12), em(-0.28, 0.34), em(-0.58, 0.55), em(-0.9, 0.7)]
    porManta(c, L, {
      pontos: [
        ...beira,
        em(-0.95, 0.8), em(-0.78, 0.9), em(-0.5, 0.955), em(-0.2, 0.935), em(0.1, 0.985), em(0.42, 0.955), em(0.7, 0.99), em(0.93, 0.93), em(0.955, 0.74), em(1, 0.54), em(0.95, 0.32), em(0.99, 0.08), em(0.96, -0.16), em(0.985, -0.34), em(0.8, -0.44), em(0.46, -0.42),
      ],
      dobras: [
        { a: em(0.56, -0.4), m: em(0.36, 0.1), b: em(-0.76, 0.84), l0: 3, l1: 6.4, alto: 5.4 },
        { a: em(0.7, -0.4), m: em(0.6, 0.2), b: em(-0.24, 0.96), l0: 3, l1: 6.6, alto: 5.6 },
        { a: em(0.82, -0.36), m: em(0.82, 0.3), b: em(0.32, 0.98), l0: 3, l1: 6, alto: 5.2 },
        { a: em(0.94, -0.24), m: em(1.02, 0.3), b: em(0.78, 0.98), l0: 3, l1: 5.4, alto: 4.8 },
      ],
      cor,
      sem: 3210,
      noChao: true,
      degrau: 3.2,
      vinco: { linha: beira, para: [-hw, -hh * 0.6] },
    })
    // A ponta virada, com o avesso claro.
    const virada = [em(0.23, -0.35), em(0.15, -0.12), em(-0.02, 0.12), em(-0.26, 0.34), em(-0.56, 0.55), em(-0.88, 0.695)]
    porManta(c, L, {
      pontos: [...virada, em(-0.7, 0.72), em(-0.4, 0.66), em(-0.08, 0.5), em(0.24, 0.28), em(0.42, 0.02), em(0.5, -0.24), em(0.42, -0.38)],
      dobras: [
        { a: em(0.34, -0.34), m: em(0.24, 0.12), b: em(-0.7, 0.66), l0: 3.4, l1: 4.4, alto: 4 },
        { a: em(0.44, -0.2), m: em(0.3, 0.2), b: em(-0.1, 0.46), l0: 2.6, l1: 3.4, alto: 3 },
      ],
      cor: avesso(cor),
      clara: true,
      sem: 3214,
      amassado: 0.5,
      degrau: 2.6,
      vinco: { linha: virada.map(([x, y]): Ponto => [x + 1.6, y + 1]), para: [-hw, -hh * 0.6] },
    })
  })
}

// ---------- enrolado ----------

const COURO: MaterialDaPeca = { classe: 'liso', rgb: [0x80, 0x5c, 0x3f] }
const FIVELA: MaterialDaPeca = { classe: 'metal', rgb: [0xa6, 0x84, 0x4c] }

/** Uma correia de couro por cima do rolo: a volta, a fivela no lombo e a ponta que sobra. */
function correia(c: ContextoDoMovel, cena: Cena, q: Rolo, onde: number, sem: number): void {
  const por = porNoLugar(c, cena, q)
  const { r } = q
  const m = 1.9
  const luz = luzNaCoisa(c.giro, q.ang)
  const couro = noLugar(q, (px, py, s) => {
    s[3] += Math.max(-0.34, Math.min(0.12, 0.62 * claridade(luz, 0, inclinacaoDoRolo(py / (r * 1.06))))) + ruido(px * 0.9 + sem, py * 0.3) * 0.08
    if (Math.abs(px - onde) > m - 0.75) s[3] -= 0.12
  })
  por(caixa(onde - m, -r * 0.93, onde + m, r * 0.93, 0.6), COURO, { tabua: 0, bisel: 0, contorno: 0.18, textura: couro, semente: sem, projeta: { dist: 1.1, forca: 0.36, suave: 0.8 } })
  // A ponta que sobra passa da fivela e cai para o lado de quem carrega.
  por(cadeia([[onde + 0.3, r * 0.2], [onde + 0.9, r * 0.66], [onde + 0.4, r * 1.16]], 1.35), COURO, { tabua: 0, bisel: 0.7, contorno: 0.18, tom: 1.12, semente: sem + 1, projeta: { dist: 1.3, forca: 0.36, suave: 0.8 } })
  por(menos(caixa(onde - 3, -r * 0.16, onde + 3, r * 0.3, 1), caixa(onde - 1.7, -r * 0.16 + 1.3, onde + 1.7, r * 0.3 - 1.3, 0.3)), FIVELA, { tabua: 0, bisel: 0.6, contorno: 0.2, metal: 0.26, semente: sem + 2, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } })
}

function enrolado(c: ContextoDoMovel, cena: Cena): void {
  noLeito(c, cena, (L) => {
    const rolo: Rolo = { x: 0, y: 0, ang: 0, a: 20.8, r: 11.4, amarras: [-10.6, 10], cor: corDaLona(c.m.lona), miolo: corDaCoberta(c.m.manta, 0.18), sem: 3320 }
    const forma = porRolo(c, L, rolo)
    L.sombras.push(contato(forma, 0.38), { forma, z: 20 })
    // A alça, de correia a correia, por cima do lombo.
    const por = porNoLugar(c, L, rolo)
    rolo.amarras.forEach((onde, i) => correia(c, L, rolo, onde, 3330 + i * 4))
    por(cadeia([[-10.6, -4.4], [-7, -6.6], [0, -7.4], [6.6, -6.4], [10, -4.2]], 1.3), COURO, { tabua: 0, bisel: 1, contorno: 0.2, tom: 1.08, semente: 3345, projeta: { dist: 2.4, forca: 0.36, suave: 1 } })
    for (const onde of rolo.amarras) por(elipse(onde, -4.2, 0.95, 0.95), FIVELA, { tabua: 0, bisel: 0.7, contorno: 0.16, metal: 0.18, semente: 3349 })
  })
}

// ---------- de peles ----------

/** O couro de baixo, do pardo da beira ao dorso claro. */
const PELE_DE_BAIXO: readonly Rgb[] = [[98, 79, 61], [126, 102, 78], [156, 130, 100]]
/** A coberta: o lobo cinzento, com a lista escura do lombo. */
const PELE_DE_CIMA: readonly Rgb[] = [[84, 78, 73], [116, 108, 101], [150, 142, 132]]
const PENTE: Pente = { raiz: -0.12, ponta: 0.06, lombo: 0.05, fino: 0.5 }
const MECHAS_DE_BAIXO: Pelo = { passo: 2.9, curto: 5, comprido: 8.4, largura: 3, paraFora: [0.8, 2.8], despenteado: 0.5, variacao: 0.09, punhado: 0.12, curva: 0.5, semente: 61 }
const MECHAS_DE_CIMA: Pelo = { passo: 3, curto: 6.2, comprido: 9.8, largura: 3.2, paraFora: [1, 3.2], despenteado: 0.46, variacao: 0.1, punhado: 0.14, curva: 0.5, semente: 67 }
/** O pelo curto que sobra em volta do forro. */
const MECHAS_DO_CANTO: Pelo = { passo: 2.8, curto: 4, comprido: 6.4, largura: 2.8, paraFora: [1.2, 2.8], despenteado: 0.7, variacao: 0.1, punhado: 0.1, curva: 0.4, semente: 71 }
/** A cor do pelo que aparece enrolado dentro do travesseiro. */
const MIOLO_DE_PELE: Rgb = [0x7c, 0x62, 0x4c]

/**
 * O pelo de uma pele EM PÉ, com a cabeça para cima: `plantarMechas` penteia de lado, da esquerda para a direita, então a
 * forma entra deitada e cada mecha volta girada um quarto. A luz é do `pentear`, que já recebe tudo no lugar certo.
 */
function peloEmPe(base: Forma, pelo: Pelo, tom: TomDoLugar): Pelagem {
  const [x0, y0, x1, y1] = base.b
  const deitada: Forma = { b: [y0, -x1, y1, -x0], d: (u, v) => base.d(-v, u) }
  const mechas = plantarMechas(deitada, pelo, (u, v, sorte) => tom(-v, u, sorte)).map((m): Mecha => ({ ...m, x: -m.y, y: m.x, rumo: m.rumo + Math.PI / 2 }))
  return pentear(base, mechas, PENTE, tom)
}

/** O couro, pelos pontos da beira em frações da meia pegada, com a folga do pelo que sai dele. */
const couro = ({ hw, hh }: Leito, pontos: readonly Ponto[], folga: number): Forma => formaGuardada(poligono(curvaFechada(pontos.map(([x, y]): Ponto => [x * (hw - folga), y * (hh - folga)]), 5)), 1)

/** O pelo alto cobre o que está embaixo: umas ondas largas, e a luz que não passa do teto. */
function comOndas(pelo: Textura, luz: Ponto, sem: number): Textura {
  const alto = (x: number, y: number): number => ruido(x * 0.075 + sem, y * 0.06) * 9
  return (u, v, x, y, p, s, escala) => {
    pelo(u, v, x, y, p, s, escala)
    const h = alto(x, y)
    s[3] += 0.5 * claridade(luz, (alto(x + 0.6, y) - h) / 0.6, (alto(x, y + 0.6) - h) / 0.6)
    segurarLuz(s, TETO_SEM_CHANFRO)
  }
}

function dePeles(c: ContextoDoMovel, cena: Cena): void {
  noLeito(c, cena, (L, leito) => {
    const { hw, hh, em } = leito
    const luz = luzNaCoisa(c.giro, 0)
    const baixo = couro(leito, [
      [-0.84, -0.97], [-0.3, -0.95], [0.4, -0.97], [0.86, -0.96], [0.97, -0.86], [0.92, -0.6], [0.97, -0.25], [0.93, 0.1], [0.98, 0.46], [0.95, 0.76],
      [0.97, 0.92], [0.82, 0.985], [0.4, 0.95], [0, 0.985], [-0.44, 0.955], [-0.84, 0.985], [-0.97, 0.9], [-0.94, 0.66], [-0.98, 0.34], [-0.93, 0], [-0.97, -0.36], [-0.93, -0.66], [-0.97, -0.88],
    ], 2.6)
    const deBaixo = peloEmPe(baixo, MECHAS_DE_BAIXO, (x, _y, sorte) => Math.max(0, 1.7 - (Math.abs(x) / hw) * 1.72) + (sorte - 0.5) * 0.4)
    L.sombras.push({ forma: deBaixo.forma, z: 3, forca: 0.26, suave: 1.6 }, contato(deBaixo.forma, 0.24))
    L.partes.push(c.peca(deBaixo.forma, lisoDe(PELE_DE_BAIXO[0]), { tabua: 0, bisel: 0, contorno: 0.08, semente: 3401, textura: comOndas(deBaixo.textura(PELE_DE_BAIXO), luz, 3401) }))

    // ---- a coberta de pelo, até o meio, com o canto da direita dobrado para trás ----
    const cima = couro(leito, [
      [-0.93, -0.28], [-0.66, -0.31], [-0.42, -0.28], [-0.1, -0.13], [0.24, 0.02], [0.58, 0.17], [0.9, 0.31], [0.96, 0.46], [0.91, 0.66], [0.93, 0.82],
      [0.74, 0.885], [0.4, 0.85], [0.14, 0.89], [0, 0.94], [-0.15, 0.89], [-0.46, 0.85], [-0.76, 0.885], [-0.95, 0.8], [-0.9, 0.6], [-0.97, 0.38], [-0.92, 0.1], [-0.97, -0.12],
    ], 3)
    const deCima = peloEmPe(cima, MECHAS_DE_CIMA, (x, _y, sorte) => Math.max(0, Math.min(2, Math.abs(x) < 3.2 ? 0.2 : 1.9 - (Math.abs(x) / hw) * 1.6)) + (sorte - 0.5) * 0.4)
    L.sombras.push({ forma: deCima.forma, z: 5, forca: 0.26, suave: 1.6 })
    L.partes.push(c.peca(deCima.forma, lisoDe(PELE_DE_CIMA[0]), { tabua: 0, bisel: 0, contorno: 0.08, semente: 3411, textura: comOndas(deCima.textura(PELE_DE_CIMA), luz, 3411), projeta: { dist: 2.8, forca: 0.36, suave: 1.6 } }))

    // ---- o canto dobrado: o forro de lã da cor da manta, com o pelo saindo pelos dois lados que eram beira. O forro numa
    // aba reta, de lado a lado, lia como uma fita atravessada na coberta ----
    const beiraDoCanto = couro(leito, [
      [-0.46, -0.27], [-0.46, -0.06], [-0.43, 0.14], [-0.34, 0.27], [-0.18, 0.335], [0.08, 0.36], [0.42, 0.35], [0.72, 0.335], [0.9, 0.31], [0.84, 0.23], [0.52, 0.1], [0.18, -0.05], [-0.18, -0.19],
    ], 0)
    const doCanto = peloEmPe(beiraDoCanto, MECHAS_DO_CANTO, (_x, _y, sorte) => 1.8 + (sorte - 0.5) * 0.5)
    L.partes.push(c.peca(doCanto.forma, lisoDe(PELE_DE_CIMA[2]), { tabua: 0, bisel: 0, contorno: 0.1, semente: 3415, textura: comOndas(doCanto.textura(PELE_DE_CIMA), luz, 3415), projeta: { dist: 3.6, forca: 0.48, suave: 1.5 } }))
    const vinco = [em(-0.37, -0.3), em(-0.06, -0.185), em(0.28, -0.05), em(0.6, 0.085), em(0.88, 0.215)]
    porManta(c, L, {
      pontos: [...vinco, em(0.9, 0.262), em(0.76, 0.285), em(0.4, 0.29), em(0.08, 0.3), em(-0.14, 0.275), em(-0.27, 0.205), em(-0.33, 0.08), em(-0.36, -0.1)],
      dobras: [
        { a: em(-0.36, -0.27), m: em(0.24, -0.03), b: em(0.86, 0.23), l0: 3, l1: 3, alto: 2.4 },
        { a: em(0.5, -0.12), m: em(0.16, 0.08), b: em(-0.2, 0.27), l0: 1.6, l1: 5.6, alto: 3 },
      ],
      cor: corDaCoberta(c.m.manta, 0.18),
      sem: 3420,
      amassado: 0.6,
      degrau: 0.8,
      vinco: { linha: vinco, para: [hw, -hh * 0.4] },
    })

    const rolo: Rolo = { x: -0.3, y: -hh + 9.5, ang: 0.03, a: hw * 0.9, r: 7.4, amarras: [-hw * 0.42, hw * 0.455], cor: corDaLona(c.m.lona), miolo: MIOLO_DE_PELE, sem: 3430, degrau: 4 }
    L.sombras.push({ forma: porRolo(c, L, rolo), z: 11, forca: 0.26 })
    amarrarRolo(c, L, rolo)
  })
}

export const versoesDoSacoDeDormir: VersoesDesenhadas = { aberto, enrolado, dePeles }
