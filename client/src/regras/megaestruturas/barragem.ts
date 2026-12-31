/**
 * A MURALHA-BARRAGEM: em cima, a água alta; no meio, a parede colossal, com a estrada, os pilares dos canhões e uma torre com escada em cada ponta;
 * embaixo, as bacias, a casa de força e a estrada do vale. O lado baixo é o chão comum, e o alto da parede é que sobe (`regras/muralha/geometria.ts`).
 * Por dentro da parede corre a galeria, com o salão das turbinas e a sala de comando, de onde cada alavanca abre a sua comporta. Pura.
 *
 * Cada comporta tem um rio só dela: fechada, a calha seca, e dá para andar no trecho seco.
 */
import { LARGURA_DO_RIO } from '../../lib/agua/dados'
import type { TipoMobilia } from '../../types/map'
import type { MaterialDaMega } from '../../types/mapa/megaestruturas'
import type { Ponto } from '../cidade/contas'
import { comodo, type Comodo } from '../dieselpunk/obra'
import type { AndarDaPlanta } from '../lugares/planta'
import { MEIO_ALTO_DA_BARRAGEM, ROMBO_DA_BARRAGEM } from '../muralha/geometria'
import { daMateria, LAJE_LISA, paredeDeDentro, paredeGrossa } from './cara'
import { espalharCasas, type Rua } from './casario'
import { emPedacos } from './estado'
import { obraDaMega, porTamanhoDaMega, semExtras, type FazerAPlanta } from './obra'

const FUNDO = 58
/** O eixo da parede, a meia largura dela e o comprido da face em degraus. */
const [EIXO, MEIA_PAREDE, FACE] = [21, 3, 6]
const LADO_DA_TORRE = 9
const ALTURA = 5
const RIO = 3
/** A calha do vertedouro, com os muros dela. */
const VERTEDOURO = 5.6
/** Meio lado da galeria e o fundo do salão das turbinas. */
const [MEIA_GALERIA, FUNDO_DO_SALAO] = [2.4, 11]
/** A casa de força: meio comprido e o fundo. */
const [MEIA_CASA, FUNDO_DA_CASA] = [7, 8.4]

/** O corpo de cada peça da parede, no material dela. */
const CORPO: Readonly<Record<MaterialDaMega, string>> = { pedra: '#b4ad9d', ferro: '#838b90', latao: '#a99468' }
type Trecho = readonly [number, number]

