/** O CIRCO (30/12/2026): o picadeiro com a serragem, a arquibancada em arco que fecha o anel em quatro, e o carroção-jaula. Tudo visto de cima. */
import { fbm, misturar, type Rgb } from '../../../ruido'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { sorte, VOLTA } from '../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { juntos, naMedida, porSombraEmCima, usoDe, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { CREME, daFeira, desbotada, emGomosDeLona, emTabuas, estrela, MADEIRA_ESCURA, OURO, TERRA } from './apoio'

// ---------- o picadeiro ----------

const PICADEIRO = naMedida(8, 8)
const R_DO_PICADEIRO = 218
const SERRAGEM: Rgb = [0xcc, 0x9e, 0x62]
const AREIA: Rgb = [0xd8, 0xc0, 0x90]

type JeitoDoPicadeiro = 'serragem' | 'estrela' | 'areia'

function picadeiroDe(jeito: JeitoDoPicadeiro): VersaoDaMaquina {
  return PICADEIRO.versao((o, _a, _b, { m }) => {
    const R = R_DO_PICADEIRO
    const chao = jeito === 'areia' ? AREIA : SERRAGEM
    o.sombra(elipse(0, 0, R, R), 9)
    o.bloco(elipse(0, 0, R - 8, R - 8), 0, 1.4, chao, 2, {
      camada: 1, contorno: 0.4,
      pincel: (x, y, s, _z, topo) => {
        if (!topo) return
        const d = Math.hypot(x, y)
        // A serragem revolvida: manchas largas, o risco das patas em volta e o grão solto.
        s[3] += 0.2 * fbm(x / 900 + 0.5, y / 900 + 0.5, 26, 3, 5511) + 0.1 * fbm(d / 340, Math.atan2(y, x) / VOLTA + 0.5, 30, 2, 5513)
        s[3] -= 0.2 * dentro(R - 40 - d, 26) - 0.1 * dentro(Math.abs(d - R * 0.62) - 13, 9)
      },
    })
    if (jeito === 'estrela') {
      o.chapa(estrela(0, 0, 132, 60, 5), 1.8, mais(m.pano, chao, 0.2), 10, { camada: 1, contorno: 0.4, pincel: (x, y, s) => { s[3] += 0.18 * fbm(x / 900 + 0.5, y / 900 + 0.5, 30, 2, 5521) } })
      o.chapa(estrela(0, 0, 98, 44, 5), 2.2, mais(CREME, chao, 0.2), 11, { camada: 1, contorno: 0.34 })
      o.chapa(anel(0, 0, 158, 158, 150, 150), 1.8, mais(m.pano, chao, 0.24), 12, { camada: 1, contorno: 0.36 })
    } else if (jeito === 'serragem') {
      o.chapa(anel(0, 0, 66, 66, 60, 60), 1.8, mais(CREME, chao, 0.34), 12, { camada: 1, contorno: 0.3 })
      o.chapa(estrela(0, 0, 44, 19, 8), 1.8, mais(m.pano, chao, 0.26), 13, { camada: 1, contorno: 0.36 })
    }
    // A mureta acolchoada em gomos das duas cores, com a entrada do lado da coxia e a de baixo.
    const mureta = anel(0, 0, R, R, R - 20, R - 20)
    const fechada = jeito === 'areia' ? mureta : menos(menos(mureta, caixa(-30, -R - 4, 30, -R + 34)), caixa(-26, R - 34, 26, R + 4))
    porSombraEmCima(o.em(4, 5), anel(0, 0, R - 18, R - 18, R - 26, R - 26), 1.6, 14, 1, 0.26)
    o.bloco(fechada, 0, 12, jeito === 'areia' ? mais(m.estrutura, CREME, 0.3) : m.pano, 20, { camada: 2, bisel: 5, contorno: 0.54, pincel: jeito === 'areia' ? emGomosDeLona(0, 0, 36, mais(m.estrutura, CREME, 0.12)) : emGomosDeLona(0, 0, 32, CREME) })
    if (jeito === 'areia') return
    for (let i = 0; i < 16; i += 1) {
      const a = ((i * 2 + 0.5) / 32) * VOLTA
      o.bloco(estrela(Math.cos(a) * (R - 10), Math.sin(a) * (R - 10), 6.6, 3, 5, a), 12, 13.4, OURO, 40 + i, { camada: 2, bisel: 0.9, contorno: 0.44, metal: 0.3 })
    }
  })
}
export const picadeiro: VersoesDaMaquina = { serragem: picadeiroDe('serragem'), estrela: picadeiroDe('estrela'), areia: picadeiroDe('areia') }

// ---------- a arquibancada em arco ----------

