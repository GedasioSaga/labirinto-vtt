/** As versões do POSTE DE REDE (28/12/2026): a 1ª, simples, é o desenho de `../posteDeRede.ts`. */
import { PRETO_FOSCO } from '../apoioDaPericia'
import { ACO, comObra, naRepeticao } from '../apoioDaLoja'
import { cadeia, caixa, capsula, elipse, poligono } from '../formas'
import { CONCRETO_DO_POSTE, PEGADA_DO_POSTE, porCorpoDoPoste, porIsolador, porTravessa, X_DOS_ISOLADORES, Y_DA_TRAVESSA } from '../posteDeRede'
import type { VersoesDesenhadas } from '.'

export const versoesDoPosteDeRede = {
  // O tambor do transformador preso no poste, com as aletas, as duas buchas e a perna que sobe para a travessa.
  comTransformador: (c, cena) => comObra(c, cena, PEGADA_DO_POSTE, (o) => {
    porCorpoDoPoste(o)
    porTravessa(o)
    o.chapa(caixa(2, 1.6, 9, 4.6, 0.6), 7, ACO, 10, { camada: 5 })
    o.sombra(elipse(14, 9, 7.6, 7.6), 34, 0.2, true)
    o.chapa(caixa(4.6, -1.4, 21.4, 14, 4), 8, [0x86, 0x90, 0x92], 11, { camada: 6, bisel: 2, contorno: 0.38, pincel: (x, y, s) => { if (y > 3 && naRepeticao(x, 2.8) < 1.1) s[3] -= 0.18 } })
    o.chapa(elipse(13, 2.8, 8, 4.4), 9, [0x9e, 0xa8, 0xaa], 12, { camada: 6, bisel: 1.6, contorno: 0.3 })
    for (const x of [10, 16]) porIsolador(o.em(x, 1.4), 0, 0, x)
    for (const [i, fio] of ([[[10, 1], [8, -3], [11.2, Y_DA_TRAVESSA]], [[16, 1], [19, -2], [19.8, Y_DA_TRAVESSA]]] as const).entries()) o.chapa(cadeia(fio, 0.6), 10, PRETO_FOSCO, 13 + i, { camada: 7 })
    X_DOS_ISOLADORES.forEach((x, i) => porIsolador(o.em(x, Y_DA_TRAVESSA), 0, 0, i * 3))
    o.chapa(elipse(0, Y_DA_TRAVESSA, 4.2, 4), 12, CONCRETO_DO_POSTE, 40, { camada: 8, bisel: 1.6, contorno: 0.36 })
  }),
  // A travessa partida, com metade pendurada, a rachadura no concreto e os fios caídos.
  quebrado: (c, cena) => comObra(c, cena, PEGADA_DO_POSTE, (o) => {
    porCorpoDoPoste(o)
    o.chapa(cadeia([[-4, 4], [-1, 5.6], [0.6, 3.4], [4, 5]], 0.7), 3, [0x66, 0x60, 0x58], 9, { camada: 3, contorno: 0 })
    o.chapa(capsula(0, 3, -13, Y_DA_TRAVESSA + 1, 0.9), 4, ACO, 5, { camada: 3 })
    const madeira = [0xa0, 0x84, 0x64] as const
    o.chapa(poligono([[-24.4, Y_DA_TRAVESSA - 3], [4, Y_DA_TRAVESSA - 3], [6.4, Y_DA_TRAVESSA - 0.6], [3, Y_DA_TRAVESSA + 0.6], [5, Y_DA_TRAVESSA + 3], [-24.4, Y_DA_TRAVESSA + 3]]), 6, madeira, 6, { camada: 4, bisel: 1.2, contorno: 0.36 })
    const caida = o.em(11.4, 1.6, 0.92)
    caida.sombra(caixa(-9, -3, 11, 3, 0.6), 20, 0.2, true)
    caida.chapa(poligono([[-9, -3], [11, -3], [11, 3], [-10.6, 3], [-7.4, 0.6]]), 7, madeira, 7, { camada: 5, bisel: 1.2, contorno: 0.36 })
    porIsolador(caida.em(6.6, 0), 0, 0, 30)
    o.chapa(cadeia([[15.4, 7], [22, 12], [17, 19], [6, 21], [-6, 24], [-16, 20]], 0.75), 9, PRETO_FOSCO, 14, { camada: 6 })
    o.chapa(cadeia([[-11.2, Y_DA_TRAVESSA], [-14, 2], [-21, 8], [-17, 16]], 0.75), 9, PRETO_FOSCO, 15, { camada: 5 })
    X_DOS_ISOLADORES.slice(0, 2).forEach((x, i) => porIsolador(o.em(x, Y_DA_TRAVESSA), 0, 0, i * 3))
    o.chapa(elipse(0, Y_DA_TRAVESSA, 4.2, 4), 12, CONCRETO_DO_POSTE, 40, { camada: 8, bisel: 1.6, contorno: 0.36 })
  }),
} as const satisfies VersoesDesenhadas
