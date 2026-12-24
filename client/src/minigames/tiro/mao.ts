import { criarRobo, type ParametrosDoRobo } from './sim'
import { MotorDoTiro } from './tela/motor'

/** Quanto da rodada o "Ver como é" mostra: com a contagem, cabe em 15 segundos. */
export const RODADA_DO_EXEMPLO_S = 11.5

/** Joga como gente boa de mira: não erra de propósito, não atira no proibido e recarrega assim que o tambor acaba. */
const MAO_CERTA: Partial<ParametrosDoRobo> = { erro: 0.35, piso: 0.2, velErro: 0.04, tempoDP: 0.01, confunde: 0, seco: 0, tatica: 0 }

/** A MÃO DO "VER COMO É" DO TIRO: chamada a cada quadro, mira, atira e recarrega no motor de verdade. */
export function criarMaoDoTiro(semente: string): (motor: MotorDoTiro) => void {
  const robo = criarRobo(MAO_CERTA, semente)
  return (motor) => {
    const { rodada } = motor
    if (motor.J.fase !== 'rodada' || rodada === null) return
    const gesto = robo.decidir(rodada)
    motor.mirarEm(gesto.x, gesto.y)
    if (gesto.atirar) motor.pedirTiro()
    if (gesto.recarregar) motor.pedirRecarga()
  }
}

const QUADRO_S = 1 / 60
/** De cada dez tiros do exemplo, oito acertam. */
const PRECISAO_DO_EXEMPLO = 0.8

/** O pedaço de rodada que o exemplo mostra, jogado sem tela: a mão acerta quase tudo? */
export function rodadaServeDeExemplo(semente: string): boolean {
  const motor = new MotorDoTiro({ agora: () => 0, quadro: () => 0, cancelarQuadro: () => undefined, controles: () => [] })
  const mao = criarMaoDoTiro(semente)
  motor.comecar('normal', semente, 1)
  for (let t = 0; t < RODADA_DO_EXEMPLO_S * 2 && (motor.rodada?.t ?? 0) < RODADA_DO_EXEMPLO_S; t += QUADRO_S) {
    mao(motor)
    motor.avancar(QUADRO_S)
  }
  const { acertos = 0, tiros = 0 } = motor.rodada ?? {}
  return tiros > 0 && acertos / tiros >= PRECISAO_DO_EXEMPLO
}
