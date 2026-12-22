/**
 * PEDRA DE MARGEM (22/12/2026): a pedra da beira do rio, do mar e do lago vista de cima, meio na terra e meio na água.
 * Como lê a 25% de zoom: o topo claro e seco, e do lado da água uma saia azul-petróleo atrás de um fio claro. É a saia
 * que diz "isto está dentro da água": sem ela é só uma pedra ao lado do rio.
 *
 * TEM LADO CERTO: sem giro, a terra fica no alto do quadro e a água embaixo, com a beira passando pelo meio. O giro leva a
 * margem junto, a luz não. O giro e o desenho são independentes: qualquer dos oito serve em qualquer rumo.
 */
import { passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { dentroDe, poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca } from './_folha'
import { ARDOSIA, comFolga, comMemoria, corDoVao, cortada, formaDaPedra, GRANITO, MACIO, noGiro, pedraMaisPerto, porTrinca, porVeio, rochaEscrita, TERRA, texturaDaPedra, vaosEntre, type PedraEscrita } from './_pedrasDeBeira'
import type { Rocha, TonsDaRocha } from './_rocha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.2

interface Grupo {
  /** De baixo para cima. A primeira medida é ao longo da beira, a segunda é para dentro da água. */
  readonly pedras: readonly PedraEscrita[]
  /** Quanto a saia molhada passa da pedra, em px: a grande entra mais fundo. */
  readonly saia: number
  /** Quais pedras são o degrau de baixo da seguinte: entre as duas não há vão. */
  readonly degrau?: readonly number[]
  readonly trinca?: readonly Ponto[]
  /** O veio claro do seixo de cima. */
  readonly veio?: readonly Ponto[]
}

const GRUPOS: readonly Grupo[] = [
  // Arredondada, sozinha.
  { pedras: [[0, -4, 24, 20, -16, 12.5, 'seixo']], saia: 12, trinca: [[-3, -20], [-7, -14], [-4, -9], [-9, -3], [-8, 1]] },
  // Facetada, sozinha: o bloco em cima do degrau que a água lava.
  { pedras: [[1, 1, 27, 16, 8, 4.6, 'quina'], [-3, -5, 21, 14, -6, 9, 'quina']], degrau: [0], saia: 11, trinca: [[-10, -13], [-6, -9], [-7, -5], [-2, -1]] },
  // Arredondada, em trio.
  { pedras: [[-5, 12, 8.6, 7, 14, 5.4, 'seixo'], [18, 3, 12, 10, -12, 7.6, 'seixo'], [-10, -6, 18, 14, -8, 10.6, 'seixo']], saia: 9, veio: [[-26, -12], [-17, -11], [-9, -7], [-3, 0], [-1, 10]] },
  // Miúdas amontoadas.
  {
    pedras: [
      [-28, -2, 3.8, 3.4, 0, 2.2, 'quina'], [29, -3, 3.6, 3.4, 20, 2.2, 'seixo'], [-10, 11, 5, 4.2, -10, 2.8, 'seixo'], [8, 11, 6, 4.8, 14, 3, 'quina'],
      [22, 2, 7.4, 6.6, 0, 4, 'quina'], [-21, 2, 8, 7, 10, 4.2, 'quina'], [-11, -9, 9.5, 7.4, -8, 4.8, 'seixo'], [11, -8, 11, 8, 6, 5.2, 'quina'], [-3, 2, 11, 9, -6, 6, 'quina'],
    ],
    saia: 7,
  },
  // Facetada, em par.
  { pedras: [[17, 0, 14.5, 13, -14, 7, 'quina'], [-11, -4, 19, 15.5, 8, 9.4, 'quina']], saia: 10, trinca: [[-14, -15], [-11, -10], [-13, -6]] },
  // Chata, de pular.
  { pedras: [[0, 1, 28, 17, 4, 2.4, 'quina'], [-1, -1, 23, 13, 8, 3.6, 'quina']], degrau: [0], saia: 10 },
  // Comprida, deitada na beira.
  { pedras: [[24, 1, 7, 7, 0, 4.2, 'quina'], [-4, -4, 26.5, 13.5, -5, 8, 'quina']], saia: 10, trinca: [[4, -13], [6, -9], [4, -5], [8, -1]] },
  // Arredondada, em par.
  { pedras: [[-18, 6, 11.5, 9, 16, 7, 'seixo'], [7, -5, 23, 16, -10, 12, 'seixo']], saia: 10, veio: [[17, -22], [13, -13], [15, -5], [21, 2], [22, 12]] },
]

/** A pedra vista através da água: perto da linha dela e na beira de fora, onde já é fundo. */
const SAIA_RASA: Rgb = rgb('#3c6f7a')
const SAIA_FUNDA: Rgb = rgb('#1f4650')
const FIO_DA_AGUA: Rgb = rgb('#d3e2de')
const PEDRA_MOLHADA: Rgb = rgb('#39474a')

function margem(id: string, nome: string, tons: TonsDaRocha): CarimboPintado {
  const material: MaterialDaPeca = { classe: 'pedra', pedra: 'granito', rgb: tons[1] }
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = [0x45, 0x43, 0x40]
    const grupo = GRUPOS[c.semente % GRUPOS.length]
    const agua = noGiro(c.giro, 0, 1)
    const rochas = grupo.pedras.map((p, k) => rochaEscrita(p, c.giro, sorteioDaPeca(c.semente, 7800 + k * 13), p[3] * 0.78))
    const secas = rochas.map((r, k) => comMemoria(formaDaPedra(r, grupo.pedras[k][6])))

    // ---------- debaixo da água ----------
    const molhadas = rochas.map((r, k) => formaDaPedra(entrandoNaAgua(r, agua, grupo.saia * Math.min(1, 0.45 + (grupo.pedras[k][2] / 24) * 0.6)), 'seixo'))
    const saia = comMemoria(vaosEntre(molhadas, 1.6, 0))
    // As ondas da beira passam da saia: sem a folga elas eram cortadas em linha reta.
    cena.partes.push(c.peca(comFolga(saia, 4), { classe: 'liso', rgb: SAIA_RASA }, { bisel: 0, contorno: 0, semente: 40, textura: texturaDaSaia(saia, secas) }))

    // ---------- a parte seca ----------
    const ladoDaTerra = { nx: -agua[0], ny: -agua[1], c: 2 }
    if (secas.length > 1 && grupo.degrau === undefined) cena.partes.push(c.peca(vaosEntre(secas, 2.4, 1.5), { classe: 'liso', rgb: corDoVao(tons) }, { bisel: 0, contorno: 0, suave: 1, semente: 60 }))
    rochas.forEach((rocha, k) => {
      const seca = secas[k]
      cena.sombras.push(contato(cortada(seca, ladoDaTerra), 0.3))
      const faixa = 2.4 + rocha.alto * 0.24
      const pintura = texturaDaPedra(rocha, tons, {
        macio: MACIO[grupo.pedras[k][6]],
        grao: 0.42,
        // O palmo de cima da linha da água está molhado, escuro e um tanto azul: sem ele a redonda de terra era um pão.
        acabar(x, y, _alto, s) {
          const dx = x - rocha.x
          const dy = y - rocha.y
          const paraAgua = (dx * agua[0] + dy * agua[1]) / (Math.hypot(dx, dy) + 1e-6)
          if (paraAgua < -0.2) return
          const perto = -seca.d(x, y) + ruido(x * 0.22, y * 0.22 + k) * 2.6
          const molhado = (1 - passoSuave(faixa * 0.55, faixa, perto)) * passoSuave(-0.1, 0.45, paraAgua) * 0.66
          for (let q = 0; q < 3; q += 1) s[q] += (PEDRA_MOLHADA[q] - s[q]) * molhado
        },
      })
      cena.partes.push(
        c.peca(seca, material, { bisel: 1.3, contorno: 0.16, semente: 70 + k * 3, textura: pintura, projeta: { dist: 1.6 + rocha.alto * 0.2, forca: 0.34, suave: 1.6 } }),
      )
      if (!grupo.degrau?.includes(k)) porRiscos(c, cena, rocha, seca, agua, tons, k)
    })
    if (grupo.veio !== undefined) porVeio(c, cena, grupo.veio.map(([ao, fora]) => noGiro(c.giro, ao, fora)), secas[secas.length - 1], tons, 170)
    if (grupo.trinca !== undefined) porTrinca(c, cena, grupo.trinca.map(([ao, fora]) => noGiro(c.giro, ao, fora)), tons, 160)
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0.4, sombra: 'deitada', montar })
}

