/** A MINA DE CARVÃO: a casa do guincho, a esteira, o silo e o barracão em cima; embaixo as galerias tortas na rocha gelada, com o veio, o trilho e as escoras. Duas descidas. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { BARRACAO, GALERIA, SALAO } from './cara'
import { comodo, obraDoFrio, type Frio } from './obra'

const LANCE = 2.6
const MEIO_TUNEL = 2.1
/** Meia largura do gargalo que liga o túnel à câmara, e meia altura dela. */
const MEIO_GARGALO = 1.4
const FUNDO_DA_CAMARA = 2.7
const LADOS_DA_CAMARA = 11

/** Um ramo da galeria: de onde sai, para que lado, até onde vai e a meia largura da câmara no fim. */
interface Ramo {
  readonly x: number
  readonly lado: -1 | 1
  readonly ate: number
  readonly camara: number
}

/** O contorno do túnel e dos ramos, num traço só: por cima da esquerda para a direita, e de volta por baixo. */
function contorno(y: number, x0: number, x1: number, ramos: readonly Ramo[], torto: (v: number, quanto: number) => number): Ponto[] {
  const beira = (lado: -1 | 1): Ponto[] => {
    const naBoca = y + lado * MEIO_TUNEL
    const pontos: Ponto[] = []
    let x = x0
    const ate = (fim: number): void => {
      for (; x < fim; x += 2.2) pontos.push([torto(x, 0.3), y + lado * torto(MEIO_TUNEL, 0.22)])
    }
    for (const { x: em, ate: fim, camara } of ramos.filter((r) => r.lado === lado).sort((a, b) => a.x - b.x)) {
      ate(em - 2.3)
      const cy = fim - lado * FUNDO_DA_CAMARA
      const abre = Math.asin(MEIO_GARGALO / camara)
      const meio = (naBoca + cy - lado * FUNDO_DA_CAMARA) / 2
      pontos.push([em - MEIO_GARGALO, naBoca], [torto(em - MEIO_GARGALO, 0.12), meio])
      // A volta da câmara, do gargalo ao fundo e de volta a ele.
      for (let i = 0; i <= LADOS_DA_CAMARA; i += 1) {
        const a = abre + (i / LADOS_DA_CAMARA) * (Math.PI * 2 - abre * 2)
        const r = i === 0 || i === LADOS_DA_CAMARA ? 1 : torto(1, 0.07)
        pontos.push([em - Math.sin(a) * camara * r, cy - lado * Math.cos(a) * FUNDO_DA_CAMARA * r])
      }
      pontos.push([torto(em + MEIO_GARGALO, 0.12), meio], [em + MEIO_GARGALO, naBoca])
      x = em + 2.6
    }
    ate(x1 + 0.1)
    return pontos
  }
  return [[x0 - 1.2, y], ...beira(-1), [x1 + 1.2, y], ...beira(1).reverse()]
}

