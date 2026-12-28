/** As versões do MICRO-ONDAS (28/12/2026): a 1ª, fechado, é o desenho de `../microOndas.ts`. */
import { BRANCO_GELO, entre, tinta } from '../apoioDaLoja'
import { naPegada } from '../apoioDaCasaEDoHospital'
import type { Conteudo } from '../apoioDosAparelhos'
import { capsula } from '../formas'
import { frenteCom, porForno } from '../microOndas'
import type { VersoesDesenhadas } from '.'

/** Por dentro: a caixa clara, o prato de vidro e o que estiver nele, no claro da lâmpada. */
const porDentro = (aceso: number): Conteudo => (u, v, s) => {
  tinta(s, v > 0.36 ? [0xd8, 0xc0, 0x86] : [0xc4, 0xa8, 0x70])
  if (Math.hypot((u - 0.5) * 1.5, (v - 0.28) * 2.4) < 0.52) tinta(s, [0xe4, 0xdc, 0xbe])
  if (entre(u, 0.36, 0.64) && entre(v, 0.26, 0.62)) tinta(s, [0xb0, 0x64, 0x50])
  if (entre(u, 0.33, 0.67) && entre(v, 0.58, 0.68)) tinta(s, [0xe8, 0xe2, 0xd2])
  s[4] = aceso
}

export const versoesDoMicroOndas = {
  // A porta aberta para a esquerda, vista de quina, e a caixa acesa por dentro.
  aberto: naPegada(0.55, 0.45, (o, a, b) => {
    porForno(o, a, b, b - 6, (u, v, s) => (u < 0.72 ? porDentro(0.5)(u / 0.72, v, s) : frenteCom(porDentro(0))(u, v, s)))
    o.bloco(capsula(-a + 2.4, b - 5.6, -a + 5, b - 1.8, 1.5), 1, 15, BRANCO_GELO, 40, { camada: 2, contorno: 0.4, pincel: (_x, _y, s, z, topo) => { if (!topo && entre(z, 3, 13)) tinta(s, [0x4c, 0x52, 0x56]) } })
  }),
  ligado: naPegada(0.55, 0.45, (o, a, b) => porForno(o, a, b, b - 0.8, frenteCom(porDentro(0.85)))),
} as const satisfies VersoesDesenhadas
