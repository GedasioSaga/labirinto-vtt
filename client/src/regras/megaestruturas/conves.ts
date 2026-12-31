/**
 * O CONVÉS DA CIDADE QUE ANDA: o que há em cima e dentro do casco, com a proa à direita. A rua do meio vai da popa à proa, com o bairro dos dois
 * lados; o miolo desce à casa das máquinas e sobe à ponte de comando, que uma passarela leva até a proa. É a cena de dentro do veículo
 * (`cidadeNoMapa.ts`): fora do casco não há chão, porque o que passa lá embaixo é o fundo da cena. Pura.
 */
import type { TipoMobilia } from '../../types/map'
import type { Ponto } from '../cidade/contas'
import { comodo } from '../dieselpunk/obra'
import type { AndarDaPlanta } from '../lugares/planta'
import { daMateria, LAJE_LISA, paredeDeDentro, paredeGrossa, peitoril, telhadoDeChapa } from './cara'
import { espalharCasas, type Rua } from './casario'
import { emPedacos } from './estado'
import { FUNDO_DO_MIOLO, MEIO_MIOLO, mioloDaMega } from './miolo'
import { chanfrado, obraDaMega, porTamanhoDaMega, semExtras, type FazerAPlanta } from './obra'

/** O vão entre a beira da planta e o casco, em casas. */
const BEIRA = 1
/** Meia largura da rua do meio e da passarela. */
const [MEIA_RUA, MEIA_PASSARELA] = [1.7, 1.3]

