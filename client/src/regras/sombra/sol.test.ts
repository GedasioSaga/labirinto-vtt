import { describe, expect, it } from 'vitest'
import type { Periodo } from '../../types/map'
import type { ModoDoSol, SombrasDoMapa } from '../../types/mapa/sombras'
import { SOMBRAS_PADRAO } from './leitura'
import { poligonosDaSombra } from './projecao'
import { solDaCena, type SolDaCena } from './sol'

const comSol = (modo: ModoDoSol): SombrasDoMapa => ({ ...SOMBRAS_PADRAO, sol: { ...SOMBRAS_PADRAO.sol, modo } })

function sol(periodo: Periodo, hora?: number, modo: ModoDoSol = 'hora'): SolDaCena {
  const s = solDaCena(comSol(modo), { periodo, hora })
  if (s === null) throw new Error(`sem sol: ${modo} ${periodo} ${hora ?? ''}`)
  return s
}

const anguloDe = (s: SolDaCena): number => (Math.atan2(s.y, s.x) * 180) / Math.PI

describe('o sol da cena', () => {
  it('a sombra muda de lado e de tamanho com o período; a hora do calendário anda sem pulo; parado e sem sol vencem a hora', () => {
    const dia = sol('dia')
    const tarde = sol('tarde')
    const noite = sol('noite')
    expect(dia.x).toBeGreaterThan(0.3)
    expect(tarde.x).toBeLessThan(-0.3)
    expect(noite.y).toBeGreaterThan(0.9)
    expect(tarde.comprimento).toBeGreaterThanOrEqual(1.5 * dia.comprimento)
    expect(dia.forca).toBeGreaterThan(tarde.forca)
    expect(tarde.forca).toBeGreaterThan(noite.forca)

    // As 24 horas, de 6 em 6 minutos (o passo da hora no fio): nem o ângulo, nem o tamanho, nem a força saltam.
    let antes = sol('noite', 0)
    for (let decimos = 1; decimos <= 240; decimos += 1) {
      const h = (decimos % 240) / 10
      const agora = sol('dia', h)
      expect(Math.abs(anguloDe(agora) - anguloDe(antes)), `ângulo às ${h}h`).toBeLessThanOrEqual(2.001)
      expect(Math.abs(agora.comprimento - antes.comprimento), `tamanho às ${h}h`).toBeLessThanOrEqual(0.101)
      expect(Math.abs(agora.forca - antes.forca), `força às ${h}h`).toBeLessThanOrEqual(0.011)
      antes = agora
    }

    expect(sol('noite', 0, 'fixo')).toEqual(sol('dia', 9, 'fixo'))
    expect(solDaCena(comSol('nenhum'), { periodo: 'dia', hora: 12 })).toBeNull()
    expect(solDaCena({ ...comSol('hora'), ligado: false }, { periodo: 'dia' })).toBeNull()

    // A coluna de 1 casa: de dia a sombra sai para a direita dela, à tarde para a esquerda; peça rente não projeta.
    const coluna = [{ x: 0, y: 0 }, { x: 64, y: 0 }, { x: 64, y: 64 }, { x: 0, y: 64 }]
    const pontos = (s: SolDaCena, altura: number): number[] => poligonosDaSombra(coluna, s, altura, 64).flat().map((p) => p.x)
    expect(Math.max(...pontos(dia, 1.8))).toBeGreaterThan(64 + 16)
    expect(Math.min(...pontos(tarde, 1.8))).toBeLessThan(-16)
    expect(poligonosDaSombra(coluna, dia, 0, 64)).toEqual([])
  })
})
