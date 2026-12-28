/** As versões do CAIXA ELETRÔNICO (28/12/2026): a 1ª, ligado, é o desenho de `../caixaEletronico.ts`. */
import type { Rgb } from '../../../ruido'
import { foraDoAr, noAparelho, telaApagada, type Conteudo } from '../apoioDosAparelhos'
import { bloco, pilhaNoLugar } from '../apoioDosBlocos'
import { levada } from '../apoioDosCaixotes'
import { caixaEletronico, COFRE, gabinete } from '../caixaEletronico'
import { caixa } from '../formas'
import type { VersoesDesenhadas } from '.'

const NOTA: Rgb = [0xa6, 0xb8, 0x98]
/** As notas espalhadas: onde e para que lado. */
const NOTAS: readonly (readonly [number, number, number])[] = [[-20, 22, 0.3], [-9, 26, -0.5], [2, 21, 0.9], [-24, 28, 1.2], [6, 27.6, 0.1], [-14, 19.4, 1.4], [21, 26, -0.3], [24, 17, 0.8]]

/** O vidro estilhaçado: a teia da pancada na tela apagada. */
const estilhacada: Conteudo = (u, v, s) => {
  telaApagada(u, v, s)
  const [x, y] = [(u - 0.42) * 1.4, v - 0.56]
  const longe = Math.hypot(x, y)
  const raio = Math.abs((((Math.atan2(y, x) / (Math.PI / 4.5)) % 1) + 1) % 1 - 0.5) * longe
  if (raio < 0.016 || Math.abs(longe - 0.2) < 0.012 || longe < 0.06) [s[0], s[1], s[2]] = [0xb8, 0xc4, 0xc8]
}

export const versoesDoCaixaEletronico = {
  foraDoAr: (c, cena) => caixaEletronico(c, cena, foraDoAr, false),
  // 1 x 1,1 casa: a porta do cofre escancarada, as gavetas vazias e as notas pelo chão.
  arrombado: (c, cena) =>
    noAparelho(c, cena, [28, 30.8], (k) => caixa(-22 * k, -29 * k, 18 * k, 5 * k, 2 * k), 44, (f, k) => {
      gabinete(pilhaNoLugar(f, { x: -2 * k, y: -8.6 * k, ang: 0 }), k, c.m.pintura.rgb, estilhacada, false, true)
      const porta = levada(caixa(0, -1.4 * k, 26 * k, 1.4 * k, 0.6 * k), { x: 13 * k, y: 5.4 * k, ang: 1.12 })
      bloco(f, porta, 4 * k, 27 * k, COFRE, k, 8680)
      NOTAS.forEach(([x, y, ang], i) => bloco(f, levada(caixa(-3.4 * k, -1.6 * k, 3.4 * k, 1.6 * k, 0.2 * k), { x: x * k, y: y * k, ang }), (0.4 + (i % 3) * 0.5) * k, (0.9 + (i % 3) * 0.5) * k, NOTA, k, 8684 + i))
    }),
} as const satisfies VersoesDesenhadas
