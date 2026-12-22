import { expect, it } from 'vitest'
import { medirRecorte } from './recorteDaArte'
import { encaixeDoPersonagem } from './texturasDaMoldura'

const LADO = 64
/** Os alfas de uma imagem em que `dentro` diz onde há corpo. */
const imagem = (dentro: (x: number, y: number) => boolean) => Uint8Array.from({ length: LADO * LADO }, (_, i) => (dentro(i % LADO, Math.floor(i / LADO)) ? 255 : 0))
const disco = (cx: number, cy: number, r: number) => (x: number, y: number) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r
const cabeca = disco(26, 18, 10)
const ombros = (x: number, y: number) => y >= 30 && x >= 8 && x < 44
const espada = (x: number, y: number) => x >= 58 && x < 61 && y >= 6

it('só o personagem recortado sai do anel: a cabeça passa do aro, o meio dele fica no meio, e os pés não descem do anel', () => {
  // O retrato de canto redondo, a ficha redonda já pronta e a cabeça cortada reta pela imagem ficam dentro.
  expect(medirRecorte(imagem(() => true), LADO), 'retrato').toBeNull()
  expect(medirRecorte(imagem((x, y) => x + y > 5 && x - y < 58), LADO), 'canto redondo').toBeNull()
  expect(medirRecorte(imagem(disco(32, 32, 31)), LADO), 'ficha pronta').toBeNull()
  expect(medirRecorte(imagem((x, y) => (x > 14 && x < 50) || y > 44), LADO), 'cortada no alto').toBeNull()

  const recorte = medirRecorte(imagem((x, y) => cabeca(x, y) || ombros(x, y) || espada(x, y)), LADO)
  expect(recorte).not.toBeNull()
  if (recorte === null) return
  // A espada à direita não puxa o eixo: a cabeça fica no meio do anel.
  expect(recorte.eixo * LADO).toBeGreaterThan(22)
  expect(recorte.eixo * LADO).toBeLessThan(33)

  const [raio, daFoto] = [32, 27]
  const alto = (sai: number) => {
    const { y, escala } = encaixeDoPersonagem(recorte, LADO, LADO, raio, daFoto, sai)
    return y + (recorte.alto - 0.5) * LADO * escala
  }
  // A força manda na altura da cabeça: mais força, mais alta, sempre acima do aro (o `y` cresce para baixo).
  expect(alto(0), 'sem sair, a cabeça inteira dentro').toBeGreaterThan(-daFoto)
  expect(alto(10)).toBeLessThan(-daFoto)
  expect(alto(50)).toBeLessThan(alto(10))
  expect(alto(100)).toBeLessThan(alto(50))
  expect(alto(100)).toBeLessThan(-raio)
  const cheio = encaixeDoPersonagem(recorte, LADO, LADO, raio, daFoto, 100)
  expect(cheio.y + (recorte.baixo - 0.5) * LADO * cheio.escala, 'sem vão embaixo').toBeGreaterThanOrEqual(daFoto - 0.01)
})
