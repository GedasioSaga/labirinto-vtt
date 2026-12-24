import { politicaSegue, type Politica } from './sim'
import { MotorDaPesca } from './tela/motor'

/** Força do arremesso em que a mão solta: alta, longe de passar do ponto. */
const FORCA_DA_MAO = 0.82
/** Olha antes de arremessar, e reage à boia como gente. */
const OLHAR_ANTES_S = 0.8
const REACAO_S = 0.2
const DEDO = 'mao'

/** A MÃO DO "VER COMO É" DA PESCA: chamada a cada quadro, aperta e solta a linha no motor de verdade. */
export function criarMaoDaPesca(): (motor: MotorDaPesca) => void {
  let politica: Politica = politicaSegue()
  let fase = ''
  return (motor) => {
    const { J } = motor
    if (J.fase !== fase) {
      fase = J.fase
      if (fase === 'puxada') politica = politicaSegue()
    }
    if (J.fase === 'lance') {
      if (!J.carregando && J.tFase > OLHAR_ANTES_S) motor.apertar(DEDO)
      else if (J.carregando && J.forca >= FORCA_DA_MAO) motor.soltar(DEDO)
    } else if (J.fase === 'fisgada') {
      if (J.tFase > REACAO_S && !motor.segurando) motor.apertar(DEDO)
    } else if (J.fase === 'puxada' && J.puxada !== null) {
      const quer = politica(J.puxada)
      if (quer && !motor.segurando) motor.apertar(DEDO)
      else if (!quer && motor.segurando) motor.soltar(DEDO)
    } else if (motor.segurando) motor.soltar(DEDO)
  }
}

/** Quanto o lance do exemplo pode durar: dentro dos 15 s, com folga para o aparelho que engasga. */
const LANCE_QUE_CABE_S = 13.5
const QUADRO_S = 1 / 60

/** O lance inteiro da mão, jogado sem tela: pega o peixe a tempo de caber no exemplo? */
export function lanceCabeNoExemplo(sementeDaPescaria: string): boolean {
  const motor = new MotorDaPesca({ agora: () => 0, quadro: () => 0, cancelarQuadro: () => undefined, controles: () => [] })
  const mao = criarMaoDaPesca()
  motor.comecar('normal', 1, sementeDaPescaria)
  for (let t = 0; t < LANCE_QUE_CABE_S; t += QUADRO_S) {
    mao(motor)
    motor.rodar(QUADRO_S)
    const lance = motor.lerInstantaneo().resultados[0]
    if (lance !== undefined) return lance.tipo === 'pegou'
  }
  return false
}
