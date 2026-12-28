import { describe, expect, it } from 'vitest'
import { segue, type EstadoPoquer } from './estado.ts'
import { poquer } from './partida.ts'
import { roboDoPoquer } from './robo.ts'
import { acasoDe, comum, torneio } from './torneios.fixture.ts'

/** A medida de verdade usa TORNEIOS=600 ou mais; no dia a dia bastam poucos, com folga na meta. O vitest põe o ambiente do processo em `import.meta.env`. */
const TORNEIOS = Number(import.meta.env.TORNEIOS ?? 150)
const AMIGAVEL = 0
const CASSINO = 2

/** Outra partida que ninguém na mesa distingue desta, vista do `lugar`: as cartas que ele não vê trocam de dono. */
function comOutrasEscondidas(e: EstadoPoquer, lugar: number, acaso: () => number): EstadoPoquer {
  const escondida = (l: number): boolean => l !== lugar && !e.jogadores[l].aberta
  const soltas = [...e.monte, ...e.queimadas, ...e.jogadores.flatMap((j, l) => (escondida(l) ? j.cartas : []))]
  for (let i = soltas.length - 1; i > 0; i -= 1) {
    const outra = Math.floor(acaso() * (i + 1))
    ;[soltas[i], soltas[outra]] = [soltas[outra], soltas[i]]
  }
  const tira = (quantas: number): string[] => soltas.splice(0, quantas)
  return {
    ...e,
    monte: tira(e.monte.length),
    queimadas: tira(e.queimadas.length),
    jogadores: e.jogadores.map((j, l) => (escondida(l) ? { ...j, cartas: tira(j.cartas.length) } : j)),
  }
}

describe('o robô do pôquer', () => {
  it('no nível Cassino, quem joga como gente ganha pouco, e menos do que no Amigável', () => {
    const vitorias = (nivel: number): number => Array.from({ length: TORNEIOS }, (_, i) => torneio(i + 1, nivel, comum)).filter((t) => t.colocacao === 1).length / TORNEIOS
    const noCassino = vitorias(CASSINO)
    const noAmigavel = vitorias(AMIGAVEL)
    // Cinco robôs contra um: a parte justa é 16,7%. A meta do Cassino é 8%, e a folga é a do sorteio com poucos torneios.
    expect(noCassino).toBeLessThanOrEqual(0.14)
    expect(noCassino).toBeLessThan(noAmigavel)
  }, 60_000)

  it('demora como gente, e nem a escolha nem a demora mudam com as cartas que ele não vê', () => {
    let decisoes = 0
    for (let semente = 1; decisoes < 300; semente += 1) {
      const acaso = acasoDe(semente)
      let e = poquer.comecar(2 + (semente % 8), semente, { nivel: semente % 4 })
      while (poquer.vez(e) !== null && decisoes < 300 * semente) {
        if (e.fase !== 'apostando') {
          e = poquer.relogio?.acabou(e) ?? e
          continue
        }
        const lugar = e.vezDe
        const lances = poquer.lancesValidos(e, lugar)
        const visao = poquer.visaoDoLugar(e, lugar)
        const outra = comOutrasEscondidas(e, lugar, acaso)
        const doSorteio = Math.floor(acaso() * 1_000_000)
        const espera = roboDoPoquer.espera(visao, acasoDe(doSorteio))
        const qual = roboDoPoquer.escolher(visao, lances, acasoDe(doSorteio), 'Raposa')
        expect(espera).toBeGreaterThanOrEqual(250)
        expect(espera).toBeLessThanOrEqual(3000)
        expect(roboDoPoquer.espera(visao, acasoDe(doSorteio), true)).toBeGreaterThanOrEqual(250)
        expect(poquer.lancesValidos(outra, lugar)).toEqual(lances)
        expect(roboDoPoquer.escolher(poquer.visaoDoLugar(outra, lugar), lances, acasoDe(doSorteio), 'Raposa')).toBe(qual)
        // A demora não conta nem a mão dele: com outras cartas, espera o mesmo.
        expect(roboDoPoquer.espera(poquer.visaoDoLugar(e, e.jogadores.findIndex((j, l) => l !== lugar && segue(j))), acasoDe(doSorteio))).toBe(espera)
        decisoes += 1
        const resposta = poquer.jogar(e, lugar, lances[qual])
        if (!resposta.ok) throw new Error(resposta.motivo)
        e = resposta.estado
      }
    }
  })
})