const ARCO = naMedida(8, 8)
/** O meio do anel é o canto de baixo à direita da pegada: quatro peças giradas em quartos fecham a volta. */
const MEIO: Ponto = [224, 224]
const R_DE_DENTRO = 252
const R_DE_FORA = 442
const DEGRAUS = 5
/** Entre um quarto e o vizinho fica a passagem, em px do arco de dentro. */
const FOLGA = 5

type JeitoDaArquibancada = 'madeira' | 'pedra' | 'almofadas'

/** O pedaço do anel do quarto, entre os raios dados e com `folga` px de cada ponta reta. */
const setor = (r0: number, r1: number, folga: number): Forma => ({
  b: [MEIO[0] - r1, MEIO[1] - r1, MEIO[0] - folga, MEIO[1] - folga],
  d: (x, y) => {
    const d = Math.hypot(x - MEIO[0], y - MEIO[1])
    return Math.max(d - r1, r0 - d, x - MEIO[0] + folga, y - MEIO[1] + folga)
  },
})
/** O corredor que sobe pelo meio do quarto. */
const CORREDOR = barra(MEIO[0] - Math.SQRT1_2 * (R_DE_DENTRO - 20), MEIO[1] - Math.SQRT1_2 * (R_DE_DENTRO - 20), MEIO[0] - Math.SQRT1_2 * (R_DE_FORA + 20), MEIO[1] - Math.SQRT1_2 * (R_DE_FORA + 20), 40)

function arquibancadaDe(jeito: JeitoDaArquibancada): VersaoDaMaquina {
  return ARCO.versao((o, _a, _b, { m }) => {
    const largo = (R_DE_FORA - R_DE_DENTRO) / DEGRAUS
    const dePedra = jeito === 'pedra'
    const base: Cor = dePedra ? mais(m.estrutura, CREME, 0.1) : m.estrutura
    o.sombra(setor(R_DE_DENTRO, R_DE_FORA, FOLGA), 16, 0.24)
    for (let i = 0; i < DEGRAUS; i += 1) {
      const [r0, r1] = [R_DE_DENTRO + i * largo, R_DE_DENTRO + (i + 1) * largo]
      const z = 3 + i * 4
      const assentos = 14 + i * 2
      // Cada degrau é uma laje mais alta e mais clara; a sombra do de trás cai no da frente.
      o.bloco(setor(r0, R_DE_FORA, FOLGA), i === 0 ? 0 : z - 4, z, mais(base, dePedra ? [0xf0, 0xe6, 0xd2] : CREME, 0.05 + i * 0.055), 10 + i, {
        camada: 1, bisel: 2.4, contorno: 0.5,
        pincel: (x, y, s, _z, topo) => {
          if (!topo) return
          const [dx, dy] = [x - MEIO[0], y - MEIO[1]]
          const [d, u] = [Math.hypot(dx, dy), (Math.atan2(-dy, -dx) / (VOLTA / 4)) * assentos]
          const t = Math.floor(u)
          const junta = Math.min(u - t, t + 1 - u) * ((d * VOLTA) / 4 / assentos)
          s[3] += (sorte(t + i * 41) - 0.5) * (dePedra ? 0.12 : 0.09)
          if (dePedra) s[3] -= 0.2 * dentro(junta - 0.6, 1)
          else s[3] -= 0.16 * dentro(Math.abs(naRepeticao(d - r0, largo / 3) - largo / 6) - largo / 6 + 0.7, 1)
          if (i < DEGRAUS - 1) s[3] -= 0.3 * dentro(r1 - 6 - d, 6)
        },
      })
      if (dePedra) continue
      // O banco corrido de cada degrau, na cor do pano ou com as almofadas soltas.
      const banco = menos(setor(r0 + largo * 0.4, r1 - 4, FOLGA + 5), CORREDOR)
      if (jeito === 'madeira') {
        o.bloco(banco, z, z + 5, i % 2 === 0 ? m.pano : CREME, 30 + i, { camada: 2, bisel: 2.4, contorno: 0.5, pincel: (x, y, s, _z, topo) => { if (topo) s[3] -= 0.12 * dentro(Math.abs(Math.hypot(x - MEIO[0], y - MEIO[1]) - r0 - largo * 0.66) - 0.7, 1) } })
        continue
      }
      o.bloco(banco, z, z + 3, mais(base, MADEIRA_ESCURA, 0.12), 30 + i, { camada: 2, bisel: 1.8, contorno: 0.48 })
      const meio = r0 + largo * 0.66
      const quantas = Math.round((meio * VOLTA) / 4 / 34)
      for (let j = 0; j < quantas; j += 1) {
        const a = ((j + 0.5) / quantas) * (Math.PI / 2)
        if (Math.abs(a - Math.PI / 4) * meio < 34 || sorte(j * 7 + i * 31) < 0.14) continue
        const q = o.em(MEIO[0] - Math.cos(a) * meio, MEIO[1] - Math.sin(a) * meio, a + (sorte(j + i * 17) - 0.5) * 0.2)
        const cor = [m.pano, CREME, daFeira(1), m.pano][Math.floor(sorte(j * 3 + i * 11) * 4)]
        q.bloco(caixa(-9, -12, 9, 12, 4), z + 3, z + 7, cor, 100 + i * 30 + j, { camada: 2, bisel: 3, contorno: 0.48 })
      }
    }
    // Os degraus estreitos do corredor e o guarda-corpo do alto.
    for (let i = 0; i < DEGRAUS * 2; i += 1) {
      const r = R_DE_DENTRO + 10 + (i * (R_DE_FORA - R_DE_DENTRO - 14)) / (DEGRAUS * 2)
      const q = o.em(MEIO[0] - Math.SQRT1_2 * r, MEIO[1] - Math.SQRT1_2 * r, Math.PI / 4)
      q.bloco(caixa(-8, -16, 8, 16, 1.6), 3 + i * 2, 5 + i * 2, dePedra ? mais(base, CREME, 0.3) : mais(m.estrutura, CREME, 0.36), 300 + i, { camada: 3, bisel: 1.6, contorno: 0.48 })
    }
    o.bloco(setor(R_DE_FORA - 7, R_DE_FORA, FOLGA), 22, 27, dePedra ? base : m.pano, 330, { camada: 3, bisel: 2.2, contorno: 0.52 })
  })
}
export const arquibancadaEmArco: VersoesDaMaquina = { madeira: arquibancadaDe('madeira'), pedra: arquibancadaDe('pedra'), almofadas: arquibancadaDe('almofadas') }