export const plantaDaBarragem: FazerAPlanta = (pedido) => {
  const { semente, material, estado, andares, canhoes, comportas = 3 } = pedido
  const quebrada = emPedacos(estado)
  const destruida = estado === 'destruida'
  const W = porTamanhoDaMega(pedido, 64, 82, 100)
  const pilares = porTamanhoDaMega(pedido, 1, 2, 3)
  const cx = W / 2
  const cara = daMateria(material)
  const corpo = CORPO[material]
  const extras = semExtras()
  const o = obraDaMega(semente, W, FUNDO, extras)
  o.terreno(cara.terreno, 0.8)

  // ---------- os lugares da parede ----------
  const xDaTorre: readonly number[] = [1 + LADO_DA_TORRE / 2, W - 1 - LADO_DA_TORRE / 2]
  const vao = W - 2 - LADO_DA_TORRE * (pilares + 2)
  const trechos = pilares + 1
  const comprido = vao / trechos
  const inicio = (i: number): number => 1 + LADO_DA_TORRE + i * (comprido + LADO_DA_TORRE)
  const retas = Array.from({ length: trechos }, (_, i): Trecho => [inicio(i), inicio(i) + comprido])
  const xDoPilar = Array.from({ length: pilares }, (_, i) => inicio(i) + comprido + LADO_DA_TORRE / 2)
  // A casa de força fica no meio: ali não desce comporta. As outras se revezam entre os dois lados.
  const livres = retas.map((_, i) => i).filter((i) => Math.abs((retas[i][0] + retas[i][1]) / 2 - cx) > MEIA_CASA + 2)
  const rota = [...livres].sort((a, b) => (semente % 2 === 0 ? 1 : -1) * (a - b))
  const porReta = new Map<number, number>()
  for (let i = 0; i < comportas; i += 1) porReta.set(rota[i % rota.length], (porReta.get(rota[i % rota.length]) ?? 0) + 1)
  const rompida = destruida ? rota[semente % rota.length] : null
  const xDaComporta = livres.filter((i) => i !== rompida).flatMap((i) => {
    const [de, ate] = retas[i]
    const quantas = porReta.get(i) ?? 0
    return Array.from({ length: quantas }, (_, k) => de + ((ate - de) * (k + 0.5)) / quantas)
  })

  // ---------- a água: o reservatório, os rios das comportas e as bacias ----------
  const ondas = [o.entre(0, 6), o.entre(0, 6), o.entre(0, 6)]
  const torta = (t: number, k: number): number => 0.7 * Math.sin(t * 0.31 + ondas[k]) + 0.45 * Math.sin(t * 0.77 + ondas[(k + 1) % 3])
  const margem = [
    ...Array.from({ length: 9 }, (_, i): Ponto => [3.4 + torta(i * 2, 0), EIXO - 2.3 - i * 2]),
    ...Array.from({ length: 15 }, (_, i): Ponto => [4.5 + ((W - 9) * i) / 14, 2.7 + torta(i * 4, 1)]),
    ...Array.from({ length: 9 }, (_, i): Ponto => [W - 3.4 + torta(i * 2, 2), EIXO - 18.3 + i * 2]),
  ]
  o.agua(margem)
  const pe = EIXO + MEIA_PAREDE + FACE
  /** Uma bacia de dissipação: a beira de cima some embaixo da face da parede. */
  const bacia = ([de, ate]: Trecho, fundo: number, k: number): readonly Ponto[] => {
    const [meio, meia] = [(de + ate) / 2, (ate - de) / 2]
    return Array.from({ length: 30 }, (_, i): Ponto => {
      const a = (i / 30) * Math.PI * 2
      const onda = 1 + 0.045 * Math.sin(a * 3 + ondas[k]) + 0.03 * Math.sin(a * 5 + ondas[2 - k])
      const [c, s] = [Math.cos(a), Math.sin(a)]
      return [meio + Math.sign(c) * Math.abs(c) ** 0.6 * meia * onda, pe - 0.7 + fundo / 2 + Math.sign(s) * Math.abs(s) ** 0.62 * (fundo / 2) * (s < 0 ? 1 : onda)]
    })
  }
  const lados: readonly Trecho[] = [[inicio(0) + 0.8, cx - MEIA_CASA - 2.6], [cx + MEIA_CASA + 2.6, W - 2 - LADO_DA_TORRE + 0.2]]
  const xDoRombo = rompida === null ? null : (retas[rompida][0] + retas[rompida][1]) / 2
  lados.forEach((lado, k) => o.agua(bacia(lado, xDoRombo !== null && xDoRombo > lado[0] && xDoRombo < lado[1] ? 13.4 : 10.6, k)))
  const abertas = estado === 'funcionando' ? Math.max(1, Math.floor(xDaComporta.length / 2)) : quebrada ? 1 : 0
  xDaComporta.forEach((x, i) => {
    const torto = o.entre(-0.5, 0.5)
    extras.rios.push({ pontos: [[x, EIXO + MEIO_ALTO_DA_BARRAGEM + 0.1], [x, pe - 1], [x + torto, pe + 2.4]], largura: RIO })
    o.posta({ tipo: 'comporta', em: [x, EIXO + MEIO_ALTO_DA_BARRAGEM + 0.35], lados: [RIO + 0.6, 1], giro: 0, comporta: true, chave: `comporta${i}`, livre: true, versao: i < abertas ? 'aberta' : 'fechada' })
  })
  if (xDoRombo !== null) extras.rios.push({ pontos: [[xDoRombo, EIXO - 3.4], [xDoRombo + 0.4, EIXO], [xDoRombo - 0.3, pe - 2], [xDoRombo + 0.5, pe + 3]], largura: Math.min(LARGURA_DO_RIO.max, (ROMBO_DA_BARRAGEM[1] - ROMBO_DA_BARRAGEM[0]) * 0.94) })

  // ---------- a parede ----------
  /** A face em degraus vai de uma torre à outra, partida em cada calha e no rombo. */
  const face = (de: number, ate: number): void => {
    if (ate - de < 0.8) return
    const doMeio = de < cx && ate > cx
    // Os tubos descem só até a casa de força.
    const cortes = doMeio ? [de, Math.max(de, cx - MEIA_CASA), Math.min(ate, cx + MEIA_CASA), ate] : [de, ate]
    cortes.slice(1).forEach((fim, i) => {
      const comeco = cortes[i]
      if (fim - comeco < 0.8) return
      o.posta({ tipo: 'paramentoDaBarragem', embaixo: true, em: [(comeco + fim) / 2, EIXO + MEIA_PAREDE + FACE / 2], lados: [fim - comeco, FACE], giro: 0, corpo, versao: doMeio && i === 1 ? 'comTubos' : quebrada ? 'gasto' : 'cego' })
    })
  }
  const furos = [...xDaComporta.map((x): Trecho => [x - VERTEDOURO / 2, x + VERTEDOURO / 2]), ...(xDoRombo === null ? [] : [[xDoRombo + ROMBO_DA_BARRAGEM[0], xDoRombo + ROMBO_DA_BARRAGEM[1]] as const])].sort((a, b) => a[0] - b[0]) // as const: um trecho são dois números
  let de = inicio(0) - 1.4
  for (const [a, b] of furos) {
    face(de, a)
    de = b
  }
  face(de, W - inicio(0) + 1.4)
  for (const x of xDaComporta) o.posta({ tipo: 'paramentoDaBarragem', embaixo: true, em: [x, EIXO + MEIA_PAREDE + FACE / 2], lados: [VERTEDOURO, FACE], giro: 0, corpo, versao: 'vertedouro' })
  retas.forEach(([a, b], i) => o.posta({ tipo: 'barragemReta', embaixo: true, em: [(a + b) / 2, EIXO], lados: [b - a + 1.6, MEIA_PAREDE * 2], giro: 0, altura: ALTURA, corpo, livre: true, versao: i === rompida ? 'rompida' : quebrada ? 'gasta' : 'inteira' }))
  for (const x of xDaTorre) o.posta({ tipo: 'barragemTorre', embaixo: true, em: [x, EIXO], lados: [LADO_DA_TORRE, LADO_DA_TORRE], giro: 0, altura: ALTURA, corpo, livre: true, versao: quebrada ? 'gasta' : 'comEscada' })
  for (const x of xDoPilar) o.posta({ tipo: 'barragemTorre', embaixo: true, em: [x, EIXO], lados: [LADO_DA_TORRE, LADO_DA_TORRE], giro: 0, altura: ALTURA, corpo, livre: true, versao: 'semEscada' })
  // Um canhão por pilar, virado para o vale: atrás dele ficam duas casas e meia para a estrada passar.
  const comCanhao = xDoPilar.slice(0, canhoes)
  comCanhao.forEach((x, i) => o.posta({ tipo: 'canhaoDeBarragem', em: [x, EIXO + 2.5], lados: [6, 3], giro: 90, canhao: true, corpo, versao: quebrada ? 'quebrado' : estado === 'parada' && i > 0 ? 'coberto' : 'pronto' }))
  for (let i = comCanhao.length; i < canhoes; i += 1) extras.faltou.push('canhão')

  // ---------- o que se vê em cima dela ----------
  const [bordaDaAgua, meioDaEstrada] = [EIXO - MEIO_ALTO_DA_BARRAGEM + 1.05, EIXO + 0.9]
  retas.forEach(([a, b], i) => {
    if (i === rompida) return
    o.peca('holofoteDeVigia', [a + (b - a) * (i % 2 === 0 ? 0.24 : 0.74), bordaDaAgua], { versao: 'deBusca', giro: 90, vezes: 0.85, folga: 0 })
    o.peca('lampiao', [a + (b - a) * (i % 2 === 0 ? 0.7 : 0.3), bordaDaAgua - 0.6], { versao: 'posteDeRua', vezes: 1.2, folga: 0 })
  })
  // O caminhão na estrada diz o tamanho da parede.
  const comCarga = retas.findIndex((_, i) => i !== rompida)
  o.peca('caminhaoAntigo', [retas[comCarga][0] + comprido * 0.52, meioDaEstrada], { versao: quebrada ? 'queimado' : 'deCarga', giro: semente % 2 === 0 ? 0 : 180, vezes: 0.78, folga: 0 })

  // ---------- o vale: a casa de força, a estrada e as casas ----------
  const casa = comodo(cx - MEIA_CASA, pe + 0.3, cx + MEIA_CASA, pe + 0.3 + FUNDO_DA_CASA)
  const estrada = casa.y1 + 7.5
  const [oeste, leste] = [xDaTorre[0], xDaTorre[1]]
  const sul = EIXO + LADO_DA_TORRE / 2
  const doVale: readonly Ponto[] = [[1.4, estrada + 0.8], [W * 0.22, estrada - 0.6], [cx, estrada], [W * 0.78, estrada + 0.7], [W - 1.4, estrada - 0.5]]
  const entrada: Ponto = [cx + o.entre(-2, 2), FUNDO - 0.9]
  const ruas: readonly Rua[] = [
    { pontos: doVale, meia: 1.7 }, { pontos: [[cx, casa.y1], [cx, estrada], entrada], meia: 1.6 },
    { pontos: [[oeste, sul], [oeste + 0.3, estrada - 7], [oeste + 2.4, estrada]], meia: 1.1 }, { pontos: [[leste, sul], [leste - 0.3, estrada - 7], [leste - 2.4, estrada]], meia: 1.1 },
  ]
  for (const { pontos, meia } of ruas) o.alameda(meia, cara.rua, pontos)
  o.canteiro([[casa.x0 - 1.6, casa.y0], [casa.x1 + 1.6, casa.y0], [casa.x1 + 1.6, casa.y1 + 1.8], [casa.x0 - 1.6, casa.y1 + 1.8]], cara.deFora, 0.3)
  const naCasa = o.quarto(casa, { ...paredeGrossa(material, { forma: 'octogonal', inclinacao: 25, claraboias: 3 }, cara.alto), chao: cara.chao, principal: true, ...(destruida ? { semTeto: true } : {}) })
  o.porta([cx, casa.y1], 2.4, 'gate', 'deitada')
  // A escada desce do meio da casa de força ao salão das turbinas, que fica embaixo dela.
  const desce: { readonly de: Ponto; readonly ate: Ponto } = { de: [cx - 1.3, casa.y0 + 1.2], ate: [cx - 1.3, casa.y0 + 4] }
  o.passagem(0.7, [[cx - 1.3, casa.y0 + 1.1], [cx - 1.3, casa.y0 + 4.6], [cx, casa.y1 - 1.6], [cx, casa.y1 + 2]])
  const grandeza = porTamanhoDaMega(pedido, 0.9, 1, 1)
  for (const lado of [-1, 1]) o.peca('turbogerador', [cx + lado * (MEIA_CASA - 0.4 - grandeza), casa.y0 + FUNDO_DA_CASA * 0.52], { versao: 'girando', giro: 90, vezes: grandeza, folga: 0 })
  o.naParede(casa, 'norte', 'quadroDeDisjuntores', 0.72, { versao: 'ligado' })
  o.naParede(casa, 'norte', 'painelDeValvulas', 0.2, { versao: 'comManometros' })
  o.naParede(casa, 'sul', 'bancadaDeFerramentas', 0.84, {})
  o.naParede(casa, 'sul', 'armarioDeFerro', 0.14, {})
  if (quebrada) o.entulhar(casa, destruida ? 5 : 3)

  const vale: Comodo = comodo(1.5, pe + 0.5, W - 1.5, FUNDO - 1.2)
  const aBacia = (x: number, y: number, folga: number): boolean => lados.some(([a, b]) => x > a - folga && x < b + folga && y < pe + 12.8 + folga)
  // As casas ficam do outro lado da estrada, e as moitas e a carga, na beira da água.
  const visitas = espalharCasas(o, {
    quantas: porTamanhoDaMega(pedido, 4, 6, 8), material, ruas, semente, semTeto: () => destruida && o.sorte() < 0.5,
    lote: (_t, [, h]) => {
      const x = o.entre(5, W - 5)
      const rua = doVale[Math.min(3, Math.floor((x / W) * 4))][1]
      return { em: [x, rua + 2.4 + h / 2 + o.entre(0, 1.6)], giro: Math.round(o.entre(-7, 7)) + 180 }
    },
    serve: ([x, y]) => o.dentro(x, y, 1) && !aBacia(x, y, 0.8),
  })
  o.peca('letreiroDeco', [cx + 5.2, casa.y1 + 2.6], { placa: true, folga: 0 })
  const daBeira: readonly (readonly [TipoMobilia, number, number, string?])[] = [
    ['guindasteDeCorrente', 0.4, casa.y1 + 1.2, 'livre'], ['tubulao', 0.6, casa.y1 + 3.6, 'valvulao'], ['pilhaTortaDeCaixotes', 0.62, casa.y0 + 6, 'trio'], ['carretelDeCabo', 0.385, casa.y0 + 4], ['sacosDeAreia', 0.5, estrada + 3.4],
    ['pilhaTortaDeCaixotes', 0.18, estrada - 3], ['carroca', 0.3, estrada + 2.8, 'comBarris'], ['bote', 0.24, pe + 13.6], ['barrisDeitados', 0.72, estrada - 3.2], ['bote', 0.8, pe + 13.4], ['pilhaDeMinerio', 0.9, estrada - 4, 'ferro'], ['bancoDePraca', 0.55, estrada + 2.6],
  ]
  for (const [tipo, u, y, versao] of daBeira) if (!aBacia(u * W, y, 0.4)) o.solto(vale, tipo, [u * W, y], { giro: o.entre(-30, 30), folga: 0.35, ...(versao === undefined ? {} : { versao }) }, 3)
  for (let i = 0; i < porTamanhoDaMega(pedido, 4, 5, 6); i += 1) o.solto(vale, 'lampiao', [W * ((i + 0.5) / porTamanhoDaMega(pedido, 4, 5, 6)), estrada - 2.2], { versao: 'posteDeRua', vezes: 1.2, folga: 0.15 }, 1.6)
  if (quebrada) for (let i = 0; i < 9; i += 1) o.solto(vale, o.escolhe(['monteDeEntulho', 'escombrosDePedra', 'sucataChapas', 'vigaCaida']), [o.entre(4, W - 4), o.entre(pe + 13, estrada + 4)], { giro: o.entre(0, 360) }, 2)
  o.beiraDeArvores(porTamanhoDaMega(pedido, 8, 11, 14), 3)
  if (pedido.hora !== 'noite') o.posta({ tipo: 'sombraDeColosso', em: [cx, EIXO], lados: [W - 5, 14.8], giro: 0, sombra: { longe: [1.6, MEIA_PAREDE + 7.4], daParede: true }, livre: true })

  // ---------- por dentro: a galeria, o salão das turbinas e a sala de comando ----------
  const doAndar: AndarDaPlanta[] = []
  const g = obraDaMega(semente + 11, W, FUNDO, extras, -1)
  const galeria = comodo(1.6, EIXO - MEIA_GALERIA, W - 1.6, EIXO + MEIA_GALERIA)
  const salao = comodo(cx - 9, EIXO + MEIA_GALERIA, cx + 9, EIXO + MEIA_GALERIA + FUNDO_DO_SALAO)
  const comando = comodo(cx - 18, EIXO + MEIA_GALERIA, cx - 9, EIXO + MEIA_GALERIA + 6)
  const oficina = comodo(cx + 9, EIXO + MEIA_GALERIA, cx + 17, EIXO + MEIA_GALERIA + 6)
  const crua = paredeGrossa(material, LAJE_LISA)
  const fina = paredeDeDentro(material)
  const naGaleria = g.quarto(galeria, { ...crua, chao: cara.chao })
  const noSalao = g.quarto(salao, { ...crua, chao: 'chapa-xadrez-com-oleo', semParede: [0] })
  const noComando = g.quarto(comando, { ...fina, chao: cara.deGala, semParede: [0, 1] })
  g.quarto(oficina, { ...fina, chao: cara.chao, semParede: [0, 3] })
  g.porta([cx, galeria.y1], 3, 'gate', 'deitada')
  g.porta([cx - 11.2, galeria.y1], 1.4, 'normal', 'deitada')
  g.porta([cx + 13, galeria.y1], 1.4, 'normal', 'deitada')
  const daTorre = (x: number): { readonly de: Ponto; readonly ate: Ponto } => ({ de: [x - 2.3, EIXO + 1.4], ate: [x - 2.3, EIXO - 1.4] })
  g.passagem(0.75, [[oeste - 2.3, EIXO + 0.3], [leste, EIXO + 0.3]])
  for (const x of xDaTorre) g.reservarCaixa([x - 2.3, EIXO], 1.3, 3.8)
  g.passagem(0.8, [[cx, EIXO], [cx, galeria.y1 + 1.4], [cx, salao.y1 - 1.4]])
  g.passagem(0.6, [desce.de, [cx - 1.3, casa.y0 - 0.2]])
  const pocoDesce: { readonly de: Ponto; readonly ate: Ponto } = { de: [cx + 1.4, galeria.y1 + 6.4], ate: [cx + 1.4, galeria.y1 + 3.6] }
  if (andares === 3) g.reservarCaixa([cx + 1.4, galeria.y1 + 5], 1.4, 3.6)
  for (const lado of [-1, 1]) g.peca('dinamoGigante', [cx + lado * 5.7, galeria.y1 + 3.4], { versao: 'girando', vezes: 0.95, folga: 0 })
  g.peca('turbogerador', [cx - 5.6, salao.y1 - 1.4], { versao: 'girando', vezes: 0.95, folga: 0 })
  g.naParede(salao, 'sul', 'condensador', 0.82, {})
  g.naParede(salao, 'leste', 'quadroDeDisjuntores', 0.72, { versao: 'ligado' })
  g.naParede(salao, 'oeste', 'canosDeParede', 0.72, { versao: 'comRegistro' })
  g.solto(salao, 'barril', [cx + 3.4, salao.y1 - 2.4], { giro: 20 }, 3)
  // A galeria: os condutos correm pela parede da água, e cada comporta tem o registro dela embaixo.
  for (let i = 0; i < Math.floor((W - 16) / 7); i += 1) g.naParede(galeria, 'norte', i % 3 === 1 ? 'painelDeValvulas' : 'canosDeParede', (i + 0.7) / Math.floor((W - 16) / 7 + 0.4), i % 3 === 1 ? { versao: 'comManometros' } : { versao: i % 3 === 0 ? 'retos' : 'comRegistro' })
  for (const u of [0.12, 0.3, 0.72, 0.9]) g.solto(galeria, 'lampiao', [galeria.x0 + (galeria.x1 - galeria.x0) * u, galeria.y1 - 0.5], { versao: 'dePe', folga: 0.05 }, 1.2)
  g.solto(galeria, 'carrinhoDeMina', [W * 0.24, galeria.y1 - 0.8], { versao: 'comCarvao', giro: g.entre(-8, 8), folga: 0.05 }, 2)
  // O comando: uma alavanca para cada comporta, em fila na parede, e a mestra no chão.
  const daFila = (i: number): Ponto => [comando.x0 + 0.9 + i * 1.05, galeria.y1 + 0.55]
  xDaComporta.forEach((_, i) => g.posta({ tipo: 'alavancaDeParede', em: daFila(i), lados: [0.75, 0.75], giro: 0, aciona: [`comporta${i}`], ...(i < abertas ? { fecha: true } : {}) }))
  if (xDaComporta.length > 0) g.posta({ tipo: 'alavancaDeChao', em: [comando.x0 + 1.2, comando.y1 - 1.1], lados: [1, 1], giro: 0, aciona: xDaComporta.map((_, i) => `comporta${i}`) })
  g.passagem(0.6, [[cx - 11.2, EIXO], [cx - 11.2, galeria.y1 + 1.6], [comando.x0 + 1.4, galeria.y1 + 1.9]])
  g.naParede(comando, 'sul', 'mesaDeComando', 0.62, { versao: 'deUsina', vezes: 0.95 })
  g.naParede(comando, 'leste', 'consoleDeControle', 0.72, { versao: 'ligado' })
  g.solto(comando, 'mesaDeMapas', [(comando.x0 + comando.x1) / 2, galeria.y1 + 3.3], { versao: 'deMetal', vezes: 0.7, folga: 0.5 }, 1.5)
  g.passagem(0.6, [[cx + 13, EIXO], [cx + 13, galeria.y1 + 2.4]])
  g.naParede(oficina, 'sul', 'bancadaDeFerramentas', 0.3, {})
  g.naParede(oficina, 'leste', 'armarioDeFerro', 0.6, {})
  g.naParede(oficina, 'oeste', 'beliche', 0.6, { versao: 'daTropa' })
  g.solto(oficina, 'pilhaTortaDeCaixotes', [oficina.x1 - 1.4, oficina.y1 - 1.6], {}, 2.5)
  if (quebrada) {
    g.entulhar(galeria, destruida ? 7 : 4)
    g.entulhar(salao, 3)
  }
  doAndar.push(g.andar(-1, [
    { onde: { sala: noSalao }, parte: 0.2, fazer: 'trabalha', nome: 'Turbinas' }, { onde: { sala: noComando }, parte: 0.08, fazer: 'trabalha', nome: 'Comando' }, { onde: { sala: naGaleria }, parte: 0.14, fazer: 'passeia', nome: 'Galeria' },
  ], [[oeste, EIXO + 0.3], [leste - 1, EIXO + 0.3], [cx, EIXO], [cx, salao.y1 - 1.5], [comando.x0 + 1.4, galeria.y1 + 1.9], [cx + 13, galeria.y1 + 2.4]]))

  // O poço das turbinas: a água turbinada passa por baixo do salão.
  if (andares === 3) {
    const p = obraDaMega(semente + 23, W, FUNDO, extras, -2)
    const poco = comodo(salao.x0, salao.y0 + 1, salao.x1, salao.y1)
    const noPoco = p.quarto(poco, { ...crua, chao: 'lajeado-miudo-ardosia' })
    p.passagem(0.8, [pocoDesce.de, [cx + 1.4, poco.y1 - 1.6], [cx - 6, poco.y1 - 1.6]])
    p.reservarCaixa([cx + 1.4, galeria.y1 + 5], 1.4, 3.6)
    p.peca('ventiladorGigante', [cx - 5.2, poco.y0 + 3.4], { versao: 'girando', vezes: 0.9, folga: 0 })
    p.peca('tubulao', [cx + 5.9, poco.y0 + 2], { versao: 'boca', vezes: 1, folga: 0 })
    p.naParede(poco, 'leste', 'canosDeParede', 0.62, { versao: 'comRegistro' })
    p.naParede(poco, 'norte', 'painelDeValvulas', 0.56, { versao: 'comManometros' })
    p.solto(poco, 'barrisDeitados', [cx + 6, poco.y1 - 1.6], { folga: 0.1 }, 3)
    for (const x of [cx - 1, cx + 7]) p.solto(poco, 'lampiao', [x, poco.y1 - 0.7], { versao: 'dePe', folga: 0.05 }, 2)
    if (quebrada) p.entulhar(poco, 4)
    doAndar.push(p.andar(-2, [{ onde: { sala: noPoco }, parte: 0.06, fazer: 'trabalha', nome: 'Poço das turbinas' }], [[cx + 1.4, poco.y1 - 1.6], [cx - 6, poco.y1 - 1.6]]))
  }

  const noAlto = retas.map(([a, b]): Ponto => [a + (b - a) * 0.12, EIXO - 1.1])
  const pronta = o.pronta(
    [{ onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > pe + 1) }, parte: 0.36, fazer: 'passeia', nome: 'Estrada do vale' }, { onde: { sala: naCasa }, parte: 0.12, fazer: 'trabalha', nome: 'Casa de força' }],
    entrada,
    [[cx, casa.y1 + 2], [cx, casa.y1 - 1.6], [oeste, sul + 1.4], [leste, sul + 1.4], [oeste, EIXO - 2], [leste, EIXO - 2], ...noAlto, ...visitas],
  )
  return {
    ...pronta, andares: doAndar, ...extras,
    escadas: [
      { ...desce, largura: 1, noAndar: -1, leva: 0 }, ...xDaTorre.map((x) => ({ ...daTorre(x), largura: 1, noAndar: -1, leva: 0 })),
      ...(andares === 3 ? [{ ...pocoDesce, largura: 1, noAndar: -2, leva: -1 }] : []),
    ],
  }
}
