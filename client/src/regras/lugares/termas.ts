/**
 * AS TERMAS: o salão redondo de cúpula com a piscina de mosaico e as colunas, o vestiário de telhas encostado nele e o pátio com a piscina de pedra
 * ao ar livre. A cúpula é um telhado de Sala: fecha para quem está fora e some com a ficha dentro. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { comecarObra, porTamanho, redondoComPortas, virarPara, type PlantaDoLugar } from './planta'

const LAJES = 'arenito-em-lajes'

export function plantaDasTermas(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const [w, h] = porTamanho<Ponto>(tamanho, [21, 18], [30, 24], [39, 31])
  const raio = porTamanho(tamanho, 5, 6.8, 9)
  const o = comecarObra(semente, w, h)
  const [cx, cy]: Ponto = [porTamanho(tamanho, 12.6, 14.2, 17.6), raio + porTamanho(tamanho, 1.9, 2.4, 2.8)]
  const lados = porTamanho(tamanho, 16, 20, 24)
  const apotema = raio * Math.cos(Math.PI / lados)
  const portao: Ponto = [cx + o.entre(-0.4, 0.4), h - 1.6]
  o.terreno('grama-calma')

  // O piso claro que junta tudo: em volta do salão, até o pátio.
  const patio: Ponto = [w - porTamanho(tamanho, 3.6, 7, 9.4), h - porTamanho(tamanho, 4.4, 7.4, 9.4)]
  const doPatio = porTamanho<Ponto>(tamanho, [2.6, 2.8], [6, 5.1], [8.2, 6.6])
  o.canteiro(Array.from({ length: 56 }, (_, i) => {
    const a = (i / 56) * Math.PI * 2
    const r = raio + 1.15 + 0.35 * Math.sin(a * 3 + 1) + 0.2 * Math.sin(a * 7)
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  }), LAJES, 0.5)
  if (tamanho !== 'pequeno') o.canteiro(Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2
    const r = 1 + 0.06 * Math.sin(a * 3) + 0.05 * Math.sin(a * 5 + 2)
    return [patio[0] + Math.cos(a) * doPatio[0] * r, patio[1] + Math.sin(a) * doPatio[1] * r]
  }), LAJES, 0.5)
  o.alameda(1.5, LAJES, [[portao[0], h - 0.2], portao, [cx, cy + apotema - 0.4]], 0.4)
  o.passagem(1, [[cx, cy + apotema], [cx, cy + apotema - 1.6]])
  if (tamanho !== 'pequeno') o.passagem(0.9, [[cx, cy + apotema + 1.7], [patio[0] - doPatio[0] + 1.2, patio[1] - 0.6]])

  // O salão redondo, com as portas ao sul e para o vestiário a oeste.
  o.sala({ pontos: redondoComPortas([cx, cy], raio, lados), redonda: true, teto: 'cupula', parede: 'parede-caiada', espessura: 20, chao: 'azulejo-branco', principal: true, semParede: [lados / 4] })
  o.porta({ em: [cx, cy + apotema], vao: 1.4, tipo: 'double' })
  const daPiscina = porTamanho(tamanho, 1.12, 1.56, 2.1)
  o.peca('piscinaDeTermas', [cx, cy - 0.1], { vezes: daPiscina, versao: o.escolhe(['mosaico', 'redonda']), folga: 0 })
  const colunas = porTamanho(tamanho, 8, 10, 14)
  for (let i = 0; i < colunas; i += 1) {
    const a = Math.PI / 2 + Math.PI / colunas + (i / colunas) * Math.PI * 2
    const r = raio - 1.05
    if (Math.abs(Math.sin(a)) < 0.26 && Math.cos(a) < 0) continue
    o.peca('colunaLisa', [cx + Math.cos(a) * r, cy + Math.sin(a) * r], { vezes: porTamanho(tamanho, 0.85, 1, 1.2), folga: 0 })
  }
  for (const a of porTamanho<readonly number[]>(tamanho, [-1.57], [-1.57, 0.31], [-1.57, 0.22, -0.67, -2.47])) {
    const em: Ponto = [cx + Math.cos(a) * (raio - 0.85), cy + Math.sin(a) * (raio - 0.85)]
    o.peca('bancoDePedra', em, { giro: virarPara(em, [cx, cy]), folga: 0 })
  }
  for (const lado of [-1, 1]) o.peca('vaso', [cx + lado * 1.35, cy + apotema - 0.55], { vezes: 1.3, folga: 0 })

  // O vestiário encosta na aresta do oeste: entra-se pelo salão ou pela porta de fora.
  const [vw, vh] = porTamanho<Ponto>(tamanho, [5, 5], [6, 6.4], [7, 8.4])
  const leste = cx - apotema
  const [x0, y0] = [leste - vw, cy - vh / 2 + 0.6]
  o.sala({ pontos: [[x0, y0], [leste, y0], [leste, y0 + vh], [x0, y0 + vh]], redonda: false, teto: 'telhas', parede: 'parede-caiada', espessura: 18, chao: 'azulejo-verde' })
  o.porta({ em: [leste, cy], vao: 1, tipo: 'normal' })
  o.porta({ em: [x0 + vw * 0.42, y0 + vh], vao: 1, tipo: 'normal' })
  o.alameda(0.9, LAJES, [[x0 + vw * 0.42, y0 + vh - 0.3], [x0 + vw * 0.42 + 0.3, y0 + vh + 1.6], [cx - 1, Math.min(h - 3, cy + raio + 1.5)]], 0.5)
  for (let i = 0; i < Math.floor(vw) - 1; i += 1) o.peca('armarioDeVestiario', [x0 + 1 + i, y0 + 0.4], { folga: 0 })
  o.peca('bancoDePedra', [x0 + vw * 0.46, y0 + vh * 0.42], { vezes: 1.1, folga: 0 })
  o.peca('armarioDeVestiario', [x0 + 0.4, y0 + vh * 0.6], { giro: 270, folga: 0 })
  if (tamanho !== 'pequeno') o.peca('armarioDeVestiario', [x0 + 0.4, y0 + vh * 0.6 + 1.1], { giro: 270, folga: 0 })
  o.reservar([cx, cy], raio + 0.4)
  o.reservarCaixa([x0 + vw / 2, y0 + vh / 2], vw + 0.6, vh + 0.6)

  // O pátio: a piscina de pedra natural, os guarda-sóis de um lado e a fonte de pedra do outro.
  if (tamanho !== 'pequeno') {
    o.peca('piscinaDeTermas', [patio[0] + 0.4, patio[1] - 0.2], { versao: 'dePedra', vezes: porTamanho(tamanho, 1, 1.12, 1.5), giro: o.entre(-12, 12), folga: 0.2 })
    for (const [dx, dy] of porTamanho<readonly Ponto[]>(tamanho, [], [[-0.62, 0.72], [0.5, 0.78]], [[-0.7, 0.62], [-0.1, 0.84], [0.62, 0.7]])) {
      const em: Ponto = [patio[0] + dx * doPatio[0], patio[1] + dy * doPatio[1]]
      o.perto('guardaSolComEspreguicadeira', em, { giro: o.entre(-50, 50), vezes: 1.1, folga: 0.12, ...(o.sorte() < 0.4 ? { outraCor: true as const } : {}) }, 1.6)
    }
    if (tamanho === 'grande') o.perto('piscinaDeTermas', [w - 5.6, 5], { versao: 'redonda', vezes: 0.95, giro: o.entre(-20, 20) }, 2.4)
  }
  o.peca('portalDoPasseio', portao, { placa: true, versao: 'madeira', vezes: 1.22 })
  for (const em of [[cx - 2.4, cy + raio + 1.4], [cx + 2.5, cy + raio + 1.7]] as const) o.perto('laranjeiraEmCanteiro', em, { vezes: 1.2 }, 1.2)
  for (const em of [[portao[0] - 3.2, portao[1] - 1.8], [cx + raio + 1.6, cy + raio * 0.6]] as const) o.perto('lampiao', em, { versao: 'posteAGas', vezes: 1.7 }, 1.6)
  for (let i = 0; i < porTamanho(tamanho, 3, 5, 8); i += 1) o.perto('canteiroDeFlores', [o.entre(3, w - 3), o.entre(3, h - 3)], { giro: o.entre(0, 180), vezes: o.entre(1.1, 1.5) }, 3)
  o.beiraDeArvores(porTamanho(tamanho, 9, 13, 18), 3.6)
  o.moitasSoltas(porTamanho(tamanho, 2, 4, 7), 3)

  return o.pronta(
    [
      { onde: { sala: 0 }, parte: 0.5, fazer: 'passeia', nome: 'Salão das termas' },
      { onde: { sala: 1 }, parte: 0.12, fazer: 'passeia', nome: 'Vestiário' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > cy + raio + 0.4) }, parte: 0.38, fazer: 'passeia', nome: 'Pátio das termas' },
    ],
    [portao[0], h - 1],
    [[cx, cy + apotema - 1.4], [cx, cy], [leste - 1, cy], ...(tamanho === 'pequeno' ? [] : [[patio[0] - doPatio[0] + 1.4, patio[1] - 0.6] as Ponto])],
  )
}
