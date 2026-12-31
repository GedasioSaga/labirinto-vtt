/**
 * QUINTAL: a vida das cunhas, dos fundos, dos pátios e do campo em volta. Pura e com semente, como `cidade.js`:
 * cada coisa nasce do lugar dela (a casa, o ponto da grade), nunca de uma fila, para um gesto num canto não
 * trocar o quintal do outro. Nada daqui se grava nem segura passo: é só o que se vê.
 */
import { CASA, FORA, LIVRE, MURO, RESERVADO, RUA, caixaDosPontos, cantosDoRetangulo, comprimento, curto, dentroDoContorno, entre, mistura, naMalha, novaMalha, pontoMaisPerto, sorte, varrerContorno, varrerLinha } from './contas.js'
import { FALESIA, LARGURA_DA_AREIA, PRAIA, aguaEm, beiraEm, campoDoEstado, rumoDoMar } from './agua.js'
import { vidaDoParque } from './formatos/parque.js'
import { cantosDaCasa, casasDoChao, linhaDaRua, lugarDaCasa, partesDaMuralha, raioDoMarco, tamanhoDaCasa, tracosDaMuralha } from './cidade.js'
import { viradaPara } from './porto.js'
import { marcarOAlto, vidaDoAlto } from './altas/vidaDoAlto.js'
import { estiloDe } from './branca/estiloBranco.js'
import { marcarNoQuintal } from './grandes/vistaDasGrandes.js'
import { arvoreDoSul, vidaBranca } from './branca/vidaBranca.js'
import { terrasDoEstado } from './ilhas/terras.js'
import { marcarOImperio } from './imperio/obstaculos.js'
import { arvoreDoImperio, vidaDoImperio } from './imperio/vidaDoImperio.js'
import { plantador, semSebe } from './chao/chaoDaCena.js'
import { campoDe, plantaDoCampo, vontadeDeMata } from './terreno/campos.js'
import { terrenoDe } from './terreno/escolhasDoTerreno.js'
import { plantaDoTerreno, vidaDoTerreno } from './terreno/vidaDoTerreno.js'

const VOLTA = Math.PI * 2
const COPAS = ['copa0', 'copa1', 'copa2', 'copa3']
const COPAS_GRANDES = ['copa4', 'copa5', 'copa6']
const MOITAS = ['moita0', 'moita0', 'moita1', 'moita2']
/** A maior chance de uma árvore nascer num ponto da grade: a de dentro do bairro. */
const MAIOR_VONTADE = 0.62
/** Na areia a árvore da cidade é rala. */
const VONTADE_NA_AREIA = 0.3
/** O meio de um controle que vai de nenhum a muito: é o de fábrica, e não muda nada. */
const MEIO = 0.5
/** Diâmetro pintado de cada peça que muda de tamanho, em quadrados. */
const DIAMETRO = { copa0: 3.1, copa1: 3.1, copa2: 3.1, copa3: 3.2, copa4: 5.5, copa5: 5.5, copa6: 4.7, moita0: 1.6, moita1: 2, moita2: 1.1 }
/** Meio quadrado da malha que é água ou beira: nada de quintal ali. */
const AGUA = 6

/** Os quadradinhos da malha que são mar ou beira. Guardado pela água: um gesto em terra não refaz a conta do mapa inteiro. */
const molhados = new WeakMap()
function molhadosDe(campo, M) {
  let feito = molhados.get(campo)
  if (feito) return feito
  feito = new Uint8Array(M.m.length)
  for (let q = 0; q < feito.length; q += 1) {
    const [x, y] = [((q % M.L) + 0.5) / 2, (Math.floor(q / M.L) + 0.5) / 2]
    if (aguaEm(campo, x, y) > (beiraEm(campo, x, y) === PRAIA ? -LARGURA_DA_AREIA - 0.4 : -1.9)) feito[q] = 1
  }
  molhados.set(campo, feito)
  return feito
}

/** A torre do sino pede uma praça grande, e a feira não encosta nela. */
const [PRACA_COM_TORRE, LONGE_DA_TORRE] = [6.7, 4.2]

/** `enfeites`: tudo com `tipo`, `x` e `y`; é a mesma lista para o mestre e, recortada pelo que ela viu, para a jogadora. */
/** Onde não se planta: a roça nem nasce. */
const SEM_ROCA = ['neve', 'pantano']

