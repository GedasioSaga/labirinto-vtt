/**
 * O QUE HÁ NO TERRENO em volta da cidade: oásis e poços, a caravana na trilha, ossadas e ruínas; pedras magnéticas com os
 * espinhos em arco, ouriços, crateras, placas e poças de ferrugem. Pura e com semente: cada coisa nasce do lugar dela, e
 * só em chão livre, fora da cidade.
 */
import { FORA, RESERVADO, comprimento, curto, medirLinha, mistura, naMalha, novaMalha, ruido, sorte, varrerLinha } from '../contas.js'
import { bordaDoTerreno, terrenoDe } from './escolhasDoTerreno.js'
import { RAIO_DO_IMA, arcoDoIma } from './magnetismo.js'

const VOLTA = Math.PI * 2
/** Raio pintado de cada peça no tamanho 1, em quadrados: é o chão que ela pede. */
export const RAIO = {
  palmeira: 1.7, acacia: 2.1, cacto: 0.9, arbusto: 0.7, arenito: 1.1, caveira: 0.7, ossada: 2, tenda: 1.9, camelo: 1.5, estaca: 0.4, horta: 1.7, poco: 0.9,
  torreEmRuina: 2.6, muroEmRuina: 1.7, ourico: 1.7, lamina: 1.6, ima: 1.5, escoria: 1.1, placa: 2, chapa: 1.3, sucata: 2.4, engrenagem: 1.3,
  espinheiro: 1.2, metalica: 1, paraRaio: 0.8,
}
const raioDe = (nome) => RAIO[nome.replace(/\d+$/, '')] || 1.5
/** Quanto dura cada arco, em quadrados do meio dele até a pedra. */
const ARCOS = [4.6, 7.4, 11, 15.4]

/** A planta que cresce nesta terra no lugar da de sempre: `[peça, tamanho]`, ou `null` se a de sempre fica. A avenida e o pátio (`daRua`) têm uma árvore só, sem espinho. */
export const plantaDoTerreno = (estado, nome, x, y, tam, daRua = false) => plantaNaAreia(estado.terreno.qual === 'ferro', nome, x, y, tam, daRua)
export function plantaNaAreia(deFerro, nome, x, y, tam, daRua = false) {
  if (!/^(copa|moita|pinheiro)/.test(nome) && !(deFerro && /^palmeira/.test(nome))) return null
  const [h, k] = [sorte(541, Math.round(x * 4), Math.round(y * 4)), sorte(542, Math.round(x * 4), Math.round(y * 4))]
  const qual = Math.floor(k * 2)
  if (nome.startsWith('moita')) return deFerro ? [h < 0.5 ? `espinheiro${qual}` : `metalica${qual}`, tam * 0.6] : [h < 0.6 ? `arbusto${qual}` : `cacto${qual}`, tam * 0.8]
  const grande = /^copa[456]/.test(nome) ? 1.5 : 1
  if (daRua) return deFerro ? ['acacia2', Math.min(1.1, tam * 0.72 * grande)] : [`palmeira${qual}`, Math.min(1.2, tam * 0.9 * grande)]
  if (deFerro) return h < 0.42 ? ['acacia2', Math.min(1.1, tam * 0.72 * grande)] : [`espinheiro${qual}`, Math.min(1.3, tam * 1.05 * grande)]
  if (h < 0.66) return [`palmeira${qual}`, Math.min(1.2, tam * 0.9 * grande)]
  return h < 0.9 ? [`acacia${qual}`, Math.min(1.1, tam * 0.76 * grande)] : ['cacto2', tam * grande * 0.8]
}

/**
 * `estradas`: as linhas das ruas que chegam ao campo, e `meiaEstrada` a metade da mais larga; `livre(x, y)`: chão de campo, sem nada; `reservar(x, y, r)`: tira o
 * chão de quem vem depois; `seco(x, y)`: num ponto além do mapa, se ali não continua a água nem o penhasco da borda; `jardins`: as caixas dos parques, onde sobra pouco lugar e a areia de ferro tem de aparecer; `agua(x, y)`: quanto falta para o rio (positivo dentro dele), ou nada em mapa seco.
 */
