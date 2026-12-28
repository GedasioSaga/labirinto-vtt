/** As versões do TELEFONE DE MESA (28/12/2026): a 1ª, no gancho, é o desenho de `../telefoneDeMesa.ts`. */
import { PAPEL_BRANCO } from '../apoioDaDelegacia'
import { lisa } from '../apoioDasReferencias'
import { ALUMINIO, noAparelho, PLASTICO_ESCURO } from '../apoioDosAparelhos'
import { bloco, pilhaNoLugar } from '../apoioDosBlocos'
import { caixa, capsula, elipse, poligono, uniao } from '../formas'
import { aparelho, caixaDoTelefone, fioEnrolado, monofone, telefone } from '../telefoneDeMesa'
import type { VersoesDesenhadas } from '.'

export const versoesDoTelefoneDeMesa = {
  tocando: (c, cena) => telefone(c, cena, true),
  // 0,7 x 0,5 casa: o monofone largado do lado. Alguém saiu no meio da conversa.
  foraDoGancho: (c, cena) =>
    noAparelho(c, cena, [19.6, 14], (k) => uniao(caixa(-18 * k, -11 * k, 4 * k, 11.4 * k, 2 * k), capsula(13 * k, -5 * k, 11 * k, 8 * k, 3 * k)), 5, (f, k) => {
      const base = pilhaNoLugar(f, { x: -7.4 * k, y: 0, ang: 0 })
      fioEnrolado(f, [-17.6, 9], [9.6, 12.4], k, 8520)
      aparelho(base, k, c.m.pintura.rgb, false)
      for (const lado of [-1, 1]) bloco(base, elipse(-6 * k, lado * 7.4 * k, 2.7 * k, 2.4 * k), 4.6 * k, 5 * k, PLASTICO_ESCURO, k, 8524)
      monofone(pilhaNoLugar(f, { x: 13 * k, y: 1.4 * k, ang: 0.3 }), 0, 0, 2.4, k, 8526)
    }),
  // O de disco: a caixa em rampa, o disco de dez furos e o monofone deitado no garfo, atrás.
  deDisco: (c, cena) =>
    noAparelho(c, cena, [12.6, 12.6], (k) => caixa(-10.6 * k, -9 * k, 10.6 * k, 11.6 * k, 3 * k), 9, (f, k) => {
      const cor = c.m.pintura.rgb
      // A caixa em rampa: fatias finas, senão a frente sai em degraus.
      for (let i = 0; i <= 8; i += 1) {
        const t = i / 8
        const corpo = poligono([[(-11 + t * 2.4) * k, (11.6 - t * 6) * k], [(11 - t * 2.4) * k, (11.6 - t * 6) * k], [(9.4 - t) * k, (-10 + t) * k], [(-9.4 + t) * k, (-10 + t) * k]])
        f.fatia(1, (0.4 + t * 8) * k, corpo, { classe: 'liso', rgb: cor }, i === 8 ? { tabua: 0, bisel: 1.2 * k, contorno: 0.3, semente: 8530 } : lisa(0.94, undefined, 8531))
      }
      // O disco: a roda clara com os furos em volta, a trava e o miolo.
      bloco(f, elipse(0, 2.4 * k, 7.6 * k, 7 * k), 9 * k, 10.4 * k, ALUMINIO, k, 8534, (_u, _v, x, y, _p, s) => {
        const [px, py] = [x / k, (y / k - 2.4) * 1.08]
        const longe = Math.hypot(px, py)
        const furo = Math.round((Math.atan2(py, px) / (2 * Math.PI)) * 12)
        const a = (furo / 12) * 2 * Math.PI
        if (furo !== 1 && furo !== 2 && Math.hypot(px - Math.cos(a) * 5.2, py - Math.sin(a) * 5.2) < 1.05) [s[0], s[1], s[2]] = PLASTICO_ESCURO
        else if (longe < 2.4) [s[0], s[1], s[2]] = PAPEL_BRANCO
      })
      fioEnrolado(f, [-11, -6], [-10.6, 8], k, 8538)
      monofone(pilhaNoLugar(f, { x: 0, y: -7.6 * k, ang: Math.PI / 2 }), 0, 0, 12, k, 8540, cor)
    }),
} as const satisfies VersoesDesenhadas
