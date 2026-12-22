/**
 * As VERSÕES da CABANA REDONDA (22/12/2026, item 16 do goal): a de palha, a da coroa de estacas pontudas e a com neve nas
 * emendas. A de partida (a de tábuas) é o `montarCabanaRedonda` de `../cabanaRedonda.ts`.
 *
 * O meio do telhado muda junto: o bico de metal na de tábuas, o molho amarrado na de palha e, na de estacas, o furo da fumaça
 * com as varas cruzadas. É ele que o olho procura primeiro numa roda, então quatro meios diferentes são quatro cabanas.
 */
import { hash, limitar01, misturar, rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { capsula } from '../formas'
import { ruido, type Cena, type Textura } from '../motor'
import { liso, luzNaCoisa, noTamanho } from '../apoioDosLivrosEPapeis'
import { disco } from '../apoioDasReferencias'
import { porTom } from '../apoioDaRuinaDePedra'
import { semEstourar } from '../apoioDosFardosSacosEVasos'
import { arcoDePedra, luzDaQueda, novoPonto, redonda, VOLTA } from '../apoioDasTorresECabana'
import { LADO_DA_CABANA, madeiraDaCabana, porCabanaDeTabuas, porEstaca, sombraDaCabana, texturaDoLeque, type Leque } from '../cabanaRedonda'
import type { TonsDaPedra } from '../pedraPartida'
import type { VersoesDesenhadas } from '.'

const naRegua = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, cena) => noTamanho(c, cena, [LADO_DA_CABANA, LADO_DA_CABANA], (nova) => desenhar(c, nova))

// ---------- a de palha ----------

const PALHA: TonsDaPedra = [rgb('#7f6438'), rgb('#b09252'), rgb('#dcc179')]
const CORDA: TonsDaPedra = [rgb('#6b563a'), rgb('#93774f'), rgb('#c4a878')]

/** Até onde cada camada de colmo vai, de cima para baixo (px). */
const COLMO: readonly number[] = [31, 57, 82, 105]

/** O colmo: camadas de fios que saem do meio, de beira desfiada, cada uma na sombra da de cima. */
function texturaDoColmo(c: ContextoDoMovel): Textura {
  const planta = redonda()
  const p = novoPonto()
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const cai = luzDaQueda(0.8, 2.1)
  return (_u, _v, x, y, _p, s, escala) => {
    planta.ler(x, y, p)
    const r = p.desce
    const olha = p.nx * lx + p.ny * ly
    // Lido no próprio círculo, o fio fecha a volta sem emenda.
    const daAgua = 0.1 + cai(olha)
    let resta = 1
    let tom = 0
    let sombra = 0
    for (let j = 0; j < COLMO.length; j += 1) {
      const raio = COLMO[j]
      const vx = p.nx * raio
      const vy = p.ny * raio
      const fio = ruido(vx * 0.52 + j * 13, vy * 0.52 + j * 7)
      const molho = ruido(vx * 0.13 + j * 5, vy * 0.13 + 3)
      const ponta = raio + 6 * fio + 9 * molho
      const cobre = limitar01((ponta - r) * escala * 0.8 + 0.5)
      if (cobre > 0) {
        const doFio = 1.15 * fio + 0.85 * ruido(vx * 1.05 + j * 3, vy * 1.05 + r * 0.05) + 0.9 * molho
        let aqui = daAgua + doFio + 0.35 * ruido(r * 0.12 + j, vx * 0.2 + vy * 0.2) - sombra
        const ate = ponta - r
        if (ate < 5) aqui += 0.4 * (1 - ate / 5)
        const peso = cobre * resta
        tom += aqui * peso
        resta -= peso
        if (cobre >= 1) break
      }
      const larga = 9 - 4.4 * olha
      sombra = r - ponta < larga ? 1.15 * (1 - Math.max(0, r - ponta) / larga) : 0
    }
    s[5] = 1 - resta
    if (resta >= 1) return
    porTom(s, PALHA, tom / (1 - resta), 1)
    semEstourar(s)
  }
}

/** Uma volta de corda em cima do colmo, torcida. */
function porVoltaDeCorda(c: ContextoDoMovel, cena: Cena, raio: number, meia: number): void {
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const planta = redonda()
  const p = novoPonto()
  const torcidas = Math.round((VOLTA * raio) / 4.6)
  cena.partes.push(
    c.peca(arcoDePedra(0, 0, raio - meia, raio + meia, 0, VOLTA), liso(CORDA[1]), {
      bisel: 0,
      contorno: 0.2,
      semente: 21,
      projeta: { dist: 1.8, forca: 0.42, suave: 1 },
      textura: (_u, _v, x, y, _p, s) => {
        planta.ler(x, y, p)
        const q = (p.desce - raio) / meia
        const w = (p.ao / VOLTA) * torcidas + q * 0.34
        const naTorcida = Math.abs(w - Math.floor(w) - 0.5) * 2
        porTom(s, CORDA, 0.35 + 1.1 * q * (p.nx * lx + p.ny * ly) - 0.95 * naTorcida * naTorcida, 1)
      },
    }),
  )
}

