/** As versões do AR-CONDICIONADO (28/12/2026): a 1ª, de parede, é o desenho de `../arCondicionado.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada, porTubo } from '../apoioDaCasaEDoHospital'
import { entre, naRepeticao, tinta } from '../apoioDaLoja'
import { porTela, type Conteudo } from '../apoioDosAparelhos'
import { NA_PAREDE } from '../arCondicionado'
import { caixa } from '../formas'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

const BEGE: Rgb = [0xc8, 0xc0, 0xac]
const CHAPA_CLARA: Rgb = [0xc6, 0xca, 0xc8]

/** O de janela: a grade de ripas e os dois botões do lado. */
const deRipas: Conteudo = (u, v, s) => {
  tinta(s, BEGE)
  if (entre(u, 0.05, 0.68) && entre(v, 0.12, 0.88)) { tinta(s, naRepeticao(v, 0.13) < 0.06 ? [0x5c, 0x58, 0x50] : [0xb6, 0xac, 0x94]) }
  for (const alto of [0.7, 0.36]) {
    const d = Math.hypot((u - 0.85) * 36, (v - alto) * 20)
    if (d < 3.6) { tinta(s, [0x66, 0x62, 0x5a]); if (Math.abs((u - 0.85) * 36) < 0.7 && v > alto) tinta(s, [0xd8, 0xd2, 0xc0]) }
  }
}

/** A de fora: a hélice atrás da grade redonda. */
const daHelice: Conteudo = (u, v, s) => {
  tinta(s, CHAPA_CLARA)
  const [x, y] = [(u - 0.36) * 48, (v - 0.5) * 34]
  const r = Math.hypot(x, y)
  if (r < 14.6) {
    tinta(s, [0x56, 0x60, 0x66])
    if (naRepeticao(Math.atan2(y, x) + r * 0.05, (2 * Math.PI) / 3) < 1.1 && r > 3) tinta(s, [0x7e, 0x8a, 0x90])
    if (Math.abs(r - 5) < 0.6 || Math.abs(r - 9.6) < 0.6 || r > 13.4 || r < 2.6) tinta(s, [0xb0, 0xb6, 0xb8])
  } else if (u > 0.74 && entre(v, 0.18, 0.82) && naRepeticao(v, 0.1) < 0.045) s[3] -= 0.28
}

export const versoesDoArCondicionado = {
  deJanela: naPegada(0.7, 0.6, (o, a, b) => {
    const [z0] = NA_PAREDE
    const z1 = z0 + 20
    o.sombra(caixa(-a + 1, -b + 1, a - 1, b - 1, 1), z0, 0.26, true)
    o.bloco(caixa(-a + 0.8, -b + 0.4, a - 0.8, b - 12, 1.4), z0, z1, BEGE, 1, { contorno: 0.36, pincel: (x, y, s, _z, topo) => { s[3] += ruido(x * 0.3, y * 0.3) * 0.05; if (topo && Math.abs(x) > 6 && Math.abs(x) < a - 3 && naRepeticao(y, 2.8) < 1.2) s[3] -= 0.24 } })
    const { f, k } = o.pilha()
    porTela(f, { x0: -a + 0.8, x1: a - 0.8, y: b - 0.8, z0, z1, recuo: 12, espessura: 2.6, moldura: 0.6, corpo: BEGE, mostra: deRipas, semente: 10 }, k)
  }),
  // A caixa que fica do lado de fora, no chão, com os dois canos de cobre.
  condensadora: naPegada(0.9, 0.4, (o, a, b) => {
    o.sombra(caixa(-a + 1, -b + 1, a - 1, b - 1, 1), 36)
    for (const x of [-15, 15]) o.bloco(caixa(x - 2.4, -b + 2, x + 2.4, b - 1.6, 0.6), 0, 3, [0x6a, 0x6e, 0x70], 1)
    porTubo(o, [[a - 2.4, -b + 3], [a - 1.4, -2], [a - 1.6, 5]], 12, 3, [0xb0, 0x7a, 0x5a], 2)
    o.bloco(caixa(-a + 1, -b + 0.8, a - 3, b - 11, 1.2), 3, 37, CHAPA_CLARA, 2, { contorno: 0.36, pincel: (_x, _y, s, z, topo) => { if (!topo && z < 5) s[3] -= 0.2 } })
    const { f, k } = o.pilha()
    porTela(f, { x0: -a + 1, x1: a - 3, y: b - 1, z0: 3, z1: 37, recuo: 11, espessura: 2.6, moldura: 0.5, corpo: CHAPA_CLARA, mostra: daHelice, semente: 10 }, k)
  }),
} as const satisfies VersoesDesenhadas
