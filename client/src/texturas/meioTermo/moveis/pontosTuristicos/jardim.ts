/** O JARDIM (30/12/2026): a fonte que dança e as versões grandes do coreto, que se juntam à de sempre. Tudo visto de cima. */
import { fbm, misturar, type Rgb } from '../../../ruido'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { ESPUMA, porPonteira, sorte, VOLTA } from '../basesNoCeu/apoio'
import { beira, mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { caixa, elipse, elipseGirada, uniao, type Forma } from '../formas'
import { juntos, naCupula, naMedida, porRachadura, porSombraEmCima, usoDe, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { CREME, deFerro, emRoda, estrela, MATO, OURO, porMato, regular, TERRA } from './apoio'

// ---------- a fonte dançante ----------

const FONTE = naMedida(5, 5)
const R_DA_FONTE = 132
const JATOS = 8
const AGUA: Rgb = [0x5a, 0xa8, 0xb8]
const FUNDO_DA_AGUA: Rgb = [0x3c, 0x74, 0x8c]
const BRANCO: Rgb = [0xff, 0xff, 0xff]

type JeitoDaFonte = 'redonda' | 'estrela' | 'seca'
const bacia = (jeito: JeitoDaFonte, folga: number): Forma => (jeito === 'estrela' ? estrela(0, 0, R_DA_FONTE - folga * 1.3, (R_DA_FONTE - folga * 1.3) * 0.76, 8, 0) : elipse(0, 0, R_DA_FONTE - folga, R_DA_FONTE - folga))

/** O jato visto de cima: a base borbulhando, o leque que cai para fora e os pingos. `q` olha para fora da fonte. */
function porJato(q: Obra, k: number, n: number): void {
  q.chapa(elipse(6 * k, 0, 24 * k, 15 * k), 9, mais(ESPUMA, AGUA, 0.3), n, { camada: 4, alfa: 0.4, contorno: 0, bisel: 0, suave: 7 })
  q.chapa(uniao(elipse(0, 0, 9 * k, 7.4 * k), elipse(12 * k, 0, 12 * k, 8.6 * k)), 14, ESPUMA, n + 1, { camada: 4, alfa: 0.86, contorno: 0.14, bisel: 2.4, suave: 1.6, pincel: (x, y, s) => { s[3] += 0.12 * Math.sin(x * 0.9) * Math.cos(y * 1.1) } })
  q.chapa(elipse(4 * k, -1.6 * k, 6 * k, 4 * k), 18, BRANCO, n + 2, { camada: 4, alfa: 0.9, contorno: 0, suave: 1.4 })
  for (const [i, [x, y, r]] of ([[27, -7, 2.6], [31, 5, 2.2], [23, 10, 1.8], [35, -2, 1.7]] as const).entries()) q.chapa(elipse(x * k, y * k, r * k, r * k), 12, BRANCO, n + 3 + i, { camada: 4, alfa: 0.86, contorno: 0.1 })
}

function fonte(jeito: JeitoDaFonte): VersaoDaMaquina {
  const seca = jeito === 'seca'
  const raioDosJatos = jeito === 'estrela' ? 70 : 74
  return FONTE.versao((o, _a, _b, { m }) => {
    const uso = usoDe(seca ? 'gasta' : 'nova', 17)
    o.sombra(bacia(jeito, 0), 13)
    // A borda de pedra em blocos, com a pingadeira clara, e a água funda ou o fundo rachado.
    o.bloco(bacia(jeito, 0), 0, 12, m.estrutura, 2, {
      camada: 1, bisel: 4, contorno: 0.54,
      pincel: juntos((x, y, s, _z, topo) => {
        if (!topo) return
        const [d, u] = [Math.hypot(x, y), (Math.atan2(y, x) / VOLTA + 0.5) * 32]
        s[3] += (sorte(Math.floor(u) + 61) - 0.5) * 0.12 - 0.2 * dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * ((d * VOLTA) / 32) - 0.7, 1.1)
      }, uso),
    })
    o.bloco(beira(bacia(jeito, 15), 5, -1), 12, 14, mais(m.estrutura, CREME, 0.4), 4, { camada: 1, bisel: 1.6, contorno: 0.46 })
    porSombraEmCima(o.em(6, 7), bacia(jeito, 20), 5, 5, 1, 0.1)
    o.chapa(bacia(jeito, 20), 12.4, seca ? misturar(rgbDe(m.estrutura), TERRA, 0.4) : FUNDO_DA_AGUA, 6, {
      camada: 2, contorno: 0.6,
      pincel: seca ? (x, y, s) => { s[3] += 0.2 * fbm(x / 700 + 0.5, y / 700 + 0.5, 30, 3, 5611) - 0.1; puxar(s, MATO, 0.5 * Math.max(0, fbm(x / 700 + 0.5, y / 700 + 0.5, 14, 2, 5613) - 0.52) * 3) } : (x, y, s) => {
        const d = Math.hypot(x, y)
        puxar(s, AGUA, 0.86 - 0.5 * Math.max(0, (d - 60) / 60))
        // As rodas que os jatos fazem na água.
        const perto = Math.min(...emRoda(JATOS, raioDosJatos).map(([jx, jy]) => Math.hypot(x - jx, y - jy)))
        s[3] += 0.12 * Math.sin(perto * 0.42) * Math.max(0, 1 - perto / 46) + 0.1 * fbm(x / 700 + 0.5, y / 700 + 0.5, 36, 2, 5617)
      },
    })
    for (const [i, [x, y]] of emRoda(JATOS, raioDosJatos).entries()) o.bloco(elipse(x, y, 6.4, 6.4), 12.6, 16, OURO, 20 + i, { camada: 3, bisel: 2, contorno: 0.5, metal: 0.3, pincel: uso })
    // A taça do meio, com a água que transborda.
    porSombraEmCima(o.em(5, 6), elipse(0, 0, 39, 39), 13, 30, 3, 0.28)
    o.bloco(elipse(0, 0, 38, 38), 13, 26, m.estrutura, 32, { camada: 3, bisel: 4, contorno: 0.54, pincel: juntos((x, y, s, _z, topo) => { if (topo) s[3] -= 0.18 * dentro(Math.abs(naRepeticao((Math.atan2(y, x) / VOLTA) * 16, 1) - 0.5) * 14 - 6.2, 1.2) }, uso) })
    o.chapa(elipse(0, 0, 30, 30), 26.4, seca ? misturar(rgbDe(m.estrutura), TERRA, 0.5) : AGUA, 34, { camada: 3, contorno: 0.5, ...(seca ? {} : { pincel: naCupula(0, 0, 40, 40, undefined, 0.2, 40) }) })
    o.bloco(elipse(0, 0, 13, 13), 26, 40, m.pano, 36, { camada: 3, bisel: 3.4, contorno: 0.54, metal: 0.2, pincel: uso })
    o.bloco(estrela(0, 0, 10, 4.6, 8), 40, 43, OURO, 38, { camada: 3, bisel: 1.6, contorno: 0.48, metal: 0.36 })
    if (seca) {
      porRachadura(o, [[-92, 28], [-70, 40], [-62, 60], [-40, 70]], 12.8, 40, { camada: 3, r: 1.8 })
      porMato(o, [[72, 58], [88, 34], [-60, -78], [20, 98], [-104, -36]], 13, 13, 50, 4)
    }
  }, seca ? {} : {
    pecas: [
      ...Array.from({ length: JATOS }, (_, i) => {
        const a = (i / JATOS) * VOLTA
        const [co, si] = [Math.cos(a), Math.sin(a)]
        return {
          desenhar: (o: Obra) => porJato(o.em(co * raioDosJatos, si * raioDosJatos, a), jeito === 'estrela' ? 1.05 : 1.3, 60 + i * 8),
          animacao: FONTE.anda(-co * 26, -si * 26, 2.6, (i % 2) * 0.5 + (i % 4) * 0.06),
          efeito: 'agua' as const,
        }
      }),
      { desenhar: (o: Obra) => { for (let i = 0; i < 5; i += 1) porJato(o.em(0, 0, (i / 5) * VOLTA + 0.3), 0.95, 140 + i * 8) }, animacao: FONTE.gira(0, 0, 11), efeito: 'agua' as const },
    ],
  })
}
export const fonteDancante: VersoesDaMaquina = { redonda: fonte('redonda'), estrela: fonte('estrela'), seca: fonte('seca') }

// ---------- o coreto ----------

const CORETO = naMedida(5, 5)
const R_DO_CORETO = 128
const GIRO = Math.PI / 8
const oito = (r: number): Forma => regular(8, r, GIRO)

function coreto(jeito: 'grande' | 'deFerro'): VersaoDaMaquina {
  const ferro = jeito === 'deFerro'
  return CORETO.versao((o, _a, _b, { m }) => {
    const telhado: Cor = ferro ? mais(m.telhado, [0x74, 0x9a, 0x86], 0.6) : m.telhado
    const daColuna: Cor = ferro ? mais(deFerro(m.madeira), [0x4c, 0x6a, 0x60], 0.4) : mais(m.madeira, CREME, 0.5)
    o.sombra(oito(R_DO_CORETO), 12)
    o.sombra(oito(98), 76, 0.24, true)
    // Os degraus da frente, o pódio de pedra e o assoalho.
    for (let i = 0; i < 3; i += 1) o.bloco(caixa(-34, 100, 34, 136 - i * 8, 2), i * 3, 3 + i * 3, mais(m.pedra, CREME, 0.1 + i * 0.1), 2 + i, { camada: 1, bisel: 2, contorno: 0.52 })
    o.bloco(oito(R_DO_CORETO), 0, 12, m.pedra, 6, { camada: 1, bisel: 3.4, contorno: 0.54, pincel: (x, y, s, _z, topo) => { if (topo) s[3] -= 0.18 * dentro(Math.abs(naRepeticao((Math.atan2(y, x) / VOLTA) * 24 + 0.5, 1) - 0.5) * 32 - 15.2, 1.2) } })
    o.chapa(oito(R_DO_CORETO - 13), 12.4, m.madeira, 8, { camada: 1, contorno: 0.5, pincel: (x, y, s) => { const u = Math.floor(naRepeticao(Math.atan2(y, x) + GIRO, VOLTA) / (VOLTA / 8)); const a = u * (VOLTA / 8); s[3] += (u % 2 === 0 ? 0.05 : -0.05) - 0.18 * dentro(Math.abs(naRepeticao(x * Math.cos(a) + y * Math.sin(a), 11) - 5.5) - 4.9, 1) } })
    porSombraEmCima(o.em(9, 12), oito(100), 13, 10, 1, 0.34)
    // A grade em volta, com o vão da escada, e as oito colunas.
    const vao = caixa(-30, 60, 30, 140)
    const grade = beira(oito(R_DO_CORETO - 9), 5, -1)
    o.bloco({ b: grade.b, d: (x, y) => Math.max(grade.d(x, y), -vao.d(x, y)) }, 22, 26, ferro ? daColuna : CREME, 12, { camada: 2, bisel: 1.8, contorno: 0.52, metal: ferro ? 0.2 : 0 })
    for (const [i, [x, y]] of emRoda(8, R_DO_CORETO - 11, GIRO).entries()) {
      o.bloco(elipse(x, y, ferro ? 6.4 : 8, ferro ? 6.4 : 8), 12, 40, daColuna, 14 + i, { camada: 3, bisel: 2.6, contorno: 0.54, metal: ferro ? 0.2 : 0 })
      if (ferro) o.bloco(elipse(x, y, 3.6, 3.6), 40, 44, OURO, 24 + i, { camada: 3, bisel: 1.6, contorno: 0.46, metal: 0.34 })
    }
    // O telhado de oito águas, com as nervuras douradas e a lanterna.
    const r = 104
    const aguas = (raio: number, n: number, lista: boolean) => juntos((x, y, s, _z, topo) => {
      if (!topo) return
      const u = naRepeticao(Math.atan2(y, x) + GIRO, VOLTA) / (VOLTA / 8)
      const a = Math.floor(u) * (VOLTA / 8)
      const [aoLongo, deLado] = [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)]
      s[3] -= 0.36 * (0.79 * Math.cos(a) + 0.61 * Math.sin(a)) - 0.04
      if (lista && naRepeticao(Math.floor((deLado + 9) / 18), 2) === 1) puxar(s, CREME, 0.9)
      s[3] -= (lista ? 0.1 : 0.2) * dentro(Math.abs(naRepeticao(aoLongo + n, 13) - 6.5) - 5.8, 1)
      puxar(s, OURO, dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * (VOLTA / 8) * Math.hypot(x, y) - 1.8 * (raio > 60 ? 1 : 0.7), 1))
    })
    o.bloco(oito(r + 3), 58, 62, ferro ? daColuna : OURO, 40, { camada: 5, bisel: 2.4, contorno: 0.54, metal: 0.24 })
    o.bloco(oito(r - 2), 62, 72, telhado, 42, { camada: 5, bisel: 2.4, contorno: 0.5, pincel: aguas(r, 0, !ferro) })
    porSombraEmCima(o.em(6, 8), oito(42), 73, 44, 5, 0.32)
    o.bloco(oito(38), 72, 84, ferro ? daColuna : CREME, 46, { camada: 6, bisel: 2.6, contorno: 0.54 })
    o.bloco(oito(42), 84, 92, telhado, 48, { camada: 6, bisel: 2.2, contorno: 0.54, pincel: aguas(42, 5, false) })
    porPonteira(o, 0, 0, 6.4, 92, OURO, 52, 7)
    if (ferro) for (const [i, [x, y]] of emRoda(8, r - 3, GIRO).entries()) o.bloco(uniao(elipse(x, y, 5, 5), elipseGirada(x * 1.05, y * 1.05, 6, 2.6, Math.atan2(y, x))), 72, 77, OURO, 60 + i, { camada: 6, bisel: 1.8, contorno: 0.5, metal: 0.34 })
  })
}
export const coretosGrandes: VersoesDaMaquina = { grande: coreto('grande'), deFerro: coreto('deFerro') }
