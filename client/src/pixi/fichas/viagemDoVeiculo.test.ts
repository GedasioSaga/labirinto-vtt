/**
 * O VEÍCULO DIRIGIDO PELA JOGADORA, NA TELA DO MESTRE (F1, 27/12/2026): o deslize faz a curva por onde ele andou, em vez de cortar
 * a quina, e na meia-volta quem vai a bordo gira com ele, em vez de se cruzar. A viagem inteira, quadro a quadro.
 */
import { Container, Graphics } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { comMovimentoRemoto } from '../../lib/movimentoRemoto'
import { TOKEN_GLIDE_MS } from '../../player/tokenGlide'
import { createTokenTurns } from '../../player/tokenTurn'
import type { Pose } from '../../regras/veiculo/estrada'
import type { Token } from '../../types/map'
import { criarLuzesDoCorpo } from './luzesDoCorpo'
import { andarAsViagens, criarViagens, poseNaTela, seguirViagem } from './viagemDoVeiculo'

const G = 50
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })

/** O carro no lugar novo, com a Ana ao volante e a Bia uma casa atrás; `quadro(t)` = o que a tela mostra `t` ms depois. */
function viagem(antes: Pose, fim: Pose, caminho?: readonly Pose[]) {
  const corpo: NonNullable<Token['corpo']> = { objeto: { id: '', src: '', x: 0, y: 0, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia: 'carroModerno' } }
  const carro = ficha('carro', fim.x, fim.y, { size: 3, rotation: fim.rotation, corpo, veiculo: { lugares: 4, passageiros: ['ana', 'bia'] } })
  const rad = (fim.rotation * Math.PI) / 180
  const fichas = [carro, ficha('ana', fim.x, fim.y), ficha('bia', fim.x - Math.sin(rad) * G, fim.y + Math.cos(rad) * G)]
  const vistas = new Map(fichas.map((t) => {
    const wrapper = new Container()
    wrapper.position.set(t.x, t.y)
    const desenho = new Graphics()
    return [t.id, { wrapper, corpo: t.id === 'carro' ? { desenho, luzes: criarLuzesDoCorpo(desenho, undefined), voo: null, frente: rad, token: { ...carro, corpo }, grid: G, pintura: { escala: 1, resolucao: 1 } } : null }]
  }))
  const viagens = criarViagens()
  const andou = () => fichas.forEach((t) => seguirViagem(viagens, t, fichas, G, t.id === 'carro' ? antes : null, { desliza: true, andou: true, now: 0 }))
  if (caminho === undefined) andou()
  else comMovimentoRemoto('carro', andou, caminho)
  const quadro = (t: number) => {
    andarAsViagens(viagens, createTokenTurns(), t, (id) => vistas.get(id))
    return Object.fromEntries([...vistas].map(([id, v]) => [id, { x: v.wrapper.position.x, y: v.wrapper.position.y }]))
  }
  return { quadro, viagens, fichas }
}
const QUADROS = Array.from({ length: 14 }, (_, i) => (i * TOKEN_GLIDE_MS) / 15)

describe('a viagem do veículo na tela do mestre', () => {
  it('na quina ele vai pelo caminho da mão dela: nunca por dentro da quina', () => {
    const quina: Pose[] = [{ x: 500, y: 200, rotation: 90 }, { x: 500, y: 200, rotation: 180 }]
    const { quadro } = viagem({ x: 200, y: 200, rotation: 90 }, { x: 500, y: 500, rotation: 180 }, quina)
    for (const t of QUADROS) {
      const { carro } = quadro(t)
      expect(Math.min(Math.abs((carro?.x ?? 0) - 500), Math.abs((carro?.y ?? 0) - 200)), `${t} ms`).toBeLessThan(1)
    }
  })

  it('na meia-volta quem vai atrás gira com o carro: a uma casa de quem dirige do começo ao fim, e no banco certo ao chegar', () => {
    const { quadro, viagens, fichas } = viagem({ x: 400, y: 400, rotation: 0 }, { x: 400, y: 250, rotation: 180 })
    for (const t of QUADROS) {
      const { ana, bia } = quadro(t)
      expect(Math.hypot((ana?.x ?? 0) - (bia?.x ?? 0), (ana?.y ?? 0) - (bia?.y ?? 0)), `${t} ms`).toBeCloseTo(G, 3)
    }
    // No fim ninguém é mexido: o deslize de cada um já o pôs no lugar.
    const antes = quadro(QUADROS[13] ?? 0)
    expect(quadro(TOKEN_GLIDE_MS)).toEqual(antes)
    expect(viagens.size).toBe(0)
    expect(fichas.find((t) => t.id === 'bia')).toMatchObject({ x: 400, y: 200 })
  })

  it('o barco de disco faz a curva da mão dela sem virar, com cada um no mesmo afastamento; sem caminho, desliza reto como sempre', () => {
    const quina: Pose[] = [{ x: 200, y: 500, rotation: 0 }]
    const barco = ficha('barco', 500, 500, { size: 2, veiculo: { lugares: 3, passageiros: ['ana'] } })
    const fichas = [barco, ficha('ana', 450, 480)]
    const vistas = new Map(fichas.map((t) => [t.id, { wrapper: new Container(), corpo: null }]))
    const viagens = criarViagens()
    const antes = poseNaTela(barco, { x: 200, y: 200 }, null)
    const andou = () => fichas.forEach((t) => seguirViagem(viagens, t, fichas, G, t.id === 'barco' ? antes : { x: 150, y: 180, rotation: 0 }, { desliza: true, andou: t.id === 'barco', now: 0 }))
    andou()
    expect(viagens.size).toBe(0)
    comMovimentoRemoto('barco', andou, quina)
    for (const t of QUADROS) {
      andarAsViagens(viagens, createTokenTurns(), t, (id) => vistas.get(id))
      const [b, a] = [vistas.get('barco')?.wrapper.position, vistas.get('ana')?.wrapper.position]
      expect(Math.min(Math.abs((b?.x ?? 0) - 200), Math.abs((b?.y ?? 0) - 500)), `${t} ms`).toBeLessThan(1)
      expect([(a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0)].map(Math.round)).toEqual([-50, -20])
    }
  })

  it('a passageira que o mestre pôs noutro lugar no meio da viagem fica onde ele pôs', () => {
    const { quadro, viagens, fichas } = viagem({ x: 200, y: 200, rotation: 90 }, { x: 500, y: 200, rotation: 90 })
    const bia = fichas.find((t) => t.id === 'bia')
    const antes = quadro(40).bia
    if (bia !== undefined) seguirViagem(viagens, bia, fichas, G, null, { desliza: false, andou: false, now: 60 })
    expect(quadro(120).bia).toEqual(antes)
    expect(viagens.size).toBe(1)
  })
})
