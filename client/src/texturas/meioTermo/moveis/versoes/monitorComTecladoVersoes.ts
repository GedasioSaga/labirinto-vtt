/** As versões do MONITOR COM TECLADO (28/12/2026): a 1ª, ligado, é o desenho de `../monitorComTeclado.ts`. */
import { daCamera, janelas, noAparelho, PLASTICO_CLARO, porFio, porMouse, porTeclado, telaApagada } from '../apoioDosAparelhos'
import { pilhaNoLugar } from '../apoioDosBlocos'
import { caixa, elipse, uniao } from '../formas'
import { comUmMonitor, monitorNoPe, TECLA } from '../monitorComTeclado'
import type { VersoesDesenhadas } from '.'

export const versoesDoMonitorComTeclado = {
  desligado: (c, cena) => comUmMonitor(c, cena, telaApagada),
  // 1,4 x 0,7 casa: as duas telas abertas em livro, a da câmera e a das janelas.
  doisMonitores: (c, cena) =>
    noAparelho(c, cena, [39.2, 19.6], (k) => uniao(uniao(elipse(-19 * k, -5 * k, 9 * k, 5 * k), elipse(19 * k, -5 * k, 9 * k, 5 * k)), caixa(-18 * k, 7 * k, 16 * k, 17 * k, 1 * k)), 5, (f, k) => {
      porFio(f, [[24, 8], [25, 3], [21, -6]], k, 8460)
      monitorNoPe(pilhaNoLugar(f, { x: -18.8 * k, y: 1 * k, ang: -0.1 }), 18.4, daCamera(0), k, 8462)
      monitorNoPe(pilhaNoLugar(f, { x: 18.8 * k, y: 1 * k, ang: 0.1 }), 18.4, janelas, k, 8470)
      porTeclado(f, [-18, 7, 15, 18.4], 0.4, k, PLASTICO_CLARO, TECLA, 8478)
      porMouse(f, 22, 12.4, k, PLASTICO_CLARO, 8480)
    }),
} as const satisfies VersoesDesenhadas
