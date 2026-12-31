/** A TORRE DO MEIO DA FORTALEZA: três andares com a escada em caracol no mesmo canto, cada um com o uso dele, e o mirante aberto em cima. Puro. */
import type { Ponto } from '../cidade/contas'
import type { UsoDoComodo } from './comodos'
import type { ComodoDaBase, Obra, PortaDaBase, PredioNaPlanta } from './obra'

const VAO = 1.3
/** O canto da escada em caracol, em casas: dentro dele nada se põe. */
export const LADO_DA_ESCADA = 2.4

export function torreCentral(o: Obra, [cx, cy]: Ponto, lado: number): void {
  const [x0, y0] = [Math.round((cx - lado / 2) * 2) / 2, Math.round((cy - lado / 2) * 2) / 2]
  const [x1, y1] = [x0 + lado, y0 + lado]
  // O poço da escada é um cômodo próprio, a noroeste: a porta dele dá para a sala de cada andar.
  const poco = 4
  const corte = x0 + Math.round(lado * 0.58)
  const fundo = y0 + Math.round(lado * 0.46)
  const sala = (uso: UsoDoComodo, nome: string, a: Ponto, b: Ponto): ComodoDaBase => ({ uso, nome, de: a, ate: b })
  const porta = (x: number, y: number, tipo: PortaDaBase['tipo'] = 'normal', vao = VAO): PortaDaBase => ({ em: [x, y], vao, tipo })
  const caixa = { de: [x0, y0], ate: [x1, y1], teto: 'ardosia', tipo: 'torre' } as const // as const: dois pontos e nomes fixos
  const doPoco: PortaDaBase = porta(x0 + poco, y0 + poco / 2)
  // Ao lado do poço o saguão continua até a parede do norte: a faixa entre os dois fica livre.
  const doVao: Ponto = [x0 + poco + 1.4, y0 + poco]
  const paredesDoPoco: readonly (readonly [Ponto, Ponto])[] = [[[x0 + poco, y0], [x0 + poco, y0 + poco]], [[x0, y0 + poco], [x0 + poco, y0 + poco]]]
  const terreo: PredioNaPlanta = {
    ...caixa, nome: 'Torre do comando', comodos: [sala('saguao', 'Saguão', [x0, y0 + poco], [x1, y1])],
    divisorias: paredesDoPoco, portas: [porta(cx, y1, 'double', 2), doPoco], passagens: [doVao],
  }
  const segundo: PredioNaPlanta = {
    ...caixa, nome: 'Torre do comando, 2º andar', andar: 1,
    comodos: [sala('guerra', 'Sala de guerra', [x0, fundo], [x1, y1]), sala('mapas', 'Sala de mapas', [corte, y0], [x1, fundo])],
    divisorias: [...paredesDoPoco, [[x0 + poco, fundo], [x1, fundo]], [[corte, y0], [corte, fundo]], ...(fundo > y0 + poco ? [[[x0, fundo], [x0 + poco, fundo]] as const] : [])], // as const: dois pontos
    portas: [doPoco, porta((x0 + poco + corte) / 2, fundo), porta((corte + x1) / 2, fundo)],
  }
  const mirante: PredioNaPlanta = { ...caixa, nome: 'Mirante da torre', andar: 2, semTeto: true, comodos: [sala('mirante', 'Mirante', [x0, y0 + poco], [x1, y1])], divisorias: paredesDoPoco, portas: [doPoco], passagens: [doVao] }
  o.predio(terreo)
  o.predio(segundo)
  o.predio(mirante)
  const doCaracol = { de: [x0 + 0.6, y0 + 0.6], ate: [x0 + 0.6 + LADO_DA_ESCADA, y0 + 0.6 + LADO_DA_ESCADA] } as const // as const: dois pontos
  o.escada({ ...doCaracol, andar: 0 })
  o.escada({ ...doCaracol, andar: 1 })
  o.caminho(1.2, null, [[cx, y1 + 0.4], [cx, y1 + 2.6]])
  o.visita([cx, y1 + 1.4])
  o.visita([cx, y1])
  o.visita(doPoco.em)
}
