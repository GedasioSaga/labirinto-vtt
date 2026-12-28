/** As versões do PAINEL DE MONITORES (28/12/2026): a 1ª, ligado, é o desenho de `../painelDeMonitores.ts`. */
import { CINZA_CLARO } from '../apoioDaDelegacia'
import { ALUMINIO, folhaNaPilha, janelas, noAparelho, PLASTICO_CLARO, PLASTICO_ESCURO, porMouse, porTeclado, porTela, semSinal, telaApagada } from '../apoioDosAparelhos'
import { bloco } from '../apoioDosBlocos'
import { anel, caixa, elipse } from '../formas'
import { TECLA } from '../monitorComTeclado'
import { asCameras, mosaico, painel, painelSolto } from '../painelDeMonitores'
import type { VersoesDesenhadas } from '.'

/** O tampo da mesa do vigia (px antes da escala). */
const TAMPO = 26

export const versoesDoPainelDeMonitores = {
  semSinal: (c, cena) => painelSolto(c, cena, mosaico(() => semSinal)),
  desligado: (c, cena) => painelSolto(c, cena, mosaico(() => telaApagada)),
  // 2 x 1,3 casas: a mesa do vigia na frente, com o teclado, o notebook, as folhas e o café.
  comMesa: (c, cena) =>
    noAparelho(c, cena, [56, 36.4], (k) => caixa(-54 * k, 4 * k, 54 * k, 35 * k, 2 * k), 18, (f, k) => {
      painel(f, k, 3, asCameras)
      for (const x of [-50, 34]) bloco(f, caixa(x * k, 8 * k, (x + 16) * k, 34 * k, 1 * k), 0.6 * k, (TAMPO - 3) * k, CINZA_CLARO, k, 8820)
      bloco(f, caixa(-55 * k, 6 * k, 55 * k, 36 * k, 2 * k), (TAMPO - 3) * k, TAMPO * k, [0xb0, 0x94, 0x72], k, 8822)
      porTeclado(f, [-19, 20, 14, 32], TAMPO + 0.4, k, PLASTICO_CLARO, TECLA, 8826)
      porMouse({ ...f, fatia: (camada, z, forma, mat, o) => f.fatia(camada, z + TAMPO * k, forma, mat, o) }, 20, 26, k, PLASTICO_CLARO, 8828)
      bloco(f, caixa(-48 * k, 22 * k, -26 * k, 32 * k, 1 * k), (TAMPO + 0.4) * k, (TAMPO + 1.8) * k, ALUMINIO, k, 8830, (_u, _v, x, y, _p, s) => {
        if (Math.abs(x / k + 37) < 9 && y / k > 23 && y / k < 28 && ((x / k + 46) / 2) % 1 < 0.66 && ((y / k - 23) / 1.7) % 1 < 0.64) [s[0], s[1], s[2]] = PLASTICO_ESCURO
      })
      porTela(f, { x0: -48, x1: -26, y: 22.4, z0: TAMPO + 2, z1: TAMPO + 15, recuo: 10, espessura: 1, moldura: 1, corpo: PLASTICO_ESCURO, mostra: janelas, semente: 8834 }, k)
      folhaNaPilha(f, [30, 13, 43, 29], TAMPO + 0.4, 6, k, 8840)
      bloco(f, elipse(48 * k, 27 * k, 3.4 * k, 3.4 * k), (TAMPO + 0.4) * k, (TAMPO + 7) * k, [0xb4, 0x66, 0x56], k, 8844, (_u, _v, x, y, _p, s) => {
        if (Math.hypot(x / k - 48, y / k - 27) < 2.4) [s[0], s[1], s[2]] = [0x6e, 0x50, 0x40]
      })
      bloco(f, anel(48 * k, 31 * k, 1.8 * k, 1.8 * k, 1 * k, 1 * k), (TAMPO + 2) * k, (TAMPO + 5) * k, [0xb4, 0x66, 0x56], k, 8846)
    }),
} as const satisfies VersoesDesenhadas