export const plantaDoConves: FazerAPlanta = (pedido) => {
  const { semente, material, estado, andares, canhoes, chamines, cor } = pedido
  const quebrada = emPedacos(estado)
  const destruida = estado === 'destruida'
  const W = porTamanhoDaMega(pedido, 58, 74, 92)
  const A = porTamanhoDaMega(pedido, 36, 44, 54)
  const cy = A / 2
  const cara = daMateria(material)
  const extras = semExtras()
  const o = obraDaMega(semente, W, A, extras)

  // ---------- o casco ----------
  const [popa, proa, norte, sul] = [BEIRA, W - BEIRA, BEIRA, A - BEIRA]
  const cunha = porTamanhoDaMega(pedido, 11, 13, 16)
  const casco: readonly Ponto[] = [[popa + 3.5, norte], [proa - cunha, norte], [proa - cunha * 0.3, cy - A * 0.24], [proa, cy - 4], [proa, cy + 4], [proa - cunha * 0.3, cy + A * 0.24], [proa - cunha, sul], [popa + 3.5, sul], [popa, sul - 3.5], [popa, norte + 3.5]]
  o.canteiro(casco, cara.deFora, 0)
  casco.forEach((p, i) => o.muro({ de: p, ate: casco[(i + 1) % casco.length], ...peitoril(material) }))
  /** O quanto o casco recua do lado da proa, na altura `x`. */
  const recuo = (x: number): number => (x < proa - cunha ? 0 : x < proa - cunha * 0.3 ? ((x - proa + cunha) / (cunha * 0.7)) * (A * 0.26 - BEIRA) : A * 0.26 + (x - proa + cunha * 0.3) * 2)
  const noCasco = ([x, y]: Ponto, folga: number): boolean => x > popa + folga && x < proa - folga && y > norte + folga + recuo(x) && y < sul - folga - recuo(x) && x - popa + Math.min(y - norte, sul - y) > 3.5 + folga * 1.4

  // ---------- as ruas ----------
  const cx = W * 0.4
  /** A torre da proa: embaixo, a sala das cartas; em cima, a ponte de comando. */
  const raio = porTamanhoDaMega(pedido, 4.4, 5, 5.6)
  const daProa: Ponto = [proa - cunha * 0.3 - raio, cy]
  const comeco = popa + 2
  const entrada: Ponto = [cx, sul - 2.4]
  const ruas: readonly Rua[] = [
    { pontos: [[comeco, cy], [daProa[0] - raio, cy]], meia: MEIA_RUA },
    { pontos: [[cx, cy], entrada], meia: 1.3 },
    { pontos: [[W * 0.64, norte + 2.4], [W * 0.64, sul - 2.4]], meia: 1.1 },
    { pontos: [[W * 0.17, norte + 2.4], [W * 0.17, sul - 2.4]], meia: 1.1 },
  ]
  // Rua de chapa: o calçamento de pedra das outras fica por baixo do ferro do casco na pilha do terreno.
  for (const { pontos, meia } of ruas) o.alameda(meia, cara.chao, pontos)
  // As quadras do bairro são de tábua, por cima do ferro.
  for (const [x0, x1] of [[W * 0.17 + 1.6, cx - 2], [cx + 2, W * 0.64 - 1.6]]) for (const [y0, y1] of [[norte + 1.4, cy - MEIA_RUA - 0.7], [cy + MEIA_RUA + 0.7, sul - 1.4]]) o.chao(comodo(x0, y0, x1, y1), 'conves-de-navio', 0)

  // ---------- o miolo e a torre da proa ----------
  const miolo = mioloDaMega({ cx, y: cy - MEIA_RUA - 0.5 - FUNDO_DO_MIOLO, material, quebrada })
  const emCima = andares === 3
  miolo.erguer(o, { telhado: emCima ? telhadoDeChapa(LAJE_LISA, cara.alto) : telhadoDeChapa({ forma: 'piramide', cumeeiraEnfeitada: true }, cor) })
  const daTorre = chanfrado([daProa[0] - raio, cy - raio], [daProa[0] + raio, cy + raio], raio * 0.58)
  const cartas = o.salao({
    ...paredeGrossa(material, LAJE_LISA), ...(emCima ? {} : { vestir: telhadoDeChapa({ forma: 'octogonal', inclinacao: 35, claraboias: 4 }, cor) }), pontos: daTorre, redonda: false, teto: 'telhas', chao: cara.deGala, principal: true, ...(destruida && !emCima ? { semTeto: true } : {}),
  })
  o.porta([daProa[0] - raio, cy], 1.8, 'double', 'emPe')
  o.passagem(0.8, [[daProa[0] - raio, cy], [daProa[0] - raio + 2.2, cy]])
  o.peca('mesaDeMapas', [daProa[0] + 0.4, cy], { versao: 'deGuerra', folga: 0 })
  const naTorre = comodo(daProa[0] - raio * 0.98, cy - raio * 0.98, daProa[0] + raio * 0.98, cy + raio * 0.98)
  for (const [lado, tipo] of [['norte', 'estanteDeLivros'], ['sul', 'armarioDeFerro'], ['leste', 'bancoCorrido']] as const) o.naParede(naTorre, lado, tipo, 0.5) // as const: o lado e a peça são nomes das listas

  // ---------- o que se vê de longe ----------
  // A popa é das chaminés: as casas começam depois da rua dela.
  const daPopa = W * 0.17
  const [daPopaDeCima, daPopaDeBaixo] = [comodo(popa + 1.2, norte + 3.8, daPopa - 1.6, cy - MEIA_RUA - 0.6), comodo(popa + 1.2, cy + MEIA_RUA + 0.6, daPopa - 1.6, sul - 3.8)]
  o.chamines([daPopaDeCima, daPopaDeBaixo], chamines)
  const bocas: readonly Ponto[] = [[W * 0.57, norte + 1.7], [W * 0.57, sul - 1.7], [W * 0.26, norte + 1.7], [W * 0.26, sul - 1.7]]
  const postos = bocas.slice(0, canhoes)
  for (const [i, em] of postos.entries()) o.posta({ tipo: 'canhaoDeMuralha', em, lados: [3, 1.5], giro: i % 2 === 0 ? 270 : 90, canhao: true, versao: quebrada ? 'recuado' : 'pronto' })
  const letreiro: Ponto = [cx + 4.4, sul - 1.9]
  o.peca('letreiroDeco', letreiro, { placa: true, folga: 0 })
  const guardados: readonly Ponto[] = [...postos, letreiro]

  // ---------- o bairro ----------
  const visitas: Ponto[] = [[comeco + 1, cy], [W / 2, cy], [daProa[0] - raio + 1.6, cy], [W * 0.64, norte + 2.6], [W * 0.64, sul - 2.6], ...miolo.visitas]
  const fileiras = porTamanhoDaMega(pedido, [0.14, 0.32, 0.68, 0.86], [0.14, 0.32, 0.68, 0.86], [0.12, 0.235, 0.36, 0.64, 0.765, 0.88])
  visitas.push(...espalharCasas(o, {
    quantas: porTamanhoDaMega(pedido, 10, 17, 30), material, ruas, semente, semTeto: () => destruida && o.sorte() < 0.5,
    // As casas dão as costas ao parapeito e a porta à rua do meio; quem não acha lugar na fileira tenta o que sobrou.
    lote: (tentativa, [, funda]) => {
      const y = tentativa % 3 === 2 ? o.entre(4, A - 4) : fileiras[tentativa % fileiras.length] * A + o.entre(-0.7, 0.7)
      return { em: [o.entre(4, proa - 4), Math.min(sul - 1.8 - funda / 2, Math.max(norte + 1.8 + funda / 2, y))], giro: (y < cy ? 0 : 180) + Math.round(o.entre(-4, 4)) }
    },
    serve: (p) => noCasco(p, 1.7) && p[0] > daPopa && guardados.every(([x, y]) => Math.hypot(p[0] - x, p[1] - y) > 2.9) && !(Math.abs(p[0] - cx) < MEIO_MIOLO + 1.4 && p[1] > miolo.caixa.y0 - 1.2 && p[1] < cy) && Math.hypot(p[0] - daProa[0], p[1] - cy) > raio + 1.4,
  }))
  const convesInteiro = comodo(popa + 0.8, norte + 0.8, proa - 0.8, sul - 0.8)
  for (let i = 0; i < 6; i += 1) for (const lado of [-1, 1]) {
    const em: Ponto = [comeco + 3 + ((daProa[0] - raio - comeco - 5) * i) / 5, cy + lado * (MEIA_RUA + 0.5)]
    if (o.cabe('lampiao', em, { versao: 'dePe', folga: 0.05 })) o.peca('lampiao', em, { versao: 'dePe', folga: 0.05 })
  }
  const daCarga: readonly (readonly [TipoMobilia, number, number, string?])[] = [
    ['barraca', 0.55, -0.12, 'tecidos'], ['barraca', 0.5, 0.13, 'peixe'], ['pilhaTortaDeCaixotes', 0.24, 0.1, 'trio'], ['sacosEmPilha', 0.3, -0.1, 'monte'], ['barrisDeitados', 0.45, 0.4], ['pilhaTortaDeCaixotes', 0.72, -0.2, 'comBarris'],
    ['holofoteDeVigia', 0.9, -0.17], ['holofoteDeVigia', 0.9, 0.17], ['bancoCorrido', 0.6, 0.09], ['bancoCorrido', 0.34, 0.09], ['sacosEmPilha', 0.7, 0.24, 'dupla'], ['poco', 0.58, 0.2, 'comManivela'],
    ['turbinaAVapor', 0.09, -0.02, quebrada ? 'quebrada' : 'girando'], ['guindasteDeCorrente', 0.77, 0.26, quebrada ? 'quebrado' : 'carregado'], ['tanqueDeVapor', 0.13, 0.12, 'emPe'], ['tanqueDeVapor', 0.13, -0.12, 'emPe'], ['mastroComBandeira', 0.8, -0.09], ['mastroComBandeira', 0.8, 0.09],
    ['horta', 0.46, -0.2, 'legumes'], ['horta', 0.5, -0.24, 'aboboras'], ['horta', 0.3, 0.24, 'repolhos'], ['varalDeRoupa', 0.36, 0.2], ['varalDeRoupa', 0.55, -0.26], ['canteiroDeFlores', 0.68, 0.1], ['canteiroDeFlores', 0.22, -0.1], ['vasosDeBarro', 0.72, 0.1, 'par'],
  ]
  for (const [tipo, x, y, versao] of daCarga) {
    const em: Ponto = [W * x, cy + A * y]
    if (noCasco(em, 1.6) && Math.hypot(em[0] - daProa[0], em[1] - cy) > raio + 1) o.solto(convesInteiro, tipo, em, { giro: o.escolhe([0, 0, 90, 180]) + o.entre(-8, 8), folga: 0.35, ...(versao === undefined ? {} : { versao }) }, 3.4)
  }
  if (quebrada) for (let i = 0; i < (destruida ? 16 : 9); i += 1) {
    const em: Ponto = [o.entre(4, proa - 4), o.entre(4, A - 4)]
    if (noCasco(em, 1.8)) o.solto(convesInteiro, o.escolhe(['monteDeEntulho', 'vigaCaida', 'monteDeEntulho']), em, { giro: o.entre(0, 360), folga: 0.3 }, 0.6)
  }

  const doAndar: AndarDaPlanta[] = []

  // ---------- a casa das máquinas ----------
  {
    const p = obraDaMega(semente + 11, W, A, extras, -1)
    const [x0, x1, meio, fundo] = [W * 0.14, W * 0.72, miolo.caixa.y1, miolo.caixa.y1 + A * 0.34]
    const largo = x1 - x0
    miolo.erguer(p)
    const salao = comodo(x0, meio, x1, fundo)
    const maquinas = p.quarto(salao, { ...paredeGrossa(material, LAJE_LISA), chao: 'chapa-xadrez-com-oleo', semParede: [0] })
    // A parede que cada um divide com o miolo é a do miolo.
    const [carvoaria, tropa] = [comodo(x0, miolo.caixa.y0, miolo.caixa.x0, meio), comodo(miolo.caixa.x1, miolo.caixa.y0, x1, meio)]
    p.quarto(carvoaria, { ...paredeDeDentro(material), chao: 'concreto', semParede: [1] })
    p.quarto(tropa, { ...paredeDeDentro(material), chao: 'assoalho-claro', semParede: [3] })
    const portas: readonly Ponto[] = [[carvoaria.x0 + (carvoaria.x1 - carvoaria.x0) * 0.4, meio], [tropa.x0 + (tropa.x1 - tropa.x0) * 0.4, meio]]
    for (const em of portas) p.porta(em, 1.8, 'double', 'deitada')
    p.passagem(0.8, [[x0 + 1.4, meio + 1.4], [x1 - 1.4, meio + 1.4]])
    // Duas caldeiras de cada lado, e entre elas o gerador e o motor que elas tocam.
    const y = (meio + 2 + fundo) / 2
    const maior = porTamanhoDaMega(pedido, 1.25, 1.5, 1.8)
    for (const t of [0.12, 0.88]) p.marcante([salao], 'caldeiraColossal', [x0 + largo * t, y], { versao: 'acesa', vezes: maior, folga: 0.4 })
    p.marcante([salao], 'turbogerador', [x0 + largo * 0.36, y + 0.6], { vezes: maior, folga: 0.4 })
    p.marcante([salao], 'motorADiesel', [x0 + largo * 0.64, y + 0.6], { vezes: maior, folga: 0.4 })
    for (const t of [0.24, 0.5, 0.76]) p.marcante([salao], 'turbinaAVapor', [x0 + largo * t, y - 0.4], { versao: quebrada ? 'quebrada' : 'girando', folga: 0.4 })
    for (const t of [0.06, 0.3, 0.7, 0.94]) p.naParede(salao, 'sul', 'tanqueDeVapor', t, { versao: 'emPe' })
    p.naParede(salao, 'sul', 'bancadaDeFerramentas', 0.5)
    p.naParede(salao, 'sul', 'painelDeAlavancas', 0.4)
    for (const lado of ['leste', 'oeste'] as const) p.naParede(salao, lado, lado === 'leste' ? 'armarioDeFerro' : 'prateleiraDeDeposito', 0.8) // as const: são nomes de lados
    for (const t of [0.18, 0.82]) p.solto(salao, 'pilhaDeMinerio', [x0 + largo * t, y + 2.4], { versao: 'carvao', giro: p.entre(0, 360), folga: 0.1 }, 3)
    const montes = porTamanhoDaMega(pedido, 3, 5, 8)
    for (let i = 0; i < montes; i += 1) p.solto(carvoaria, 'pilhaDeMinerio', [p.entre(carvoaria.x0 + 1.2, carvoaria.x1 - 1.2), carvoaria.y0 + p.entre(1.2, 3)], { versao: 'carvao', giro: p.entre(0, 360), vezes: p.entre(1.2, 1.7), folga: 0.05 }, 2.4)
    p.solto(carvoaria, 'carrinhoDeFerramentas', [carvoaria.x1 - 1.8, meio - 1.8], { giro: p.entre(-30, 30) }, 2)
    p.naParede(carvoaria, 'oeste', 'pilhaTortaDeCaixotes', 0.75, { versao: 'comBarris' })
    const camas = porTamanhoDaMega(pedido, 4, 6, 9)
    for (let i = 0; i < camas; i += 1) p.naParede(tropa, 'norte', 'beliche', (i + 0.5) / camas, { versao: 'daTropa' })
    p.naParede(tropa, 'leste', 'armario', 0.7)
    p.mesaComCadeira(tropa, 'mesaQuadrada', [tropa.x0 + (tropa.x1 - tropa.x0) * 0.7, meio - 2], { giro: p.entre(-9, 9), folga: 0.3 }, 'cadeira')
    if (quebrada) p.entulhar(salao, destruida ? 7 : 4)
    doAndar.push(p.andar(-1, [{ onde: { sala: maquinas }, parte: 0.2, fazer: 'trabalha', nome: 'Casa das máquinas' }], [...miolo.visitas, [x0 + 1.6, meio + 1.4], [x1 - 1.6, meio + 1.4], ...portas.map(([x, yy]): Ponto => [x, yy - 1.3])]))
  }

  // ---------- a passarela e a ponte de comando ----------
  if (emCima) {
    const q = obraDaMega(semente + 23, W, A, extras, 1)
    const [deLa, ateLa] = [miolo.caixa.x0 - 0.6, daProa[0] - raio]
    const [y0, y1] = [cy - MEIA_PASSARELA, cy + MEIA_PASSARELA]
    // A varanda em volta da porta do miolo, e a passarela por cima da rua até a proa.
    q.canteiro([[deLa, miolo.caixa.y1], [miolo.caixa.x1 + 0.6, miolo.caixa.y1], [miolo.caixa.x1 + 0.6, y0], [ateLa, y0], [ateLa, y1], [deLa, y1]], cara.deFora, 0)
    miolo.erguer(q, { telhado: telhadoDeChapa({ forma: 'piramide', cumeeiraEnfeitada: true, lucarnas: 2 }, cor) })
    const guarda: readonly Ponto[] = [[miolo.caixa.x1, miolo.caixa.y1], [miolo.caixa.x1 + 0.6, miolo.caixa.y1], [miolo.caixa.x1 + 0.6, y0], [ateLa, y0]]
    const deCa: readonly Ponto[] = [[ateLa, y1], [deLa, y1], [deLa, miolo.caixa.y1], [miolo.caixa.x0, miolo.caixa.y1]]
    for (const linha of [guarda, deCa]) for (let i = 1; i < linha.length; i += 1) q.muro({ de: linha[i - 1], ate: linha[i], ...peitoril(material) })
    q.passagem(0.8, [[cx, miolo.caixa.y1], [cx, cy], [ateLa + 1.6, cy]])
    const ponte = q.salao({ ...paredeGrossa(material, LAJE_LISA), vestir: telhadoDeChapa({ forma: 'octogonal', inclinacao: 35, claraboias: 4, cumeeiraEnfeitada: true }, cor), pontos: daTorre, redonda: false, teto: 'telhas', chao: cara.deGala, ...(destruida ? { semTeto: true } : {}) })
    q.porta([ateLa, cy], 1.8, 'double', 'emPe')
    q.peca('timao', [daProa[0] + raio * 0.36, cy], { giro: 270, folga: 0 })
    q.naParede(naTorre, 'leste', 'painelDeAlavancas', 0.5)
    q.naParede(naTorre, 'norte', 'mesaDeMapas', 0.5)
    q.naParede(naTorre, 'sul', 'estanteDeLivros', 0.5)
    q.solto(naTorre, 'telescopio', [daProa[0] + raio * 0.5, cy - raio * 0.4], { giro: 60 }, 1.6)
    q.solto(naTorre, 'esferaArmilar', [daProa[0] + raio * 0.4, cy + raio * 0.42], { vezes: 0.8 }, 1.6)
    if (quebrada) q.entulhar(naTorre, 2)
    doAndar.push(q.andar(1, [{ onde: { sala: ponte }, parte: 0.08, fazer: 'trabalha', nome: 'Ponte de comando' }], [...miolo.visitas, [cx, cy], [ateLa - 1, cy], [ateLa + 1.6, cy]]))
  }

  const pronta = o.pronta(
    [
      { onde: { casas: o.casasDosCaminhos().filter(([c, l]) => noCasco([c + 0.5, l + 0.5], 1) && Math.hypot(c + 0.5 - daProa[0], l + 0.5 - cy) > raio + 0.5) }, parte: 0.6, fazer: 'passeia', nome: 'Convés' },
      { onde: { sala: cartas }, parte: 0.06, fazer: 'trabalha', nome: 'Sala das cartas' },
    ],
    entrada, visitas,
  )
  return { ...pronta, andares: doAndar, ...extras, ...miolo.ligar(-1, andares) }
}
