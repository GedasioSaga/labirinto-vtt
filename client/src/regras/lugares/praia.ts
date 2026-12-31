/**
 * A PRAIA DE LAZER: a faixa de mar em cima e a areia de beira torta embaixo, com os guarda-sóis em grupos, a quadra, o quiosque, o píer com o
 * trampolim e o bote na água. Nasce na beira do mar que já existe (`beiraDoMar.ts`); em mapa sem mar, traz a própria faixa. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { comecarObra, porTamanho, type PlantaDoLugar } from './planta'

const DECK = 'assoalho-claro'

/** Quantas casas de cima são mar, por tamanho: é a faixa que `beiraDoMar.ts` põe em cima da água. */
export const FAIXA_DE_MAR: Readonly<Record<TamanhoDoLugar, number>> = { pequeno: 4, medio: 7, grande: 8 }

export function plantaDaPraia(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const [w, h] = porTamanho<Ponto>(tamanho, [18, 13], [33, 22], [45, 27])
  const mar = FAIXA_DE_MAR[tamanho]
  const o = comecarObra(semente, w, h)
  const ondas = [o.entre(0, 6), o.entre(0, 6)]
  const daBeira = (x: number): number => mar + 0.55 * Math.sin(x * 0.42 + ondas[0]) + 0.35 * Math.sin(x * 0.9 + ondas[1])
  const portao: Ponto = [w * 0.5 + o.entre(-1.5, 1.5), h - 1.6]

  // A relva do sul, a areia por cima dela e o mar por cima da areia: três beiras tortas, nenhuma igual à outra.
  o.canteiro(faixa(w, 0.4, (x) => h - 5.4 + 0.8 * Math.sin(x * 0.3 + 1), () => h - 0.3), 'grama-calma', 0.8)
  o.canteiro(faixa(w, 0.2, () => mar - 2.2, (x) => h - porTamanho(tamanho, 2.6, 3.2, 3.8) + 0.7 * Math.sin(x * 0.36 + ondas[1]) + 0.4 * Math.sin(x * 0.8)), 'areia', 0.9)
  o.agua(faixa(w, 0.2, () => 0.2, daBeira), { tipo: 'mar', passa: true })

  // O passeio de tábuas: do portal até a areia, e ao longo dela.
  const dobra: Ponto = [portao[0] + o.entre(-0.8, 0.8), h - 4.2]
  o.alameda(1.1, DECK, [[portao[0], h - 0.2], portao, dobra], 0.1)
  o.alameda(0.9, DECK, [[3.4, h - 4 + o.entre(-0.3, 0.3)], [w * 0.28, h - 4.6], dobra, [w * 0.74, h - 4.7], [w - 3.4, h - 4 + o.entre(-0.3, 0.3)]], 0.1)
  o.passagem(1, [dobra, [dobra[0], mar + 1.4]])

  // O píer entra no mar; o trampolim salta da ponta dele.
  const xPier = w * porTamanho(tamanho, 0.24, 0.2, 0.17)
  const doPier = porTamanho(tamanho, 3.4, 4.8, 5.6)
  o.canteiro([[xPier - 1.05, mar - doPier + 1.6], [xPier + 1.05, mar - doPier + 1.6], [xPier + 1.05, mar + 1.7], [xPier - 1.05, mar + 1.7]], DECK, 0)
  o.peca('pier', [xPier, mar + 1.7 - 2.1], { vezes: 1.12, folga: 0 })
  if (tamanho !== 'pequeno') o.peca('pier', [xPier, mar + 1.7 - 5], { vezes: 1.12, folga: 0 })
  o.peca('trampolim', [xPier + 2.6, mar - porTamanho(tamanho, 1.2, 2.6, 3.2)], { giro: 180 + o.entre(-6, 6), versao: tamanho === 'pequeno' ? 'baixo' : 'torre', folga: 0 })
  o.passagem(0.9, [[xPier, mar + 1.6], [xPier, mar + 3]])
  o.perto('bote', [w * porTamanho(tamanho, 0.66, 0.55, 0.55), mar - porTamanho(tamanho, 2, 3, 3)], { giro: o.entre(-30, 30), folga: 0 }, 0.4)
  if (tamanho === 'grande') o.perto('bote', [w * 0.82, mar - 4.4], { giro: o.entre(140, 200), folga: 0 }, 0.4)

  // A quadra de um lado, o quiosque do outro, com as mesas dele.
  const areia = h - 5.6
  if (tamanho !== 'pequeno') o.perto('quadraDeAreia', [w - porTamanho(tamanho, 6, 7.2, 8), (mar + areia) / 2 + 0.6], { versao: o.escolhe(['rede', 'traves']), giro: o.entre(-5, 5) }, 1.4)
  const quiosque: Ponto = [porTamanho(tamanho, w - 3.4, w * 0.33, w * 0.32), areia - 0.2]
  o.perto('quiosqueDePalha', quiosque, { vezes: porTamanho(tamanho, 1.05, 1.25, 1.4), versao: 'palha', giro: o.entre(-12, 12) }, 2)
  if (tamanho === 'grande') o.perto('quiosqueDePalha', [w * 0.62, areia], { vezes: 1.15, versao: 'listrado', giro: o.entre(-12, 12) }, 2)

  // Os guarda-sóis em grupos soltos, cada um com o seu giro e a sua cor.
  const grupos = porTamanho<readonly Ponto[]>(tamanho, [], [[0.42, 0.2], [0.55, 0.66], [0.12, 0.5], [0.66, 0.12]], [[0.34, 0.2], [0.46, 0.66], [0.62, 0.24], [0.1, 0.56]])
  for (const [gx, gy] of grupos) {
    const meio: Ponto = [w * gx, mar + 2.1 + (areia - mar - 2.6) * gy]
    const quantos = 2 + Math.floor(o.sorte() * porTamanho(tamanho, 2, 3, 3))
    for (let i = 0; i < quantos; i += 1) {
      const a = o.entre(0, 6.28)
      o.perto('guardaSolComEspreguicadeira', [meio[0] + Math.cos(a) * i * 1.1, meio[1] + Math.sin(a) * i * 0.7], { giro: o.entre(-70, 70), vezes: 1.2, folga: 0.1, ...(o.sorte() < 0.45 ? { outraCor: true as const } : {}) }, 2.6)
    }
  }

  // Na pequena o vão entre o passeio e o quiosque é um só: um guarda-sol, no lugar certo.
  if (tamanho === 'pequeno') o.perto('guardaSolComEspreguicadeira', [10, mar + 2.6], { giro: o.entre(-30, 30), folga: 0 }, 3.2)
  // As palmeiras na beira da relva, com a rede entre duas delas; a praia pequena não tem largura para a rede.
  const rede: Ponto = [w * porTamanho(tamanho, 0.2, 0.2, 0.22), h - 2.6]
  for (const lado of tamanho === 'pequeno' ? [-1] : [-1, 1]) o.arvore([rede[0] + lado * 2.1, rede[1] + lado * 0.3], 3.4, 'palmeira')
  if (tamanho !== 'pequeno') o.peca('redeDeDormir', [rede[0], rede[1]], { giro: 8, folga: 0 })
  for (let i = 0, postas = 0; i < 90 && postas < porTamanho(tamanho, 4, 8, 12); i += 1) {
    const naRelva = i % 3 !== 0
    const em: Ponto = naRelva ? [o.entre(2, w - 2), h - o.entre(1.2, 2.6)] : [o.entre(0, 1) < 0.5 ? o.entre(1.6, 3) : w - o.entre(1.6, 3), o.entre(mar + 2.4, h - 4)]
    // A copa não cobre o portal: é por ele que se entra e nele que fica o nome.
    if (Math.abs(em[0] - portao[0]) < 6.4 && em[1] > h - 5) continue
    if (o.arvore(em, o.entre(2.8, 4.2), 'palmeira')) postas += 1
  }
  o.peca('portalDoPasseio', portao, { placa: true, versao: 'madeira', vezes: 1.22 })
  o.perto('carrinhoDeDoces', [portao[0] + 4, h - 2.4], { giro: o.entre(-20, 20), versao: 'sorvete' }, 2)
  o.perto('redeDePesca', [xPier - 2.4, mar + 1.9], { giro: o.entre(0, 60), vezes: 1.2 }, 1.6)
  for (const x of porTamanho(tamanho, [w * 0.36], [w * 0.36, w * 0.66], [w * 0.36, w * 0.66])) o.perto('lampiao', [x, h - 5.8], { versao: 'posteAGas', vezes: 1.6 }, 1.4)

  const naAreia: Ponto[] = []
  for (let l = Math.ceil(mar + 1.2); l < areia + 1; l += 1) for (let c = 1; c < w - 1; c += 1) if (o.cabe('barril', [c + 0.5, l + 0.5], { folga: 0.15 })) naAreia.push([c, l])
  return o.pronta(
    [
      { onde: { casas: naAreia }, parte: 0.7, fazer: 'passeia', nome: 'Areia da praia' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l >= areia) }, parte: 0.3, fazer: 'passeia', nome: 'Passeio da praia' },
    ],
    [portao[0], h - 1],
    [dobra, [dobra[0], mar + 1.6], [xPier, mar + 2]],
  )
}

/** Uma faixa de lado a lado, com a beira de cima e a de baixo tortas e os cantos arredondados. */
function faixa(w: number, folga: number, cima: (x: number) => number, baixo: (x: number) => number): Ponto[] {
  const quantos = Math.round(w * 1.2)
  const naPonta = (i: number): number => Math.min(1, Math.min(i, quantos - i) / 2.4)
  const xs = Array.from({ length: quantos + 1 }, (_, i) => folga + ((w - folga * 2) * i) / quantos)
  const curva = (i: number, y: number, outra: number): number => y + ((outra - y) / 2) * (1 - Math.sqrt(1 - (1 - naPonta(i)) ** 2)) * 0.7
  return [
    ...xs.map((x, i): Ponto => [x, curva(i, cima(x), baixo(x))]),
    ...xs.map((x, i): Ponto => [x, curva(i, baixo(x), cima(x))]).reverse(),
  ]
}
