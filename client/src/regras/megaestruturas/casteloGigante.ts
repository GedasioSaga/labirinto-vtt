/**
 * O CASTELO-GIGANTE: um colosso de pedra deitado no vale, e cada parte dele é um pedaço de castelo em que se entra. O peito é o salão, com uma sala em
 * cada costela e a fornalha no lugar do coração; os ombros e os joelhos são torres, os braços e as pernas são galerias, as palmas são pátios e os pés
 * são os portões. Em cima, o salão do trono e, atrás dos olhos, a sala de comando. Um braço está erguido com o farol na palma, e a semente diz qual.
 * Pura.
 *
 * O desenho é feito para a altura Normal, a partir do eixo dele (x) e do alto da cabeça (y), e `la` o leva à planta no tamanho pedido.
 */
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import type { TelhadoPronto } from '../../lib/telhado/telhadoDaSala'
import type { TipoMobilia } from '../../types/map'
import type { MaterialDaMega } from '../../types/mapa/megaestruturas'
import type { TelhadoDaSala } from '../../types/mapa/telhados'
import { dentroDoContorno, distanciaDaLinha, type Ponto } from '../cidade/contas'
import { comodo, type Comodo } from '../dieselpunk/obra'
import type { AndarDaPlanta } from '../lugares/planta'
import { daMateria, LAJE_LISA, paredeDeDentro, paredeGrossa, peitoril } from './cara'
import { espalharCasas, type Rua } from './casario'
import { emPedacos } from './estado'
import { FUNDO_DO_MIOLO, MEIO_MIOLO, mioloDaMega } from './miolo'
import { chanfrado, obraDaMega, porTamanhoDaMega, semExtras, type FazerAPlanta, type ObraDaMega } from './obra'

const [LARGURA, ALTURA] = [64, 84]
/** O meio lado do peito, o alto e o pé dele. */
const [PEITO, GOLA, CINTURA] = [10.5, 14, 39]
/** O quanto cada costela desce da beira para o meio. */
const QUEDA = 1.2
const OMBRO = { x: 15.5, y: 18, raio: 5 } as const // as const: as medidas são fixas
const JOELHO = { x: 7.2, y: 52.5, raio: 4.2 } as const // as const: as medidas são fixas
/** De quanto é a faceta de um octógono, pela distância do meio à parede. */
const FACETA = 2 - Math.SQRT2
const MAO: Ponto = [10, 9]
/** O que a peça guarda de vão até a parede em que encosta. */
const DA_PAREDE = 0.34

/** A cor do corpo e a do telhado de pedra que o veste, por material. */
const CORPO: Readonly<Record<MaterialDaMega, { readonly peca: string; readonly costela: string; readonly membro: string; readonly brasa: string }>> = {
  pedra: { peca: '#a59a94', costela: '#8f8680', membro: '#7f7772', brasa: '#b0552b' },
  ferro: { peca: '#858d92', costela: '#767d82', membro: '#666c71', brasa: '#b0552b' },
  latao: { peca: '#ab9668', costela: '#96824f', membro: '#857347', brasa: '#b0552b' },
}
/** O cômodo menos a grossura da parede de fora e a folga dela: o que encosta nesta medida não entra na pedra. */
const semAsParedes = ({ x0, y0, x1, y1 }: Comodo): Comodo => comodo(x0 + 0.18, y0 + 0.18, x1 - 0.18, y1 - 0.18)

type Movel = readonly [tipo: TipoMobilia, onde: 'cima' | 'fora' | 'baixo' | 'meio', t: number, versao?: string, vezes?: number]
/** O que há em cada costela. `t` vai do meio do peito (0) à beira (1), e na parede de fora, de cima (0) a baixo (1). */
const COSTELAS: Readonly<Record<string, { readonly chao: 'chao' | 'deGala' | 'madeira'; readonly moveis: readonly Movel[] }>> = {
  armaria: { chao: 'chao', moveis: [['suporteDeArmas', 'cima', 0.42], ['panoplia', 'cima', 0.78], ['manequimComArmadura', 'fora', 0.5], ['suporteDeArmas', 'baixo', 0.62], ['armadura', 'baixo', 0.88]] },
  capela: { chao: 'deGala', moveis: [['altar', 'fora', 0.5], ['candelabroDeChao', 'cima', 0.9], ['candelabroDeChao', 'baixo', 0.9], ['bancosDeCapela', 'meio', 0.42, undefined, 0.8]] },
  dormitorio: { chao: 'madeira', moveis: [['beliche', 'cima', 0.42, 'daTropa'], ['beliche', 'cima', 0.62, 'daTropa'], ['beliche', 'cima', 0.82, 'daTropa'], ['bau', 'baixo', 0.66], ['armario', 'baixo', 0.88]] },
  biblioteca: { chao: 'madeira', moveis: [['estanteDeLivros', 'cima', 0.42], ['estanteDeLivros', 'cima', 0.78], ['estanteDeLivros', 'fora', 0.5], ['estanteDeLivros', 'baixo', 0.74, 'revirada'], ['pedestalComLivro', 'meio', 0.56]] },
  cozinha: { chao: 'chao', moveis: [['fornalha', 'cima', 0.8], ['mesaVelha', 'cima', 0.42], ['caldeirao', 'fora', 0.62, 'caldo'], ['barril', 'baixo', 0.9], ['barril', 'baixo', 0.76, 'aberto'], ['bancoCorrido', 'baixo', 0.46]] },
  adega: { chao: 'chao', moveis: [['tonelDeAdega', 'fora', 0.5, undefined, 0.8], ['barrisDeitados', 'cima', 0.45], ['barrisDeitados', 'baixo', 0.5], ['barril', 'baixo', 0.76]] },
  tesouro: { chao: 'deGala', moveis: [['bau', 'fora', 0.5, 'comTesouro'], ['bau', 'cima', 0.74, 'comTesouro'], ['cofre', 'cima', 0.48], ['bau', 'baixo', 0.8, 'fechado'], ['estatuaEncapuzada', 'baixo', 0.5]] },
  oficina: { chao: 'chao', moveis: [['bancadaDeFerramentas', 'cima', 0.5], ['prateleiraDeDeposito', 'cima', 0.86], ['bigorna', 'meio', 0.62, 'deForja'], ['sacosEmPilha', 'baixo', 0.86, 'monte'], ['armarioDeFerro', 'baixo', 0.56]] },
  aposento: { chao: 'madeira', moveis: [['camaDeDossel', 'fora', 0.5, undefined, 0.86], ['armario', 'cima', 0.42], ['bau', 'baixo', 0.44], ['candelabroDeChao', 'cima', 0.66]] },
}
/** As duas de baixo guardam a passagem para as pernas: o meio delas fica livre. */
const DA_GUARDA: readonly Movel[] = [['suporteDeArmas', 'cima', 0.5], ['armadura', 'cima', 0.86], ['bancoCorrido', 'fora', 0.5], ['tochaDePe', 'cima', 0.12]]

