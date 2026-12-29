/**
 * AS PORTAS DO METRÔ (28/12/2026): as folhas correm para os lados e a luz de dentro cai na plataforma; antes de fechar, a luz de aviso
 * pisca três vezes. Quem chama diz que lado está aberto; o andar da folha é daqui. Com movimento reduzido, abre e fecha na hora.
 */
import { Container, Graphics } from 'pixi.js'
import { MEDIDAS, PARTES_DO_CARRO } from '../../regras/ferrovia/composicao'
import type { PortasAbertas } from '../../regras/ferrovia/estacao'
import { PORTAS_DO_CARRO } from '../../texturas/meioTermo/trem'

/** Segundos: juntos, menos que o `FECHAR_S` da regra. O trem só parte com a folha no lugar. */
const ABRIR_S = 0.8
export const AVISO_S = 0.9
const FECHAR_S = 1.1
const PISCADAS = 3
const LUZ = 0xffe2a6
const VAO = 0xf1cf92
const FOLHA = 0xe6dcc6
const FUNDO_DA_FOLHA = 0x75656a
const LAMPADA = { acesa: 0xffb347, apagada: 0x7a5a4a }

/** Sai devagar, corre no meio e assenta: a porta pesada. */
const correr = (k: number): number => (k < 0.5 ? 16 * k ** 5 : 1 - (-2 * k + 2) ** 5 / 2)

export interface PortasDoCarro {
  readonly no: Container
  /** `casa`: em px, a deste carro. `parte`: o pedaço do carro à vista. */
  mostrar: (portas: PortasAbertas, casa: number, parte: readonly [number, number] | null, dt: number, calmo: boolean) => void
  /** Ainda há folha correndo ou luz piscando. */
  mexendo: () => boolean
}

/** `abertas`: o carro apareceu agora, já de portas abertas. */
export function criarPortasDoMetro(abertas: boolean): PortasDoCarro {
  const no = new Container({ label: 'portas' })
  const g = new Graphics()
  no.addChild(g)
  const { comprimento, largura } = MEDIDAS.metro
  let lados: PortasAbertas = 0
  let k = abertas ? 1 : 0
  let aviso = 0
  let alvo: PortasAbertas = 0
  let pintado = ''

  function pintar(casa: number, parte: readonly [number, number] | null, acesa: boolean): void {
    g.clear()
    if (k <= 0 || parte === null) return
    const e = correr(k)
    const { meios, vao, folha } = PORTAS_DO_CARRO
    const [m, meia] = [largura / 2, (vao / 2) * e]
    for (const lado of [1, -1]) {
      if ((lados & (lado === 1 ? 1 : 2)) === 0) continue
      for (const x of meios) {
        const aqui = (x / comprimento + 0.5) * PARTES_DO_CARRO
        if (aqui < parte[0] || aqui > parte[1]) continue
        const y = lado === 1 ? m - folha - 0.02 : -m + 0.02
        const ponto = (px: number, py: number): [number, number] => [px * casa, py * casa]
        for (const [longe, alfa] of [[0.5, 0.2], [1.1, 0.13]] as const) {
          g.poly([...ponto(x - meia, lado * m), ...ponto(x + meia, lado * m), ...ponto(x + meia + longe * 0.3, lado * (m + longe)), ...ponto(x - meia - longe * 0.3, lado * (m + longe))]).fill({ color: LUZ, alpha: alfa * e })
        }
        g.rect((x - meia) * casa, (lado === 1 ? y - 0.06 : y) * casa, 2 * meia * casa, (folha + 0.06) * casa).fill({ color: VAO })
        for (const para of [-1, 1]) {
          const de = x + para * meia - (para === 1 ? 0 : vao / 2)
          g.rect(de * casa, y * casa, (vao / 2) * casa, folha * casa).fill({ color: FOLHA }).stroke({ color: FUNDO_DA_FOLHA, width: 0.03 * casa, alpha: 0.8 })
        }
        g.circle(x * casa, lado * (m - 0.27) * casa, 0.055 * casa).fill({ color: acesa ? LAMPADA.acesa : LAMPADA.apagada })
      }
    }
  }

  return {
    no,
    mostrar(portas, casa, parte, dt, calmo) {
      alvo = portas
      if (portas !== 0) {
        lados = portas
        aviso = AVISO_S
        k = calmo ? 1 : Math.min(1, k + dt / ABRIR_S)
      } else if (calmo) k = 0
      else if (k > 0 && aviso > 0) aviso = Math.max(0, aviso - dt)
      else k = Math.max(0, k - dt / FECHAR_S)
      const acesa = portas === 0 && aviso > 0 && Math.floor(((AVISO_S - aviso) / AVISO_S) * PISCADAS * 2) % 2 === 0
      const agora = `${lados}|${k}|${acesa}|${casa}|${parte?.join() ?? ''}`
      if (agora === pintado) return
      pintado = agora
      pintar(casa, parte, acesa)
    },
    mexendo: () => (alvo === 0 ? k > 0 : k < 1),
  }
}
