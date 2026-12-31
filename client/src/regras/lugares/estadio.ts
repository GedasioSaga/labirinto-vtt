/**
 * O ESTÁDIO: o campo no meio, as arquibancadas retas e em arco que fecham o oval, o túnel dos jogadores ao sul, o placar ao norte, as quatro torres
 * de luz nos cantos e o muro com portões. Quem chega entra pelo túnel e pisa no gramado. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { bilheteiro, comecarObra, porTamanho, virarPara, type PlantaDoLugar } from './planta'

const PISO = 'lajeado-poligonal'
const FUNDO_DA_RETA = 3.5
/** O arco de fábrica: a beira de dentro fica a 4,5 casas do meio da curva, e o meio dela, a 4 do meio da peça. */
const DENTRO_DO_ARCO = 4.5

export function plantaDoEstadio(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const doCampo = porTamanho(tamanho, 0.75, 1, 1.25)
  const arco = porTamanho(tamanho, 0.9, 1, 1.15)
  /** Do meio do campo até o primeiro degrau. */
  const [hx, hy]: Ponto = [12 * doCampo + 0.7, 7.5 * doCampo + 0.7]
  const [mx, my]: Ponto = [hx + FUNDO_DA_RETA * arco + 1.4, hy + FUNDO_DA_RETA * arco + 1.6]
  const w = Math.ceil(mx * 2 + 7)
  const h = Math.ceil(my * 2 + 8.6)
  const o = comecarObra(semente, w, h)
  const [cx, cy]: Ponto = [w / 2, my + 3]
  const raio = DENTRO_DO_ARCO * arco + FUNDO_DA_RETA * arco + 1.4
  const oval = (folga: number, porCanto: number): Ponto[] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], q) => Array.from({ length: porCanto + 1 }, (_, i): Ponto => {
    const a = ((q + i / porCanto) * Math.PI) / 2
    return [cx + sx * (mx - raio) + Math.cos(a) * (raio + folga), cy + sy * (my - raio) + Math.sin(a) * (raio + folga)]
  }))
  o.terreno('grama-calma')
  o.canteiro(oval(1.7, 12).map(([x, y], i) => [x + 0.3 * Math.sin(i * 1.3), y + 0.3 * Math.cos(i * 1.7)] as Ponto), 'terra-batida', 0.8)
  o.canteiro(oval(0, 12), PISO, 0)
  o.alameda(1.8, 'terra-batida', [[cx, h - 0.2], [cx + o.entre(-0.3, 0.3), h - 1.6], [cx, cy + my]], 0.7)
  const doTunel = porTamanho(tamanho, 1.5, 1.7, 2.2)
  o.passagem(doTunel - 0.3, [[cx, cy + my], [cx, cy + hy - 1]])

  // O muro, com o portão do túnel e os dos lados.
  const cantos = oval(0, 5)
  // As quinas ficam embaixo das torres de luz: ali o muro é grade, e a luz delas entra no campo.
  for (const [i, de] of cantos.entries()) {
    const ate = cantos[(i + 1) % cantos.length]
    const quina = Math.min(Math.abs(de[0] - ate[0]), Math.abs(de[1] - ate[1])) > 0.2
    o.muro({ de, ate, material: 'pedra-de-fortaleza', espessura: 26, ...(quina ? { vazado: true as const } : {}) })
  }
  for (const em of [[cx, cy + my], [cx - mx, cy], [cx + mx, cy]] as const) o.porta({ em, vao: 2, tipo: 'gate' })

  o.peca('campoDoEstadio', [cx, cy], { vezes: doCampo, versao: 'gramado', folga: 0 })

  // As arquibancadas: o degrau baixo de cada uma dá para o campo.
  const [ax, ay]: Ponto = [hx - DENTRO_DO_ARCO * arco, hy - DENTRO_DO_ARCO * arco]
  for (const [quarto, [sx, sy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) {
    o.peca('arquibancadaEmArco', [cx + sx * (ax + 4 * arco), cy + sy * (ay + 4 * arco)], { giro: quarto * 90, vezes: arco, versao: quarto % 2 === 0 ? 'almofadas' : 'madeira', folga: 0 })
  }
  const reta = (meio: Ponto, comprida: number, giro: number, versao: 'madeira' | 'almofadas'): void => {
    // Uma ou duas peças, do tamanho que enche o vão entre os arcos.
    const quantas = Math.max(1, Math.round(comprida / (8 * arco)))
    const vezes = Math.min(arco, (comprida - 0.3 * quantas) / (8 * quantas))
    const [c, s] = [Math.cos((giro * Math.PI) / 180), Math.sin((giro * Math.PI) / 180)]
    for (let i = 0; i < quantas; i += 1) {
      const t = (i - (quantas - 1) / 2) * (comprida / quantas)
      const fundo = (FUNDO_DA_RETA * vezes) / 2
      o.peca('arquibancadaLonga', [meio[0] + c * t + s * fundo, meio[1] + s * t - c * fundo], { giro, vezes, versao: i % 2 === 0 ? versao : 'madeira', folga: 0 })
    }
  }
  reta([cx, cy - hy], ax * 2, 0, 'almofadas')
  for (const lado of [-1, 1]) {
    const daMeia = ax - doTunel
    if (daMeia > 2.6) reta([cx + lado * (doTunel + daMeia / 2), cy + hy], daMeia, 180, 'almofadas')
    if (ay * 2 > 4.6) reta([cx + lado * hx, cy], ay * 2, lado < 0 ? 270 : 90, 'madeira')
  }

  // O túnel, com o tapete e os estandartes; o placar por cima da reta do norte.
  o.canteiro([[cx - doTunel + 0.1, cy + hy - 0.2], [cx + doTunel - 0.1, cy + hy - 0.2], [cx + doTunel - 0.1, cy + my - 0.4], [cx - doTunel + 0.1, cy + my - 0.4]], 'assoalho-claro', 0)
  o.peca('tapeteLongo', [cx, cy + hy + 1.7], { vezes: porTamanho(tamanho, 0.85, 0.95, 1.1), folga: 0 })
  const placarEm: Ponto = [cx, cy - my + porTamanho(tamanho, 0.7, 0.9, 1.1)]
  o.peca('placarDoEstadio', placarEm, { vezes: porTamanho(tamanho, 1.05, 1.35, 1.7), versao: 'eletrico', folga: 0, mais: { luminoso: { texto: 'CASA 0 X 0 VISITA' } } })

  // Fora do muro, no vão de cada canto: a torre de luz virada para o campo.
  o.reservarCaixa([cx, cy], mx * 2 + 0.6, (my - raio * 0.5) * 2)
  o.reservarCaixa([cx, cy], (mx - raio * 0.5) * 2, my * 2 + 0.6)
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const em: Ponto = [cx + sx * (mx - raio * 0.17), cy + sy * (my - raio * 0.17)]
      o.peca('torreDeLuz', em, { giro: virarPara(em, [cx, cy]), vezes: porTamanho(tamanho, 1.05, 1.25, 1.5), versao: sx === sy ? 'quatro' : 'aro', folga: 0 })
    }
  }
  o.peca('portalDoPasseio', [cx, h - 1.6], { placa: true, versao: 'comBandeiras' })
  const bilheteria = o.perto('bilheteria', [cx + 4.6, h - 2.6], { giro: o.entre(-8, 8), versao: 'listrada' }, 2.4)
  o.perto('carrinhoDeDoces', [cx - 4, h - 2.4], { giro: o.entre(0, 40), versao: 'pipoca' }, 2.4)
  o.perto('barracaDaFeira', [cx - 7.4, h - 2.6], { giro: o.entre(-14, 14), versao: 'comida' }, 2.6)
  for (const lado of [-1, 1]) o.perto('lampiao', [cx + lado * 2.8, cy + my + 1.5 + o.entre(-0.3, 0.3)], { versao: 'posteAGas', vezes: 1.7 }, 1.6)
  o.beiraDeArvores(porTamanho(tamanho, 11, 15, 19), 3.8)

  const nosDegraus: Ponto[] = []
  const noCampo: Ponto[] = []
  for (let l = 0; l < h; l += 1) {
    for (let c = 0; c < w; c += 1) {
      const [dx, dy] = [Math.abs(c + 0.5 - cx), Math.abs(l + 0.5 - cy)]
      const canto = Math.hypot(Math.max(0, dx - ax), Math.max(0, dy - ay))
      if (canto > (DENTRO_DO_ARCO + 0.5) * arco && canto < (DENTRO_DO_ARCO + FUNDO_DA_RETA - 0.5) * arco && !(dx < doTunel + 0.6 && l > cy) && !(l < cy && dx < 4 && dy > hy + 1.6)) nosDegraus.push([c, l])
      if (dx < 9 * doCampo && dy < 5.4 * doCampo) noCampo.push([c, l])
    }
  }
  return o.pronta(
    [
      { onde: { casas: nosDegraus }, parte: 0.85, fazer: 'assiste', nome: 'Torcida do estádio' },
      { onde: { casas: noCampo }, quantos: porTamanho(tamanho, 6, 8, 10), fazer: 'passeia', nome: 'Jogadores em campo' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > cy + my + 0.4) }, parte: 0.15, fazer: 'passeia', nome: 'Porta do estádio' },
      ...bilheteiro(bilheteria),
    ],
    [cx, h - 1],
    [[cx, cy + hy + 1.4], [cx, cy], [cx - ax - 6 * arco * Math.SQRT1_2, cy - ay - 6 * arco * Math.SQRT1_2], [cx + mx + 1.2, cy]],
  )
}