// ---------- o carroção-jaula ----------

const JAULA = naMedida(3, 1.6)
type Bicho = 'leao' | 'urso' | 'vazia'
const JUBA: Rgb = [0x9c, 0x5a, 0x2c]
const PELO_DO_LEAO: Rgb = [0xd6, 0xa2, 0x58]
const PELO_DO_URSO: Rgb = [0x76, 0x54, 0x3e]

/** O bicho deitado, visto de cima, com a cabeça para a direita. */
function porBicho(o: Obra, bicho: 'leao' | 'urso', n: number): void {
  const pelo = bicho === 'leao' ? PELO_DO_LEAO : PELO_DO_URSO
  const q = o.em(-3, 1, -0.06)
  porSombraEmCima(q.em(3, 4), elipse(-6, 0, 36, 19), 9, n, 3, 0.34)
  if (bicho === 'leao') q.bloco(uniao(barra(-36, 4, -52, 14, 4), elipse(-54, 16, 5, 4)), 10, 12, mais(pelo, JUBA, 0.3), n + 1, { camada: 3, bisel: 1.4, contorno: 0.46 })
  for (const [i, [x, y]] of ([[14, -18], [16, 18], [-26, -19], [-24, 20]] as const).entries()) q.bloco(elipseGirada(x, y, 13, 6, i % 2 === 0 ? -0.3 : 0.3), 10, 13, mais(pelo, MADEIRA_ESCURA, 0.14), n + 2 + i, { camada: 3, bisel: 2.4, contorno: 0.48 })
  q.bloco(uniao(elipse(-22, 0, 20, 18), elipse(4, 0, 24, 15)), 10, 20, pelo, n + 7, { camada: 3, bisel: 6, contorno: 0.5, pincel: (x, y, s) => { s[3] += 0.12 * fbm(x / 500 + 0.5, y / 500 + 0.5, 34, 2, 5531) } })
  if (bicho === 'leao') {
    q.bloco({ b: [8, -23, 54, 23], d: (x, y) => { const a = Math.atan2(y, x - 30); return Math.hypot(x - 30, y) - 18.5 - 2.6 * Math.sin(a * 11) } }, 16, 22, JUBA, n + 9, { camada: 3, bisel: 4, contorno: 0.52, pincel: (x, y, s) => { s[3] += 0.14 * Math.sin(Math.atan2(y, x - 30) * 22) } })
  }
  q.bloco(uniao(elipse(33, 0, 12, 10.6), elipse(43, 0, 7, 6)), 22, 27, bicho === 'leao' ? misturar(pelo, CREME, 0.24) : pelo, n + 11, { camada: 3, bisel: 3.4, contorno: 0.5 })
  for (const l of [-1, 1]) {
    q.bloco(elipse(25, l * 9.4, 4.4, 4), 24, 28, mais(pelo, MADEIRA_ESCURA, 0.2), n + 13 + l, { camada: 3, bisel: 1.6, contorno: 0.48 })
    q.chapa(elipse(38, l * 4.2, 1.5, 1.5), 27.4, [0x2a, 0x20, 0x1c], n + 16 + l, { camada: 3, contorno: 0.1 })
  }
  q.chapa(elipse(48.6, 0, 2.4, 2.8), 27.4, [0x3a, 0x28, 0x24], n + 19, { camada: 3, contorno: 0.2 })
}

