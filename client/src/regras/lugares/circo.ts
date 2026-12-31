/**
 * O CIRCO: a tenda redonda de lona, com o picadeiro no meio, três arquibancadas em arco e a boca virada para o sul; em volta dela a bilheteria, as
 * jaulas, as tendas dos artistas e a carroça. A tenda é uma Sala: a lona fecha para quem está fora e some com a ficha dentro. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { comecarObra, porTamanho, virarPara, type PlantaDoLugar } from './planta'

const SERRAGEM = 'terra-batida'
/** Do meio da arquibancada até o meio do picadeiro, em parte do lado dela: o arco sai do canto da peça. */
const MEIO_DO_ARCO = Math.SQRT1_2

export function plantaDoCirco(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const [w, h] = porTamanho<Ponto>(tamanho, [25, 24], [33, 30], [41, 38])
  const raio = porTamanho(tamanho, 7.4, 9.6, 12.2)
  const o = comecarObra(semente, w, h)
  const [cx, cy]: Ponto = [w / 2 + o.entre(-0.4, 0.4), raio + porTamanho(tamanho, 2.2, 2.9, 3.4)]
  const portao: Ponto = [cx + o.entre(-0.6, 0.6), h - 1.7]
  o.terreno('grama-calma')

  // O pátio de terra em volta da tenda, com a língua que desce até o portal.
  const patio: Ponto[] = Array.from({ length: 64 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2
    const r = raio + 1.1 + 0.55 * Math.sin(a * 3 + 1.2) + 0.35 * Math.sin(a * 5) + (Math.sin(a) > 0.6 ? 1.5 : 0)
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  })
  o.canteiro(patio, SERRAGEM, 0.8)
  o.alameda(1.6, SERRAGEM, [[portao[0], h - 0.2], portao, [cx, cy + raio + 0.6]], 0.7)
  o.passagem(1.2, [[cx, cy + raio], [cx, cy]])

  // A tenda: a quantidade de lados deixa uma aresta reta ao sul, do tamanho da porta dupla.
  const lados = Math.max(16, Math.round((Math.PI * 2 * raio) / 2.6 / 2) * 2)
  const comeco = Math.PI / 2 - Math.PI / lados
  const pontos: Ponto[] = Array.from({ length: lados }, (_, i) => [cx + Math.cos(comeco + (i / lados) * Math.PI * 2) * raio, cy + Math.sin(comeco + (i / lados) * Math.PI * 2) * raio])
  o.sala({ pontos, redonda: true, teto: 'lona', parede: 'bambu', espessura: 10, chao: SERRAGEM, principal: true })
  o.porta({ em: [cx, cy + raio * Math.cos(Math.PI / lados)], vao: 2, tipo: 'double' })
  const arco = porTamanho(tamanho, 0.8, 1.02, 1.3)
  o.peca('picadeiro', [cx, cy], { vezes: arco * 0.98, versao: o.escolhe(['serragem', 'estrela']) })
  for (const quarto of [-1, 0, 1]) {
    // O arco de fábrica cobre o quarto de cima e da esquerda: um oitavo de volta a mais o centra no norte.
    const giro = 45 + quarto * 90
    const a = ((giro - 135) * Math.PI) / 180
    const r = 8 * arco * MEIO_DO_ARCO
    o.peca('arquibancadaEmArco', [cx + Math.cos(a) * r, cy + Math.sin(a) * r], { giro, vezes: arco, versao: porTamanho(tamanho, 'madeira', 'madeira', 'almofadas') })
  }
  // Fora daqui, a tenda ocupa o círculo inteiro.
  o.reservar([cx, cy], raio + 0.5)

  o.peca('portalDoPasseio', portao, { placa: true, versao: 'comBandeiras' })
  const bilheteria = o.perto('bilheteria', [portao[0] + 4.2, portao[1] - 1.1], { giro: o.entre(-8, 8), versao: 'listrada' }, 2)

  // Os cantos: de um lado as jaulas, do outro as tendas dos artistas com a bagagem.
  const canto = (dx: number, dy: number): Ponto => [w / 2 + dx * (w / 2 - 3), h / 2 + dy * (h / 2 - 2.8)]
  const bichos = ['leao', 'urso', 'vazia'] as const
  for (let i = 0; i < porTamanho(tamanho, 1, 2, 3); i += 1) {
    const em: Ponto = [canto(-1, 0.74)[0] + i * 1.7, canto(-1, 0.74)[1] - (i % 2) * 2.5 + (i === 2 ? 0.7 : 0)]
    o.perto('jaulaDoCirco', em, { giro: virarPara(em, portao) + o.entre(-14, 14), versao: bichos[i] }, 3)
  }
  const tendas = porTamanho<readonly Ponto[]>(tamanho, [canto(0.98, -0.94)], [canto(0.98, -0.94), canto(-0.98, -0.94)], [canto(0.98, -0.94), canto(-0.98, -0.94), canto(0.94, 0.66)])
  for (const em of tendas) o.perto('tendaDeCirco', em, { giro: o.entre(-16, 16), vezes: porTamanho(tamanho, 0.72, 0.85, 1) }, 2.4)
  o.perto('carroca', canto(0.95, 0.5), { giro: o.entre(50, 110) }, 3)
  for (const tipo of porTamanho(tamanho, ['barril', 'caixa'] as const, ['barril', 'caixa', 'barril', 'fardoAmarrado'] as const, ['barril', 'caixa', 'barril', 'fardoAmarrado', 'caixa', 'barril'] as const)) {
    o.perto(tipo, [canto(0.86, 0.6)[0] + o.entre(-1.6, 1.6), canto(0.86, 0.6)[1] + o.entre(-1.6, 1.6)], { giro: o.entre(0, 90), folga: 0.12 }, 2.6)
  }
  o.perto('carrinhoDeDoces', [portao[0] - 4.4, portao[1] - 1.8], { giro: 40, versao: 'pipoca' }, 2.4)
  o.peca('varalDeBandeirinhas', [(portao[0] + cx) / 2, (portao[1] + cy + raio) / 2 - 0.2], { giro: o.entre(-9, 9) })
  for (const lado of [-1, 1]) o.perto('lampiao', [cx + lado * 2.6, cy + raio + 1.5 + o.entre(-0.4, 0.4)], { versao: 'posteAGas', vezes: 1.7 }, 1.6)
  o.bancos('bancoDePraca', 1, [portao, [cx, cy + raio + 1]], 1.6)
  o.beiraDeArvores(porTamanho(tamanho, 10, 13, 17), 3.6)

  return o.pronta(
    [
      { onde: { sala: 0 }, parte: 0.6, fazer: 'assiste', nome: 'Plateia do circo' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > cy + raio + 0.4) }, parte: 0.4, fazer: 'passeia', nome: 'Porta do circo' },
      ...(bilheteria === null ? [] : [{ onde: { casas: [[Math.floor(bilheteria[0]), Math.floor(bilheteria[1] - 1.5)] as Ponto] }, quantos: 1, fazer: 'trabalha' as const, nome: 'Bilheteria' }]),
    ],
    [portao[0], h - 1],
    [[cx, cy], [cx, cy - 6.1 * arco], [cx - 6.1 * arco, cy], [cx + 6.1 * arco, cy], [cx, cy + raio + 1.4]],
  )
}