/** A mesma pedra, com os lados que olham para a água empurrados para dentro dela. */
function entrandoNaAgua(r: Rocha, agua: Ponto, quanto: number): Rocha {
  const lados = r.lados.map((l) => ({ ...l, beira: l.beira + quanto * Math.max(0, (Math.cos(l.rumo) * agua[0] + Math.sin(l.rumo) * agua[1] + 0.3) / 1.3) }))
  return { ...r, lados, canto: (r.canto ?? 2) + 3, beiraGasta: 0 }
}

/** A saia: o pé da pedra visto através da água, com o fio claro onde a água encosta e a beira de fora sumindo em ondas. */
function texturaDaSaia(saia: Forma, secas: readonly Forma[]): Textura {
  const perto: [number, number] = [0, 0]
  return (_u, _v, x, y, p, s) => {
    const beira = -saia.d(x, y) + ruido(x * 0.11 + p.su, y * 0.11 + p.sv) * 4.4 + ruido(x * 0.27, y * 0.27 + p.su) * 1.1
    if (beira <= 0) {
      s[5] = 0
      return
    }
    pedraMaisPerto(secas, x, y, perto)
    const fora = Math.max(0, perto[0])
    const largura = fora + beira
    const t = fora / largura
    const some = passoSuave(1.5, 5, largura)
    const fio = Math.exp(-(((fora - 1.15) / 0.62) ** 2)) * some * (0.62 + ruido(x * 0.22 + p.sv, y * 0.22) * 0.9)
    const f = fio < 0 ? 0 : fio > 1 ? 1 : fio
    for (let q = 0; q < 3; q += 1) {
      const cor = SAIA_RASA[q] + (SAIA_FUNDA[q] - SAIA_RASA[q]) * t
      s[q] = cor + (FIO_DA_AGUA[q] - cor) * f
    }
    const alfa = (0.9 - 0.42 * t) * passoSuave(0, 2.6, beira) * some
    s[5] = Math.max(alfa, f * 0.9)
  }
}

