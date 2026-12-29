/** As versões do MICROSCÓPIO (28/12/2026): a 1ª, pronto, é o desenho de `../microscopio.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { acaso, porMacio } from '../apoioDoLaboratorioEDaObra'
import { naRepeticao, tinta, type Pincel } from '../apoioDaLoja'
import { MOLDURA, PLASTICO_ESCURO, porFio, porTela, type Conteudo } from '../apoioDosAparelhos'
import { caixa, capsula } from '../formas'
import { porMicroscopio } from '../microscopio'
import type { VersoesDesenhadas } from '.'

const CAPA: Rgb = [0xa8, 0xb8, 0xc0]
const CELULAS = 13

/** A amostra corada na tela: as células rosadas, cada uma com o núcleo escuro. */
const celulas: Conteudo = (u, v, s) => {
  tinta(s, [0xe2, 0xcc, 0xd2])
  s[4] = 0.8
  for (let i = 0; i < CELULAS; i += 1) {
    const longe = Math.hypot((u - acaso(i * 3)) * 1.5, v - acaso(i * 3 + 1))
    const raio = 0.1 + acaso(i * 3 + 2) * 0.07
    if (longe < raio) tinta(s, longe < raio * 0.4 ? [0x86, 0x5a, 0x8c] : [0xc8, 0x94, 0xb0])
  }
}

/** As pregas da capa, que descem da corcova até a beira. */
const pregas: Pincel = (x, y, s, z) => { s[3] += naRepeticao(Math.atan2(y, x) * 9 + Math.sin(z * 0.2) * 0.5, 2) < 0.5 ? -0.1 : 0.03 }

export const versoesDoMicroscopio = {
  // A câmera do microscópio ligada num monitor pequeno, ao lado.
  comTela: naPegada(0.9, 0.6, (o) => {
    porMicroscopio(o.em(-12.8, 0))
    const m = o.em(13, 0)
    m.sombra(caixa(-7, -6, 7, 2, 2), 3)
    m.sombra(caixa(-11, -4, 11, 4, 1), 30, 0.18, true)
    m.bloco(caixa(-7, -7, 7, 3, 2.4), 0, 2.4, PLASTICO_ESCURO, 40)
    m.bloco(caixa(-2, -7, 2, -4.4, 0.6), 2, 14, PLASTICO_ESCURO, 41)
    const { f, k } = m.pilha()
    porTela(f, { x0: -11.6, x1: 11.6, y: 10, z0: 8, z1: 27, recuo: 17, espessura: 2, moldura: 1.3, corpo: MOLDURA, mostra: celulas, semente: 44 }, k)
    porFio(f, [[-12, -14], [-4, -15.4], [6, -13], [10, -8]], k, 50)
  }),
  // A capa de plástico: larga embaixo, com a corcova da cabeça e as pregas caindo.
  coberto: naPegada(0.5, 0.6, (o) => {
    o.sombra(caixa(-11.6, -14.6, 11.6, 13, 4), 30)
    porMacio(o, caixa(-11.8, -14.8, 11.8, 13.6, 4), [0, 24], CAPA, 1, { encolhe: 5, curva: 1.5, pincel: pregas })
    porMacio(o, capsula(0, -6.6, 0, 2.6, 6.6), [24, 36], CAPA, 20, { encolhe: 5, curva: 3, camada: 3, pincel: pregas })
  }),
} as const satisfies VersoesDesenhadas