export const plantaDaMina: Frio = (pedido) => {
  const { tamanho, semente } = pedido
  const [w, h] = porTamanho(tamanho, [31, 26], [37, 30], [44, 34])
  const y = porTamanho(tamanho, 12, 14, 16)
  const o = obraDoFrio(pedido, w, h)
  const guincho = comodo(3.2, y - 5, 14, y + 3.6)
  const barracao = comodo(w - 10.2, y - 2.6, w - 3.4, y + 2.6)
  const descidaA: readonly [Ponto, Ponto] = [[5 + LANCE, y], [5, y]]
  const descidaB: readonly [Ponto, Ponto] = [[w - 7.4, y], [w - 7.4 + LANCE, y]]
  const elevador: Ponto = [11.6, y - 3]
  const gx = 9.6
  const patio = comodo(1.4, guincho.y1 + 0.5, w - 1.4, h - 0.6)
  const meio = comodo(guincho.x1 + 0.5, 1, barracao.x0 - 0.4, h - 1)

  // ---------- em cima ----------
  o.terreno()
  o.mancha([(guincho.x1 + barracao.x0) / 2, y - 0.6], porTamanho(tamanho, 3.6, 4.6, 5.4), 'patio-de-carvao')
  o.rua(1, [[gx, h - 0.8], [gx, guincho.y1 + 0.2]])
  o.rua(0.8, [[gx, guincho.y1 + 2.2], [barracao.x0 - 2.6, guincho.y1 + 2.4], [barracao.x0 - 1.4, y], [barracao.x0 - 0.3, y]])
  const noGuincho = o.quarto(guincho, SALAO, { chao: 'chapa-aquecida-fria', principal: true, ...(o.emRuina ? { semTeto: true } : {}) })
  o.quarto(barracao, BARRACAO, { chao: 'madeira-gasta' })
  o.porta([gx, guincho.y1], 2, 'double', 'deitada')
  o.porta([barracao.x0, y], 1, 'normal', 'emPe')
  o.passagem(0.7, [[gx, guincho.y1 - 1], [gx, y], [descidaA[0][0] + 0.7, y]])
  o.passagem(0.5, [[gx, y], [elevador[0] - 1.8, elevador[1]]])
  o.passagem(0.6, [[barracao.x0 + 1.2, y], [descidaB[0][0] - 0.6, y]])
  o.reservarCaixa(elevador, 3, 3)
  for (const [[a, em], [b]] of [descidaA, descidaB]) o.reservarCaixa([(a + b) / 2, em], LANCE + 0.4, 1.6)
  o.naParede(guincho, ['norte', 'oeste'], 'guinchoDeMina', 0.3, { versao: 'girando', vezes: 1.2 })
  o.naParede(guincho, ['sul', 'oeste'], 'bancadaDeFerramentas', 0.14)
  o.naParede(guincho, ['leste', 'sul'], 'armarioDeFerro', 0.8)
  o.naParede(guincho, 'sul', 'relogioDePonto', 0.9)
  o.naParede(guincho, 'oeste', 'lampiaoDeMineiro', 0.8, { versao: 'pendurado' })
  o.naParede(barracao, 'norte', 'beliche', 0.2)
  o.naParede(barracao, 'norte', 'beliche', 0.42)
  o.naParede(barracao, 'norte', 'fogaoALenhaDeFerro', 0.7)
  o.naParede(barracao, 'sul', 'picaretaEPa', 0.3)
  o.naParede(barracao, 'sul', 'mesaDeCaixote', 0.6)
  o.naParede(barracao, 'sul', 'caixoteDeFerramentas', 0.86)
  // O carvão sai da casa, sobe na esteira e cai no silo; o que sobra vai de carrinho até o monte.
  const xm = (guincho.x1 + barracao.x0) / 2
  const silo = o.solto(comodo(guincho.x1 + 0.5, 1, w - 1.4, barracao.y0 - 0.5), 'siloComFaixa', [guincho.x1 + 7.4, 3.6], { giro: o.deQuarto(), versao: o.escolhe(['novo', 'gasto']), folga: 0.1 }, 3)
  o.solto(meio, 'esteiraDeCarga', [guincho.x1 + 2.9, (silo?.[1] ?? 3.6) + 0.4], { versao: 'carvao', giro: o.entre(-4, 4), folga: 0.04 }, 1.4)
  for (let i = 0; i < 5; i += 1) o.solto(patio, 'trilhoDeMina', [gx + 2 + i, guincho.y1 + 1.1], { giro: 90, versao: i === 4 ? 'batente' : 'reto', folga: 0 }, 0)
  o.marcante([patio, meio], 'postoDeCarvao', [w * 0.6, h - 3], { giro: o.entre(-6, 6), versao: 'cheio' })
  for (const [x, em, vezes] of [[xm - 2, y - 0.6, 3], [xm + 1.6, y + 1.2, 2.6], [xm - 0.4, y - 3.4, 2.2], [w - 5, h - 4, 2.4]] as const) o.solto(comodo(1.4, 1, w - 1.4, h - 1), 'pilhaDeMinerio', [x, em], { versao: o.escolhe(['carvao', 'carvaoComNeve']), vezes, giro: o.entre(0, 360), folga: 0.1 }) // as const: três números cada
  o.solto(patio, 'carrinhoDeMina', [gx + 3.4, h - 3.2], { versao: 'comCarvao', giro: o.entre(-30, 30), vezes: 1.2 })
  o.solto(patio, 'vagoneteTombado', [gx + 6, h - 3.6], { versao: 'comMinerio', giro: o.entre(0, 360) }, 3)
  o.solto(patio, 'placaDeRua', [gx - 2.6, h - 2.4], { placa: true, vezes: 1.3, folga: 0.1 }, 3)
  for (const em of [[gx + 1.9, guincho.y1 + 2.4], [barracao.x0 - 1.6, h - 5], [guincho.x1 + 1.4, 2.6]] satisfies Ponto[]) o.poste(em)
  o.solto(patio, 'treno', [3.2, h - 4.4], { versao: 'deCacadores', giro: o.entre(60, 110) }, 3)
  o.solto(comodo(barracao.x0, 1, w - 1.2, barracao.y0 - 0.3), 'torreDeVigia', [w - 5, 4], { versao: 'comNeve' }, 3)
  o.tralha(comodo(1.4, 1, w - 1.4, h - 1), porTamanho(tamanho, 4, 6, 9))
  o.soSe(o.emRuina, () => {
    o.entulhar(guincho, 3)
    o.entulhar(patio, 3)
  })
  o.geloNasParedes(guincho, 3)
  o.geloNasParedes(barracao, 2)
  o.beiraBrava(porTamanho(tamanho, 5, 7, 9))
  o.neveNosCantos(porTamanho(tamanho, 20, 26, 34), [guincho, barracao])

  // ---------- embaixo ----------
  const s = obraDoFrio({ ...pedido, neve: 'nenhuma' }, w, h, { semente: semente + 1 })
  const [x0, x1] = [4.2, w - 3.8]
  const ramos: readonly Ramo[] = [
    { x: w * 0.36, lado: -1, ate: 2.4, camara: 3.4 },
    { x: w * 0.54, lado: 1, ate: h - 2.6, camara: 3.9 },
    ...(tamanho === 'pequeno' ? [] : [{ x: w * 0.72, lado: -1 as const, ate: 3, camara: 3.2 }]), // as const: o lado de cima
    ...(tamanho === 'grande' ? [{ x: w * 0.26, lado: 1 as const, ate: h - 5, camara: 3.2 }] : []), // as const: o lado de baixo
  ]
  const volta = contorno(y, x0, x1, ramos, (v, quanto) => v + s.entre(-quanto, quanto))
  volta.forEach((p, i) => s.reservarParede(p, volta[(i + 1) % volta.length]))
  const { vestir, parede, espessura } = GALERIA
  const naGaleria = s.sala({ vestir, parede, espessura, pontos: volta, redonda: true, teto: 'telhas', chao: 'chao-de-mina' })
  const tunel = comodo(x0 - 1, y - MEIO_TUNEL, x1 + 1, y + MEIO_TUNEL)
  s.passagem(0.6, [[x0, y + 0.25], [x1, y + 0.25]])
  for (const { x, ate, lado } of ramos) {
    s.passagem(0.5, [[x, y], [x, ate - lado * FUNDO_DA_CAMARA]])
    s.mancha([x + s.entre(-1, 1), ate - lado * 2.2], 2.1, s.escolhe(['gelo-rachado', 'terra-congelada-com-geada']), true)
  }
  s.mancha([w * 0.46, y], 1.5, 'gelo-rachado-com-neve', true)
  // Os trilhos passam pela beira de cima do túnel, com um carrinho parado no meio do caminho.
  const trilhos = Math.floor(x1 - x0 - 8)
  const doCarrinho = Math.floor(trilhos * 0.55)
  for (let i = 0; i < trilhos; i += 1) s.peca('trilhoDeMina', [x0 + 4.4 + i, y - 1.15], { giro: 90, versao: 'reto', folga: 0 })
  s.peca('carrinhoDeMina', [x0 + 4.4 + doCarrinho, y - 1.15], { giro: 90, versao: 'comCarvao', vezes: 1.2 })
  for (const { x, ate, lado, camara } of ramos) {
    const cy = ate - lado * FUNDO_DA_CAMARA
    const bolsa = comodo(x - camara, cy - FUNDO_DA_CAMARA, x + camara, cy + FUNDO_DA_CAMARA)
    // A câmara é redonda: os quatro cantos da caixa dela são rocha.
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) s.reservar([x + dx * camara, cy + dy * FUNDO_DA_CAMARA], Math.hypot(camara, FUNDO_DA_CAMARA) * 0.27) // as const: os quatro cantos
    s.solto(bolsa, 'veioDeMinerio', [x + s.entre(-0.8, 0.8), ate - lado * 0.95], { versao: 'carvao', giro: lado < 0 ? 0 : 180, vezes: 1.3, folga: 0.02 }, 2.4)
    s.solto(bolsa, 'pilhaDeMinerio', [x - camara * 0.6, cy], { versao: 'carvao', vezes: 1.8, giro: s.entre(0, 360), folga: 0.04 }, 2)
    s.solto(bolsa, 'picaretaEPa', [x + camara * 0.62, cy + 0.6], { versao: s.escolhe(['cruzadas', 'picareta', 'pa']), giro: s.entre(0, 360), folga: 0.04 }, 1.6)
    s.solto(bolsa, 'lampiaoDeMineiro', [x + camara * 0.5, cy - 0.8], { versao: 'aceso', folga: 0.04 }, 1.6)
    s.solto(bolsa, s.escolhe(['caixoteDeFerramentas', 'barril', 'vagoneteTombado']), [x - camara * 0.4, cy - lado * 1.2], { giro: s.entre(0, 360), folga: 0.04 }, 2)
    // A escora segura a entrada da câmara, encostada na rocha, de um lado e do outro do gargalo.
    for (const em of [-1, 1]) s.solto(comodo(x - MEIO_GARGALO, Math.min(y, cy), x + MEIO_GARGALO, Math.max(y, cy)), 'escoraDeMina', [x + em * 0.95, cy - lado * 3.4], { giro: 90, vezes: 0.55, versao: 'inteira', folga: 0 }, 1)
  }
  for (const t of [0.2, 0.42, 0.63, 0.86]) {
    s.solto(tunel, 'escoraDeMina', [x0 + (x1 - x0) * t, y + 1.55], { versao: s.escolhe(['inteira', 'dupla', 'inteira']), giro: s.entre(-3, 3), vezes: 0.8, folga: 0.02 }, 1.2)
    s.solto(tunel, 'lampiaoDeMineiro', [x0 + (x1 - x0) * t + 1.4, y + 1.5], { versao: 'aceso', folga: 0.02 }, 1.2)
  }
  s.solto(tunel, 'caixoteDeFerramentas', [w * 0.62, y + 1.4], { versao: 'cheio', folga: 0.02 }, 2)
  // O desabamento é a última peça daqui: nada depois dele anda.
  if (o.emRuina) for (const { x, ate, lado } of ramos.slice(0, 2)) s.solto(comodo(x - 3, 1, x + 3, h - 1), 'pedraDesabada', [x + 1, ate - lado * 2.4], { folga: 0.02, vezes: 0.7 }, 2)
  const pronta = o.pronta(
    [
      { onde: { sala: noGuincho }, quantos: 2, fazer: 'trabalha', nome: 'Turma do guincho' },
      { onde: { casas: o.casasDosCaminhos() }, parte: 0.3, fazer: 'passeia', nome: 'Pátio da mina' },
    ],
    [gx, h - 0.8],
    [[gx, guincho.y1 - 1.2], [descidaA[0][0] + 0.6, y], [barracao.x0 + 1.1, y]],
  )
  return {
    ...pronta,
    andares: [s.andar(-1, [{ onde: { sala: naGaleria }, parte: 0.4, fazer: 'trabalha', nome: 'Mineiros' }], [[x0 + 0.6, y + 0.25], [x1 - 0.6, y + 0.25], ...ramos.map(({ x, ate, lado }): Ponto => [x, ate - lado * FUNDO_DA_CAMARA])])],
    escadas: [descidaA, descidaB].map(([de, ate]) => ({ de, ate, largura: 1.3, noAndar: 0, leva: -1 })),
  }
}
