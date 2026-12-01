import { describe, expect, it } from 'vitest'
import { DIFICULDADES_DA_FECHADURA, type Fechadura } from '../../lib/fechaduras/tipos'
import { gerarMecanismo, quadroVisivel } from './logica'
import { BORDA_DA_PLACA, circulosDaPlaca, medidasDaPlaca } from './Placa'

const SEMENTES = 300

describe('a placa do Mecanismo', () => {
  it('cabe tudo dentro da borda: engrenagem com sombra, braço da manivela girando, seta da trava e ferrolho, em 300 sementes por dificuldade', () => {
    const vazamentos: string[] = []
    for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
      for (let semente = 1; semente <= SEMENTES; semente++) {
        const fechadura: Fechadura = semente % 2 === 0 ? { tipo: 'mecanismo', dificuldade, peca: 'Engrenagem de latão' } : { tipo: 'mecanismo', dificuldade }
        const quadro = quadroVisivel(gerarMecanismo(fechadura, semente))
        const medidas = medidasDaPlaca(quadro)
        for (const c of circulosDaPlaca(quadro, medidas)) {
          const fora = c.x - c.raio < BORDA_DA_PLACA || c.y - c.raio < BORDA_DA_PLACA || c.x + c.raio > medidas.largura - BORDA_DA_PLACA || c.y + c.raio > medidas.altura - BORDA_DA_PLACA
          if (fora) vazamentos.push(`${dificuldade} #${semente}: ${c.oQue}`)
        }
      }
    }
    expect(vazamentos.slice(0, 6), `${vazamentos.length} coisas passam da borda`).toEqual([])
  })
})