function jaula(bicho: Bicho): VersaoDaMaquina {
  return JAULA.versao((o, a, b, { m }) => {
    const gasta = bicho === 'vazia'
    const [x, y] = [a - 7, b - 11]
    const pano = gasta ? desbotada(m.pano, 0.4) : m.pano
    const ouro = gasta ? desbotada(OURO) : OURO
    const uso = usoDe(gasta ? 'gasta' : 'nova', 41)
    o.sombra(caixa(-x, -y, x, y, 3), 26)
    for (const [i, rx] of [-x + 22, x - 22].entries()) {
      for (const l of [-1, 1]) {
        o.bloco(caixa(rx - 17, l * (y + 5) - 4.4, rx + 17, l * (y + 5) + 4.4, 4), 0, 12, m.estrutura, 4 + i * 3 + l, { camada: 1, bisel: 2, contorno: 0.54, pincel: (u, _v, s, _z, topo) => { if (topo) s[3] += 0.2 - 0.02 * Math.abs(u - rx) } })
        o.bloco(elipse(rx, l * (y + 5), 5, 4.4), 12, 14, ouro, 12 + i * 3 + l, { camada: 1, bisel: 1.6, contorno: 0.48, metal: 0.3 })
      }
    }
    o.bloco(caixa(-x, -y, x, y, 3), 6, 9, mais(m.estrutura, CREME, 0.14), 20, { camada: 2, bisel: 1.6, contorno: 0.52, pincel: juntos(emTabuas(9, 21), (_u, _v, s) => { puxar(s, TERRA, 0.24) }, uso) })
    // A palha do chão, mais funda num canto.
    for (let i = 0; i < 26; i += 1) {
      const [px, py] = [(sorte(i * 5 + 2) - 0.5) * (x * 1.7), (sorte(i * 5 + 3) - 0.5) * (y * 1.6)]
      o.em(px, py, sorte(i * 5 + 4) * 3).chapa(caixa(-9, -1, 9, 1, 1), 9.2, misturar([0xda, 0xbc, 0x74], TERRA, sorte(i) * 0.4), 24 + i, { camada: 2, contorno: 0.24 })
    }
    if (bicho !== 'vazia') porBicho(o, bicho, 60)
    else o.bloco(uniao(elipse(-30, 8, 12, 9), elipse(-30, 8, 9, 6)), 9, 13, [0x8a, 0x92, 0x96], 60, { camada: 3, bisel: 2.4, contorno: 0.5, metal: 0.2 })
    // As grades de cima, com o vão da porta aberto na vazia, e a moldura pintada.
    for (let i = 0; i < 11; i += 1) {
      const gx = -x + 9 + (i * (2 * x - 18)) / 10
      if (gasta && (i === 8 || i === 9)) continue
      o.bloco(caixa(gx - 1.5, -y + 3, gx + 1.5, y - 3, 1), 34, 36, [0x6e, 0x72, 0x78], 100 + i, { camada: 5, bisel: 0.9, contorno: 0.46, metal: 0.3, pincel: uso })
    }
    const moldura = menos(caixa(-x - 1, -y - 1, x + 1, y + 1, 5), caixa(-x + 8, -y + 8, x - 8, y - 8, 3))
    o.bloco(moldura, 30, 38, pano, 120, { camada: 5, bisel: 2.4, contorno: 0.56, pincel: juntos((u, v, s, _z, topo) => { if (topo) puxar(s, rgbDe(ouro), 0.9 * dentro(Math.abs(Math.max(Math.abs(u) - x, Math.abs(v) - y) + 3.4) - 1, 1)) }, uso) })
    for (const lx of [-1, 1]) for (const ly of [-1, 1]) o.bloco(elipse(lx * (x - 4), ly * (y - 4), 6.4, 6.4), 38, 44, ouro, 126 + lx + ly * 3, { camada: 5, bisel: 2.6, contorno: 0.52, metal: 0.34, pincel: uso })
    // A lança do carroção, para quem o puxa.
    o.bloco(poligono([[-x - 1, -4], [-x - 6, -3], [-x - 6, 3], [-x - 1, 4]]), 6, 12, m.estrutura, 140, { camada: 2, bisel: 1, contorno: 0.5 })
  })
}
export const jaulaDoCirco: VersoesDaMaquina = { leao: jaula('leao'), urso: jaula('urso'), vazia: jaula('vazia') }
