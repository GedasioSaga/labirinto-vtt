/** AS VISTAS: o mapa apagado e as casas pintadas pelo que se quer saber. Cada cor é um traçado só, pronto para o quadro. */
import { RAMOS, criarNotas, resumoDaCasa } from './gente.js'
import { cantosDe } from './geometria.js'

const ESCADAS = {
  moradores: ['#24505a', '#317480', '#4c9ca4', '#84c7c6', '#d2f0e8'],
  riqueza: ['#54432d', '#86643a', '#bb8740', '#e6b154', '#fbe3a6'],
  perigo: ['#4c3a36', '#7c4036', '#ad4a3c', '#dd6550', '#fab09c'],
}
export const VISTAS = { nada: 'Mapa', moradores: 'Moradores', trabalho: 'Trabalho', riqueza: 'Riqueza', perigo: 'Perigo', movimento: 'Movimento' }
const FAIXAS_DE_GENTE = [2, 4, 7, 10]
const DIZ = { moradores: ['até 2', '3 a 4', '5 a 7', '8 a 10', 'mais de 10'], riqueza: ['Pobre', '', '', '', 'Rica'], perigo: ['Calmo', '', '', '', 'Perigoso'] }

/** `{ manchas: [{ cor, traco }], legenda: [[cor, nome]] }`, ou só a legenda quando a vista é das ruas. */
export function fazerVista(estado, qual) {
  if (qual === 'movimento') return { manchas: [], legenda: [['#5d4a86', 'Pouca gente passa'], ['#f3ba66', 'Muita gente passa']] }
  const areas = new Map(estado.areas.map((a) => [a.id, a]))
  const notas = criarNotas(estado)
  const porCor = new Map()
  const corDe = (c, area) => {
    if (qual === 'trabalho') return RAMOS[resumoDaCasa(c, area).ramo]?.[1] || '#5a564e'
    if (qual === 'moradores') { const { n } = resumoDaCasa(c, area); const i = FAIXAS_DE_GENTE.findIndex((v) => n <= v); return n ? ESCADAS.moradores[i < 0 ? 4 : i] : '#3a3834' }
    return ESCADAS[qual][Math.min(4, Math.floor(notas[qual](c, area) * 5))]
  }
  for (const c of estado.casas) {
    const cor = corDe(c, areas.get(c.area) || null)
    const traco = porCor.get(cor) || porCor.set(cor, new Path2D()).get(cor)
    const P = cantosDe(c)
    traco.moveTo(...P[0])
    for (let i = 1; i < 4; i += 1) traco.lineTo(...P[i])
    traco.closePath()
  }
  return { manchas: [...porCor].map(([cor, traco]) => ({ cor, traco })), legenda: qual === 'trabalho' ? Object.values(RAMOS).map(([nome, cor]) => [cor, nome]) : ESCADAS[qual].map((cor, i) => [cor, DIZ[qual][i]]) }
}
