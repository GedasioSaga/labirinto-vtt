/**
 * A ARENA: o anel de pedra sem telhado, com portões, a areia da luta no meio, os degraus em quatro arcos e a tribuna de honra ao norte. Os degraus
 * sobem em volta da areia, e o vão entre um arco e outro é o caminho de quem chega. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { bilheteiro, comecarObra, porTamanho, virarPara, type PlantaDoLugar } from './planta'

const PEDRA = 'lajeado-poligonal'

export function plantaDaArena(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const arco = porTamanho(tamanho, 0.95, 1.25, 1.65)
  /** O vão entre os arcos, metade para cada lado. */
  const vao = 1.25
  const raio = 8 * arco + vao + 1.7
  const w = Math.ceil(raio * 2 + 7)
  const h = w + 1
  const o = comecarObra(semente, w, h)
  const [cx, cy]: Ponto = [w / 2, raio + 3]
  o.terreno('grama-calma')
  const volta = (r: number, quantos: number): Ponto[] => Array.from({ length: quantos }, (_, i) => {
    const a = (i / quantos) * Math.PI * 2
    const torto = r + 0.3 * Math.sin(a * 4 + 2) + 0.25 * Math.sin(a * 7)
    return [cx + Math.cos(a) * torto, cy + Math.sin(a) * torto]
  })
  o.canteiro(volta(raio + 1.3, 72), 'cascalho', 0.8)
  o.canteiro(Array.from({ length: 40 }, (_, i) => [cx + Math.cos((i / 40) * Math.PI * 2) * raio, cy + Math.sin((i / 40) * Math.PI * 2) * raio]), PEDRA, 0)
  o.alameda(1.6, 'cascalho', [[cx, h - 0.2], [cx + o.entre(-0.4, 0.4), h - 1.6], [cx, cy + raio]], 0.7)
  o.passagem(vao - 0.05, [[cx, cy + raio], [cx, cy], [cx - raio, cy]])
  o.passagem(vao - 0.05, [[cx, cy], [cx + raio, cy]])
  // A areia, com a beira pisada mais escura por baixo.
  const daAreia = 4.5 * arco + 0.4
  o.canteiro(volta(daAreia + 0.45, 64), 'terra-batida', 0.5)
  o.canteiro(volta(daAreia, 64), 'areia', 0.6)

  // O muro redondo, com uma aresta reta em cada portão.
  const lados = Math.max(24, Math.round((Math.PI * 2 * raio) / 3 / 4) * 4)
  const comeco = Math.PI / 2 - Math.PI / lados
  const canto = (i: number): Ponto => [cx + Math.cos(comeco + (i / lados) * Math.PI * 2) * raio, cy + Math.sin(comeco + (i / lados) * Math.PI * 2) * raio]
  for (let i = 0; i < lados; i += 1) o.muro({ de: canto(i), ate: canto(i + 1), material: 'pedra-de-fortaleza', espessura: 30 })
  const apotema = raio * Math.cos(Math.PI / lados)
  const portoes: readonly Ponto[] = [[cx, cy + apotema], [cx - apotema, cy], [cx + apotema, cy]]
  for (const em of portoes) o.porta({ em, vao: 2, tipo: 'gate' })

  for (const quarto of [0, 1, 2, 3]) {
    const a = ((quarto * 90 - 135) * Math.PI) / 180
    const r = 4 * arco
    const em: Ponto = [cx + Math.sign(Math.cos(a)) * (r + vao), cy + Math.sign(Math.sin(a)) * (r + vao)]
    o.peca('arquibancadaEmArco', em, { giro: quarto * 90, vezes: arco, versao: quarto < 2 ? 'almofadas' : 'pedra', folga: 0 })
  }

  // A tribuna: o estrado, o tapete, o trono atrás da balaustrada, e os panos de cada lado.
  const daTribuna = cy - 6.3 * arco
  o.canteiro([[cx - 2.3, daTribuna - 2.4], [cx + 2.3, daTribuna - 2.4], [cx + 2.3, daTribuna + 1.5], [cx - 2.3, daTribuna + 1.5]], 'conves', 0)
  o.peca('tapeteLongo', [cx, daTribuna - 0.4], { folga: 0 })
  o.peca('tronoReal', [cx, daTribuna - 1.3], { vezes: 1.2, folga: 0 })
  o.peca('balaustradaDeCamarote', [cx, daTribuna + 1], { vezes: 1.2, folga: 0 })
  for (const lado of [-1, 1]) o.peca('bandeiraComprida', [cx + lado * 1.75, daTribuna - 1.3], { folga: 0 })

  // Os braseiros em volta da areia, as armas junto de um portão, e o que sobrou da última luta.
  for (const a of [0.25, 0.75, 1.25, 1.75]) {
    const em: Ponto = [cx + Math.cos(a * Math.PI + o.entre(-0.06, 0.06)) * (daAreia + 0.1), cy + Math.sin(a * Math.PI + o.entre(-0.06, 0.06)) * (daAreia + 0.1)]
    o.peca('braseiro', em, { folga: 0 })
  }
  const armas: Ponto = [cx - daAreia + 1.3, cy - 2]
  o.peca('suporteDeArmas', armas, { giro: virarPara(armas, [cx, cy]) + o.entre(-10, 10) })
  if (tamanho !== 'pequeno') o.peca('alvoDeArcoEFlecha', [cx + daAreia * 0.55, cy - daAreia * 0.5], { giro: o.entre(20, 60) })

  o.reservar([cx, cy], raio + 0.6)
  o.peca('portalDoPasseio', [cx, h - 1.6], { placa: true, versao: 'madeira', vezes: 1.22 })
  for (const lado of [-1, 1]) o.perto('braseiro', [cx + lado * 2.7, cy + raio + 1.3], { folga: 0.2 }, 1.2)
  const bilheteria = o.perto('bilheteria', [cx + 4.6, h - 2.4], { giro: o.entre(-8, 8), versao: 'pedra' }, 2.4)
  o.perto('barracaDeEspetinho', [cx - 5, h - 2.6], { giro: o.entre(-20, 20) }, 2.4)
  o.beiraDeArvores(porTamanho(tamanho, 11, 13, 17), 3.4)

  return o.pronta(
    [
      { onde: { casas: casasDoAnel([cx, cy], 5 * arco, 7.4 * arco, daTribuna) }, parte: 0.8, fazer: 'assiste', nome: 'Degraus da arena' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > cy + raio + 0.4) }, parte: 0.2, fazer: 'passeia', nome: 'Porta da arena' },
      ...bilheteiro(bilheteria),
    ],
    [cx, h - 1],
    [[cx, cy], [cx - 4.6 * arco - vao, cy + 4.6 * arco], [cx + 4.6 * arco + vao, cy - 4.6 * arco], [cx - raio - 1.2, cy], [cx + raio + 1.2, cy]],
  )
}

/** As casas dos degraus, menos as da tribuna. */
function casasDoAnel([cx, cy]: Ponto, dentro: number, fora: number, daTribuna: number): Ponto[] {
  const casas: Ponto[] = []
  for (let l = Math.floor(cy - fora); l <= cy + fora; l += 1) {
    for (let c = Math.floor(cx - fora); c <= cx + fora; c += 1) {
      const [dx, dy] = [c + 0.5 - cx, l + 0.5 - cy]
      const r = Math.hypot(dx, dy)
      if (r >= dentro && r <= fora && !(Math.abs(dx) < 3 && l < daTribuna + 2)) casas.push([c, l])
    }
  }
  return casas
}