export function quintais(estado) {
  const M = novaMalha([0, 0, estado.largura, estado.altura])
  const marca = (codigo) => (q) => { M.m[q] = codigo }
  for (const b of estado.bairros) varrerContorno(M, b.contorno, marca(LIVRE))
  for (const p of estado.pracas) varrerContorno(M, p.p, marca(RESERVADO))
  for (const r of estado.ruas) varrerLinha(M, linhaDaRua(r), r.largura / 2 + (r.beco ? 0.1 : 0.3), marca(RUA))
  for (const m of estado.muralhas) for (const linha of tracosDaMuralha(estado, m)) varrerLinha(M, linha, m.largura / 2 + 0.6, marca(MURO))
  const campo = campoDoEstado(estado)
  for (const m of estado.marcos || []) varrerLinha(M, [[m.x, m.y], [m.x, m.y]], raioDoMarco(m) + 0.4, marca(RESERVADO))
  for (const c of casasDoChao(estado)) varrerContorno(M, cantosDaCasa(c, 0.15), marca(CASA))
  if (estado.monumentos) marcarOImperio(estado, M)
  if (estado.grandes) marcarNoQuintal(estado, M, RESERVADO)
  const enfeites = []
  const terreno = terrenoDe(estado)
  const doCampo = campoDe(estado)
  const noSolo = plantador(estado)
  const por = (nome, x, y, giro = 0, tam = 1, daRua = false) => {
    const daqui = noSolo(nome, x, y, tam, daRua)
    if (daqui === false) return
    const outra = daqui !== undefined ? daqui : terreno ? plantaDoTerreno(estado, nome, x, y, tam, daRua) : doCampo && plantaDoCampo(doCampo, nome, x, y, tam)
    if (outra) [nome, tam] = outra
    enfeites.push({ tipo: 'objeto', peca: nome, x: curto(x), y: curto(y), giro: Math.round(giro * 1000) / 1000, tam: curto(tam) })
  }
  const livre = (x, y) => {
    const v = naMalha(M, x, y)
    return v === LIVRE || v === FORA
  }
  const cabeCirculo = (x, y, r) => {
    if (!livre(x, y)) return false
    for (let k = 0; k < 10; k += 1) if (!livre(x + Math.cos((k / 10) * VOLTA) * r, y + Math.sin((k / 10) * VOLTA) * r)) return false
    return r < 1.2 || cabeCirculo(x, y, r / 2)
  }
  const cabeRetangulo = (x, y, giro, w, d) => {
    const co = Math.cos(giro)
    const si = Math.sin(giro)
    for (let u = -w / 2; u <= w / 2 + 0.01; u += w / Math.ceil(w * 2)) for (let v = -d / 2; v <= d / 2 + 0.01; v += d / Math.ceil(d * 2)) if (!livre(x + u * co - v * si, y + u * si + v * co)) return false
    return true
  }
  const reservar = (P) => varrerContorno(M, P, marca(RESERVADO))
  const reservarCirculo = (x, y, r) => reservar(Array.from({ length: 10 }, (_, k) => [x + Math.cos((k / 10) * VOLTA) * r, y + Math.sin((k / 10) * VOLTA) * r]))
  const copa = (x, y, raio, h, aperto = 0.75) => {
    if (estado.relevo) {
      if (estado.relevo.feitio === 'montanha' || raio < 1.2) por(`pinheiro${Math.floor(h * 4)}`, x, y, 0, Math.min(1.2, (raio * 2) / 3.2))
      else por(COPAS[Math.floor(h * 4)], x, y, 0, Math.min(1.15, (raio * 2) / 3.1))
      reservarCirculo(x, y, raio * aperto)
      return
    }
    const doSul = estilo && arvoreDoSul(estilo, x, y, raio)
    if (doSul) {
      por(doSul.peca, x, y, 0, doSul.tam)
      reservarCirculo(x, y, raio * aperto)
      return
    }
    const daTerra = estado.monumentos && arvoreDoImperio(estado, x, y, raio, h)
    if (daTerra) {
      por(daTerra.peca, x, y, 0, daTerra.tam)
      reservarCirculo(x, y, raio * aperto)
      return
    }
    const nome = raio > 1.9 ? COPAS_GRANDES[Math.floor(h * 3)] : COPAS[Math.floor(h * 4)]
    por(nome, x, y, 0, Math.min(1.15, (raio * 2) / DIAMETRO[nome]))
    reservarCirculo(x, y, raio * aperto)
  }

  const estilo = estiloDe(estado)
  const { mata = MEIO, rochas = MEIO } = estado.jeito || {}
  if (campo) aBeira()
  if (estado.relevo) marcarOAlto(estado, M, AGUA)
  for (const p of estado.pracas) if (p.parque) vidaDoParque(p, { por, copa })
  else vidaDaPraca(p)
  estado.bairros.forEach(patios)
  // Do menor `n` para o maior: casa nova entra no fim e não rouba o quintal de quem já estava.
  if (estilo) vidaBranca(estado, estilo, { M, enfeites, por, cabeRetangulo, livre, reservar })
  else for (const c of estado.casas) fundosDaCasa(c)
  if (terreno) aoTerreno()
  if (estado.relevo) vidaDoAlto(estado, { M, enfeites, por, cabeCirculo, cabeRetangulo, reservar, reservarCirculo })
  else {
    if (estado.monumentos) vidaDoImperio(estado, (nome, x, y, giro, tam) => por(nome, x, y, giro, tam, true))
    if (!terreno && !SEM_ROCA.includes(doCampo?.qual)) lavouras()
    arvores()
  }
  return semSebe(estado, enfeites)

  /** Deserto ou areia de ferro: o campo é do terreno. O chão entre o muro e os bairros continua sendo da cidade. */
  function aoTerreno() {
    for (const m of estado.muralhas) if (m.fechada) varrerContorno(M, m.p, (q) => { if (M.m[q] === FORA) M.m[q] = LIVRE })
    // Os marcos de pedra da capital ficam rentes à estrada, do lado de fora dela.
    if (estado.monumentos) for (const r of estado.ruas) if (r.largura > 5 && !r.beco) varrerLinha(M, linhaDaRua(r), r.largura / 2 + 1.6, (q) => { if (M.m[q] === FORA) M.m[q] = RESERVADO })
    vidaDoTerreno(estado, {
      por, enfeites, livre: (x, y) => naMalha(M, x, y) === FORA, reservar: reservarCirculo,
      seco: (x, y) => naMalha(M, entre(x, 0.3, estado.largura - 0.3), entre(y, 0.3, estado.altura - 0.3)) !== AGUA,
      estradas: estado.ruas.filter((r) => !r.beco && r.praca === undefined && !r.feitio).map(linhaDaRua), meiaEstrada: Math.max(0, ...estado.ruas.map((r) => r.largura)) / 2,
      agua: campo && estado.agua.base === 'terra' ? (x, y) => aguaEm(campo, x, y) : null,
    })
  }

  /** Os marcos, e a vida da praia e do pé da falésia; o resto do quintal não chega perto da água. */
  function aBeira() {
    const molhado = molhadosDe(campo, M)
    for (let q = 0; q < molhado.length; q += 1) if (molhado[q] && M.m[q] !== CASA && M.m[q] !== RUA && M.m[q] !== MURO) M.m[q] = AGUA
    for (const m of estado.marcos || []) {
      const q = (k) => sorte(121, Math.round(m.x), Math.round(m.y), k)
      if (m.tipo === 'farol') por('farol', m.x, m.y, 0, 1.6)
      else if (m.tipo === 'moinho') enfeites.push({ tipo: 'moinho', x: m.x, y: m.y, tam: m.tam ?? 1, vira: curto(q(0) * 1.5) })
      else if (m.tipo === 'naufragio') por('naufragio', m.x, m.y, (q(0) - 0.5) * 1.2)
      else {
        por('torreEmRuina', m.x, m.y)
        for (let k = 0; k < 5; k += 1) {
          const a = ((k + q(k) * 0.6) / 5) * VOLTA
          por(k % 2 ? 'muroEmRuina0' : 'muroEmRuina1', m.x + Math.cos(a) * (3.4 + q(k + 9)), m.y + Math.sin(a) * (3.2 + q(k + 9)), (q(k + 20) - 0.5) * 0.9)
        }
      }
    }
    const noPorto = estado.ruas.filter((r) => r.feitio)
    const passo = 2.4
    for (let j = 0; j * passo < estado.altura; j += 1) {
      for (let i = 0; i * passo < estado.largura; i += 1) {
        const h = sorte(123, i, j)
        const x = (i + 0.5 + (sorte(124, i, j) - 0.5) * 0.9) * passo
        const y = (j + 0.5 + (sorte(125, i, j) - 0.5) * 0.9) * passo
        const d = aguaEm(campo, x, y)
        if (d < -LARGURA_DA_AREIA - 0.6 || d > 2.6 || naMalha(M, x, y) !== AGUA || noPorto.some((r) => pontoMaisPerto(linhaDaRua(r), x, y).d < r.largura / 2 + 2.5)) continue
        const beira = beiraEm(campo, x, y)
        if (beira === FALESIA) {
          if (d > 0.7 && h < 0.42 * (rochas / MEIO)) por(h < 0.13 ? 'rochedo1' : h < 0.3 ? 'rochaDoMar0' : 'rochaDoMar1', x, y, (sorte(127, i, j) - 0.5) * 1.2, h < 0.13 ? 0.8 : mistura(0.8, 1.7, sorte(126, i, j)))
          continue
        }
        if (beira !== PRAIA) continue
        const mar = rumoDoMar(campo, x, y)
        if (!mar) continue
        if (d < -2.2 && h < 0.3) {
          por(h < 0.15 ? 'palmeira0' : 'palmeira1', x, y, 0, mistura(0.8, 1.15, sorte(126, i, j)))
          reservarCirculo(x, y, 1)
        } else if (estilo && d < -1 && d > -2.8 && h > 0.52 && h < 0.63) enfeites.push({ tipo: 'sol', x: curto(x), y: curto(y), giro: curto(h * 40), listra: h < 0.575 })
        else if (d < -1.1 && d > -2.6 && h > 0.3 && h < 0.36) {
          const v = viradaPara('bote', Math.atan2(mar[1], mar[0]) + (h - 0.33) * 12)
          por(v.peca, x, y, v.giro)
        } else if (d < -1.4 && h > 0.36 && h < 0.42) por('rede', x, y, (sorte(127, i, j) - 0.5) * 1.4)
        else if (d < -0.6 && h > 0.42 && h < 0.52) por('pedraDaPraia', x, y, sorte(127, i, j) * VOLTA, mistura(0.5, 1, sorte(126, i, j)))
        else if (d > 0.4 && h > (rochas === MEIO ? 0.93 : 1 - 0.14 * rochas)) por('rochaDoMar0', x, y, 0, 0.9)
      }
    }
    if (rochas > MEIO) recifes(noPorto)
  }

  /** Pedras soltas mais ao largo, em grupos: o recife que o barco contorna. */
  function recifes(noPorto) {
    const passo = 4.2
    for (let j = 0; j * passo < estado.altura; j += 1) {
      for (let i = 0; i * passo < estado.largura; i += 1) {
        const grupo = sorte(128, Math.floor(i / 4), Math.floor(j / 4))
        const h = sorte(129, i, j)
        if (grupo > (rochas - MEIO) * 1.5 || h > 0.6) continue
        const [x, y] = [(i + 0.5 + (h - 0.3)) * passo, (j + 0.5 + (sorte(130, i, j) - 0.5) * 0.9) * passo]
        const d = aguaEm(campo, x, y)
        if (d < 2.8 || d > 7 || noPorto.some((r) => pontoMaisPerto(linhaDaRua(r), x, y).d < r.largura / 2 + 6)) continue
        por(h < 0.3 ? 'rochaDoMar0' : 'rochaDoMar1', x, y, (h - 0.3) * 3, mistura(0.8, 1.9, sorte(126, i, j)))
      }
    }
  }

  /** A torre do sino da vila branca, num canto da praça: o meio é do chafariz. */
  function torreDoSino(x, y, raio, h) {
    const longe = Math.min(raio * 0.66, raio - 2.6)
    const lugar = [x + Math.cos(h * VOLTA) * longe, y + Math.sin(h * VOLTA) * longe]
    enfeites.push({ tipo: 'campanario', x: curto(lugar[0]), y: curto(lugar[1]) })
    return lugar
  }

  /** Chafariz no meio, feira em volta e umas árvores na beira. */
  function vidaDaPraca(praca) {
    const [x0, y0, x1, y1] = caixaDosPontos(praca.p)
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2]
    const raio = Math.min(x1 - x0, y1 - y0) / 2
    const q = (k) => sorte(61, Math.round(x), Math.round(y), k)
    por(raio > 6 ? 'chafariz' : 'poco', x, y)
    const torre = estilo && estilo.sino && raio >= PRACA_COM_TORRE ? torreDoSino(x, y, raio, q(90)) : null
    const quantas = Math.floor(raio * 1.1)
    for (let k = 0; k < quantas; k += 1) {
      const a = ((k + q(k) * 0.5) / quantas) * VOLTA
      const r = raio * mistura(0.55, 0.72, q(20 + k))
      const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r]
      const s = q(40 + k)
      if (torre && comprimento(px - torre[0], py - torre[1]) < LONGE_DA_TORRE) continue
      if (praca.sossego && s < 0.62) por(s < 0.3 ? 'barril' : 'laranjeira', px, py, 0, 0.9)
      else if (s < 0.5) por(s < 0.25 ? 'barraca0' : 'barraca1', px, py, 0)
      else if (s < 0.62) por('carroca', px, py, (q(60 + k) - 0.5) * 0.8)
      else if (s < 0.86) por(COPAS[Math.floor(q(80 + k) * 4)], px, py, 0, 0.75)
      else por('barril', px, py)
    }
  }

  /** O miolo de 6 x 6 ou mais vira pátio calçado, com poço, estátua ou árvore; sem Pátio, vira pomar. */
  function patios(bairro) {
    const [x0, y0, x1, y1] = caixaDosPontos(bairro.contorno)
    const candidatos = []
    for (let y = Math.ceil(y0) + 2; y < y1 - 2; y += 1) {
      for (let x = Math.ceil(x0) + 2; x < x1 - 2; x += 1) {
        if (naMalha(M, x, y) !== LIVRE) continue
        // Quase todo canto reprova no círculo de 3: olhar esse primeiro poupa os outros.
        if (!circuloDoBairro(x, y, 3)) continue
        let r = 0
        while (r < 4.5 && circuloDoBairro(x, y, r + 0.5)) r += 0.5
        if (r >= 3) candidatos.push([x, y, r, sorte(63, x, y)])
      }
    }
    candidatos.sort((a, b) => b[2] - a[2] || a[3] - b[3])
    const postos = []
    for (const [x, y, r, h] of candidatos) {
      if (postos.some((p) => comprimento(p[0] - x, p[1] - y) < p[2] + r + 5)) continue
      postos.push([x, y, r])
      if (!bairro.escolhas.patio) {
        for (let k = 0; k < 4; k += 1) {
          const a = (k / 4 + h) * VOLTA
          copa(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 1.15, sorte(64, x, y, k))
        }
        continue
      }
      enfeites.push({ tipo: 'patio', x, y, raio: curto(r - 0.4), jeito: Math.floor(h * 1000) })
      if (h < 0.34) por('poco', x, y)
      else if (h < 0.5) por('estatua', x, y)
      else if (h < 0.62 && r > 3.8) por('chafariz', x, y, 0, 0.85)
      else copa(x, y, Math.min(2.6, r * 0.62), sorte(65, x, y))
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4 + h * 3) * VOLTA
        const [px, py] = [x + Math.cos(a) * (r - 0.9), y + Math.sin(a) * (r - 0.9)]
        // A quina de uma casa pode entrar no pátio entre dois pontos do círculo que o mediu; a malha, de meio quadrado, não a vê.
        if (estado.casas.some((c) => comprimento(c[1] - px, c[2] - py) < 12 && dentroDoContorno(cantosDaCasa(c), curto(px), curto(py)))) continue
        const s = sorte(66, x, y, k)
        if (s < 0.3) por('laranjeira', px, py, 0, 0.85)
        else if (s < 0.45) por('barril', px, py)
        else if (s < 0.6) deitado('troncos', px, py, a, 0.9)
      }
      reservarCirculo(x, y, r)
    }
  }
  function circuloDoBairro(x, y, r) {
    for (let k = 0; k < 12; k += 1) if (naMalha(M, x + Math.cos((k / 12) * VOLTA) * r, y + Math.sin((k / 12) * VOLTA) * r) !== LIVRE) return false
    return true
  }

  /** Peça comprida: a pintada deitada ou a em pé, com o giro que sobra; assim a luz nela erra no máximo 45 graus. */
  function deitado(nome, x, y, giro, tam = 1) {
    let g = giro % Math.PI
    if (g < -Math.PI / 4) g += Math.PI
    if (g >= (3 * Math.PI) / 4) g -= Math.PI
    por(`${nome}${g < Math.PI / 4 ? 0 : 90}`, x, y, g, tam)
  }

  /** Atrás de cada casa: o puxado, a mureta que divide os lotes, e horta, galinheiro, varal ou lenha. */
  function fundosDaCasa(casa) {
    const { x, y, giro } = lugarDaCasa(casa)
    const [w, d] = tamanhoDaCasa(casa)
    const q = (k) => sorte(71, Math.round(x * 8), Math.round(y * 8), k)
    const ate = (u, v) => [x + u * Math.cos(giro) - v * Math.sin(giro), y + u * Math.sin(giro) + v * Math.cos(giro)]
    let fundo = d / 2 + 0.2
    if (q(0) < 0.42) {
      const pw = 2 + Math.floor(q(1) * 2)
      const pd = 1.6 + q(2) * 1.4
      const u = (q(3) < 0.5 ? -1 : 1) * (w / 2 - pw / 2)
      const [px, py] = ate(u, -(d / 2 + pd / 2 + 0.2))
      if (cabeRetangulo(px, py, giro, pw - 0.2, pd - 0.3)) {
        const P = cantosDoRetangulo(px, py, giro, pw, pd + 0.4)
        enfeites.push({ tipo: 'puxado', x: curto(px), y: curto(py), cantos: P.map((p) => p.map(curto)), jeito: Math.floor(q(4) * 1000) })
        reservar(P)
        fundo += pd * (q(5) < 0.5 ? 0 : 1)
      }
    }
    if (q(6) < 0.36) {
      const u = (q(7) < 0.5 ? -1 : 1) * (w / 2 - 0.1)
      let t = 0
      while (t < 7 && livre(...ate(u, -(d / 2 + 0.4 + t)))) t += 0.25
      if (t > 1.4) {
        const [a, b] = [ate(u, -(d / 2 - 0.1)), ate(u, -(d / 2 + 0.2 + t))]
        enfeites.push({ tipo: 'mureta', x: curto((a[0] + b[0]) / 2), y: curto((a[1] + b[1]) / 2), a: a.map(curto), b: b.map(curto), sebe: q(8) < 0.4 })
        varrerLinha(M, [a, b], 0.3, marca(RESERVADO))
      }
    }
    const s = q(9)
    const coisas = s < 0.34 ? ['horta', 3, 2] : s < 0.46 ? ['galinheiro', 3, 2] : s < 0.62 ? ['troncos', 1.8, 0.9] : s < 0.74 ? ['varal', 3, 0.6] : null
    if (!coisas) return
    const [nome, cw, cd] = coisas
    for (const u of [0, (w - cw) / 2, -(w - cw) / 2]) {
      for (const vira of [0, Math.PI / 2]) {
        const longe = (vira ? cw : cd) / 2
        const [px, py] = ate(u, -(fundo + longe + 0.25))
        if (!cabeRetangulo(px, py, giro + vira, cw, cd)) continue
        deitado(nome, px, py, giro + vira)
        reservar(cantosDoRetangulo(px, py, giro + vira, cw, cd))
        return
      }
    }
  }

  /** Roças fora da cidade, viradas para a rua que passa mais perto. */
  function lavouras() {
    if (!estado.ruas.length) return
    const passo = 21
    for (let j = 0; j * passo < estado.altura; j += 1) {
      for (let i = 0; i * passo < estado.largura; i += 1) {
        const q = (k) => sorte(81, i, j, k, estado.semente)
        // Terra seca e pedra: no sul há menos roça, e a oliveira toma o lugar dela.
        if (q(0) < (estilo ? 0.62 : 0.22)) continue
        const x = (i + 0.5 + (q(1) - 0.5) * 0.3) * passo
        const y = (j + 0.5 + (q(2) - 0.5) * 0.3) * passo
        if (naMalha(M, x, y) !== FORA) continue
        let giro = 0
        let perto = 60
        for (const r of estado.ruas) {
          if (r.beco || r.praca !== undefined || r.feitio) continue
          const linha = linhaDaRua(r)
          const p = pontoMaisPerto(linha, x, y)
          if (p.d < perto) {
            perto = p.d
            giro = Math.atan2(p.y - y, p.x - x)
          }
        }
        for (const t of [1, 0.75, 0.5]) {
          const w = mistura(13, 21, q(3)) * t
          const d = mistura(11, 17, q(4)) * t
          if (!cabeRetangulo(x, y, giro, w + 2, d + 2)) continue
          const P = cantosDoRetangulo(x, y, giro, w, d)
          if (P.some(([px, py]) => naMalha(M, px, py) !== FORA)) break
          // A roça é uma colcha de tiras, cada dono com a sua planta, como nas fotos de referência.
          const tiras = 2 + Math.floor(q(5) * 3)
          for (let k = 0; k < tiras; k += 1) {
            const [u0, u1] = [k / tiras, (k + 0.94) / tiras]
            const naBeira = (a, b, u) => [curto(mistura(a[0], b[0], u)), curto(mistura(a[1], b[1], u))]
            const cantos = [naBeira(P[0], P[1], u0), naBeira(P[0], P[1], u1), naBeira(P[3], P[2], u1), naBeira(P[3], P[2], u0)]
            enfeites.push({ tipo: 'lavoura', x: curto((cantos[0][0] + cantos[2][0]) / 2), y: curto((cantos[0][1] + cantos[2][1]) / 2), cantos, jeito: Math.floor(q(10 + k) * 4), ao: false })
          }
          reservar(P)
          break
        }
      }
    }
  }

  /** Copas e moitas no que sobrou: ralas dentro do bairro, em cordão por fora da muralha e em capões no campo. */
  function arvores() {
    const passo = 2.6
    const muros = estado.muralhas.flatMap((m) => tracosDaMuralha(estado, m))
    const torres = estado.muralhas.flatMap((m) => partesDaMuralha(estado, m).torres)
    // A ilha que ele pediu coberta de mata, ou vazia, não segue o resto do mapa.
    const deMata = new Map(Object.entries(estado.ilhas || {}).filter(([, i]) => i.tem === 'mata' || i.tem === 'nada').map(([id, i]) => [Number(id), i.tem]))
    const terras = deMata.size ? terrasDoEstado(estado) : null
    for (let j = 0; j * passo < estado.altura; j += 1) {
      for (let i = 0; i * passo < estado.largura; i += 1) {
        const h = sorte(91, i, j, estado.semente)
        if (h > MAIOR_VONTADE) continue
        const x = (i + 0.5 + (sorte(92, i, j) - 0.5) * 0.9) * passo
        const y = (j + 0.5 + (sorte(93, i, j) - 0.5) * 0.9) * passo
        const onde = naMalha(M, x, y)
        if (onde !== LIVRE && (terreno || onde !== FORA)) continue
        let vontade = terreno ? VONTADE_NA_AREIA : MAIOR_VONTADE
        if (onde === FORA) {
          let doMuro = Infinity
          for (const linha of muros) doMuro = Math.min(doMuro, pontoMaisPerto(linha, x, y).d)
          const capao = sorte(94, Math.floor(x / 13), Math.floor(y / 13), estado.semente)
          vontade = doMuro > 3 && doMuro < 8 ? 0.6 : doCampo ? vontadeDeMata(doCampo, x, y, estado.semente, MAIOR_VONTADE) : capao > 0.72 ? 0.5 : 0.045
        }
        const daIlha = terras && deMata.get(terras.quem(x, y))
        vontade = daIlha === 'mata' ? MAIOR_VONTADE : daIlha === 'nada' ? 0 : Math.min(MAIOR_VONTADE, vontade * (mata / MEIO))
        if (h > vontade) continue
        const t = h / vontade
        // Na mata fechada uma copa entra na outra e não sobra chão; no resto cada árvore tem o lugar dela.
        const fechada = onde === FORA && doCampo?.qual === 'mata'
        const raio = fechada ? mistura(1.7, 2.6, t) : mistura(1, 2.5, t * t)
        if (torres.some((v) => comprimento(v.x - x, v.y - y) < v.raio + raio + 0.4)) continue
        const cabe = [raio, 1.5, 1].find((r) => r <= raio && cabeCirculo(x, y, r))
        if (cabe) copa(x, y, cabe, sorte(95, i, j), fechada ? 0.42 : 0.75)
        else if (cabeCirculo(x, y, 0.55)) {
          const nome = MOITAS[Math.floor(sorte(96, i, j) * MOITAS.length)]
          por(nome, x, y, 0, mistura(0.65, 1, sorte(97, i, j)))
        }
      }
    }
  }
}
