import { describe, expect, it } from 'vitest'
import { meiaDoCorpo, noLugarValido, posicaoValida, type ContextoDaPosicao, type RetanguloGirado } from './posicaoValida'

// A parede de cima da sala, no y = 0, de x = 0 a 640; a sala fica embaixo (y positivo). Madeira média: 20 px + contorno.
const LADO = 64
const MEIA = meiaDoCorpo({ material: 'madeira', thickness: 'medium' }, LADO)
const PAREDE = { x1: 0, y1: 0, x2: 640, y2: 0, meia: MEIA }
const SALA = [
  { x: 0, y: 0 },
  { x: 640, y: 0 },
  { x: 640, y: 640 },
  { x: 0, y: 640 },
]
const contexto = (extra: Partial<ContextoDaPosicao> = {}): ContextoDaPosicao => ({ paredes: [PAREDE], portas: [], lado: LADO, sala: SALA, outras: [], ...extra })
const armario = (y: number, x = 200, giro = 0): RetanguloGirado => ({ x, y, largura: 128, altura: 64, giro })

describe('posicaoValida', () => {
  it('a meia largura: material médio 20/2 + 1,25 de contorno; linha média 1; número contínuo vale', () => {
    expect(MEIA).toBeCloseTo(11.25)
    expect(meiaDoCorpo({ thickness: 'medium' }, LADO)).toBe(1)
    expect(meiaDoCorpo({ material: 'madeira', thickness: 'thick' }, LADO)).toBeCloseTo(17.25)
    expect(meiaDoCorpo({ material: 'madeira', thickness: 40 }, LADO)).toBeCloseTo(21.25)
  })

  it('a costa no eixo entra no corpo e o ajuste leva até a face', () => {
    const c = posicaoValida(armario(32), contexto())
    expect(c.motivo).toBe('parede')
    expect(c.ajuste?.dx ?? 0).toBeCloseTo(0)
    expect(c.ajuste?.dy ?? 0).toBeGreaterThan(MEIA)
    expect(c.ajuste?.dy ?? 0).toBeLessThan(MEIA + 0.1)
    const posta = noLugarValido(armario(32), contexto())
    expect(posta).not.toBeNull()
    expect((posta?.y ?? 0) - 32).toBeLessThan(MEIA + 0.2)
    expect(posicaoValida(armario(32 + MEIA + 0.1), contexto()).ok).toBe(true)
  })

  it('girada 90°, a conta usa o retângulo girado', () => {
    // 128x64 girado fica 64 de largura e 128 de fundura: a costa no eixo é o centro a 64.
    expect(posicaoValida(armario(64, 200, 90), contexto()).motivo).toBe('parede')
    expect(posicaoValida(armario(64 + MEIA + 0.1, 200, 90), contexto()).ok).toBe(true)
  })

  it('atravessando o eixo é "cruza"; fora do contorno é "fora"', () => {
    expect(posicaoValida(armario(5), { paredes: [PAREDE], portas: [], lado: LADO, outras: [] }).motivo).toBe('cruza')
    expect(posicaoValida(armario(300, 620), contexto()).motivo).toBe('fora')
  })

  it('o arco da porta é o quadrado da folha: dentro dele não; logo depois, sim', () => {
    const porta = { x1: 320, y1: 640, x2: 384, y2: 640 }
    const cx = contexto({ paredes: [], portas: [porta] })
    const banco: RetanguloGirado = { x: 352, y: 600, largura: 64, altura: 32, giro: 0 }
    const c = posicaoValida(banco, cx)
    expect(c.motivo).toBe('porta')
    expect(posicaoValida({ ...banco, y: 640 - 64 - 16.1 }, cx).ok).toBe(true)
    expect(noLugarValido(banco, cx)).not.toBeNull()
  })

  it('sobre outra peça: acusa e separa pelo menor caminho', () => {
    const mesa: RetanguloGirado = { x: 300, y: 300, largura: 128, altura: 64, giro: 0 }
    const cx = contexto({ paredes: [], outras: [mesa] })
    const cadeira: RetanguloGirado = { x: 300, y: 340, largura: 32, altura: 32, giro: 0 }
    expect(posicaoValida(cadeira, cx).motivo).toBe('sobre')
    const posta = noLugarValido(cadeira, cx)
    expect(posta?.y ?? 0).toBeGreaterThan(347.9)
    expect(posicaoValida({ ...cadeira, y: 350 }, cx).ok).toBe(true)
  })

  it('preso entre duas paredes perto demais: sem lugar bom, recusa', () => {
    const outra = { x1: 0, y1: 70, x2: 640, y2: 70, meia: MEIA }
    expect(noLugarValido(armario(35), contexto({ paredes: [PAREDE, outra] }))).toBeNull()
  })
})
