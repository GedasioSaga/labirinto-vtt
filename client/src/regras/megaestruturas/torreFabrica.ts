/**
 * A TORRE-FÁBRICA NO BURACO: um poço redondo com vapor no fundo, a cidade em volta da beira e quatro pontes até a torre, que sobe em degraus. O poço
 * são os setores entre as pontes: o chão que sobra entre dois é a ponte. Por dentro, os andares ficam no mesmo eixo, com o elevador e as escadas no
 * mesmo canto em todos: a fundição embaixo, as máquinas na altura das pontes, o alojamento, o comando com varanda e o pouso no alto. Pura.
 */
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import type { TipoMobilia } from '../../types/map'
import type { Ponto } from '../cidade/contas'
import { comodo, type Comodo } from '../dieselpunk/obra'
import type { AndarDaPlanta, GenteDaPlanta } from '../lugares/planta'
import { daMateria, LAJE_LISA, paredeDeDentro, paredeGrossa, peitoril } from './cara'
import { espalharCasas, type Rua } from './casario'
import { emPedacos } from './estado'
import { chanfrado, obraDaMega, porTamanhoDaMega, semExtras, type AbismoDaPlanta, type FazerAPlanta, type ObraDaMega } from './obra'

/** Meia ponte livre, em casas. */
const MEIA_PONTE = 1.3
/** A largura da peça que cobre a ponte, com a treliça dos dois lados. */
const LARGURA_DA_PONTE = 5
/** O miolo do elevador e das escadas. */
const MIOLO = { largura: 6.8, fundo: 6.2 } as const // as const: as medidas são fixas
const LANCE = 2.8
const LADO_DO_ELEVADOR = 2
const QUARTO = Math.PI / 2

/** As oito paredes de um salão chanfrado, do norte no sentido do relógio: a de cada peça, com as costas dela. */
const PAREDES = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'] as const // as const: a ordem é a do relógio
type Parede = (typeof PAREDES)[number]