function porDePalha(c: ContextoDoMovel, cena: Cena): void {
  const madeira = madeiraDaCabana(c)
  sombraDaCabana(c, cena, 103)
  cena.partes.push(c.peca(disco(0, 0, 113), { classe: 'palha', rgb: PALHA[1] }, { bisel: 0, contorno: 0, tabua: 0, semente: 3, textura: texturaDoColmo(c) }))
  // As varas que seguram o colmo, amarradas nas duas voltas de corda.
  for (let i = 0; i < 8; i += 1) {
    const ang = ((i + 0.3 + 0.36 * (hash(i, 1, 4891) - 0.5)) / 8) * VOLTA
    porEstaca(c, cena, madeira, { de: 10, ate: 88 + 9 * hash(i, 2, 4891), ang, meia: 2.4, bico: 0, sem: 40 + i }, 2.2)
  }
  porVoltaDeCorda(c, cena, 40, 1.9)
  porVoltaDeCorda(c, cena, 71, 1.9)
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const molho = redonda()
  const p = novoPonto()
  cena.partes.push(
    c.peca(disco(0, 0, 15), { classe: 'palha', rgb: PALHA[1] }, {
      bisel: 0,
      contorno: 0,
      semente: 5,
      projeta: { dist: 4, forca: 0.46, suave: 1.8 },
      textura: (_u, _v, x, y, _p, s, escala) => {
        molho.ler(x, y, p)
        const fio = ruido(p.nx * 5.5 + 3, p.ny * 5.5 + 9)
        s[5] = limitar01((11.5 + 6 * fio - p.desce) * escala + 0.5)
        porTom(s, PALHA, 0.4 + 0.9 * (p.nx * lx + p.ny * ly) + 1.2 * fio + (p.desce < 5 ? -0.35 : 0), 1)
        semEstourar(s)
      },
    }),
  )
  porVoltaDeCorda(c, cena, 6.4, 1.9)
}

// ---------- a de estacas ----------

function porComEstacas(c: ContextoDoMovel, cena: Cena): void {
  const madeira = madeiraDaCabana(c)
  const tora: TonsDaPedra = [misturar(madeira[0], rgb('#4a3626'), 0.4), misturar(madeira[1], rgb('#75563b'), 0.4), misturar(madeira[2], rgb('#a98a62'), 0.35)]
  sombraDaCabana(c, cena, 96)
  const quantas = 28
  for (let i = 0; i < quantas; i += 1) {
    const h = (k: number): number => hash(i, k, 4901) - 0.5
    const comprida = i % 2 === 0
    porEstaca(c, cena, tora, { de: 72, ate: (comprida ? 111.5 : 103) + h(1) * (comprida ? 1 : 6), ang: ((i + h(2) * 0.3) / quantas) * VOLTA, meia: 6 + h(3) * 1.2, bico: 13 + 4 * h(4), sem: 90 + i }, 2.4)
  }
  porVoltaDeCorda(c, cena, 88, 2.2)
  const camadas: Leque['camadas'] = [{ raio: 47, largura: 13.5, desigual: 9 }, { raio: 81, largura: 14.5, desigual: 9 }]
  cena.partes.push(c.peca(disco(0, 0, 86), c.m.madeira, { bisel: 0, contorno: 0, tabua: 0, semente: 3, projeta: { dist: 6, forca: 0.5, suave: 2.2 }, textura: texturaDoLeque({ camadas, luz: luzNaCoisa(c.giro, 0), tons: madeira, sem: 61 }) }))
  // O furo da fumaça, e as varas da armação que se cruzam em cima dele.
  cena.partes.push(c.peca(disco(0.5, 0.5, 13), liso([0x3c, 0x31, 0x2a]), { bisel: 0, contorno: 0, suave: 3, semente: 6, textura: (_u, _v, x, y, _p, s) => { s[3] += 0.3 * ruido(x * 0.3, y * 0.3) } }))
  for (let i = 0; i < 5; i += 1) {
    const ang = (i / 5) * VOLTA + 0.5 + 0.5 * (hash(i, 7, 4901) - 0.5)
    const [co, si] = [Math.cos(ang), Math.sin(ang)]
    // Cada vara passa rente ao meio, e não por ele: assim as cinco fazem o nó torto de uma armação amarrada.
    const lado = 3.4
    const forma = capsula(-co * 17 - si * lado, -si * 17 + co * lado, co * (25 + 5 * hash(i, 8, 4901)) - si * lado, si * (25 + 5 * hash(i, 8, 4901)) + co * lado, 2.3)
    cena.partes.push(c.peca(forma, liso(tora[2]), { bisel: 2.3, contorno: 0.2, eixo: ang, semente: 110 + i, projeta: { dist: 2.6, forca: 0.44, suave: 1.1 }, textura: (_u, _v, x, y, _p, s) => { s[3] += 0.5 * ruido((x * co + y * si) * 0.07 + i * 5, (y * co - x * si) * 1.1) - 0.12 } }))
  }
  porVoltaDeCorda(c, cena, 5.6, 1.8)
}

// ---------- a com neve ----------

/**
 * A neve que o vento deixou no degrau de cada camada: montes de beira redonda, grossos aqui e nenhum ali, que passam por cima
 * das frestas. Quando cada tábua recortava a dela, a neve lia como furo por onde se via um chão claro.
 */
const naEmenda: Leque['neve'] = (camada, vx, vy, r, doDegrau) => {
  const solta = 5 * ruido(vx * r * 0.09 + 40, vy * r * 0.09 + 11)
  if (camada === 0) return 21 + 14 * ruido(vx * 1.4 + 9, vy * 1.4 + 5) + solta - r
  return 2 + 46 * ruido(vx * 1.9 + camada * 7 + 3, vy * 1.9 + camada * 5 + 2) + solta - doDegrau
}

export const versoesDaCabanaRedonda: VersoesDesenhadas = {
  dePalha: naRegua(porDePalha),
  comEstacas: naRegua(porComEstacas),
  comNeve: naRegua((c, cena) => porCabanaDeTabuas(c, cena, { sem: 83, camadas: [{ raio: 38, largura: 17, desigual: 8 }, { raio: 71, largura: 18, desigual: 10 }, { raio: 103, largura: 19, desigual: 10 }], neve: naEmenda })),
}
