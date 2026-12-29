/**
 * TELEFONE-CONCHA visto de cima (29/12/2026): o bicho de concha que serve de telefone, desenho nosso, areia e coral. Vive numa tabuinha com
 * beira de latão, com o disco de ligar na frente e o fone de coral atravessado na concha. ACORDADO, ergue os dois olhos; DORMINDO, recolhe
 * a cabeça, abaixa e fecha os olhos: dá para ver de longe se a ligação está de pé.
 *
 * São três bichos: o caracol (a espiral redonda), o búzio (a concha comprida em ponta) e o náutilo (a listrada, de tentáculos curtos).
 *
 * Mora em cima da mesa. Material: nenhum. Os outros cinco moram em `versoes/telefoneConchaVersoes.ts`.
 */
import { misturar, type Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import { naRepeticao, tinta, type Obra, type Pincel } from './apoioDaLoja'
import { porMacio } from './apoioDoLaboratorioEDaObra'
import { aro, dentro, FUNDO_DO_MOSTRADOR, LATAO, porHaste, puxar } from './apoioDaTransmissao'
import { capsula, elipse, elipseGirada, poligono, uniao, type Forma } from './formas'

const AREIA: Rgb = [0xe0, 0xc8, 0x9e]
const CREME: Rgb = [0xe6, 0xd8, 0xbc]
const CORAL: Rgb = [0xcc, 0x84, 0x6c]
const CORAL_FUNDO: Rgb = [0xa4, 0x62, 0x50]
const MADEIRA: Rgb = [0x90, 0x6a, 0x4c]
const VOLTA = Math.PI * 2

export type BichoDaConcha = 'caracol' | 'buzio' | 'nautilo'

/** A espiral de quem cresce por igual: cada volta é o dobro da de dentro. */
const espiral = (cx: number, cy: number, r: number, abre: number): Pincel => (x, y, s) => {
  const [dx, dy] = [x - cx, y - cy]
  const d = Math.max(0.4, Math.hypot(dx, dy))
  const passo = naRepeticao(Math.log(d / r) / Math.log(abre) - Math.atan2(dy, dx) / VOLTA, 1)
  puxar(s, CORAL_FUNDO, dentro((Math.min(passo, 1 - passo) * d * (abre - 1)) / 1.7 - 0.45) * 0.9)
  s[3] -= (dx + dy) * 0.012
}

const CONCHAS: Readonly<Record<BichoDaConcha, { readonly forma: Forma; readonly cor: Rgb; readonly alto: number; readonly pincel: Pincel; readonly fone: readonly [number, number, number] }>> = {
  caracol: { forma: elipse(3.4, -3, 10.4, 10), cor: CREME, alto: 15, pincel: espiral(3.4, -3, 10, 2.1), fone: [3.4, -3, 0.5] },
  buzio: {
    forma: uniao(elipseGirada(0.4, -3, 9.6, 7.8, -0.2), poligono([[5, -10.6], [17.6, -7.4], [6, 3.4]])),
    cor: AREIA, alto: 13, fone: [-0.6, -2.8, 1.2],
    // As voltas do búzio ficam cada vez mais juntas para a ponta.
    pincel: (x, y, s) => {
      const u = x + (y + 3) * 0.24
      if (u > -2) puxar(s, CORAL_FUNDO, dentro(Math.abs(naRepeticao(Math.log(19 - Math.min(18.4, u)) * 4.4, 1) - 0.5) * 3.2 - 0.5) * 0.85)
      if (u > 3) puxar(s, CORAL, 0.28)
      s[3] -= (y + 3) * 0.022
    },
  },
  nautilo: {
    forma: uniao(elipse(3.6, -3.6, 10.2, 9.4), elipse(-2.4, 0.4, 7.4, 6.4)), cor: CREME, alto: 14, fone: [5.4, -2, 1.9],
    // As listras saem do umbigo em leque, e a boca da concha fica lisa.
    pincel: (x, y, s) => {
      const [dx, dy] = [x - 5, y + 1.6]
      const d = Math.hypot(dx, dy)
      const ang = Math.atan2(dy, dx)
      if (d > 3 && (dx > -8 || dy < -2)) puxar(s, CORAL_FUNDO, dentro((Math.abs(naRepeticao(ang * 2.4 + d * 0.14, 1) - 0.5) - 0.17) * d * 0.42) * 0.85)
      if (d < 2.6) puxar(s, CORAL_FUNDO, 0.5)
      s[3] -= (dx + dy) * 0.012
    },
  },
}

/** A cabeça e os olhos, à esquerda. O náutilo tem os tentáculos em leque no lugar do pescoço. */
function porCabeca(o: Obra, bicho: BichoDaConcha, dorme: boolean): void {
  const x = dorme ? -9.4 : -12.6
  const y = 3.6
  if (bicho === 'nautilo') for (const [i, dy] of [-4.4, -1.6, 1.4, 4.2].entries()) o.bloco(capsula(-8, y + dy * 0.5, dorme ? -11 : -15.4 + Math.abs(dy) * 0.4, y + dy, 1.1), 2, 4, CORAL, 30 + i, { camada: 2, contorno: 0.38 })
  porMacio(o, elipse(x, y, dorme ? 4.2 : 4.8, dorme ? 3.8 : 4.2), [2, dorme ? 5.4 : 8], AREIA, 36, { encolhe: 1.6, camada: 3 })
  for (const [i, lado] of [-1, 1].entries()) {
    if (dorme) {
      // Fechado: o olho rente à cabeça, com a pálpebra num risco.
      o.bloco(elipse(x - 0.6, y + lado * 2.2, 1.7, 1.5), 4.6, 6, AREIA, 40 + i, { camada: 4, contorno: 0.36, pincel: (_px, py, s, _z, topo) => { if (topo) puxar(s, GRAFITE, dentro(Math.abs(py - y - lado * 2.2 - 0.3) - 0.35)) } })
      continue
    }
    const [ox, oy] = [x - 2.2, y + lado * 5]
    porHaste(o, [x + 0.4, y + lado * 1.8], [ox, oy], 0.95, 9, 42 + i, AREIA, 4)
    o.bloco(elipse(ox, oy, 2.5, 2.5), 10, 13.4, [0xec, 0xe8, 0xdc], 46 + i, { camada: 5, bisel: 1, contorno: 0.44, pincel: (px, py, s, _z, topo) => { if (topo) puxar(s, GRAFITE, dentro(Math.hypot(px - ox + 0.7, py - oy) - 1)) } })
  }
}

export const porTelefoneConcha = (bicho: BichoDaConcha, dorme: boolean) => (o: Obra): void => {
  const { forma, cor, alto, pincel, fone: [fx, fy, ang] } = CONCHAS[bicho]
  const base = elipse(0, 1.6, 18.4, 13.4)
  o.sombra(base, 4)
  o.bloco(base, 0, 2, LATAO, 1, { bisel: 0.9, contorno: 0.42 })
  o.chapa(elipse(0, 1.6, 17, 12), 2.2, MADEIRA, 2, { camada: 1, contorno: 0.22 })
  // O disco de ligar, na beira da frente.
  o.bloco(elipse(10.6, 9.4, 4, 3.6), 2, 3.4, LATAO, 4, { camada: 2, contorno: 0.42 })
  o.chapa(elipse(10.6, 9.4, 3, 2.7), 3.6, FUNDO_DO_MOSTRADOR, 5, { camada: 2, contorno: 0.2, pincel: (x, y, s) => { const d = Math.hypot(x - 10.6, y - 9.4); if (d < 1) tinta(s, LATAO); else puxar(s, GRAFITE, dentro(Math.abs(naRepeticao(Math.atan2(y - 9.4, x - 10.6), VOLTA / 8) - VOLTA / 16) * d - 0.5) * dentro(Math.abs(d - 2) - 0.5)) } })
  // O pé do bicho, por baixo da concha.
  porMacio(o, uniao(capsula(-8, 4.6, 10, 5, 4.2), elipse(12.6, 4.6, 3.6, 2.6)), [2, 5], AREIA, 8, { encolhe: 1.2, camada: 2, pincel: (x, y, s) => { s[3] += Math.sin(x * 1.3 + y) * 0.03 } })
  porCabeca(o, bicho, dorme)
  porMacio(o, forma, [3, dorme ? alto - 3 : alto], cor, 14, { encolhe: 3, camada: 4, pincel })
  // O fone de coral no gancho de latão.
  const q = o.em(fx, fy, ang)
  const z = dorme ? alto - 3 : alto
  q.bloco(capsula(-6.4, 0, 6.4, 0, 1.6), z, z + 2, CORAL, 20, { camada: 6, bisel: 1, contorno: 0.44 })
  for (const [i, x] of [-7, 7].entries()) {
    q.bloco(elipse(x, 0, 2.9, 2.9), z, z + 3, misturar(CORAL, CREME, 0.14), 22 + i, { camada: 7, bisel: 1, contorno: 0.44 })
    q.chapa(aro(x, 0, 2, 0.6), z + 3.2, LATAO, 24 + i, { camada: 7, contorno: 0 })
  }
}

export const montarTelefoneConcha = naPegada(0.7, 0.6, porTelefoneConcha('caracol', false))