export const plantaDaTorre: FazerAPlanta = (pedido) => {
  const { semente, material, estado, andares, chamines, canhoes, brilho } = pedido
  const quebrada = emPedacos(estado)
  const destruida = estado === 'destruida'
  const N = porTamanhoDaMega(pedido, 66, 82, 104)
  const R = porTamanhoDaMega(pedido, 17, 22, 29)
  const r = porTamanhoDaMega(pedido, 10, 12.5, 15)
  const recuo = porTamanhoDaMega(pedido, 2, 2.4, 2.9)
  const [cx, cy] = [N / 2, N / 2]
  const H1 = r - 2.3
  const H2 = H1 - recuo
  const c1 = H1 * 0.56
  const c2 = Math.min(H2 * 0.5, H2 - 3.5)
  const cara = daMateria(material)
  const extras = semExtras()
  const la = (x: number, y: number): Ponto => [cx + x, cy + y]

  // ---------- o miolo, igual em todos os andares ----------
  const yn = -H2
  const ys = yn + MIOLO.fundo
  const miolo = comodo(cx - MIOLO.largura / 2, cy + yn, cx + MIOLO.largura / 2, cy + ys)
  const elevador = la(-2.15, yn + 1.6)
  const pista = (q: number): number => 1.66 + (((q % 2) + 2) % 2) * 1.08
  const subida = (q: number): { readonly de: Ponto; readonly ate: Ponto } => ({ de: la(pista(q), yn + 1.15 + LANCE), ate: la(pista(q), yn + 1.15) })
  const naFrente = la(1.4, ys - 1)
  const corredor = Math.max(0, ys + 1.25)
  const oMiolo = (o: ObraDaMega, desnivel: number, telhado: boolean): void => {
    // O lado de cima é a parede do salão em volta, menos onde o miolo está sozinho.
    const pontos: readonly Ponto[] = [[miolo.x0, miolo.y0], [miolo.x1, miolo.y0], [miolo.x1, miolo.y1], [miolo.x0, miolo.y1]]
    o.salao({ ...paredeDeDentro(material, telhado ? { forma: 'piramide', cumeeiraEnfeitada: true, lucarnas: 2 } : LAJE_LISA, telhado ? cara.alto : undefined), pontos, redonda: false, teto: 'telhas', chao: cara.chao, ...(desnivel >= 0 && desnivel < andares - 2 ? { semParede: [0] } : {}) })
    o.reservarCaixa(elevador, LADO_DO_ELEVADOR + 0.2, LADO_DO_ELEVADOR + 0.2)
    o.reservarCaixa(la(2.2, yn + 1.15 + LANCE / 2), 2.2, LANCE)
    o.porta(la(0, ys), 2, 'double', 'deitada')
    o.passagem(0.6, [la(-2.2, ys - 1), la(2.2, ys - 1)])
    o.passagem(0.7, [la(0, ys - 1), la(0, ys + 1.25)])
    if (quebrada) o.peca('vigaCaida', elevador, { giro: o.entre(0, 180), folga: 0 })
  }
  /** Do miolo às três portas do salão. */
  const osCaminhos = (o: ObraDaMega, meia: number): void => {
    o.passagem(0.75, [la(0, ys + 1.25), la(0, meia + 1)])
    for (const lado of [-1, 1]) o.passagem(0.65, [la(lado * (meia + 1), 0), la(lado * (meia - 1.1), 0), la(lado * (meia - 1.1), corredor), la(0, corredor)])
  }
  /** O salão de oito lados em volta do miolo, em duas faixas cruzadas: nenhum canto delas cai fora dele. */
  const faixas = (meia: number, corte: number): { readonly emPe: Comodo; readonly deitada: Comodo; readonly sul: Comodo } => ({
    emPe: comodo(cx - meia + corte, cy - meia, cx + meia - corte, cy + meia), deitada: comodo(cx - meia, cy - meia + corte, cx + meia, cy + meia - corte), sul: comodo(cx - meia + corte * 0.55, cy + ys, cx + meia - corte * 0.55, cy + meia - corte * 0.4),
  })
  /** Encosta a peça numa das oito paredes: as das quinas são as mais largas, e é nelas que a máquina grande cabe. */
  const encosta = (o: ObraDaMega, [meia, corte]: Ponto, parede: Parede, tipo: TipoMobilia, versao?: string, { vezes = 1, desloca = 0 }: { readonly vezes?: number; readonly desloca?: number } = {}): void => {
    const k = PAREDES.indexOf(parede)
    const [nx, ny] = [Math.sin((k * Math.PI) / 4), -Math.cos((k * Math.PI) / 4)]
    const ate = k % 2 === 0 ? meia : (2 * meia - corte) / Math.SQRT2
    const longe = ate - 0.3 - (pegadaDeFabrica(tipo, versao, 1, 'frente', 'retangular').height * vezes) / 2
    o.peca(tipo, la(nx * longe - ny * desloca, ny * longe + nx * desloca), { giro: k * 45, vezes, folga: 0, ...(versao === undefined ? {} : { versao }) })
  }
  const octogono = (meia: number, corte: number): readonly Ponto[] => chanfrado(la(-meia, -meia), la(meia, meia), corte)

  // ---------- o térreo: a cidade, o poço, as pontes e as máquinas ----------
  const o = obraDaMega(semente, N, N, extras)
  const topo = andares - 2
  const visitas: Ponto[] = []
  o.terreno(cara.terreno, 0.8)

  const sul = la(0, R)
  const vira = o.entre(-1.6, 1.6)
  /** A viela entre o anel de casas da beira e as de fora. */
  const doAnel = R + 9.9
  const anel: readonly Ponto[] = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2
    const raio = doAnel + 0.45 * Math.sin(a * 3 + semente) + 0.3 * Math.sin(a * 5 + semente * 2)
    return la(Math.cos(a) * raio, Math.sin(a) * raio)
  })
  const entrada: Ponto = [cx + vira, N - 0.9]
  const deFora = [0, 1, 2, 3].map((k): Rua => {
    const a = QUARTO * (k + 1)
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    const fim: Ponto = k === 0 ? entrada : la(dx * (N / 2 - 2) + dy * o.entre(-2, 2), dy * (N / 2 - 2) + dx * o.entre(-2, 2))
    return { pontos: [la(dx * R, dy * R), la(dx * (doAnel - 1) + dy * 0.4, dy * (doAnel - 1) + dx * 0.4), fim], meia: k === 0 ? 1.7 : 1.4 }
  })
  const ruas: readonly Rua[] = [...deFora, { pontos: anel, meia: 0.9 }]
  o.pisado(1.5, 'cascalho', anel)
  o.canteiro(Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2
    return la(Math.cos(a) * (R + 3.1 + 0.3 * Math.sin(a * 7)), Math.sin(a) * (R + 3.1 + 0.3 * Math.sin(a * 7)))
  }), cara.deFora, 0.3)
  for (const { pontos, meia } of ruas) o.alameda(meia, cara.rua, pontos)
  // As pontes: o chão entre dois setores, livre de ponta a ponta.
  for (let k = 0; k < 4; k += 1) o.passagem(MEIA_PONTE, [la(Math.cos(QUARTO * k) * (H1 + 0.2), Math.sin(QUARTO * k) * (H1 + 0.2)), la(Math.cos(QUARTO * k) * (R + 2), Math.sin(QUARTO * k) * (R + 2))])

  // As chaminés grandes nascem em bicos da ilha, uma em cada quina da torre; as que sobram ficam entre as casas.
  const naIlha = Array.from({ length: Math.min(4, chamines) }, (_, i) => (i * (semente % 2 === 0 ? 1 : 3) + semente) % 4)
  const quina = (H1 - c1 / 2) * Math.SQRT2
  const raioDaIlha = (a: number): number => r + naIlha.reduce((soma, k) => {
    const d = Math.atan2(Math.sin(a - QUARTO * (k + 0.5)), Math.cos(a - QUARTO * (k + 0.5)))
    return soma + Math.max(0, quina + 4.5 - r) * Math.exp(-((d / 0.25) ** 2))
  }, 0)
  const PASSOS = 26
  /** A beira de um setor, de uma ponte à outra, com os lados paralelos a elas. */
  const beira = (k: number, raio: (a: number) => number): Ponto[] => Array.from({ length: PASSOS + 1 }, (_, i) => {
    const t = i / PASSOS
    const nominal = raio(QUARTO * (k + t))
    const folga = Math.asin(MEIA_PONTE / nominal)
    const a = QUARTO * k + folga + (QUARTO - 2 * folga) * t
    const v = raio(a)
    return la(Math.cos(a) * v, Math.sin(a) * v)
  })
  const rachas = Array.from({ length: 3 }, () => o.entre(0, Math.PI * 2))
  const deCima = (a: number): number => R + 0.3 * Math.sin(a * 6 + rachas[0]) + 0.22 * Math.sin(a * 11 + rachas[1]) - 0.2
  const setor = (k: number): AbismoDaPlanta => ({ pontos: [...beira(k, deCima), ...beira(k, raioDaIlha).reverse()] })
  const comBrilho = (s: AbismoDaPlanta): AbismoDaPlanta => (brilho === undefined || brilho === 'nenhum' || estado !== 'funcionando' ? s : { ...s, brilho })
  if (destruida) {
    // As pontes do leste e do oeste caíram: os setores se juntam ali. As outras duas ficam, senão ninguém entra.
    const juntos = (a: number, b: number): AbismoDaPlanta => ({ pontos: [...beira(a, deCima), ...beira(b, deCima), ...beira(b, raioDaIlha).reverse(), ...beira(a, raioDaIlha).reverse()] })
    extras.abismos.push(comBrilho(juntos(3, 0)), comBrilho(juntos(1, 2)))
  } else for (let k = 0; k < 4; k += 1) extras.abismos.push(comBrilho(setor(k)))
  for (let k = 0; k < 4; k += 1) {
    const a = QUARTO * k
    const caiu = destruida && k % 2 === 0
    const comprida = R - r + 1.8
    o.posta({ tipo: 'ponteDeTrelica', em: la(Math.cos(a) * (r + comprida / 2 - 0.9), Math.sin(a) * (r + comprida / 2 - 0.9)), lados: [comprida, LARGURA_DA_PONTE], giro: 90 * k, livre: true, ...(caiu ? { versao: 'caida' } : {}) })
  }
  // O vapor do poço: em cada setor de um jeito, e nada no meio das pontes.
  const meioDoPoco = (R + r) / 2 + 0.6
  for (let k = 0; k < 4; k += 1) {
    const a = QUARTO * (k + o.entre(0.36, 0.62))
    o.peca('nuvemSolta', la(Math.cos(a) * meioDoPoco, Math.sin(a) * meioDoPoco), { versao: 'rente', giro: o.entre(0, 360), vezes: o.entre(0.85, 1.25), folga: 0 })
    for (const t of semente % 3 === k % 3 ? [0.24, 0.78] : [o.entre(0.22, 0.3)]) {
      const b = QUARTO * (k + t)
      o.peca('geiserDeVapor', la(Math.cos(b) * (meioDoPoco + o.entre(-1, 1.4)), Math.sin(b) * (meioDoPoco + o.entre(-1, 1.4))), { versao: 'vapor', vezes: o.entre(1.1, 1.9), folga: 0 })
    }
  }
  for (const k of naIlha) {
    const a = QUARTO * (k + 0.5)
    o.peca('chamineIndustrial', la(Math.cos(a) * (quina + 2.3), Math.sin(a) * (quina + 2.3)), { versao: cara.chamine, giro: 90 * k, vezes: o.entre(0.92, 1.08), folga: 0 })
  }

  // A torre vista de fora: a galeria, o salão e o miolo, cada um mais alto que o de fora.
  const galeria = o.salao({ ...paredeGrossa(material, { forma: 'octogonal', inclinacao: 15 }), pontos: octogono(H1, c1), redonda: true, teto: 'telhas', chao: cara.deFora, principal: true, ...(destruida ? { semTeto: true } : {}) })
  const salao = o.salao({ ...paredeDeDentro(material, { forma: 'octogonal', inclinacao: 35, claraboias: 4 }, cara.alto), pontos: octogono(H2, c2), redonda: true, teto: 'telhas', chao: cara.chao })
  oMiolo(o, 0, true)
  const portoes: readonly [Ponto, 'deitada' | 'emPe'][] = [[la(0, H1), 'deitada'], [la(-H1, 0), 'emPe'], [la(0, -H1), 'deitada'], [la(H1, 0), 'emPe']]
  for (const [em, parede] of portoes) o.porta(em, 2.4, 'gate', parede)
  o.porta(la(0, H2), 2, 'double', 'deitada')
  o.porta(la(-H2, 0), 2, 'double', 'emPe')
  o.porta(la(H2, 0), 2, 'double', 'emPe')
  o.porta(la(0, -H2), 2, 'double', 'deitada')
  o.passagem(0.7, [la(0, -H1 - 1), la(0, ys)])
  osCaminhos(o, H2)
  // Em volta do salão corre a galeria: nada que barre nela.
  o.passagem(0.45, [...octogono((H1 + H2) / 2, (c1 + c2) / 2), la(-(H1 + H2) / 2 + (c1 + c2) / 2, -(H1 + H2) / 2)])
  const dentro = faixas(H2, c2)
  const doSalao: Ponto = [H2, c2]
  const [maior, media] = [pedido.tamanho === 'grande', pedido.tamanho !== 'pequena']
  const linha = corredor + (H2 - corredor) * 0.42
  const doTurbo = porTamanhoDaMega(pedido, 0.7, 1, 1.2)
  o.peca('turbogerador', la(-(0.95 + 2.5 * doTurbo), linha), { versao: 'girando', vezes: doTurbo, folga: 0 })
  o.peca('prensaHidraulica', la(H2 * 0.3 + porTamanhoDaMega(pedido, 0.6, 0.9, 1.1), linha), { versao: 'batendo', vezes: porTamanhoDaMega(pedido, 0.8, 1, 1.15), folga: 0 })
  encosta(o, doSalao, 'S', 'quadroDeDisjuntores', undefined, { desloca: (H2 - c2) * 0.5 + 0.55, vezes: porTamanhoDaMega(pedido, 0.7, 0.9, 1) })
  encosta(o, doSalao, 'S', 'painelDeValvulas', 'comManometros', { desloca: -(H2 - c2) * 0.5 - 0.55, vezes: porTamanhoDaMega(pedido, 0.7, 0.9, 1) })
  encosta(o, doSalao, 'O', 'bancadaDeFerramentas', undefined, { desloca: (H2 - c2) * 0.6, vezes: porTamanhoDaMega(pedido, 0.7, 1, 1.2) })
  encosta(o, doSalao, 'L', 'canosDeParede', 'comRegistro', { desloca: -(H2 - c2) * 0.64, vezes: porTamanhoDaMega(pedido, 0.55, 0.7, 0.95) })
  if (media) {
    encosta(o, doSalao, 'NO', 'motorAVapor', 'girando', { vezes: porTamanhoDaMega(pedido, 0.6, 0.68, 1) })
    encosta(o, doSalao, 'NE', 'tanqueDeVapor', 'emPe', { desloca: 0.5 })
    encosta(o, doSalao, 'SE', 'condensador', undefined, { vezes: maior ? 1.25 : 1 })
  }
  if (maior) {
    o.peca('dinamoGigante', la(-3.2, 7.2), { versao: 'girando', vezes: 0.75, folga: 0 })
    encosta(o, doSalao, 'SO', 'pistoesEmFila', 'batendo', { vezes: 1.2 })
  }
  o.solto(dentro.sul, 'barril', la(H2 * 0.3, H2 * 0.8), { giro: 20 }, 3)
  for (const lado of [-1, 1]) o.solto(dentro.deitada, 'lampiao', la(lado * H2 * 0.62, corredor - 1.2), { versao: 'dePe', folga: 0.05 }, 2)
  // Na galeria, os canos correm pelas quinas e deixam o meio livre.
  for (const k of ['NE', 'SE', 'SO', 'NO'] as const) encosta(o, [H1, c1], k, 'canosDeParede', k === 'SE' ? 'comCurva' : k === 'NO' ? 'comRegistro' : 'retos', { vezes: porTamanhoDaMega(pedido, 0.8, 1, 1.2) }) // as const: quatro das oito
  if (quebrada) {
    o.entulhar(dentro.sul, destruida ? 6 : 3)
    o.entulhar(dentro.deitada, destruida ? 4 : 2)
  }

  // O casario: um anel de casas colado na beira, de porta para o poço, e as outras atrás da viela.
  visitas.push(...espalharCasas(o, {
    quantas: porTamanhoDaMega(pedido, 17, 27, 42), material, ruas, semente, semTeto: () => destruida && o.sorte() < 0.5,
    lote: (t, [, h]) => {
      const a = o.entre(0, Math.PI * 2)
      const raio = t % 4 !== 3 ? R + 3.3 + h / 2 + o.entre(0, 0.35) : doAnel + 1.3 + h / 2 + o.entre(0, N * 0.1)
      return { em: la(Math.cos(a) * raio, Math.sin(a) * raio), giro: Math.round((a * 180) / Math.PI + 90) }
    },
    serve: ([x, y]) => o.dentro(x, y, 1) && Math.hypot(x - cx, y - cy) > R + 2.9,
  }))
  const praca = comodo(1, 1, N - 1, N - 1)
  /** Um ponto da cidade: o ângulo em voltas e a distância da beira. */
  const naCidade = (volta: number, longe: number): Ponto => la(Math.cos(volta * Math.PI * 2) * (R + longe), Math.sin(volta * Math.PI * 2) * (R + longe))
  o.peca('letreiroDeco', [cx - 5.6, sul[1] + 1.35], { placa: true, folga: 0 })
  for (let i = 4; i < chamines; i += 1) o.marcante([praca], 'chamineIndustrial', naCidade(o.sorte(), o.entre(5, N * 0.2)), { versao: cara.chamine, giro: o.deQuarto(), vezes: 0.9, folga: 0.5 })
  // Os canhões guardam a chegada das pontes, de costas para o poço.
  for (let i = 0; i < canhoes; i += 1) {
    const a = QUARTO * (((i * 2 + 1 + Math.floor(i / 2)) % 4)) + (i % 2 === 0 ? -1 : 1) * (4.6 / (R + 2))
    const em = la(Math.cos(a) * (R + 1.75), Math.sin(a) * (R + 1.75))
    o.posta({ tipo: 'canhaoDeMuralha', em, lados: [3, 1.5], giro: Math.round((a * 180) / Math.PI), canhao: true, versao: quebrada ? 'recuado' : 'pronto' })
  }
  // O que se espalha pela beira nunca cai no poço.
  o.passagem(1.6, Array.from({ length: 49 }, (_, i) => la(Math.cos((i / 24) * Math.PI) * (R - 1.4), Math.sin((i / 24) * Math.PI) * (R - 1.4))))
  const daRua: readonly (readonly [TipoMobilia, number, number, string?])[] = [
    ['guindasteDeCorrente', 0.31, 1.4, 'carregado'], ['pilhaTortaDeCaixotes', 0.08, 1.5, 'trio'], ['carretelDeCabo', 0.4, 1.3], ['sacosEmPilha', 0.63, 1.5, 'monte'], ['tanqueDeVapor', 0.86, 1.6, 'deitado'], ['carrinhoDeMina', 0.18, 1.6, 'comCarvao'],
    ['barrisDeitados', 0.93, 4, undefined], ['varalDeRoupa', 0.12, 9], ['poco', 0.57, 10, 'comManivela'], ['carroca', 0.71, 7.4, 'comBarris'], ['barraca', 0.21, 7.6, 'peixe'], ['barraca', 0.29, 7.2, 'tecidos'], ['sucataChapas', 0.45, 10], ['vagoneteTombado', 0.8, 9.4, 'comMinerio'],
    ['pilhaDeMinerio', 0.34, 9, 'carvao'], ['bancoDePraca', 0.02, 2], ['tamborQuimico', 0.68, 4],
  ]
  for (const [tipo, volta, longe, versao] of daRua) o.solto(praca, tipo, naCidade(volta + o.entre(-0.03, 0.03), longe), { giro: o.entre(-180, 180), ...(versao === undefined ? {} : { versao }), folga: 0.35 }, 3.5)
  const lampioes = porTamanhoDaMega(pedido, 7, 9, 12)
  for (let i = 0; i < lampioes; i += 1) o.solto(praca, 'lampiao', naCidade((i + o.entre(0.15, 0.85)) / lampioes, i % 2 === 0 ? doAnel - R + 1.7 : 1.9), { versao: 'posteAGas', vezes: 1.3, folga: 0.15 }, 2.4)
  if (quebrada) for (let i = 0; i < 10; i += 1) o.solto(praca, o.escolhe(['monteDeEntulho', 'escombrosDePedra', 'vigaCaida', 'sucataChapas']), naCidade(o.sorte(), o.entre(1.5, 11)), { giro: o.entre(0, 360) }, 2)
  o.beiraDeArvores(porTamanhoDaMega(pedido, 4, 5, 7), 2.8)
  // A sombra do colosso cai para baixo e para a direita, por cima das pontes, do poço e das casas.
  if (pedido.hora !== 'noite') o.posta({ tipo: 'sombraDeColosso', em: la(0, 0), lados: [R * 2.1, R * 2.1], giro: 0, versao: 'torre', sombra: { longe: [R * 0.72, R * 0.72] }, livre: true })

  // ---------- os outros andares ----------
  const doAndar: AndarDaPlanta[] = []
  const noMiolo: readonly Ponto[] = [naFrente, la(-1.6, ys - 1)]

  // A fundição: um salão só, com o miolo solto no meio dele.
  const f = obraDaMega(semente + 11, N, N, extras, -1)
  const naFundicao = f.salao({ ...paredeGrossa(material, LAJE_LISA), pontos: octogono(H1, c1), redonda: true, teto: 'telhas', chao: 'chapa-xadrez-com-oleo' })
  oMiolo(f, -1, false)
  const forja = faixas(H1, c1)
  f.passagem(0.75, [la(0, ys + 1.25), la(0, H1 - 1.6)])
  const daForja: Ponto = [H1, c1]
  const doForno = porTamanhoDaMega(pedido, 0.8, 1, 1.15)
  const meiaForja = ys + (H1 - ys) * 0.5
  encosta(f, daForja, 'O', 'fornoDeFundicao', 'aceso', { vezes: doForno })
  encosta(f, daForja, 'SO', 'fornoDeFundicao', 'aceso', { vezes: doForno })
  encosta(f, daForja, 'L', 'caldeiraColossal', 'acesa', { vezes: porTamanhoDaMega(pedido, 0.7, 0.95, 1.15) })
  if (media) encosta(f, daForja, 'SE', 'fornoDeFundicao', 'aceso', { vezes: doForno })
  else encosta(f, daForja, 'SE', 'pilhaDeMinerio', 'carvao', { vezes: 1.7 })
  if (maior) encosta(f, daForja, 'S', 'fornoDeFundicao', 'aceso', { vezes: 1, desloca: 3.1 })
  encosta(f, daForja, 'NE', 'tubulao', 'cotovelo', { vezes: porTamanhoDaMega(pedido, 0.6, 0.8, 1) })
  encosta(f, daForja, 'NO', 'pilhaDeMinerio', 'carvao', { vezes: porTamanhoDaMega(pedido, 1.3, 1.7, 2), desloca: -0.7 })
  encosta(f, daForja, 'NO', 'pilhaDeMinerio', 'ferro', { vezes: porTamanhoDaMega(pedido, 1.1, 1.4, 1.7), desloca: porTamanhoDaMega(pedido, 0.8, 1.1, 1.5) })
  // A ponte rolante carrega o cadinho por cima do salão: é ela que se lê primeiro.
  f.peca('ponteRolante', la(porTamanhoDaMega(pedido, 0.4, 0.2, 0), meiaForja), { versao: 'comCarga', vezes: porTamanhoDaMega(pedido, 0.62, 0.9, 1.15), folga: 0 })
  f.solto(forja.sul, 'cadinhoDeFundicao', la(-H1 * 0.2, meiaForja + H1 * 0.17), { versao: 'cheio', giro: f.deQuarto() }, 3)
  f.solto(forja.sul, 'cadinhoDeFundicao', la(H1 * 0.26, meiaForja + H1 * 0.2), { versao: 'vazio', giro: f.deQuarto() }, 3)
  f.solto(forja.deitada, 'esteiraDeCarga', la(H1 * 0.36, ys + 1), { versao: 'carvao', giro: 0, folga: 0.1, vezes: porTamanhoDaMega(pedido, 0.75, 1, 1.2) }, 2.5)
  f.solto(forja.deitada, 'carrinhoDeMina', la(-H1 * 0.42, ys + 1.2), { versao: 'comCarvao', giro: f.entre(-30, 30) }, 3)
  f.solto(forja.emPe, 'fole', la(-H1 * 0.16, H1 * 0.86), { versao: 'deFabrica', giro: 90 }, 3)
  f.solto(forja.emPe, 'barrisDeitados', la(H1 * 0.2, H1 * 0.88), { giro: f.entre(-10, 10), folga: 0.1 }, 3)
  if (quebrada) f.entulhar(forja.sul, destruida ? 6 : 3)
  doAndar.push(f.andar(-1, [{ onde: { sala: naFundicao }, parte: 0.2, fazer: 'trabalha', nome: 'Fundidores' }], [...noMiolo, la(0.6, H1 - 1.5), la(0, ys + 1.3)]))

  /** Um andar com o salão no meio e a varanda em volta. */
  const comVaranda = (desnivel: number, chao: string): { readonly a: ObraDaMega; readonly sala: number } => {
    const a = obraDaMega(semente + 23 * desnivel, N, N, extras, desnivel)
    a.canteiro(octogono(H1, c1), cara.deFora, 0)
    const sala = a.salao({ ...paredeGrossa(material, LAJE_LISA), pontos: octogono(H2, c2), redonda: true, teto: 'telhas', chao, ...(destruida ? { semTeto: true } : {}) })
    oMiolo(a, desnivel, false)
    const volta = octogono(H1 - 0.15, c1)
    volta.forEach((de, i) => a.muro({ de, ate: volta[(i + 1) % 8], ...peitoril(material) }))
    a.porta(la(0, H2), 2, 'double', 'deitada')
    a.porta(la(-H2, 0), 1.2, 'normal', 'emPe')
    a.porta(la(H2, 0), 1.2, 'normal', 'emPe')
    osCaminhos(a, H2)
    a.passagem(0.45, [...octogono((H1 + H2) / 2, (c1 + c2) / 2)])
    for (const k of ['SO', 'SE'] as const) encosta(a, [H1, c1], k, 'holofoteDeVigia', 'noTripe', { vezes: 0.8 }) // as const: duas das oito
    if (quebrada) a.entulhar(faixas(H2, c2).sul, destruida ? 5 : 2)
    return { a, sala }
  }
  const daVaranda: readonly Ponto[] = [la(0, (H1 + H2) / 2), la(-(H1 + H2) / 2, 0), la((H1 + H2) / 2, 0)]
  const quemMora: GenteDaPlanta[] = []

  if (andares === 5) {
    const { a, sala } = comVaranda(1, 'assoalho-claro')
    const q = faixas(H2, c2)
    const doQuarto: Ponto = [H2, c2]
    const beliches = porTamanhoDaMega(pedido, [0], [-0.7, 0.7], [-1.5, 0, 1.5])
    for (const k of ['SO', 'SE'] as const) for (const desloca of beliches) encosta(a, doQuarto, k, 'beliche', 'daTropa', { desloca }) // as const: duas das oito
    for (const [k, vira] of [['O', 1], ['L', -1]] as const) for (const passo of [0, 1.15]) encosta(a, doQuarto, k, 'beliche', 'simples', { desloca: vira * (1.25 + passo) }) // as const: o lado e o sentido
    encosta(a, doQuarto, 'NO', 'armarioDeFerro', undefined, { desloca: 0.3 })
    encosta(a, doQuarto, 'NE', 'armarioDeFerro', undefined, { desloca: -0.3 })
    a.solto(q.sul, 'mesaVelha', la(-H2 * 0.2, ys + (H2 - ys) * 0.55), { giro: a.entre(-6, 6), folga: 0.3 }, 2.5)
    a.solto(q.sul, 'bancoCorrido', la(-H2 * 0.2, ys + (H2 - ys) * 0.55 + 1), { giro: a.entre(-4, 4), folga: 0.05 }, 1.2)
    a.solto(q.sul, 'salamandra', la(H2 * 0.34, ys + (H2 - ys) * 0.42), { folga: 0.4 }, 2.5)
    quemMora.push({ onde: { sala }, parte: 0.12, fazer: 'passeia', nome: 'Alojamento' })
    doAndar.push(a.andar(1, quemMora, [...noMiolo, la(0, corredor), ...daVaranda]))
  }

  const comando = (a: ObraDaMega): void => {
    const doComando: Ponto = [H2, c2]
    const menor = porTamanhoDaMega(pedido, 0.7, 1, 1.15)
    // A mesa dos mapas no meio, e os aparelhos em roda, de costas para as janelas.
    a.peca('mesaDeMapas', la(0, ys + (H2 - ys) * 0.5), { versao: 'deMetal', giro: a.entre(-3, 3), vezes: porTamanhoDaMega(pedido, 0.7, 0.95, 1.1), folga: 0 })
    encosta(a, doComando, 'SE', 'mesaDeComando', 'deUsina', { vezes: menor })
    encosta(a, doComando, 'SO', 'bancadaDeRadio', 'ligada', { vezes: menor })
    encosta(a, doComando, 'L', 'consoleDeControle', 'ligado', { vezes: Math.min(1, menor), desloca: -(H2 - c2) * 0.62 })
    encosta(a, doComando, 'O', 'consoleDeControle', 'deMetal', { vezes: Math.min(1, menor), desloca: (H2 - c2) * 0.62 })
    if (pedido.tamanho !== 'pequena') {
      encosta(a, doComando, 'NE', 'radarDeParede', undefined, { vezes: 0.9 })
      encosta(a, doComando, 'NO', 'gaveteiroDeArquivo', 'fileira')
    }
    encosta(a, doComando, 'S', 'quadroDeDisjuntores', undefined, { desloca: (H2 - c2) * 0.5 + 0.6, vezes: Math.min(0.9, menor) })
    a.solto(faixas(H2, c2).sul, 'telegrafoDeOrdens', la(H2 * 0.36, ys + (H2 - ys) * 0.3), { versao: 'adiante' }, 2)
  }
  if (andares >= 4) {
    const { a, sala } = comVaranda(topo - 1, cara.deGala)
    comando(a)
    doAndar.push(a.andar(topo - 1, [{ onde: { sala }, parte: 0.12, fazer: 'trabalha', nome: 'Comando' }], [...noMiolo, la(0, corredor), ...daVaranda]))
  }

  // O alto: o miolo com telhado e o pouso ao lado dele. Com três andares, a cabine do comando divide a laje com o pouso.
  const t = obraDaMega(semente + 97, N, N, extras, topo)
  const [Ht, ct] = andares >= 4 ? [H2, c2] : [H1, c1]
  t.canteiro(octogono(Ht, ct), cara.deFora, 0)
  oMiolo(t, topo, true)
  const volta = octogono(Ht - 0.1, ct)
  // O lado do norte do último andar é a própria parede do miolo, quando ela encosta na beira.
  volta.forEach((de, i) => {
    if (i > 0 || andares < 4) t.muro({ de, ate: volta[(i + 1) % 8], ...peitoril(material) })
  })
  let comeca = ys
  let naCabine: number | null = null
  if (andares === 3) {
    const meia = Math.min(H2 - 0.2, 5.4)
    const cabine = comodo(cx - meia, cy + ys, cx + meia, cy + ys + 3.4)
    comeca = ys + 3.4
    naCabine = t.quarto(cabine, { ...paredeDeDentro(material, { forma: 'terraco', semNoTerraco: ['varal', 'horta'] }), chao: cara.deGala, semParede: [0] })
    // Os dois lados da parede de cima que o miolo não cobre.
    for (const lado of [-1, 1]) t.muro({ de: la(lado * (MIOLO.largura / 2), ys), ate: la(lado * meia, ys), material: cara.parede, espessura: 16, pintado: true })
    t.porta(la(0, comeca), 2, 'double', 'deitada')
    t.passagem(0.7, [la(0, ys), la(0, comeca + 1.4)])
    t.naParede(cabine, 'oeste', 'consoleDeControle', 0.5, { versao: 'ligado' })
    t.naParede(cabine, 'leste', 'bancadaDeRadio', 0.5, { versao: 'ligada', vezes: 0.8 })
    t.naParede(cabine, 'sul', 'mesaDeComando', 0.18, { versao: 'ligada', vezes: 0.9 })
    t.naParede(cabine, 'sul', 'radarDeParede', 0.85)
  }
  const cabeNoPouso = Math.min(Ht - comeca - 0.5, (Ht - ct * 0.35) * 1.7)
  const pouso = la(0, comeca + (Ht - comeca) / 2 + 0.1)
  t.peca('circuloDePouso', pouso, { versao: 'lisa', vezes: cabeNoPouso / 6, folga: 0 })
  if (!destruida) t.peca('dirigivelPequeno', [pouso[0], pouso[1] - 0.2], { versao: 'novo', giro: 0, vezes: Math.min(1.5, (Ht * 1.5) / 7), folga: 0 })
  const lateral = comodo(cx - Ht, cy - Ht + ct, cx + Ht, cy + Ht - ct * 0.7)
  const largo = Ht - MIOLO.largura / 2
  t.marcante([lateral], 'torreDeAtracar', la(-(Ht + MIOLO.largura / 2) / 2, -Ht * 0.1), { versao: 'deFerro', vezes: Math.min(1, (largo - 0.9) / 3), folga: 0.15 })
  t.marcante([lateral], 'antenaMastro', la((Ht + MIOLO.largura / 2) / 2, -Ht * 0.1), { versao: 'comPratos', vezes: Math.min(0.9, (largo - 0.9) / 5), folga: 0.1 })
  t.passagem(0.6, [la(0, ys), pouso])
  if (quebrada) t.entulhar(lateral, 3)
  doAndar.push(t.andar(topo, naCabine === null ? [] : [{ onde: { sala: naCabine }, parte: 0.08, fazer: 'trabalha', nome: 'Comando' }], [...noMiolo, pouso]))

  const pronta = o.pronta(
    [
      { onde: { casas: o.casasDosCaminhos().filter(([c, l]) => Math.hypot(c + 0.5 - cx, l + 0.5 - cy) > R + 1.4) }, parte: 0.4, fazer: 'passeia', nome: 'Rua do poço' },
      { onde: { sala: salao }, parte: 0.14, fazer: 'trabalha', nome: 'Máquinas' },
      { onde: { sala: galeria }, parte: 0.06, fazer: 'passeia', nome: 'Galeria' },
    ],
    entrada,
    [la(0, R + 1.4), la(0, (H1 + H2) / 2), la(0, corredor), ...noMiolo, la(0, -(H1 + H2) / 2), la(0, -R - 1.4), ...(destruida ? [] : [la(-R - 1.4, 0), la(R + 1.4, 0)]), ...visitas],
  )
  return {
    ...pronta, andares: doAndar, ...extras,
    escadas: Array.from({ length: andares - 1 }, (_, i) => ({ ...subida(i - 1), largura: 1, noAndar: i - 1, leva: i })),
    elevadores: [{ em: elevador, largura: LADO_DO_ELEVADOR, altura: LADO_DO_ELEVADOR, paradas: Array.from({ length: andares }, (_, i) => i - 1) }],
  }
}