export function vidaDoTerreno(estado, { por, enfeites, livre: livreNoMapa, reservar: reservarNoMapa, seco, estradas = [], meiaEstrada, agua = null, jardins = [] }) {
  const t = terrenoDe(estado)
  const { largura, altura, semente } = estado
  const deFerro = t.qual === 'ferro'

  // A paisagem além do mapa tem a malha dela: as contas da cidade só conhecem o mapa.
  const borda = bordaDoTerreno(estado)
  const M = novaMalha([-borda, -borda, largura + borda, altura + borda])
  const tomar = (q) => { M.m[q] = RESERVADO }
  for (const l of estradas) varrerLinha(M, l, meiaEstrada + 2.5, tomar)
  const foraDoMapa = (x, y) => Math.max(-x, -y, x - largura, y - altura)
  const livre = (x, y) => (foraDoMapa(x, y) <= 0 ? livreNoMapa(x, y) : naMalha(M, x, y) === FORA && seco(x, y))
  const reservar = (x, y, r) => {
    const fora = foraDoMapa(x, y)
    if (fora < r) reservarNoMapa(x, y, r)
    if (fora > -r) varrerLinha(M, [[x, y], [x, y]], r, tomar)
  }

  const cabe = (x, y, r) => {
    if (!livre(x, y)) return false
    // Nem a estaca fica rente à rua: a malha tem meio quadrado de passo.
    for (let v = Math.max(r, 0.8); v > 0.45; v -= Math.max(0.9, r * 0.3)) {
      const n = Math.max(6, Math.ceil((v * VOLTA) / 1.3))
      for (let k = 0; k < n; k += 1) if (!livre(x + Math.cos((k / n) * VOLTA) * v, y + Math.sin((k / n) * VOLTA) * v)) return false
    }
    return true
  }
  /** Põe a peça se ela couber inteira no campo. */
  const plantar = (nome, x, y, giro = 0, tam = 1, folga = 0.3) => {
    const r = raioDe(nome) * tam
    if (!cabe(x, y, r + folga)) return false
    por(nome, x, y, giro, tam)
    reservar(x, y, r * 0.85)
    return true
  }
  /** Peça comprida: a pintada deitada ou a em pé, com o giro que sobra, para a luz dela não rodar junto. */
  const deitar = (nome, x, y, giro, tam, folga) => {
    let g = ((giro % Math.PI) + Math.PI) % Math.PI
    if (g >= Math.PI * 0.75) g -= Math.PI
    const emPe = g >= Math.PI / 4
    return plantar(`${nome}${emPe ? 90 : 0}`, x, y, emPe ? g - Math.PI / 2 : g, tam, folga)
  }
  /** Chama `f(x, y, q)` num ponto de cada casa de uma grade; `q(k)` são as sortes daquele lugar. */
  const espalhar = (n, passo, solto, f) => {
    const ate = Math.ceil(borda / passo)
    for (let j = -ate; j * passo < altura + borda; j += 1) for (let i = -ate; i * passo < largura + borda; i += 1) {
      const q = (k) => sorte(n, i, j, k, semente)
      const [x, y] = [(i + 0.5 + (q(90) - 0.5) * solto) * passo, (j + 0.5 + (q(91) - 0.5) * solto) * passo]
      // Quanto mais longe da cidade, mais vazio, e o que há vem em manchas: de longe, coisa espalhada por igual vira bolinha.
      const fora = foraDoMapa(x, y)
      if (fora > 0 && q(92) > mistura(0.8, 0.16, Math.sqrt(fora / borda)) * (0.75 + ruido(x * 0.016 + n, y * 0.016) * 2.6)) continue
      if (livre(x, y)) f(x, y, q)
    }
  }
  /** Água chama água, e pedra que cai cai em chuva: há lugares cheios e lugares vazios, nunca um a cada tanto. */
  const emManchas = (x, y, n) => 0.95 + ruido(x * 0.017 + n, y * 0.017 + n) * 3.2
  const emVolta = (x, y, r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r]

  if (deFerro) {
    const imas = pedrasMagneticas()
    pocas()
    crateras()
    mastros()
    arcos(imas)
    moitasDeEspinho(imas)
    jardinsDeFerro()
    sucatas()
  } else {
    oasis()
    if (t.caravana) caravana()
    ossadas()
  }
  if (agua) margens()
  plantas()

  // ---------------------------------------------------------------- deserto

  /** Onde havia roça: um olho d'água com palmeiras e hortas, ou só um poço. */
  function oasis() {
    espalhar(551, 27, 0.75, (x, y, q) => {
      if (q(0) > t.oasis * emManchas(x, y, 7)) return
      const raio = [mistura(6, 12, q(1) ** 1.3), 6.5, 5].find((r) => cabe(x, y, r + 1))
      if (!raio || q(2) > 0.3 + t.oasis * 0.5) {
        poco(x, y, q)
        return
      }
      enfeites.push({ tipo: 'oasis', x: curto(x), y: curto(y), raio: curto(raio), jeito: Math.floor(q(3) * 1000) })
      // As hortas primeiro, juntas de um lado; o palmeiral fecha do outro.
      const lado = q(4) * VOLTA
      for (let k = 0; k < 2 + Math.floor(raio / 3); k += 1) canteiros(...emVolta(x, y, raio * 0.86, lado + (k - 1) * (5 / raio)), lado + (k - 1) * (5 / raio), q(10 + k))
      const quantas = Math.round(raio * 3)
      for (let k = 0; k < quantas; k += 1) {
        const [px, py] = emVolta(x, y, raio * mistura(0.58, 1.02, q(140 + k)), lado + Math.PI + (q(100 + k) + q(180 + k) - 1) * 3.6)
        if (q(220 + k) < 0.78) plantar(`palmeira${k % 2}`, px, py, 0, mistura(0.6, 1.2, q(260 + k)), -0.5)
        else plantar('arbusto1', px, py, 0, 1.1, 0)
      }
      reservar(x, y, raio)
    })
  }
  /** Uma horta pequena: duas ou três tiras verdes viradas para a água. */
  function canteiros(x, y, giro, h) {
    const [w, d] = [mistura(2.6, 3.8, h), mistura(3, 4.4, sorte(552, Math.round(x), Math.round(y)))]
    if (!cabe(x, y, comprimento(w, d) / 2 - 0.3)) return
    const n = h < 0.5 ? 2 : 3
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    const em = (u, v) => [curto(x + u * co - v * si), curto(y + u * si + v * co)]
    for (let k = 0; k < n; k += 1) {
      const [v0, v1] = [-d / 2 + (k * d) / n, -d / 2 + ((k + 0.86) * d) / n]
      const cantos = [em(-w / 2, v0), em(w / 2, v0), em(w / 2, v1), em(-w / 2, v1)]
      enfeites.push({ tipo: 'canteiro', x: curto((cantos[0][0] + cantos[2][0]) / 2), y: curto((cantos[0][1] + cantos[2][1]) / 2), cantos, jeito: Math.floor(sorte(553, Math.round(x), Math.round(y), k) * 3) })
    }
    reservar(x, y, comprimento(w, d) / 2)
  }
  function poco(x, y, q) {
    if (!cabe(x, y, 3)) return
    plantar('poco', x, y)
    for (let k = 0; k < 4; k += 1) {
      const a = ((k + q(20 + k) * 0.7) / 4) * VOLTA
      const [px, py] = emVolta(x, y, 2.6, a)
      if (k === 1) canteiros(...emVolta(x, y, 3.4, a), a, q(5))
      else if (q(30 + k) < 0.7) plantar(`palmeira${k % 2}`, px, py, 0, 0.85, 0)
    }
  }

  /** Uma trilha que sai da estrada e vai até a borda do mapa, com a fila de camelos nela e as tendas ao lado. */
  function caravana() {
    const folga = 1.6
    let melhor = null
    const saidas = estradas.flatMap((l) => { const m = medirLinha(l); return Array.from({ length: Math.ceil(m.total / 9) }, (_, k) => m.em(k * 9)) })
    saidas.forEach(([x, y], k) => {
      for (let v = 0; v < 12; v += 1) {
        const a = ((v + sorte(561, k, v, semente)) / 12) * VOLTA
        const torce = (sorte(562, k, v, semente) - 0.5) * 0.05
        const linha = []
        let [px, py, rumo] = [x, y, a]
        for (let s = 0; s < 110; s += 2) {
          [px, py] = [px + Math.cos(rumo) * 2, py + Math.sin(rumo) * 2]
          rumo += torce + ruido(s * 0.06 + k, v) * 0.16
          if (foraDoMapa(px, py) > borda) break
          const naEstrada = s < 6
          if (!naEstrada && !cabe(px, py, folga)) {
            linha.length = 0
            break
          }
          if (s >= 4) linha.push([px, py])
        }
        if (linha.length > 9 && (!melhor || linha.length > melhor.length)) melhor = linha
      }
    })
    if (!melhor) return
    const m = medirLinha(melhor)
    // Aos pedaços: quem só viu um trecho da trilha leva só esse trecho.
    for (let s = 0; s < m.total - 1; s += 5) {
      const pedaco = [0, 1.75, 3.5, 5.2].map((v) => m.em(Math.min(m.total, s + v)).map(curto))
      enfeites.push({ tipo: 'trilha', x: pedaco[1][0], y: pedaco[1][1], a: pedaco[0], b: pedaco[3], linha: pedaco })
      const [[ax, ay], [bx, by]] = [m.em(s), m.em(Math.min(m.total, s + 1))]
      const l = comprimento(bx - ax, by - ay) || 1
      const lado = Math.round(s / 5) % 2 ? 1.5 : -1.5
      plantar('estaca', ax - ((by - ay) / l) * lado, ay + ((bx - ax) / l) * lado, 0, 1, 0)
    }
    const quantos = Math.min(6, Math.floor((m.total - 8) / 3.6))
    const comeca = mistura(4, Math.max(4, m.total - quantos * 3.6 - 3), 0.55)
    for (let k = 0; k < quantos; k += 1) {
      const s = comeca + k * 3.6 + sorte(563, k, semente) * 0.7
      const [[ax, ay], [bx, by]] = [m.em(s), m.em(s + 1)]
      const giro = Math.atan2(by - ay, bx - ax)
      const quarto = ((Math.round(giro / (Math.PI / 2)) % 4) + 4) % 4
      por(`camelo${quarto * 90}`, ax, ay, Math.atan2(Math.sin(giro - quarto * (Math.PI / 2)), Math.cos(giro - quarto * (Math.PI / 2))), 1)
    }
    // As tendas de quem descansa, à beira da trilha.
    for (let k = 0, postas = 0; k < 24 && postas < 3; k += 1) {
      const [[ax, ay], [bx, by]] = [m.em(m.total * 0.25 + k * 1.3), m.em(m.total * 0.25 + k * 1.3 + 1)]
      const l = comprimento(bx - ax, by - ay) || 1
      const lado = (k % 2 ? 1 : -1) * mistura(4.2, 6.5, sorte(564, k, semente))
      if (plantar(`tenda${postas % 2}`, ax - ((by - ay) / l) * lado, ay + ((bx - ax) / l) * lado, (sorte(565, k, semente) - 0.5) * 0.9, 1, 0.6)) postas += 1
    }
    melhor.forEach(([x, y]) => reservar(x, y, 1.7))
  }

  function ossadas() {
    espalhar(571, 19, 0.8, (x, y, q) => {
      if (q(0) > t.ossadas * 1.35) return
      const s = q(1)
      if (s < 0.2) {
        if (deitar('ossada', x, y, q(2) * 3, mistura(0.75, 1.35, q(3)))) return
      } else if (s < 0.32) plantar('caveira', x, y, (q(2) - 0.5) * 1.2, mistura(0.9, 1.2, q(3)))
      else if (s < 0.45) {
        // A ruína: o toco de uma torre, ou só os muros, com a areia por cima.
        const comTorre = q(4) < 0.5 && plantar('torreEmRuina', x, y, 0, 0.9)
        for (let k = 0; k < 5; k += 1) {
          const [px, py] = emVolta(x, y, mistura(comTorre ? 4 : 1.5, 5.5, q(20 + k)), ((k + q(10 + k) * 0.6) / 5) * VOLTA)
          plantar(`muroEmRuina${k % 2}`, px, py, (q(30 + k) - 0.5) * 0.9, 1, 0)
        }
      } else afloramento('arenito', 3, x, y, q)
    })
  }

  // ---------------------------------------------------------------- areia de ferro

  function pedrasMagneticas() {
    const postas = []
    espalhar(581, 31, 0.7, (x, y, q) => {
      if (q(0) > t.imas * 1.6 || !cabe(x, y, 4)) return
      const giro = q(1) * Math.PI
      if (!deitar(`ima${Math.floor(q(2) * 2)}x`, x, y, giro, mistura(0.95, 1.3, q(3)))) return
      postas.push({ x: curto(x), y: curto(y), giro, forca: mistura(0.75, 1.1, q(4)) })
    })
    // No parque ela é a atração: procura-se até achar onde cabe uma.
    if (t.imas > 0) jardins.forEach((caixa, n) => {
      for (let v = 0; v < 90; v += 1) {
        const [x, y] = [mistura(caixa[0], caixa[2], sorte(582, n, v, semente)), mistura(caixa[1], caixa[3], sorte(583, n, v, semente))]
        const giro = sorte(584, n, v, semente) * Math.PI
        if (!deitar(`ima${n % 2}x`, x, y, giro, 0.8, 0.8)) continue
        postas.push({ x: curto(x), y: curto(y), giro, forca: 0.6 })
        return
      }
    })
    return postas
  }

  /** De um polo ao outro: tufos de espinhos ao longo das linhas de campo, altos nos polos e ralos no meio do arco. */
  function arcos(imas) {
    if (t.espinhos <= 0) return
    imas.forEach((ima, n) => {
      const acha = (k, v) => sorte(591, Math.round(ima.x), Math.round(ima.y), k, v)
      for (const lado of [0, Math.PI]) {
        const [x, y] = emVolta(ima.x, ima.y, RAIO_DO_IMA + 2.1, ima.giro + lado)
        plantar(`ourico${n % 2 ? 0 : 2}`, x, y, 0, mistura(0.7, 1, acha(1, lado)) * (0.7 + t.espinhos * 0.5), 0)
      }
      ARCOS.forEach((R, v) => {
        if (v === 3 && t.espinhos < 0.4) return
        for (const p of arcoDoIma(ima, R * ima.forca, 1.45)) {
          const h = acha(p.k, v + 5)
          if (h > (0.55 + t.espinhos * 0.85) * (1 - v * 0.09)) continue
          tufo(p.x + (acha(p.k, v + 20) - 0.5) * 0.35, p.y + (acha(p.k, v + 30) - 0.5) * 0.35, p.giro, mistura(1.75, 0.85, p.meio ** 0.6) * (1 - v * 0.1) * (0.75 + t.espinhos * 0.5))
        }
      })
    })
  }
  /** Um tufo: três a seis agulhas saindo do mesmo pé, deitadas para onde o campo puxa. */
  function tufo(x, y, giro, tam) {
    if (!cabe(x, y, 0.75 * tam + 0.35)) return
    enfeites.push({ tipo: 'puas', x: curto(x), y: curto(y), giro: curto(giro), tam: curto(tam) })
  }

  /** Ouriços e lâminas em grupos, longe das pedras: um grande, os filhotes em volta e todos puxados para o mesmo lado. */
  function moitasDeEspinho(imas) {
    if (t.espinhos <= 0) return
    espalhar(601, 13.5, 0.85, (x, y, q) => {
      // Vêm em manchas, com areia vazia entre elas.
      if (q(0) > t.espinhos * (0.85 + ruido(x * 0.035 + 11, y * 0.035) * 3.4)) return
      let [perto, puxa] = [48, ruido(x * 0.02, y * 0.02 + 30) * 9]
      for (const m of imas) {
        const d = comprimento(m.x - x, m.y - y)
        if (d < perto) [perto, puxa] = [d, Math.atan2(m.y - y, m.x - x)]
      }
      // De vez em quando, um gigante.
      const grande = mistura(0.85, 2.3, q(1) ** 2) * (0.75 + t.espinhos * 0.5)
      if (q(2) < 0.62) plantar(`ourico${Math.floor(q(3) * 3)}`, x, y, 0, grande)
      else plantar(`lamina${Math.floor(q(3) * 3)}`, x, y, (q(4) - 0.5) * 0.7, grande)
      const n = 5 + Math.floor(q(5) * 7)
      for (let k = 0; k < n; k += 1) {
        // O grupo se estica no rumo do ímã.
        const [a, r] = [q(10 + k) * VOLTA, grande * 1.2 + mistura(0.6, 4.4, q(30 + k))]
        const [u, v] = [Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.62]
        const [px, py] = [x + u * Math.cos(puxa) - v * Math.sin(puxa), y + u * Math.sin(puxa) + v * Math.cos(puxa)]
        const s = q(50 + k)
        if (s < 0.3) plantar(`ourico${k % 3}`, px, py, 0, mistura(0.32, 0.8, q(70 + k)), 0)
        else tufo(px, py, puxa + (q(60 + k) - 0.5) * 0.7, mistura(0.7, 1.6, q(70 + k)))
      }
    })
  }

  /** Entre os caminhos do parque sobra pouco chão: touceiras miúdas, bem juntas. */
  function jardinsDeFerro() {
    for (const [x0, y0, x1, y1] of jardins) for (let j = 0; y0 + j * 3.4 < y1; j += 1) for (let i = 0; x0 + i * 3.4 < x1; i += 1) {
      const q = (k) => sorte(606, Math.round(x0) + i, Math.round(y0) + j, k, semente)
      const [x, y] = [x0 + (i + q(1)) * 3.4, y0 + (j + q(2)) * 3.4]
      if (q(0) > t.espinhos * (1.1 + ruido(x * 0.09, y * 0.09) * 2.4)) continue
      if (q(3) < 0.5) plantar(`${q(4) < 0.7 ? 'ourico' : 'lamina'}${Math.floor(q(5) * 3)}`, x, y, 0, mistura(0.4, 1.15, q(6) ** 2), 0)
      for (let k = 0; k < 3; k += 1) tufo(...emVolta(x, y, mistura(0.8, 2.2, q(20 + k)), q(10 + k) * VOLTA), ruido(x * 0.05, y * 0.05) * 9 + q(30 + k) * 0.8, mistura(0.6, 1.2, q(40 + k)))
    }
  }

  function pocas() {
    espalhar(611, 25, 0.7, (x, y, q) => {
      if (q(0) > t.oasis * emManchas(x, y, 7)) return
      const raio = [mistura(3, 6.4, q(1) ** 1.5), 3, 2].find((r) => cabe(x, y, r + 0.8))
      if (!raio) return
      enfeites.push({ tipo: 'poca', x: curto(x), y: curto(y), raio: curto(raio), jeito: Math.floor(q(3) * 1000) })
      const n = Math.round(raio * 1.5)
      for (let k = 0; k < n; k += 1) {
        const [px, py] = emVolta(x, y, raio * mistura(0.95, 1.2, q(40 + k)), ((k + q(20 + k) * 0.8) / n) * VOLTA)
        if (q(60 + k) < 0.7) plantar(`${q(70 + k) < 0.55 ? 'metalica' : 'espinheiro'}${k % 2}`, px, py, 0, mistura(0.6, 1.05, q(80 + k)), 0)
      }
      reservar(x, y, raio)
    })
  }

  function crateras() {
    espalhar(621, 39, 0.8, (x, y, q) => {
      if (q(0) > t.ossadas * emManchas(x, y, 29)) return
      const raio = [mistura(3.6, 7, q(1)), 3.6].find((r) => cabe(x, y, r + 0.6))
      if (!raio) return
      enfeites.push({ tipo: 'cratera', x: curto(x), y: curto(y), raio: curto(raio), jeito: Math.floor(q(3) * 1000) })
      if (q(4) < 0.6) plantar(`escoria${Math.floor(q(5) * 2)}`, x, y, (q(6) - 0.5) * 0.8, mistura(0.6, 1, q(7)))
      reservar(x, y, raio)
    })
  }

  /** Mastros com para-raios em volta da cidade: é neles que a tempestade cai. */
  function mastros() {
    espalhar(631, 15, 0.5, (x, y, q) => {
      if (q(0) > 0.75 || cabe(x, y, 11)) return
      plantar('paraRaio', x, y, 0, 1.5, 1.2)
    })
  }

  function sucatas() {
    espalhar(641, 18, 0.8, (x, y, q) => {
      if (q(0) > t.ossadas * 1.3) return
      const s = q(1)
      if (s < 0.22) deitar('sucata', x, y, q(2) * 3, mistura(0.7, 1.15, q(3)))
      else if (s < 0.5) {
        deitar('placa', x, y, q(2) * 3, mistura(0.75, 1.1, q(3)))
        for (let k = 0; k < 3; k += 1) if (q(20 + k) < 0.6) deitar('chapa', ...emVolta(x, y, mistura(3, 4.6, q(30 + k)), q(40 + k) * VOLTA), q(50 + k) * 3, mistura(0.5, 0.9, q(60 + k)))
      } else if (s < 0.62) plantar('engrenagem', x, y, (q(2) - 0.5) * 0.9, mistura(0.8, 1.6, q(3)))
      else afloramento('escoria', 2, x, y, q)
    })
  }

  // ---------------------------------------------------------------- os dois

  /** A rocha que o vento descobriu: uma grande e as lascas dela. */
  function afloramento(nome, quantas, x, y, q) {
    plantar(`${nome}${Math.floor(q(2) * quantas)}`, x, y, (q(3) - 0.5) * 0.9, mistura(1, 2.1, q(4) ** 1.6))
    const n = 2 + Math.floor(q(5) * 5)
    for (let k = 0; k < n; k += 1) plantar(`${nome}${k % quantas}`, ...emVolta(x, y, mistura(1.8, 4.2, q(20 + k)), q(30 + k) * VOLTA), (q(40 + k) - 0.5) * 1.2, mistura(0.3, 0.8, q(50 + k)), 0)
  }

  /** Rio e canal no deserto têm horta e palmeira; no ferro, junco de metal. */
  function margens() {
    espalhar(651, 3.4, 0.8, (x, y, q) => {
      const d = -agua(x, y)
      if (d < 0.5 || d > 8.5 || q(0) > (d < 4.5 ? 0.75 : 0.4) * (0.4 + t.plantas)) return
      if (deFerro) plantar(q(1) < 0.6 ? 'metalica0' : 'espinheiro1', x, y, 0, mistura(0.45, 0.85, q(2)), 0)
      else if (q(1) < 0.55) plantar(`palmeira${Math.floor(q(3) * 2)}`, x, y, 0, mistura(0.65, 1.1, q(2)), 0)
      else if (q(1) < 0.72) canteiros(x, y, q(3) * 3, q(4))
      else plantar('arbusto1', x, y, 0, 1, 0)
    })
  }

  function plantas() {
    if (t.plantas <= 0) return
    const passo = 4.6
    espalhar(661, passo, 0.9, (x, y, q) => {
      const h = q(0)
      const junta = ruido(x * 0.06 + 40, y * 0.06) * 0.8 + ruido(x * 0.02, y * 0.02 + 9) * 0.6
      if (h > t.plantas * 2 * (0.13 + Math.max(-0.1, junta) * 0.85)) return
      const [s, tam] = [q(1), q(2)]
      if (deFerro) plantar(s < 0.5 ? `espinheiro${Math.floor(q(3) * 2)}` : s < 0.86 ? `metalica${Math.floor(q(3) * 2)}` : 'acacia2', x, y, 0, s < 0.86 ? mistura(0.5, 1.15, tam) : mistura(0.6, 0.85, tam))
      else if (s < 0.2) plantar(`acacia${Math.floor(q(3) * 3)}`, x, y, 0, mistura(0.6, 1.1, tam))
      else if (s < 0.46) plantar(`cacto${Math.floor(q(3) * 3)}`, x, y, 0, mistura(0.6, 1.15, tam))
      else if (s < 0.53) plantar(`palmeira${Math.floor(q(3) * 2)}`, x, y, 0, mistura(0.75, 1.1, tam))
      else plantar(`arbusto${Math.floor(q(3) * 2)}`, x, y, 0, mistura(0.6, 1.3, tam))
    })
  }
}

/** Raio de chão que um enfeite do terreno ocupa; `null` se ele não é do terreno. É o que o teste mede contra a cidade. */
export function chaoDoEnfeite(e) {
  if (e.raio && /^(oasis|poca|cratera)$/.test(e.tipo)) return e.raio
  if (e.tipo === 'puas') return 0.6 * e.tam
  const nome = e.peca && e.peca.replace(/x?\d+$/, '')
  return nome && /^(cacto|acacia|arbusto|arenito|caveira|ossada|tenda|camelo|estaca|ourico|lamina|ima|escoria|placa|chapa|sucata|engrenagem|espinheiro|metalica|paraRaio)$/.test(nome) ? (RAIO[nome] || 1) * e.tam * 0.75 : null
}
