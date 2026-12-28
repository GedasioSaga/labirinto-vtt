/** As versões da VIATURA DE POLÍCIA (28/12/2026): a 1ª, o sedã, é o desenho de `../viaturaDePolicia.ts`. */
import { caixaNoTeto, carro, corLisa, HATCH, LUZ_AZUL, LUZ_VERMELHA, noTeto, pintar, PLASTICO, SEDA, type Modelo, type NoVeiculo } from '../daCarroceria/carroceria'
import { caixa, elipse } from '../formas'
import { lisa } from '../apoioDasReferencias'
import { ESCURO_NEUTRO } from '../apoioDaPericia'
import { alturas } from '../pilhaDeFatias'
import { antena, AZUL_DA_FAIXA, DE_SERVICO, PEGADA_DA_VIATURA } from '../viaturaDePolicia'
import type { VersoesDesenhadas } from '.'

/** O quebra-mato: a barra de ferro na frente do nariz, com as duas pernas. */
function quebraMato({ f, k, L, zBase }: NoVeiculo): void {
  const x = 0.945 * L
  for (const z of alturas(zBase + 5 * k, zBase + 19 * k, 1.4 * k)) {
    const deitada = z < zBase + 7 * k || z > zBase + 17 * k
    for (const forma of deitada ? [caixa(x, -17 * k, x + 3 * k, 17 * k, 1.2 * k)] : [caixa(x, -15 * k, x + 2.6 * k, -11 * k, 0.6 * k), caixa(x, 11 * k, x + 2.6 * k, 15 * k, 0.6 * k)]) {
      f.fatia(1, z, forma, { classe: 'liso', rgb: PLASTICO }, z > zBase + 18.5 * k ? { tabua: 0, bisel: 0.8 * k, contorno: 0.24, semente: 7965 } : lisa(1, undefined, 7966))
    }
  }
}

const SUV: Modelo = {
  ...HATCH,
  pegada: PEGADA_DA_VIATURA,
  meiaLataria: 35.5,
  traseira: -0.94,
  frente: 0.93,
  rodas: [-0.56, 0.58],
  raioDaRoda: 0.25,
  nariz: 0.62,
  cintura: 0.72,
  porta: 0.72,
  teto: 1.2,
  cabineBase: [-0.91, 0.46],
  cabineTopo: [-0.82, 0.12],
  ombro: 6,
  colunas: [-0.14, -0.52],
  vidroDoLado: [-0.86, 0.46],
  portas: [0.42, -0.12, -0.5],
  macanetas: [-0.09, -0.47],
  ganchos: {
    ...DE_SERVICO,
    capo: ({ fx, daBeira }, s) => {
      if (daBeira < 2.6 + (fx - 0.46) * 15) pintar(s, AZUL_DA_FAIXA)
    },
    porCima: (v) => {
      const { teto, k } = v
      // Os trilhos do bagageiro, ao longo do teto.
      for (const lado of [-1, 1]) caixaNoTeto(v, [teto.x0 + 5 * k, lado * (teto.w - 6 * k) - 0.8 * k, teto.x1 - 14 * k, lado * (teto.w - 6 * k) + 0.8 * k], 2, PLASTICO, 7968)
      DE_SERVICO.porCima?.(v)
      antena(v, teto.x0 + 14 * k, 9 * k)
    },
    emVolta: quebraMato,
  },
}

/** À paisana: um sedã comum, no tom escuro da cor escolhida, com a luz de ímã largada no teto, do lado do motorista. */
const A_PAISANA: Modelo = {
  ...SEDA,
  pegada: PEGADA_DA_VIATURA,
  meiaLataria: 34.5,
  tom: 0.82,
  ganchos: {
    porCima: (v) => {
      const { f, k, zTeto: zt, teto } = v
      const [x, y] = [teto.x1 - 9 * k, -teto.w + 9 * k]
      noTeto(f, elipse(x, y, 5.6 * k, 5.6 * k), zt + 0.4 * k, zt + 1.6 * k, k, () => corLisa(PLASTICO), 7970)
      noTeto(f, elipse(x, y, 4.3 * k, 4.3 * k), zt + 1.6 * k, zt + 5 * k, k, () => (_u, _v, px, _y, _p, s) => {
        pintar(s, px < x ? LUZ_VERMELHA : LUZ_AZUL)
        s[4] = 0.3
      }, 7972)
      antena(v, teto.x0 + 7 * k, 0)
    },
  },
}

export const versoesDaViaturaDePolicia = {
  suv: (c, cena) => carro(c, cena, SUV),
  aPaisana: (c, cena) => {
    // A cor escura numa lataria sobre a terra subiria para o marrom.
    cena.corDoPiso = ESCURO_NEUTRO
    carro(c, cena, A_PAISANA)
  },
} as const satisfies VersoesDesenhadas
