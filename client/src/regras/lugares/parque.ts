/**
 * O PARQUE DE DIVERSÕES: o portal ao sul, a alameda torta que chega ao carrossel e dali se abre em braços, um por brinquedo. A roda-gigante a
 * noroeste e a montanha-russa a nordeste são o que se lê de longe; as barracas ficam em leque em volta de um largo. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { comecarObra, porTamanho, virarPara, type JeitoDaPeca, type PlantaDoLugar } from './planta'

const PEDRISCO = 'cascalho'
const PARALELAS = 'calcada-em-leque'

interface Traco {
  readonly lados: Ponto
  readonly carrossel: Ponto
  readonly largo: number
  readonly roda: Ponto
  readonly daRoda: Ponto
  readonly feira: Ponto
  readonly barracas: number
  readonly trilho?: Ponto
  readonly doTrilho?: Ponto
  readonly barco?: Ponto
  readonly doBarco?: Ponto
  /** Só no grande: o segundo largo, com a fonte e o coreto. */
  readonly fonte?: Ponto
  readonly coreto?: Ponto
}

const TRACOS: Readonly<Record<TamanhoDoLugar, Traco>> = {
  pequeno: { lados: [26, 23], carrossel: [15.3, 12.1], largo: 3.4, roda: [7.3, 7.7], daRoda: [8.1, 13.3], feira: [18.1, 16.7], barracas: 2 },
  medio: { lados: [36, 27], carrossel: [17.3, 14.7], largo: 4.5, roda: [7.9, 7.9], daRoda: [8.3, 13.9], feira: [9.3, 19.5], barracas: 3, trilho: [25.1, 6.9], doTrilho: [24.3, 11.9], barco: [28.5, 20.3], doBarco: [26.9, 17.1] },
  grande: { lados: [48, 35], carrossel: [22.5, 20.1], largo: 4.7, roda: [10.1, 9.1], daRoda: [10.7, 15.1], feira: [11.1, 25.5], barracas: 5, trilho: [24.3, 7.9], doTrilho: [23.5, 12.9], barco: [39.1, 26.3], doBarco: [36.5, 23.1], fonte: [35.1, 14.3], coreto: [40.3, 8.1] },
}

