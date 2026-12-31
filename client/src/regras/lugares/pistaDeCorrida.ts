/**
 * A PISTA DE CORRIDA DE ANIMAIS: o oval de terra com o box de largada, o gramado do meio com o lago, a arquibancada diante da chegada e as baias do
 * outro lado. Quem corre está dentro da peça da pista (`regras/corrida/corrida.ts`); a largada é do mestre. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { CORRIDA_DE_FABRICA } from '../corrida/corrida'
import { bilheteiro, comecarObra, porTamanho, virarPara, type PlantaDoLugar } from './planta'

const TERRA = 'terra-batida'

export function plantaDaPistaDeCorrida(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const vezes = porTamanho(tamanho, 0.9, 1.2, 1.6)
  const [meiaPista, meiaAltura]: Ponto = [13 * vezes, 7 * vezes]
  const w = Math.ceil(meiaPista * 2 + 7)
  const norte = 6.2
  const h = Math.ceil(norte + meiaAltura * 2 + 10)
  const o = comecarObra(semente, w, h)
  const [cx, cy]: Ponto = [w / 2, norte + meiaAltura]
  const portao: Ponto = [cx + o.entre(-0.4, 0.4), h - 1.6]
  const chegada = cy + meiaAltura
  o.terreno('grama-calma')

  // A terra em volta da pista e o pátio da arquibancada.
  const oval = (folga: number): Ponto[] => Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const reto = meiaPista - meiaAltura
    const r = meiaAltura + folga + 0.25 * Math.sin(a * 5) + 0.2 * Math.sin(a * 9 + 1)
    return [cx + Math.sign(c) * reto * Math.min(1, Math.abs(c) * 3) + c * r, cy + s * r]
  })
  o.canteiro(oval(1.1), TERRA, 0.8)
  const arquibancada = porTamanho(tamanho, 0.95, 1.1, 1.3)
  const daReta = chegada + 0.7 + (3.5 * arquibancada) / 2
  const longe = 4 * arquibancada + 1.9
  o.canteiro([[cx - longe * 2 + 1.4, chegada + 0.4], [cx + longe * 2 - 1.4, chegada + 0.4], [cx + longe * 2 - 1, daReta + 2.6], [cx + 2.6, h - 1.4], [cx - 2.6, h - 1.3], [cx - longe * 2 + 0.8, daReta + 2.7]], TERRA, 0.8)
  o.alameda(1.6, 'arenito-em-lajes', [[portao[0], h - 0.2], portao, [cx, chegada + 1]], 0.4)
  o.passagem(1.2, [[cx, chegada + 1], [cx, cy]])

  // O miolo: o gramado mais queimado de sol, o lago comprido e as moitas. As árvores entram antes da pista, que ocupa o oval inteiro.
  o.canteiro(miolo([cx, cy], vezes), 'grama-seca', 0.4)
  const [lx, ly]: Ponto = [cx + o.entre(1.4, 2.4) * vezes, cy - 0.1]
  const lago = Array.from({ length: 20 }, (_, i): Ponto => {
    const a = (i / 20) * Math.PI * 2
    const r = 1 + 0.14 * Math.sin(a * 2 + 1) + 0.1 * Math.sin(a * 3)
    return [lx + Math.cos(a) * 3.1 * vezes * r, ly + Math.sin(a) * 1.15 * vezes * r]
  })
  o.agua(lago)
  for (const [dx, dy, casas] of [[-5.4, -0.7, 2.9], [-3.9, 0.6, 2.2], [-6.6, 0.7, 2], [6.4, 0.2, 2.6]] as const) o.arvore([cx + dx * vezes, cy + dy * vezes], casas * Math.min(1.3, vezes))
  o.perto('estatuaEquestre', [cx - 2 * vezes, cy], { vezes: 1.3 * vezes, giro: o.entre(-10, 10), folga: 0 }, 0.6)
  o.peca('corridaDeAnimais', [cx, cy], { vezes, versao: o.escolhe(['cavalos', 'cavalos', 'avestruzes', 'lagartos']), folga: 0, mais: { corrida: { ...CORRIDA_DE_FABRICA, semente } } })

  // A arquibancada diante da chegada, dos dois lados da passagem.
  for (const lado of [-1, 1]) {
    o.peca('arquibancadaLonga', [cx + lado * longe, daReta], { giro: 180 + o.entre(-1.5, 1.5), vezes: arquibancada, versao: lado < 0 ? 'madeira' : 'almofadas', folga: 0 })
    o.perto('varalDeBandeirinhas', [cx + lado * longe, daReta + 1.9 * arquibancada + 0.3], { giro: o.entre(-5, 5), vezes: 1.3, folga: 0 }, 0.5)
  }

  // As baias ao norte: a sala comprida, uma porta por baia, o cocho e o feno dentro.
  const baias = porTamanho(tamanho, 3, 4, 6)
  const [bx0, by0]: Ponto = [cx - baias * 1.35 - meiaPista * 0.3, 1.5]
  for (let i = 0; i < baias; i += 1) {
    const x = bx0 + i * 2.7
    o.sala({ pontos: [[x, by0], [x + 2.7, by0], [x + 2.7, by0 + 3.2], [x, by0 + 3.2]], redonda: false, teto: 'telhas', parede: 'madeira', espessura: 12, chao: TERRA, ...(i === 0 ? {} : { semParede: [3] }) })
    o.porta({ em: [x + 1.35, by0 + 3.2], vao: 1.4, tipo: 'gate' })
    o.peca('cocho', [x + 1.35 + o.entre(-0.2, 0.2), by0 + 0.5], { vezes: 0.9, folga: 0 })
    if (o.sorte() < 0.7) o.peca('feno', [x + o.escolhe([0.8, 1.9]), by0 + 1.7], { vezes: 0.9, giro: o.entre(-40, 40), folga: 0 })
  }
  o.reservarCaixa([bx0 + baias * 1.35, by0 + 1.6], baias * 2.7 + 0.6, 3.8)
  o.passagem(0.8, [[bx0, by0 + 4], [bx0 + baias * 2.7, by0 + 4]])
  o.perto('feno', [bx0 + baias * 2.7 + 1.6, by0 + 2], { vezes: 1.5, giro: o.entre(0, 60) }, 1.4)
  o.perto('carroca', [bx0 + baias * 2.7 + 4.6, by0 + 1.8], { giro: o.entre(70, 110) }, 2)

  o.peca('portalDoPasseio', portao, { placa: true, versao: 'comBandeiras' })
  const bilheteria = o.perto('bilheteria', [portao[0] + 4.6, portao[1] - 1], { giro: o.entre(-8, 8), versao: 'listrada' }, 2.4)
  const barraca: Ponto = [portao[0] - 5, portao[1] - 1]
  o.perto('barracaDaFeira', barraca, { giro: virarPara(barraca, portao) * 0.3, versao: 'comida' }, 2.4)
  o.beiraDeArvores(porTamanho(tamanho, 11, 14, 19), 3.8)

  const nosDegraus: Ponto[] = []
  for (const lado of [-1, 1]) for (let l = Math.floor(daReta - 1.3 * arquibancada); l < daReta + 1.3 * arquibancada; l += 1) for (let c = Math.ceil(cx + lado * longe - 3.6 * arquibancada); c < cx + lado * longe + 3.4 * arquibancada; c += 1) nosDegraus.push([c, l])
  return o.pronta(
    [
      { onde: { casas: nosDegraus }, parte: 0.75, fazer: 'assiste', nome: 'Torcida da corrida' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > chegada + 0.6) }, parte: 0.25, fazer: 'passeia', nome: 'Porta da pista' },
      { onde: { casas: [[Math.floor(bx0 + 1), Math.floor(by0 + 4)], [Math.floor(bx0 + baias * 2.7 - 1), Math.floor(by0 + 4)]] }, quantos: 2, fazer: 'trabalha', nome: 'Tratadores' },
      ...bilheteiro(bilheteria),
    ],
    [portao[0], h - 1],
    [[cx, chegada + 1.2], [cx, cy + 4 * vezes], [bx0 + 1.35, by0 + 4]],
  )
}

/** O gramado de dentro da cerca, na medida do desenho da pista. */
function miolo([cx, cy]: Ponto, vezes: number): Ponto[] {
  const [reto, raio] = [5.9 * vezes, 2.2 * vezes]
  return Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2
    return [cx + Math.sign(Math.cos(a)) * reto + Math.cos(a) * raio, cy + Math.sin(a) * raio]
  })
}