/**
 * Os riscos que descem para a água: fendas, largas na linha dela e finas em cima. Todas no mesmo rumo, de tamanhos
 * diferentes: em leque e iguais entre si elas viravam cílios, e a pedra virava um olho fechado.
 */
function porRiscos(c: ContextoDoCarimbo, cena: Cena, r: Rocha, pedra: Forma, agua: Ponto, tons: TonsDaRocha, k: number): void {
  const sorte = sorteioDaPeca(c.semente, 7900 + k * 17)
  const ladoX = -agua[1]
  const ladoY = agua[0]
  /** Até onde a pedra vai para a água, a tantos px do meio dela. */
  const ate = (ao: number): number => {
    let menor = Infinity
    for (const l of r.lados) {
      const cx = Math.cos(l.rumo)
      const cy = Math.sin(l.rumo)
      const desce = cx * agua[0] + cy * agua[1]
      if (desce > 0.1) menor = Math.min(menor, (l.beira - ao * (cx * ladoX + cy * ladoY)) / desce)
    }
    return menor
  }
  let largura = 0
  for (const l of r.lados) largura = Math.max(largura, Math.abs(Math.cos(l.rumo) * ladoX + Math.sin(l.rumo) * ladoY) * l.beira)
  if (largura < 9) return
  const dentro: Forma = { b: pedra.b, d: (x, y) => pedra.d(x, y) + 1 }
  const quantos = largura > 20 ? 4 : 3
  for (let i = 0; i < quantos; i += 1) {
    const ao = ((i + 0.5 + (sorte(i, 1) - 0.5) * 0.9) / quantos - 0.5) * 1.5 * largura
    const pe = ate(ao) - 0.8
    const comprido = (0.18 + 0.5 * sorte(i, 3) * sorte(i, 5)) * largura * 0.62 + 1.6
    const grosso = 0.45 + comprido * 0.07
    const torto = (sorte(i, 4) - 0.5) * 2.4
    const em = (lado: number, desce: number): Ponto => [r.x + ladoX * lado + agua[0] * desce, r.y + ladoY * lado + agua[1] * desce]
    const fenda = [em(ao - grosso, pe), em(ao + grosso, pe), em(ao + torto + 0.15, pe - comprido), em(ao + torto - 0.15, pe - comprido)]
    cena.partes.push(c.peca(dentroDe(poligono(fenda.map(([x, y]): Ponto => [x + 0.6, y + 0.3])), dentro), { classe: 'liso', rgb: tons[2] }, { bisel: 0, contorno: 0, alfa: 0.3, suave: 0.9, semente: 90 + i }))
    cena.partes.push(c.peca(dentroDe(poligono(fenda), dentro), { classe: 'liso', rgb: tons[0] }, { bisel: 0, contorno: 0, tom: 0.7, alfa: 0.72, suave: 0.8, semente: 95 + i }))
  }
}

export const carimbo = margem('pedra-de-margem', 'Pedra de margem', GRANITO)
export const ardosia = margem('pedra-de-margem-ardosia', 'Pedra de margem de ardósia', ARDOSIA)
export const terra = margem('pedra-de-margem-terra', 'Pedra de margem de terra', TERRA)

export const paleta: readonly Rgb[] = [...GRANITO, ...ARDOSIA, ...TERRA, SAIA_RASA, SAIA_FUNDA]