export function plantaDoParque(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const t = TRACOS[tamanho]
  const [w, h] = t.lados
  const o = comecarObra(semente, w, h)
  const [cx, cy] = t.carrossel
  const portao: Ponto = [w * 0.47, h - 1.7]
  o.terreno('grama-calma')

  // As alamedas: uma torta do portal ao carrossel, e um braço por brinquedo.
  const chegada: Ponto[] = [[portao[0], h - 0.2], portao, [portao[0] + o.entre(-1, -0.3), (portao[1] + cy + t.largo) / 2 + 0.4], [cx + o.entre(-0.4, 0.5), cy + t.largo - 0.6]]
  const braco = (ate: Ponto, meia = 1.05): Ponto[] => {
    const [dx, dy] = [ate[0] - cx, ate[1] - cy]
    const l = Math.hypot(dx, dy)
    const torto = o.entre(0.5, 1.1) * (o.sorte() < 0.5 ? -1 : 1)
    const pontos: Ponto[] = [[cx + (dx / l) * (t.largo - 0.5), cy + (dy / l) * (t.largo - 0.5)], [cx + dx * 0.68 - (dy / l) * torto, cy + dy * 0.68 + (dx / l) * torto], ate]
    o.alameda(meia, PEDRISCO, pontos)
    return pontos
  }
  o.alameda(1.4, PEDRISCO, chegada)
  const daRoda = braco(t.daRoda, 1.2)
  const daFeira = braco(t.feira)
  const outros = [t.doTrilho, t.doBarco, t.fonte].flatMap((p) => (p === undefined ? [] : [braco(p)]))
  o.largo(t.daRoda, 1.7, PEDRISCO)
  o.largo(t.feira, 2.3, PEDRISCO)
  o.largo([cx, cy], t.largo, PARALELAS, 0.3)

  // Os brinquedos. O carrossel mora no meio do largo, com a volta inteira livre em redor dele.
  const doLargo: JeitoDaPeca = { folga: 0 }
  o.peca('carrossel', [cx, cy], { ...doLargo, versao: porTamanho(tamanho, undefined, 'grande', 'doisAndares'), ...(tamanho === 'pequeno' ? { vezes: 1.35 } : {}) })
  o.peca('rodaGigante', t.roda, { versao: porTamanho(tamanho, 'colorida', 'colorida', 'deFerro'), ...(tamanho === 'grande' ? { vezes: 1.15 } : tamanho === 'pequeno' ? { vezes: 0.95 } : {}) })
  if (t.trilho !== undefined) o.peca('montanhaRussa', t.trilho, { giro: o.entre(-3, 3), versao: o.escolhe(['madeira', 'ferro']), ...(tamanho === 'grande' ? { vezes: 1.12 } : {}) })
  if (t.barco !== undefined && t.doBarco !== undefined) o.peca('barcoQueBalanca', t.barco, { giro: virarPara(t.barco, t.doBarco) + 180 + o.entre(-6, 6), versao: o.escolhe(['dragao', 'listrado']) })
  if (t.fonte !== undefined) {
    o.largo(t.fonte, 3.7, PARALELAS, 0.3)
    o.peca('fonteDancante', t.fonte, { versao: 'estrela' })
  }
  if (t.coreto !== undefined) o.perto('coreto', t.coreto, { versao: 'grande' })

  // A entrada: o portal atravessa a alameda, a bilheteria fica ao lado dele.
  o.peca('portalDoPasseio', portao, { placa: true, versao: 'comLuzes' })
  const bilheteria = o.perto('bilheteria', [portao[0] + 4.3, portao[1] - 0.9], { giro: o.entre(-6, 6), versao: 'listrada' }, 2)

  // As barracas em leque: cada uma virada para o meio do largo, nenhuma à mesma distância nem no mesmo passo.
  const VERSOES = ['tiroAoAlvo', 'argolas', 'pescaria'] as const
  const chegando = Math.atan2(cy - t.feira[1], cx - t.feira[0])
  const passo = (Math.PI * 2 - 1.9) / (t.barracas + 1)
  for (let i = 0; i < t.barracas; i += 1) {
    const a = chegando + 0.95 + passo * (i + 1) + o.entre(-0.12, 0.12)
    const r = 3.7 + o.entre(0, 0.4)
    const em: Ponto = [t.feira[0] + Math.cos(a) * r, t.feira[1] + Math.sin(a) * r]
    o.perto('barracaDeJogosDaFeira', em, { giro: virarPara(em, t.feira) + o.entre(-7, 7), versao: VERSOES[i % 3], folga: 0.2 }, 2.4)
  }

  // Os carrinhos de comida, os bancos, os varais de luz por cima das alamedas e os lampiões.
  const comida = ['algodaoDoce', 'pipoca', 'sorvete'] as const
  const alamedas = [daRoda, daFeira, ...outros]
  for (let i = 0; i < porTamanho(tamanho, 1, 2, 3); i += 1) {
    const [p, q] = alamedas[(i * 2 + 1) % alamedas.length]
    const em: Ponto = [(p[0] + q[0]) / 2 + (i % 2 === 0 ? 1.9 : -1.9), (p[1] + q[1]) / 2 + 1.9]
    o.perto('carrinhoDeDoces', em, { giro: virarPara(em, p), versao: comida[i % 3] }, 2.4)
  }
  o.bancos('bancoDePraca', porTamanho(tamanho, 1, 2, 3), chegada.slice(1), 1.4)
  for (const alameda of alamedas) if (o.sorte() < 0.8) o.bancos('bancoDePraca', 1, alameda, 1.1)
  const varal = (p: Ponto, q: Ponto, tipo: 'varalDeLanternas' | 'varalDeBandeirinhas'): void => {
    const meio: Ponto = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
    o.peca(tipo, meio, { giro: (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI + 90 + o.entre(-12, 12) })
  }
  varal(chegada[2], chegada[3], 'varalDeLanternas')
  alamedas.forEach(([p, q, r], i) => varal(i % 2 === 0 ? p : q, i % 2 === 0 ? q : r, i % 2 === 0 ? 'varalDeBandeirinhas' : 'varalDeLanternas'))
  for (const [x, y] of [chegada[2], daRoda[1], daFeira[1], ...outros.map((a) => a[1])]) o.perto('lampiao', [x + 1.8, y - 1.3], { versao: 'posteAGas', vezes: 1.7 }, 1.8)

  // O verde: canteiros soltos junto do largo, e as moitas na beira.
  for (let i = 0; i < porTamanho(tamanho, 2, 4, 6); i += 1) {
    const a = o.entre(0, Math.PI * 2)
    const r = t.largo + o.entre(1.2, 3.2)
    o.perto('canteiroDeFlores', [cx + Math.cos(a) * r, cy + Math.sin(a) * r], { giro: o.entre(0, 180), vezes: o.entre(1.1, 1.5) }, 2)
  }
  o.beiraDeArvores(porTamanho(tamanho, 11, 15, 22), 3.8)
  o.moitasSoltas(porTamanho(tamanho, 3, 6, 12), 3.2)

  // Quem visita a fonte para na beira dela, do lado de quem chega do carrossel.
  const naFonte = ([x, y]: Ponto): Ponto => {
    const l = Math.hypot(cx - x, cy - y)
    return [x + ((cx - x) / l) * 3.2, y + ((cy - y) / l) * 3.2]
  }
  const visitas = [t.daRoda, t.feira, [cx, cy + t.largo - 0.7] as Ponto, t.doTrilho, t.doBarco, t.fonte && naFonte(t.fonte)].flatMap((p) => (p === undefined ? [] : [p]))
  return o.pronta(
    [
      { onde: { casas: o.casasDosCaminhos() }, parte: 1, fazer: 'passeia', nome: 'Passeio do parque' },
      ...(bilheteria === null ? [] : [{ onde: { casas: [[Math.floor(bilheteria[0]), Math.floor(bilheteria[1] - 1.5)] as Ponto] }, quantos: 1, fazer: 'trabalha' as const, nome: 'Bilheteria' }]),
    ],
    [portao[0], h - 1],
    visitas,
  )
}