export const plantaDoCastelo: FazerAPlanta = (pedido) => {
  const { semente, material, estado, andares, canhoes, cor } = pedido
  const quebrada = emPedacos(estado)
  const destruida = estado === 'destruida'
  const k = porTamanhoDaMega(pedido, 0.8125, 1, 1.25)
  const [W, A] = [LARGURA * k, ALTURA * k]
  const cx = W / 2
  const cara = daMateria(material)
  const corpo = CORPO[material]
  const extras = semExtras()
  const la = (x: number, y: number): Ponto => [cx + x * k, y * k]
  const todos = (pontos: readonly Ponto[]): readonly Ponto[] => pontos.map(([x, y]) => la(x, y))
  /** O lado do braço erguido: 1 é a direita da tela. */
  const erguido = semente % 2 === 0 ? 1 : -1
  const torto = (lado: number, pontos: readonly Ponto[]): readonly Ponto[] => todos(pontos.map(([x, y]): Ponto => [x * lado, y]))
  const vestido = (telhado: TelhadoDaSala, tinta: string): TelhadoPronto => ({ telhado, modelo: material === 'pedra' ? 'ardosia' : 'metal', cor: tinta, chamine: false })
  const deFora = (telhado: TelhadoDaSala, tinta: string) => ({ ...paredeGrossa(material, telhado), vestir: vestido(telhado, tinta), redonda: false, teto: 'telhas', chao: cara.chao } as const) // as const: o teto é um dos nomes
  /** Tudo o que é corpo, para as casas ficarem fora dele. */
  const doCorpo: (readonly Ponto[])[] = []

  const o = obraDaMega(semente, W, A, extras)
  o.terreno(cara.terreno, 0.8)

  // ---------- os lugares do corpo ----------
  const meia = Math.max(4.2, MEIO_MIOLO / k)
  const pe = GOLA + FUNDO_DO_MIOLO / k
  const quantas = porTamanhoDaMega(pedido, 3, 4, 5)
  /** Onde a primeira costela começa: embaixo do ombro, e com vão para a porta da antessala. */
  const primeira = Math.max(22.2, pe + 2.5 / k - QUEDA)
  const alta = (CINTURA - primeira) / quantas
  const beira = (i: number): number => primeira + i * alta
  const noMeio = (i: number): number => (i === quantas ? CINTURA : beira(i) + QUEDA)
  const coracao: Ponto = [0, pe + (CINTURA - pe) * 0.45]
  const raioDoCoracao = porTamanhoDaMega(pedido, 2.75, 2.7, 2.6)
  const cotovelo: readonly Ponto[] = [[13.4, 23], [17.6, 23], [22, 33], [22.5, 43.5], [18, 43.5], [17.5, 33]]
  const erguida: readonly Ponto[] = [[20.5, 15.93], [23.4, 15.2], [23.4, 12.5], [28.1, 12.5], [28.1, 20.2], [25.6, 22.4], [20.5, 20.07]]
  const [palmaDeBaixo, palmaDoAlto]: readonly [Ponto, Ponto] = [[20.25, 48], [25.75, 8]]
  const descida = JOELHO.raio * FACETA * 0.7071
  const coxa: readonly Ponto[] = [[3.6, CINTURA], [9.8, CINTURA], [JOELHO.x + descida, 48.3], [JOELHO.x - descida, 48.3]]
  const canela: readonly Ponto[] = [[JOELHO.x - descida, 56.7], [JOELHO.x + descida, 56.7], [9.8, 60], [10, 72], [4.4, 72], [4.6, 60]]
  /** O octógono de um ombro ou joelho; as arestas vão do norte no sentido do relógio. */
  const torre = (x: number, y: number, raio: number): readonly Ponto[] => chanfrado(la(x - raio, y - raio), la(x + raio, y + raio), raio * FACETA * k)
  const pisoDoPe = (lado: number): number => (lado === erguido ? 79.4 : 80.4)

  // ---------- os caminhos ----------
  const portal = la(0, CINTURA)
  const entrada: Ponto = [cx + o.entre(-1.5, 1.5), A - 0.9]
  const volta = (lado: number): readonly Ponto[] => torto(lado, [[1, 81.6], [13.6, 79], [16.4, 66], [15.4, 55.4], [27, 50], [28.6, 38], [24.6, 27.4]])
  const ruas: readonly Rua[] = [{ pontos: [portal, la(0, 60), entrada], meia: 1.7 }, { pontos: volta(-1), meia: 1.1 }, { pontos: volta(1), meia: 1.1 }]
  // O chão pisado e as lascas em volta do corpo: ele está assentado no vale, e não solto em cima do mato.
  for (const lado of [-1, 1]) {
    o.pisado(4.4 * k, 'cascalho', torto(lado, [[JOELHO.x, 44], [JOELHO.x, 80.4]]))
    o.pisado(3.6 * k, 'cascalho', torto(lado, lado === erguido ? [[15, 18], [25.6, 18], [25.75, 12.4]] : [[15.4, 22], [19.6, 33], [20.25, 44]]))
  }
  o.pisado(12.4 * k, 'cascalho', [la(0, 22), la(0, 31)])
  for (const { pontos, meia: m } of ruas) o.alameda(m, cara.rua, pontos)

  // ---------- as peças que encostam ----------
  const fundoDe = (tipo: TipoMobilia, versao: string | undefined, vezes: number): number => pegadaDeFabrica(tipo, versao, 1, 'frente', 'retangular').height * vezes
  const seCouber = (q: ObraDaMega, tipo: TipoMobilia, em: Ponto, giro: number, versao: string | undefined, vezes = 1): void => {
    const jeito = { giro, vezes, folga: 0.04, ...(versao === undefined ? {} : { versao }) }
    if (q.cabe(tipo, em, jeito)) q.peca(tipo, em, jeito)
  }
  /** Encosta a peça na parede de número `n` de um octógono, com as costas para ela. */
  const naTorre = (q: ObraDaMega, [x, y]: Ponto, raio: number, n: number, tipo: TipoMobilia, versao?: string, { vezes = 1, desloca = 0 }: { readonly vezes?: number; readonly desloca?: number } = {}): void => {
    const [nx, ny] = [Math.sin((n * Math.PI) / 4), -Math.cos((n * Math.PI) / 4)]
    const longe = raio * k - DA_PAREDE - fundoDe(tipo, versao, vezes) / 2
    const [mx, my] = la(x, y)
    seCouber(q, tipo, [mx + nx * longe - ny * desloca, my + ny * longe + nx * desloca], n * 45, versao, vezes)
  }
  /** Peças aos pares ao longo de uma galeria, de costas para as paredes dela. */
  const naGaleria = (q: ObraDaMega, linha: readonly Ponto[], longe: number, tipos: readonly (readonly [TipoMobilia, string?])[]): void => {
    for (let i = 1; i < linha.length; i += 1) {
      const [[ax, ay], [bx, by]] = [linha[i - 1], linha[i]]
      const comprido = Math.hypot(bx - ax, by - ay)
      const [dx, dy] = [(bx - ax) / comprido, (by - ay) / comprido]
      const vezes = Math.max(1, Math.floor(comprido / 3.4))
      for (let j = 0; j < vezes; j += 1) {
        for (const lado of [-1, 1]) {
          const [tipo, versao] = tipos[(i * 3 + j + (lado > 0 ? 1 : 0)) % tipos.length]
          const [t, fora] = [(comprido * (j + 0.5)) / vezes, (longe - DA_PAREDE - fundoDe(tipo, versao, 1) / 2) * lado]
          seCouber(q, tipo, [ax + dx * t - dy * fora, ay + dy * t + dx * fora], (Math.atan2(dy, dx) * 180) / Math.PI + (lado > 0 ? 180 : 0), versao)
        }
      }
    }
  }

  // ---------- o peito: a nave, o coração e as costelas ----------
  const miolo = mioloDaMega({ cx, y: GOLA * k, meia: meia * k, material, quebrada })
  miolo.erguer(o, { telhado: vestido({ forma: 'piramide', inclinacao: 25 }, corpo.membro) })
  const nave = o.salao({ ...deFora({ forma: 'duasAguas', inclinacao: 20, claraboias: 4 }, corpo.costela), pontos: todos([[-meia, pe], [meia, pe], [meia, CINTURA], [-meia, CINTURA]]), semParede: [0], chao: cara.deGala, principal: true, ...(destruida ? { semTeto: true } : {}) })
  o.porta(portal, 2.6, 'gate', 'deitada')
  const [doNorte, doSul] = [coracao[1] - raioDoCoracao, coracao[1] + raioDoCoracao]
  for (const lado of [-1, 1]) o.passagem(0.55, torto(lado, [[0, CINTURA - 1.6 / k], [(meia + raioDoCoracao) / 2, doSul + 0.6], [(meia + raioDoCoracao) / 2, doNorte - 0.4], [0, pe + 1.2 / k]]))
  o.salao({ ...deFora({ forma: 'octogonal', inclinacao: 35, claraboias: 4 }, corpo.brasa), espessura: 16, pontos: torre(coracao[0], coracao[1], raioDoCoracao), chao: 'chapa-xadrez-com-oleo' })
  o.porta(la(0, doSul), 1.6, 'double', 'deitada')
  o.porta(la(0, doNorte), 1.6, 'double', 'deitada')
  o.peca('caldeiraColossal', la(0, coracao[1]), { versao: 'acesa', vezes: Math.min(1.2, (raioDoCoracao * 2 * k - 1.9) / 4), folga: 0 })

  const temas = Object.keys(COSTELAS).map((nome) => ({ nome, sorte: o.sorte() })).sort((a, b) => a.sorte - b.sorte).map(({ nome }) => nome)
  const visitas: Ponto[] = [la(0, CINTURA + 2), la(0, CINTURA - 1.5), la(0, pe + 1.3 / k), la(0, doSul - 0.6), ...miolo.visitas]
  for (const lado of [-1, 1]) {
    const xs = (pontos: readonly Ponto[]): readonly Ponto[] => torto(lado, pontos)
    doCorpo.push(xs([[0, 2], [6, 2], [PEITO, GOLA], [PEITO, CINTURA], [0, CINTURA]]))
    // A antessala do ombro, ao lado do miolo.
    o.salao({ ...deFora({ forma: 'quatroAguas', inclinacao: 20 }, corpo.costela), pontos: xs([[meia, GOLA], [PEITO, GOLA], [PEITO, primeira], [meia, noMeio(0)]]), semParede: [3] })
    const daAntessala = (pe + noMeio(0)) / 2
    o.porta(la(lado * meia, daAntessala), 1.4, 'normal', 'emPe')
    o.porta(la(lado * PEITO, OMBRO.y), 1.8, 'double', 'emPe')
    o.passagem(0.6, xs([[meia, daAntessala], [meia + 1.8, daAntessala], [PEITO - 1.4, OMBRO.y], [PEITO, OMBRO.y]]))
    seCouber(o, 'tapecariaDeParede', la(lado * (meia + 2.2), GOLA + (DA_PAREDE + 0.8) / k), 0, lado > 0 ? 'leao' : 'dragao')
    seCouber(o, 'estatua', la(lado * (PEITO - 1.1 / k), GOLA + 1.1 / k), 0, 'cavaleiro')
    seCouber(o, 'braseiro', la(lado * (meia + 0.9 / k), GOLA + 0.9 / k), 0, 'laranja')
    seCouber(o, 'bancoCorrido', la(lado * (PEITO - 0.75 / k), GOLA + 6.6), lado > 0 ? 90 : 270, undefined)
    seCouber(o, 'vasosDeBarro', la(lado * (meia + 0.8 / k), GOLA + 3.4), 0, 'par')

    for (let i = 0; i < quantas; i += 1) {
      const guarda = i === quantas - 1
      const nome = temas[(i + (lado > 0 ? quantas : 0)) % temas.length]
      const { chao, moveis } = guarda ? { chao: 'chao', moveis: DA_GUARDA } as const : COSTELAS[nome] // as const: o chão é um dos nomes
      o.salao({
        ...deFora({ forma: 'berco' }, i % 2 === 0 ? corpo.costela : corpo.membro), pontos: xs([[meia, noMeio(i)], [PEITO, beira(i)], [PEITO, beira(i + 1)], [meia, noMeio(i + 1)]]), semParede: [0, 3],
        chao: chao === 'madeira' ? 'assoalho-claro' : cara[chao],
      })
      const daPorta = (noMeio(i) + noMeio(i + 1)) / 2
      o.porta(la(lado * meia, daPorta), 1.2, 'normal', 'emPe')
      visitas.push(la(lado * (meia + 1.4 / k), daPorta))
      if (guarda) o.passagem(0.6, xs([[meia, daPorta], [JOELHO.x - 0.4, daPorta], [JOELHO.x - 0.4, CINTURA + 1]]))
      /** O ângulo das paredes de cima e de baixo, que caem para o meio do peito. */
      for (const [tipo, onde, t, versao, vezes = 1] of moveis) {
        const fundo = fundoDe(tipo, versao, vezes) / 2 + DA_PAREDE
        const x = meia + (PEITO - meia) * t
        const [cima, baixo] = [noMeio(i) - QUEDA * t, guarda ? CINTURA : noMeio(i + 1) - QUEDA * t]
        const caida = (Math.atan2(-QUEDA, PEITO - meia) * 180) / Math.PI
        if (onde === 'fora') seCouber(o, tipo, la(lado * (PEITO - fundo / k), beira(i) + alta * t), lado > 0 ? 90 : 270, versao, vezes)
        else if (onde === 'cima') seCouber(o, tipo, la(lado * x, cima + fundo / k), lado * caida, versao, vezes)
        else if (onde === 'baixo') seCouber(o, tipo, la(lado * x, baixo - fundo / k), 180 + (guarda ? 0 : lado * caida), versao, vezes)
        else seCouber(o, tipo, la(lado * x, (cima + baixo) / 2), lado * caida, versao, vezes)
      }
      // Uma coluna no pé de cada costela, na nave.
      if (i > 0) seCouber(o, 'colunaLisa', la(lado * (meia - 0.82 / k), noMeio(i)), 0, undefined, 0.8)
    }
    seCouber(o, 'estandarteDePe', la(lado * 2.6, CINTURA - 1.3 / k), 180, 'torre')
    seCouber(o, 'pilarComBraseiro', la(lado * (meia - 0.9 / k), pe + 0.9 / k), 0, 'laranja', 0.9)
  }
  if (quebrada) o.entulhar(comodo(cx - meia * k, pe * k, cx + meia * k, CINTURA * k), destruida ? 6 : 3)

  // ---------- os ombros, os braços e as mãos ----------
  const daGaleria: readonly (readonly [TipoMobilia, string?])[] = [['armadura'], ['estandarteDePe', 'aguia'], ['tochaDePe', 'laranja'], ['suporteDeArmas'], ['armadura'], ['estandarteDePe', 'leao']]
  for (const lado of [-1, 1]) {
    const noAlto = lado === erguido
    const doMeio: Ponto = [lado * OMBRO.x, OMBRO.y]
    const contorno = torre(doMeio[0], doMeio[1], OMBRO.raio)
    doCorpo.push(contorno)
    // A parede de dentro já é a do peito.
    o.salao({ ...deFora({ forma: 'octogonal', inclinacao: 50, cumeeiraEnfeitada: true, lucarnas: 4 }, cor), pontos: contorno, semParede: [lado > 0 ? 6 : 2], ...(destruida && !noAlto ? { semTeto: true } : {}) })
    visitas.push(la(...doMeio))
    o.passagem(0.8, noAlto ? torto(lado, [[PEITO, OMBRO.y], [OMBRO.x + OMBRO.raio, OMBRO.y]]) : torto(lado, [[PEITO, OMBRO.y], [OMBRO.x, OMBRO.y], [OMBRO.x, OMBRO.y + OMBRO.raio]]))
    // A guarita, na quina de cima do ombro.
    const raioDaGuarita = porTamanhoDaMega(pedido, 2.5, 2, 2)
    const quina = (OMBRO.raio + raioDaGuarita) * Math.SQRT1_2
    const guarita: Ponto = [lado * (OMBRO.x + quina), OMBRO.y - quina]
    o.salao({ ...deFora({ forma: 'octogonal', inclinacao: 50, cumeeiraEnfeitada: true }, cor), espessura: 16, pontos: torre(guarita[0], guarita[1], raioDaGuarita), semParede: [lado > 0 ? 5 : 3] })
    doCorpo.push(torre(guarita[0], guarita[1], raioDaGuarita))
    o.porta(la(lado * (OMBRO.x + OMBRO.raio * Math.SQRT1_2), OMBRO.y - OMBRO.raio * Math.SQRT1_2), 1.2, 'normal', 'deitada')
    o.passagem(0.45, [la(...doMeio), la(...guarita)])
    visitas.push(la(...guarita))
    seCouber(o, 'tochaDePe', la(guarita[0] + lado * 0.95, guarita[1] - 0.95), 0, 'laranja', 0.9)
    naTorre(o, doMeio, OMBRO.raio, 0, 'mesaDeGuerra')
    naTorre(o, doMeio, OMBRO.raio, lado > 0 ? 7 : 1, 'panoplia')
    naTorre(o, doMeio, OMBRO.raio, lado > 0 ? 3 : 5, 'suporteDeArmas', undefined, { vezes: 1.1 })
    naTorre(o, doMeio, OMBRO.raio, lado > 0 ? 5 : 3, noAlto ? 'barrisDeitados' : 'armadura')
    if (noAlto) naTorre(o, doMeio, OMBRO.raio, 4, 'beliche', 'daTropa')
    else naTorre(o, doMeio, OMBRO.raio, lado > 0 ? 2 : 6, 'beliche', 'daTropa')

    // O braço: a primeira aresta dele é a faceta do ombro.
    const braco = torto(lado, noAlto ? erguida : cotovelo)
    doCorpo.push(braco)
    o.salao({ ...deFora({ forma: noAlto ? 'quatroAguas' : 'duasAguas', inclinacao: 20 }, corpo.membro), pontos: braco, semParede: [noAlto ? 6 : 0], ...(destruida && noAlto ? { semTeto: true } : {}) })
    o.porta(noAlto ? la(lado * (OMBRO.x + OMBRO.raio), OMBRO.y) : la(lado * OMBRO.x, OMBRO.y + OMBRO.raio), 1.8, 'double', noAlto ? 'emPe' : 'deitada')
    const daPalma = noAlto ? palmaDoAlto : palmaDeBaixo
    const pulso = daPalma[1] + (noAlto ? 1 : -1) * (MAO[1] / 2)
    const linha = torto(lado, noAlto ? [[OMBRO.x + OMBRO.raio, OMBRO.y], [25.75, 17.6], [25.75, pulso]] : [[OMBRO.x, OMBRO.y + OMBRO.raio], [19.75, 33], [daPalma[0], pulso]])
    o.passagem(0.7, linha)
    naGaleria(o, linha, 2.1 * k, daGaleria)
    visitas.push(linha[1])

    // A mão: a palma é o pátio, com o peitoril na beira. O polegar fica para fora no braço caído, e para a cabeça no erguido.
    const giro = noAlto ? 180 : 0
    o.posta({ tipo: 'maoDoColosso', embaixo: true, em: la(lado * daPalma[0], daPalma[1]), lados: [MAO[0] * k, MAO[1] * k], giro, corpo: corpo.peca, versao: quebrada ? 'partida' : lado > 0 ? 'aberta' : 'abertaEsquerda', livre: true })
    const v = noAlto ? -1 : 1
    const daMao = (x: number, y: number): Ponto => la(lado * daPalma[0] + x, daPalma[1] + y * v)
    const muro: readonly Ponto[] = [[-2, -4.5], [-1.95, -3.5], [-2.42, -2.5], [-2.42, 0.42], [2.42, 0.42], [2.42, -2.5], [1.95, -3.5], [2, -4.5]].map(([x, y]) => daMao(x, y))
    for (let i = 1; i < muro.length; i += 1) o.muro({ de: muro[i - 1], ate: muro[i], ...peitoril(material) })
    doCorpo.push([daMao(-3, -4.5), daMao(3, -4.5), daMao(5, -1), daMao(3, 4.5), daMao(-3, 4.5), daMao(-5, -1)])
    o.porta(daMao(0, -4.5), porTamanhoDaMega(pedido, 1.1, 1.4, 1.6), 'normal', 'deitada')
    o.passagem(0.55, [daMao(0, -4.5), daMao(0, -3)])
    visitas.push(daMao(0, -2.6))
    if (noAlto) {
      // O farol na mão erguida, que se vê do vale inteiro.
      o.peca('fogueira', daMao(0, -1.1), { vezes: 1.7 * k, folga: 0 })
      for (const x of [-1.6, 1.6]) seCouber(o, 'sacosEmPilha', daMao(x, -0.3), x * 20, 'monte', 0.7)
    } else {
      o.peca('balista', daMao(0, -0.9), { giro: 90, vezes: k, folga: 0 })
      for (const x of [-1.75, 1.75]) seCouber(o, 'pilhaDeBalasDeCanhao', daMao(x, -2.1), 0, 'noQuadro', 0.7)
    }
  }

  // ---------- as pernas e os pés ----------
  for (const lado of [-1, 1]) {
    const xs = (pontos: readonly Ponto[]): readonly Ponto[] => torto(lado, pontos)
    const sola = pisoDoPe(lado)
    const joelho: Ponto = [lado * JOELHO.x, JOELHO.y]
    const [daCoxa, daCanela, daTorre] = [xs(coxa), xs(canela), torre(joelho[0], joelho[1], JOELHO.raio)]
    const doPe = xs([[3.8, 72], [10.6, 72], [10.9, sola], [3.6, sola]])
    doCorpo.push(daCoxa, daCanela, daTorre, doPe)
    o.salao({ ...deFora({ forma: 'duasAguas', inclinacao: 20 }, corpo.membro), pontos: daCoxa, semParede: [0] })
    o.salao({ ...deFora({ forma: 'octogonal', inclinacao: 50, cumeeiraEnfeitada: true, lucarnas: 4 }, cor), pontos: daTorre, semParede: [0], ...(destruida && lado !== erguido ? { semTeto: true } : {}) })
    o.salao({ ...deFora({ forma: 'duasAguas', inclinacao: 20 }, corpo.membro), pontos: daCanela, semParede: [0, 3] })
    o.salao({ ...deFora({ forma: 'quatroAguas', inclinacao: 25 }, corpo.costela), pontos: doPe })
    for (const [y, vao, tipo] of [[CINTURA, 1.6, 'double'], [48.3, 1.6, 'double'], [56.7, 1.6, 'double'], [72, 1.8, 'double'], [sola, 2.4, 'gate']] as const) o.porta(la(lado * (y === CINTURA ? JOELHO.x - 0.4 : JOELHO.x), y), vao, tipo, 'deitada') // as const: o tipo da porta é um dos nomes
    const eixo = xs([[JOELHO.x - 0.4, CINTURA], [JOELHO.x, 48.3], [JOELHO.x, sola + 1.4]])
    o.passagem(0.7, eixo)
    naGaleria(o, xs([[6.9, CINTURA + 0.6], [JOELHO.x, 47.8]]), 2.1 * k, [['suporteDeArmas'], ['armadura'], ['tochaDePe', 'laranja']])
    naGaleria(o, xs([[JOELHO.x, 58.4], [JOELHO.x, 71.4]]), 2.62 * k, [['beliche', 'daTropa'], ['bau', 'fechado'], ['suporteDeArmas'], ['armadura'], ['barrisDeitados']])
    naTorre(o, joelho, JOELHO.raio, 2, 'mesaVelha', 'gasta')
    naTorre(o, joelho, JOELHO.raio, 6, 'barrisDeitados')
    for (const [n, tipo] of [[1, 'panoplia'], [3, 'tochaDePe'], [5, 'armadura'], [7, 'tochaDePe']] as const) naTorre(o, joelho, JOELHO.raio, n, tipo) // as const: a parede e a peça
    visitas.push(la(...joelho), la(lado * JOELHO.x, 64), la(lado * JOELHO.x, 75), la(lado * JOELHO.x, sola + 1.2))
    const canto = semAsParedes(comodo(...la(lado * JOELHO.x - 3.4, 72), ...la(lado * JOELHO.x + 3.4, sola)))
    o.naParede(canto, 'leste', 'bancoCorrido', 0.5)
    o.naParede(canto, 'oeste', 'suporteDeArmas', 0.5)
    for (const x of [-2.6, 2.6]) seCouber(o, 'sacosDeAreia', la(lado * JOELHO.x + x, sola - 0.8), 180, 'mureta', 0.7)
    if (quebrada) o.entulhar(canto, 2)
  }

  // ---------- o rosto ----------
  o.posta({ tipo: 'rostoDoColosso', em: la(0, 7.5), lados: [11 * k, 11 * k], giro: 0, corpo: corpo.peca, versao: destruida ? 'partido' : quebrada ? 'gasto' : 'inteiro' })

  // ---------- o vale ----------
  // Os canhões guardam o caminho entre os pés e as bandas do castelo, virados para quem chega.
  const postos: readonly Ponto[] = [[-13.4, 74], [13.4, 74], [-13.4, 61], [13.4, 61]]
  for (const [x, y] of postos.slice(0, canhoes)) o.posta({ tipo: 'canhaoDeMuralha', em: la(x, y), lados: [3, 1.5], giro: 90, canhao: true, versao: quebrada ? 'recuado' : 'pronto' })
  o.peca('letreiroDeco', [cx + 5.4, Math.min(A - 1.6, 82.4 * k)], { placa: true, folga: 0 })
  const longeDoCorpo = ([x, y]: Ponto, folga: number): boolean => doCorpo.every((c) => !dentroDoContorno(c, x, y) && distanciaDaLinha([...c, c[0]], x, y) > folga)
  visitas.push(...espalharCasas(o, {
    quantas: porTamanhoDaMega(pedido, 6, 11, 19), material, ruas, semente, semTeto: () => destruida && o.sorte() < 0.5,
    lote: () => ({ em: [o.entre(4, W - 4), o.entre(5, A - 5)], giro: Math.round(o.entre(-26, 26)) + o.escolhe([0, 90, 270]) }),
    serve: (p) => o.dentro(p[0], p[1], 1) && longeDoCorpo(p, 1.5),
  }))
  const vale = comodo(1.5, 1.5, W - 1.5, A - 1.5)
  const daBeira: readonly (readonly [TipoMobilia, number, number, string?])[] = [
    ['estandarteDePe', -2.4, 44, 'torre'], ['estandarteDePe', 2.4, 44, 'torre'], ['estandarteDePe', -2.4, 66, 'dragao'], ['estandarteDePe', 2.4, 66, 'dragao'], ['lampiao', -2.4, 54, 'dePe'], ['lampiao', 2.4, 54, 'dePe'], ['lampiao', -2.6, 76, 'dePe'], ['lampiao', 2.6, 76, 'dePe'],
    ['carroca', 18, 70, 'comBarris'], ['poco', -19, 62, 'comManivela'], ['barraca', 18.6, 60, 'tecidos'], ['barraca', -18, 72, 'peixe'], ['colunaTombada', -24, 34, 'inteira'], ['muroEmRuina', 13, 6], ['colunaTombada', 14, 4, 'emPedacos'], ['muroEmRuina', -13.5, 7],
    ['ossadaGigante', -26, 77, 'petrificada'], ['pilhaTortaDeCaixotes', 14.6, 48, 'trio'], ['sacosEmPilha', -14.6, 50, 'monte'], ['arvoreSeca', 8.6, 3], ['arvoreSeca', -9.4, 4],
  ]
  for (const [tipo, x, y, versao] of daBeira) {
    const em = la(x, y)
    if (longeDoCorpo(em, 1.4)) o.solto(vale, tipo, em, { giro: Math.abs(x) < 3 ? 0 : o.entre(-30, 30), folga: 0.3, ...(versao === undefined ? {} : { versao }) }, Math.abs(x) < 3 ? 0.4 : 2)
  }
  if (quebrada) {
    for (let i = 0; i < 14; i += 1) {
      const em: Ponto = [o.entre(4, W - 4), o.entre(4, A - 4)]
      if (longeDoCorpo(em, 1.6)) o.solto(vale, o.escolhe(['monteDeEntulho', 'escombrosDePedra', 'escombrosDePedra', 'colunaTombada']), em, { giro: o.entre(0, 360) }, 0.8)
    }
  }
  o.beiraDeArvores(porTamanhoDaMega(pedido, 8, 11, 14), 3.2)

  // ---------- os outros andares ----------
  const doAndar: AndarDaPlanta[] = []
  const aSalaDoPeito = (q: ObraDaMega, chao: string, semTeto: boolean): number => {
    // O contorno do peito com o miolo de fora: a parede do norte do salão é a do pé dele.
    const sala = q.salao({ ...paredeGrossa(material, LAJE_LISA), pontos: todos([[-meia, pe], [-PEITO, pe], [-PEITO, CINTURA], [PEITO, CINTURA], [PEITO, pe], [meia, pe]]), semParede: [5], redonda: false, teto: 'telhas', chao, ...(semTeto ? { semTeto: true } : {}) })
    miolo.erguer(q)
    q.passagem(0.8, [la(0, pe), la(0, CINTURA - 2.2)])
    return sala
  }

  // O porão: a masmorra de um lado, a adega e o tesouro do outro.
  if (andares === 4) {
    const p = obraDaMega(semente + 11, W, A, extras, -1)
    const crua = { ...paredeDeDentro(material), chao: 'lajeado-miudo-ardosia' }
    const [oeste, leste] = [comodo(...la(-PEITO, pe), ...la(-meia, CINTURA)), comodo(...la(meia, pe), ...la(PEITO, CINTURA))]
    miolo.erguer(p)
    const corredor = p.quarto(comodo(...la(-meia, pe), ...la(meia, CINTURA)), { ...paredeGrossa(material, LAJE_LISA), chao: cara.chao, semParede: [0] })
    const masmorra = p.quarto(oeste, { ...crua, semParede: [1] })
    const divisa = pe + (CINTURA - pe) * 0.52
    const adega = comodo(leste.x0, leste.y0, leste.x1, divisa * k)
    const cofres = comodo(leste.x0, divisa * k, leste.x1, leste.y1)
    const tesouro = semAsParedes(cofres)
    p.quarto(adega, { ...crua, semParede: [3] })
    p.quarto(cofres, { ...crua, chao: cara.deGala, semParede: [0, 3] })
    const portas: readonly Ponto[] = [[-meia, (pe + CINTURA) / 2], [meia, (pe + divisa) / 2], [meia, (divisa + CINTURA) / 2]]
    for (const [x, y] of portas) {
      p.porta(la(x, y), 1.4, x < 0 ? 'gate' : 'normal', 'emPe')
      p.passagem(0.6, [la(0, y), la(x + Math.sign(x) * 1.6, y)])
    }
    p.passagem(0.8, [la(0, pe), la(0, CINTURA - 1.8)])
    for (const [i, versao] of ['fechada', 'aberta', 'fechada', 'arrombada'].entries()) p.naParede(oeste, 'oeste', 'celaComGrade', (i + 0.5) / 4, { versao })
    p.naParede(oeste, 'norte', 'grilhoesDeParede', 0.6, { versao: 'comEsqueleto' })
    p.naParede(oeste, 'sul', 'grilhoesDeParede', 0.7, { versao: 'vazios' })
    p.solto(oeste, 'mesaVelha', la(-meia - 1.6, CINTURA - 2.4), { versao: 'gasta', giro: p.entre(-10, 10) }, 2)
    p.solto(oeste, 'ossos', la(-meia - 2, pe + 1.8), { giro: p.entre(0, 360) }, 2)
    p.naParede(adega, 'leste', 'tonelDeAdega', 0.3, { vezes: 0.9 })
    p.naParede(adega, 'leste', 'tonelDeAdega', 0.75, { vezes: 0.9 })
    p.naParede(adega, 'norte', 'barrisDeitados', 0.3)
    p.naParede(adega, 'sul', 'barrisDeitados', 0.4)
    p.naParede(tesouro, 'leste', 'cofre', 0.3)
    for (const [t, versao] of [[0.6, 'comTesouro'], [0.86, 'comTesouro']] as const) p.naParede(tesouro, 'leste', 'bau', t, { versao }) // as const: o lugar e a versão
    p.naParede(tesouro, 'sul', 'bau', 0.5, { versao: 'fechado' })
    p.naParede(tesouro, 'norte', 'sarcofagoDeBronze', 0.6)
    for (const lado of [-1, 1]) for (const u of [0.2, 0.5, 0.8]) seCouber(p, 'pilarComBraseiro', la(lado * (meia - 0.9 / k), pe + (CINTURA - pe) * u + (u === 0.5 ? 1.4 : 0)), 0, 'laranja', 0.8)
    seCouber(p, 'estatuaEncapuzada', la(0, CINTURA - 1 / k), 180, undefined)
    if (quebrada) p.entulhar(oeste, destruida ? 5 : 3)
    doAndar.push(p.andar(-1, [{ onde: { sala: masmorra }, parte: 0.05, fazer: 'trabalha', nome: 'Carcereiros' }, { onde: { sala: corredor }, parte: 0.04, fazer: 'passeia', nome: 'Porão' }], [...miolo.visitas, la(0, pe + 2), ...portas.map(([x, y]) => la(x + Math.sign(x) * 1.4, y))]))
  }

  // O salão do trono, no peito inteiro.
  {
    const q = obraDaMega(semente + 23, W, A, extras, 1)
    const sala = aSalaDoPeito(q, cara.deGala, destruida)
    const [x0, x1] = [cx - PEITO * k, cx + PEITO * k]
    const inteira = semAsParedes(comodo(x0, pe * k, x1, CINTURA * k))
    q.peca('tronoReal', la(0, CINTURA - 1.3 / k), { versao: material === 'pedra' ? 'real' : 'obsidiana', giro: 180, vezes: 1.3, folga: 0 })
    // O tapete vai da porta do miolo ao trono, em lances que se encostam.
    const [doTapete, lances] = [(CINTURA - pe) * k - 3.6, Math.round(((CINTURA - pe) * k - 3.6) / 5)]
    for (let i = 0; i < lances; i += 1) q.peca('tapeteLongo', [cx, pe * k + 0.7 + (doTapete * (i + 0.5)) / lances], { vezes: doTapete / lances / 4, folga: 0 })
    for (const lado of [-1, 1]) {
      seCouber(q, 'estandarteDePe', la(lado * 1.9, CINTURA - 1.3 / k), 180, 'leao')
      seCouber(q, 'pilarComBraseiro', la(lado * 3.4, CINTURA - 1 / k), 0, 'laranja')
      // As costelas por dentro: um par de colunas em cada uma.
      for (let i = 0; i < quantas; i += 1) seCouber(q, 'colunaLisa', la(lado * 2.6, beira(i) + alta * 0.5), 0, undefined)
      for (const t of [0.28, 0.62]) {
        const y = pe + (CINTURA - pe) * t
        seCouber(q, 'mesaDeBanquete', la(lado * 5.7, y), 90, undefined, porTamanhoDaMega(pedido, 0.9, 1.2, 1.5))
        for (const x of [4.6, 6.8]) seCouber(q, 'bancoCorrido', la(lado * x, y), 90, undefined, porTamanhoDaMega(pedido, 0.9, 1.3, 1.6))
      }
      q.naParede(inteira, lado > 0 ? 'leste' : 'oeste', 'lareira', 0.45, { versao: 'salao' })
      for (const t of [0.12, 0.74]) q.naParede(inteira, lado > 0 ? 'leste' : 'oeste', 'tapecariaDeParede', t, { versao: lado > 0 ? 'dragao' : 'aguia' })
      q.naParede(inteira, 'sul', 'armadura', lado > 0 ? 0.9 : 0.1)
      q.naParede(inteira, 'norte', lado > 0 ? 'estanteDeLivros' : 'panoplia', lado > 0 ? 0.92 : 0.08)
      q.solto(inteira, 'candelabroDeChao', la(lado * 9, CINTURA - 4), {}, 2)
    }
    if (quebrada) q.entulhar(inteira, destruida ? 8 : 4)
    doAndar.push(q.andar(1, [{ onde: { sala }, parte: 0.2, fazer: 'passeia', nome: 'Corte' }], [...miolo.visitas, la(0, pe + 1.6), la(0, CINTURA - 3), la(-8.6, CINTURA - 3), la(8.6, CINTURA - 3)]))
  }

  // Atrás dos olhos: o comando na cabeça e o terraço em cima do peito.
  if (andares >= 3) {
    const t = obraDaMega(semente + 97, W, A, extras, 2)
    t.canteiro(todos([[-PEITO, GOLA], [PEITO, GOLA], [PEITO, CINTURA], [-PEITO, CINTURA]]), cara.deFora, 0)
    miolo.erguer(t, { telhado: vestido({ forma: 'piramide', inclinacao: 35, cumeeiraEnfeitada: true }, cor) })
    const cabeca = t.salao({ ...paredeGrossa(material, LAJE_LISA), vestir: vestido({ forma: 'quatroAguas', inclinacao: 20 }, corpo.membro), pontos: todos([[-3.3, 3], [3.3, 3], [5.2, 6.4], [4.6, 11], [2.6, GOLA], [-2.6, GOLA], [-4.6, 11], [-5.2, 6.4]]), semParede: [4], redonda: false, teto: 'telhas', chao: 'assoalho-claro' })
    t.porta(la(0, GOLA), 1.4, 'normal', 'deitada')
    t.passagem(0.55, [la(0, pe - 1 / k), la(0, GOLA - 1.4)])
    t.peca('mesaDeMapas', la(0, 7.6), { versao: 'deGuerra', vezes: porTamanhoDaMega(pedido, 0.8, 1, 1.2), folga: 0 })
    for (const lado of [-1, 1]) {
      seCouber(t, 'estanteDeLivros', la(lado * 1.7, 3 + 0.65 / k), 0, 'cheia')
      seCouber(t, 'telescopio', la(lado * 3.5, 7.2), lado * 30, undefined)
      seCouber(t, lado > 0 ? 'esferaArmilar' : 'pedestalComLivro', la(lado * 2.9, 10.6), 0, undefined, lado > 0 ? 0.8 : 1)
    }
    const beiral = todos([[-meia, GOLA], [-PEITO, GOLA], [-PEITO, CINTURA], [PEITO, CINTURA], [PEITO, GOLA], [meia, GOLA]])
    for (let i = 1; i < beiral.length; i += 1) t.muro({ de: beiral[i - 1], ate: beiral[i], ...peitoril(material) })
    t.passagem(0.8, [la(0, pe), la(0, CINTURA - 1.6)])
    const terraco = semAsParedes(comodo(...la(-PEITO, GOLA), ...la(PEITO, CINTURA)))
    // Por cima do coração, a chaminé da fornalha.
    t.peca('chamineIndustrial', la(3.6, coracao[1]), { versao: cara.chamine, vezes: 0.8, folga: 0 })
    for (const lado of [-1, 1]) {
      t.marcante([terraco], 'balista', la(lado * 7.4, CINTURA - 2.4), { giro: 90, vezes: 1.1 })
      t.naParede(terraco, lado > 0 ? 'leste' : 'oeste', 'braseiro', 0.42, { versao: 'laranja' })
      t.solto(terraco, 'estandarteDePe', la(lado * 7.6, GOLA + 2.4), { versao: 'torre' }, 2)
      t.solto(terraco, 'pilhaDeBalasDeCanhao', la(lado * 5, CINTURA - 1.6), { versao: 'noQuadro' }, 2)
    }
    t.marcante([terraco], 'catapulta', la(-6.6, coracao[1]), { giro: 90 })
    if (quebrada) t.entulhar(terraco, destruida ? 6 : 3)
    doAndar.push(t.andar(2, [{ onde: { sala: cabeca }, parte: 0.06, fazer: 'trabalha', nome: 'Comando' }], [...miolo.visitas, la(0, GOLA - 1.6), la(0, pe + 2), la(0, CINTURA - 1.8), la(8.4, pe), la(-8.4, pe)]))
  }

  const pronta = o.pronta(
    [
      { onde: { casas: o.casasDosCaminhos().filter(([c, l]) => longeDoCorpo([c + 0.5, l + 0.5], 0.6)) }, parte: 0.4, fazer: 'passeia', nome: 'Vale do gigante' },
      { onde: { sala: nave }, parte: 0.18, fazer: 'passeia', nome: 'Salão do peito' },
    ],
    entrada, visitas,
  )
  return { ...pronta, andares: doAndar, ...extras, ...miolo.ligar(andares === 4 ? -1 : 0, andares) }
}
