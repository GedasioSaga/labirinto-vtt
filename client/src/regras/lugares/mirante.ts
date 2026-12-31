/**
 * O MIRANTE: a plataforma de lajes no alto, com a rocha que aparece na beira, a mureta que barra o passo e deixa ver, a escadaria larga ao sul, a
 * torre do relógio fora do meio e as lunetas viradas para fora. Quem chega sobe a escada e dá a volta na torre. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { comecarObra, porTamanho, virarPara, type PlantaDoLugar } from './planta'

const LAJES = 'lajeado-poligonal'
const CAMINHO = 'terra-batida'

export function plantaDoMirante(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const [w, h] = porTamanho<Ponto>(tamanho, [14, 13], [25, 22], [33, 29])
  const [rx, ry] = porTamanho<Ponto>(tamanho, [5.2, 3.9], [9.4, 6.8], [12.8, 9.2])
  const o = comecarObra(semente, w, h)
  const [cx, cy]: Ponto = [w / 2 + o.entre(-0.3, 0.3), ry + porTamanho(tamanho, 1.5, 2.2, 2.8)]
  const ondas = o.entre(0, 6)
  o.terreno('grama-calma')

  // A plataforma: três quartos de roda, com o sul cortado reto para a escada.
  const sul = cy + ry * 0.84
  const naBeira = (a: number, folga: number): Ponto => {
    const torto = 1 + 0.035 * Math.sin(a * 3 + ondas) + 0.025 * Math.sin(a * 5)
    return [cx + Math.cos(a) * (rx * torto + folga), Math.min(sul + folga * 0.6, cy + Math.sin(a) * (ry * torto + folga))]
  }
  const roda = (folga: number, quantos = 60): Ponto[] => Array.from({ length: quantos }, (_, i) => naBeira((i / quantos) * Math.PI * 2, folga))
  // O barranco: a rocha e a sombra dela, mais largas do lado de baixo e da direita, onde a luz não bate.
  o.canteiro(roda(1.7).map(([x, y]) => [x + 0.35, y + 0.4] as Ponto), 'grama-escura', 1)
  o.canteiro(roda(1.05).map(([x, y]) => [x + 0.25, y + 0.35] as Ponto), 'rocha-de-caverna', 0.5)
  o.canteiro(roda(0.1), LAJES, 0)

  const escada = porTamanho(tamanho, 0.36, 0.46, 0.58)
  const vao = 6 * escada
  const portao: Ponto = [cx + o.entre(-0.5, 0.5), h - 1.6]
  o.alameda(1.5, CAMINHO, [[portao[0], h - 0.2], portao, [cx, (portao[1] + sul) / 2 + 0.5], [cx, sul + 1.2]], 0.7)
  o.passagem(vao - 0.2, [[cx, sul + 1.4], [cx, sul - 1]])
  o.canteiro([[cx - vao, sul - 0.5], [cx + vao, sul - 0.5], [cx + vao, sul + 1.6], [cx - vao, sul + 1.6]], LAJES, 0)
  o.peca('lanceDeDegraus', [cx, sul + 0.55], { vezes: escada, folga: 0 })

  // A mureta: a volta toda, menos na largura da escada.
  const lados = porTamanho(tamanho, 18, 24, 30)
  const cantos = Array.from({ length: lados + 1 }, (_, i) => naBeira(Math.PI / 2 + (i / lados) * Math.PI * 2, -0.12))
  for (let i = 0; i < lados; i += 1) {
    const [de, ate] = [cantos[i], cantos[i + 1]]
    if (Math.max(de[1], ate[1]) > sul - 0.4 && Math.min(Math.abs(de[0] - cx), Math.abs(ate[0] - cx)) < vao) continue
    o.muro({ de, ate, material: 'castelo', espessura: 16, vazado: true })
  }
  for (const lado of [-1, 1]) {
    const pontas = cantos.filter(([x, y]) => y > sul - 0.5 && Math.sign(x - cx) === lado && Math.abs(x - cx) >= vao)
    const perto = pontas.reduce<Ponto | null>((m, p) => (m === null || Math.abs(p[0] - cx) < Math.abs(m[0] - cx) ? p : m), null)
    if (perto !== null) o.muro({ de: perto, ate: [cx + lado * vao, sul - 0.12], material: 'castelo', espessura: 16, vazado: true })
    o.muro({ de: [cx + lado * vao, sul - 0.12], ate: [cx + lado * vao, sul + 1.4], material: 'castelo', espessura: 16, vazado: true })
  }

  // A torre, com a roda de pedra portuguesa em volta; do outro lado, a rosa do chão.
  const torre: Ponto = [cx - rx * 0.3, cy - ry * 0.16]
  const daTorre = porTamanho(tamanho, 0.8, 1.15, 1.45)
  o.canteiro(redondo(torre, 2.9 * daTorre), 'calcada-portuguesa', 0)
  o.peca('torreDoRelogio', torre, { vezes: daTorre, versao: o.escolhe(['pedra', 'tijolo']), folga: 0 })
  const rosa: Ponto = [cx + rx * 0.44, cy + ry * 0.08]
  o.canteiro(redondo(rosa, porTamanho(tamanho, 1.2, 1.9, 2.6)), 'marmore', 0)
  if (tamanho !== 'pequeno') o.peca(porTamanho(tamanho, 'estatua', 'estatua', 'fonteDancante'), rosa, { vezes: porTamanho(tamanho, 1, 1.5, 0.72), folga: 0, ...(tamanho === 'grande' ? { versao: 'estrela' } : {}) })

  // As lunetas na beira, nunca à mesma distância, olhando para fora; o banco fica entre elas.
  const daLuneta = porTamanho<readonly number[]>(tamanho, [-2.85, -0.8], [-2.55, -1.62, -0.62], [-2.7, -1.95, -1.05, -0.35])
  for (const [i, a] of daLuneta.entries()) {
    const [x, y] = naBeira(a + o.entre(-0.08, 0.08), -0.95)
    o.peca('lunetaDeMirante', [x, y], { giro: virarPara([cx, cy], [x, y]), vezes: 1.25, versao: i === 1 ? 'deMoeda' : 'latao', folga: 0 })
  }
  for (const a of porTamanho<readonly number[]>(tamanho, [0.35], [-1.15, 0.3, 2.75], [-1.5, -0.7, 0.35, 2.75])) {
    const em = naBeira(a, -1.15)
    o.perto('bancoDePraca', em, { giro: virarPara(em, [cx, cy]), folga: 0.2 }, 0.8)
  }
  for (const lado of [-1, 1]) o.perto('lampiao', [cx + lado * (vao + 0.8), sul - 0.9], { versao: 'posteAGas', vezes: 1.7 }, 1)
  for (const a of porTamanho<readonly number[]>(tamanho, [], [2.4, 0.75], [2.4, 0.75, 3.4])) o.perto('canteiroDeFlores', naBeira(a, -1.2), { giro: o.entre(0, 180), vezes: 1.3 }, 1.4)

  // Embaixo: o portal, a carrocinha e o bosque que faz a plataforma parecer alta.
  o.reservarCaixa([cx, (cy - ry + sul) / 2 - 0.4], rx * 2 + 2.4, sul - cy + ry + 1.6)
  o.peca('portalDoPasseio', portao, { placa: true, versao: 'madeira', vezes: 1.22 })
  o.perto('carrinhoDeDoces', [portao[0] + 3.6, portao[1] - 1.8], { giro: o.entre(-30, 10), versao: 'sorvete' }, 2)
  o.bancos('bancoDePraca', 1, [portao, [cx, sul + 1.4]], 1.5)
  // No pequeno a beira é curta: a copa não pode cobrir o portal.
  if (tamanho === 'pequeno') o.reservarCaixa(portao, 11, 3.4)
  o.beiraDeArvores(porTamanho(tamanho, 6, 13, 18), 3.6)
  o.moitasSoltas(porTamanho(tamanho, 1, 3, 5), 3)

  const emCima: Ponto[] = []
  for (let l = Math.floor(cy - ry); l < sul - 0.6; l += 1) {
    for (let c = Math.floor(cx - rx); c < cx + rx; c += 1) {
      const [dx, dy] = [c + 0.5 - cx, l + 0.5 - cy]
      if ((dx / (rx - 1.3)) ** 2 + (dy / (ry - 1.3)) ** 2 < 1 && Math.hypot(c + 0.5 - torre[0], l + 0.5 - torre[1]) > 2.4 * daTorre) emCima.push([c, l])
    }
  }
  return o.pronta(
    [
      { onde: { casas: emCima }, parte: 0.75, fazer: 'passeia', nome: 'Plataforma do mirante' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > sul + 1.6) }, parte: 0.25, fazer: 'passeia', nome: 'Subida do mirante' },
    ],
    [portao[0], h - 1],
    [[cx, sul - 1.4], [torre[0], torre[1] + 2.6 * daTorre], naBeira(daLuneta[0], -2), naBeira(daLuneta[daLuneta.length - 1], -2)],
  )
}

const redondo = ([x, y]: Ponto, raio: number): Ponto[] => Array.from({ length: 40 }, (_, i) => [x + Math.cos((i / 40) * Math.PI * 2) * raio, y + Math.sin((i / 40) * Math.PI * 2) * raio])
