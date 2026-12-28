/** As versões do BALCÃO COM CAIXA (28/12/2026): a 1ª, com a gaveta fechada, é o desenho de `../balcaoComCaixa.ts`. */
import type { Rgb } from '../../../ruido'
import { GRAFITE } from '../apoioDaDelegacia'
import { ACO, BRANCO_GELO, comObra, embalagem, entre, naRepeticao, PRETO_DE_PLASTICO, tinta } from '../apoioDaLoja'
import { ALTO_DO_BALCAO, comRegistradora, PEGADA_DO_BALCAO, porBancadaDaLoja, porMaquininha, porRegistradora } from '../balcaoComCaixa'
import { G } from '../contexto'
import { caixa, capsula, elipse, elipseGirada } from '../formas'
import type { VersoesDesenhadas } from '.'

const LAMINADO: Rgb = [0xc6, 0xc8, 0xc4]
const BORRACHA: Rgb = [0x56, 0x5a, 0x5e]
const SACOLA: Rgb = [0xc6, 0xac, 0x82]
const Z = ALTO_DO_BALCAO - 4

export const versoesDoBalcaoComCaixa = {
  gavetaAberta: comRegistradora(true),
  // O caixa de mercado: a esteira com as compras, o leitor de vidro, a registradora no poste e a sacola.
  comEsteira: (c, cena) => comObra(c, cena, [1.2 * G, 0.5 * G], (o, a, b) => {
    const corpo = caixa(-a + 0.6, -b + 9, a - 0.6, b - 0.8, 2)
    o.sombra(corpo, Z)
    o.bloco(corpo, 0, Z, LAMINADO, 1, { pincel: (x, _y, s, z, topo) => { if (!topo) { if (z < 4) tinta(s, GRAFITE); else if (entre(z, 18, 23)) tinta(s, [0xb0, 0x72, 0x62]); else if (naRepeticao(x, 34) < 1) s[3] -= 0.12 } } })
    // A esteira entre dois trilhos de aço, com o rolo na ponta.
    const [x0, x1] = [-a + 5, 14]
    o.chapa(caixa(x0, -b + 13, x1, b - 5, 1.2), Z + 0.4, BORRACHA, 2, { pincel: (x, _y, s) => { if (naRepeticao(x, 6) < 0.8) s[3] -= 0.1 } })
    o.chapa(caixa(x1 - 3.4, -b + 13, x1, b - 5, 0.6), Z + 0.8, ACO, 3)
    for (const y of [-b + 11.4, b - 3.4]) o.bloco(capsula(x0, y, x1, y, 1.3), Z, Z + 2.6, ACO, 4, { camada: 2 })
    // O leitor de código: a chapa de aço com o vidro escuro e o risco vermelho.
    o.chapa(caixa(17, -b + 13, 37, b - 5, 1.2), Z + 0.5, ACO, 5, {
      pincel: (x, y, s) => {
        if (entre(x, 21, 33) && entre(y, -6, 14)) tinta(s, [0x4e, 0x58, 0x60])
        if (entre(x, 22.5, 31.5) && Math.abs(y - 4) < 0.7) { tinta(s, [0xce, 0x76, 0x68]); s[4] = 0.5 }
      },
    })
    // As compras na esteira, com a barrinha que separa os clientes.
    const compras = [[-52, 0, 5, 7, 9], [-42, 11, 6, 4.4, 5], [-31, -4, 4.4, 6, 12], [-22, 9, 6, 6, 7], [-6, 2, 7, 5, 6]] as const
    for (const [i, [x, y, p, q, alto]] of compras.entries()) o.bloco(i % 3 === 2 ? elipse(x, y, p, p) : caixa(x - p, y - q, x + p, y + q, 0.8), Z + 0.6, Z + alto, embalagem(i * 3 + 1), 10 + i, { camada: 3, pincel: (px, py, s, _z, topo) => { if (topo && Math.abs(py - y) < 1.4 && Math.abs(px - x) < p - 1.4) tinta(s, BRANCO_GELO) } })
    o.bloco(caixa(-16.4, -11, -13.4, 20, 0.6), Z + 0.6, Z + 4, [0xc8, 0xa4, 0x5c], 20, { camada: 3 })
    // A sacola aberta no fim do balcão.
    o.bloco(caixa(44, -7, 62, 17, 5), Z, Z + 14, SACOLA, 21, { camada: 2, pincel: (x, y, s, _z, topo) => { if (topo && entre(x, 47, 59) && entre(y, -3.4, 13.4)) tinta(s, [0x9c, 0x9a, 0x94]) } })
    o.bloco(elipseGirada(52, 1, 4.6, 5.4, 0.3), Z + 8, Z + 16, embalagem(4), 22, { camada: 3 })
    o.bloco(elipse(54, 9.6, 3.4, 3.4), Z + 8, Z + 17, embalagem(9), 23, { camada: 3 })
    // A registradora no poste, do lado de quem atende.
    o.bloco(elipse(26, -b + 9, 2.4, 2.4), 0, Z + 4, PRETO_DE_PLASTICO, 24)
    porRegistradora(o.em(26, -b + 9.8), Z + 2)
    porMaquininha(o.em(38, 13, 0.1), Z + 0.6)
  }),
  // A registradora e a maquininha juntas numa ponta, sem os doces: mais de metade do tampo fica para o que se põe por cima.
  tampoLivre: (c, cena) => comObra(c, cena, PEGADA_DO_BALCAO, (o, a, b) => {
    porBancadaDaLoja(o, c, a, b)
    porRegistradora(o.em(-a + 17, 1.4), ALTO_DO_BALCAO)
    porMaquininha(o.em(-a + 38, 5, 0.12), ALTO_DO_BALCAO)
  }),
} as const satisfies VersoesDesenhadas
