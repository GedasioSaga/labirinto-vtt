/** As versões do BANCO DE ESPERA (28/12/2026): a 1ª, de três lugares, é o desenho de `../bancoDeEspera.ts`. */
import { PAPEL_BRANCO, PASTA_AZUL, PASTA_VERMELHA, RENTE, SOB_A_COISA } from '../apoioDaDelegacia'
import { porNoLugar } from '../apoioDosCaixotes'
import { liso } from '../apoioDosLivrosEPapeis'
import { ALTURA_DO_ASSENTO, comFileira } from '../bancoDeEspera'
import { G } from '../contexto'
import { caixa } from '../formas'
import type { VersoesDesenhadas } from '.'

export const versoesDoBancoDeEspera = {
  dois: comFileira([1.1 * G, 0.55 * G]),
  quatro: comFileira([2.2 * G, 0.55 * G]),
  // O lugar do meio vira a mesinha, com as revistas velhas.
  comMesinha: comFileira([1.6 * G, 0.55 * G], (c, cena, meio, meia, b) => {
    const tampo = caixa(meio - meia, -b + 5, meio + meia, b - 3, 1.6)
    cena.sombras.push({ forma: tampo, z: ALTURA_DO_ASSENTO, solta: true })
    cena.partes.push(c.peca(tampo, { classe: 'madeira', rgb: [0xb0, 0x8c, 0x64] }, { tabua: 0, bisel: 0.9, contorno: 0.3, semente: 50 }))
    for (const [i, [x, y, ang, cor]] of ([[-1.6, 1.4, -0.3, PASTA_AZUL], [1.2, 0, 0.16, PASTA_VERMELHA]] as const).entries()) {
      const por = porNoLugar(c, cena, { x: meio + x, y: y + 1, ang })
      por(caixa(-4.2, -5.6, 4.2, 5.6, 0.3), liso(cor), { tabua: 0, bisel: 0.4, contorno: 0.26, semente: 54 + i * 4, projeta: SOB_A_COISA })
      por(caixa(-3.2, -4.4, 3.2, -2.4, 0.2), liso(PAPEL_BRANCO), { ...RENTE, alfa: 0.85, semente: 55 + i * 4 })
      por(caixa(-3, -1.2, 3, 4.2, 0.3), liso([0xb8, 0xae, 0x9a]), { ...RENTE, alfa: 0.75, semente: 56 + i * 4 })
    }
  }),
} as const satisfies VersoesDesenhadas
