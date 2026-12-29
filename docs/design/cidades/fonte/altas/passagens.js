/**
 * O que a rua vira no alto. A rua guarda só os pontos do mestre; ladeira, escadaria e ponte saem de onde a linha dela
 * cruza a beira de um andar, por isso puxar o terraço refaz a escada sozinha.
 *
 * Quem não vence a passagem (dois andares de uma vez, abismo largo demais, falta de chão para a rampa) para na beira, e
 * `paradas` diz por quê.
 */
import { amostrar, comprimento, enxugar } from '../contas.js'
import { pedacoDaLinha } from '../agua.js'
import { NENHUM, andaresDoEstado, larguraDaFace, lerAndar, liquidoEm, quedaEntre, sePisa } from './andares.js'

/** Até aqui, ponte de pedra (se a rua é larga); até ali, de corda; mais que isso, a rua para. */
export const PONTE_DE_PEDRA = 26
export const PONTE_DE_CORDA = 40
const LARGA_PARA_PEDRA = 2.5
/** Desta largura em diante passa carroça: a passagem é ladeira. */
const LARGA_PARA_LADEIRA = 3
/** Quadrados de chão por quadrado de altura. */
const COMPRIDA = { ladeira: 1.7, escadaria: 0.9 }
/** Quanto a ponte entra no chão de cada lado, e quanto a escada come do andar de cima. */
const ENCONTRO = 1.2
const TOPO_DA_ESCADA = 0.5
/** Chão que precisa sobrar depois da passagem. */
const SOBRA = 0.6
const FUNDO_DA_MARGEM = 0.05
/** Ponta de rua que some menos que isto na parede é só o tremor da mão: ninguém deu por falta dela. */
const PONTA_PERDIDA = 1
/** De viés a face da parede é mais comprida: até aqui se procura o pé dela. */
const FACE_DE_VIES = 9
/** A esta distância da beira o chão já é firme, qualquer que seja o tremor dela. */
const FIRME = 0.45

export const PASSAGENS = [['auto', 'Automática'], ['ladeira', 'Ladeira'], ['escadaria', 'Escadaria']]
export const TRAVESSIAS_DO_ALTO = [['auto', 'Automática'], ['pedra', 'Pedra'], ['corda', 'Corda']]

const partes = new WeakMap()
export function partesNoAlto(estado, rua, linha) {
  const campo = andaresDoEstado(estado)
  const guardada = partes.get(rua)
  if (guardada && guardada.campo === campo) return guardada.partes
  const prontas = repartir(campo, rua, linha)
  partes.set(rua, { campo, partes: prontas })
  return prontas
}

/** Os trechos da linha por andar; `andar` 0 é vão (abismo ou líquido) e -1 é rocha. */
function trechosDaLinha(campo, linha) {
  const pontos = amostrar(linha, 0.25)
  const trechos = []
  let s = 0
  pontos.forEach((p, i) => {
    if (i) s += comprimento(p[0] - pontos[i - 1][0], p[1] - pontos[i - 1][1])
    const { nivel } = lerAndar(campo, p[0], p[1])
    const andar = nivel > 0 && !sePisa(nivel) ? -1 : nivel && liquidoEm(campo, p[0], p[1]) > FUNDO_DA_MARGEM ? 0 : nivel
    const u = trechos[trechos.length - 1]
    if (u && u.andar === andar) u.s1 = s
    else trechos.push({ andar, s0: u ? (u.s1 + s) / 2 : s, s1: s })
    if (u && u.andar !== andar) u.s1 = (u.s1 + s) / 2
  })
  return { trechos: semLascas(trechos), total: s }
}

/** A rua que só raspa a beira não muda de andar: o trecho curto entre dois iguais é do andar deles. */
const LASCA = 1.6
function semLascas(trechos) {
  const limpos = []
  for (const t of trechos) {
    const [antes, u] = [limpos[limpos.length - 2], limpos[limpos.length - 1]]
    if (antes && u && antes.andar === t.andar && t.andar > 0 && u.s1 - u.s0 < LASCA) {
      limpos.pop()
      antes.s1 = t.s1
    } else if (u && u.andar === t.andar) u.s1 = t.s1
    else limpos.push(t)
  }
  return limpos
}

function repartir(campo, rua, linha) {
  const { trechos, total } = trechosDaLinha(campo, linha)
  const pedaco = (s0, s1) => enxugar(pedacoDaLinha(linha, Math.max(0, s0), Math.min(total, s1)), 0.03)
  const [chao, lances, pontes, paradas, ligacoes] = [[], [], [], [], []]
  /** Trechos que se pisam, com o quanto cada ponta já foi comido por uma passagem. */
  const pisos = trechos.filter((t) => t.andar > 0).map((t) => ({ ...t, de: t.s0, ate: t.s1 }))
  const parou = (motivo, comprida = 0) => paradas.push({ motivo, comprida })
  /** A ponta `t` da rua não tem chão: diz a parada e se foi numa parede. */
  const naParede = (t) => {
    if (!t || t.andar > 0 || t.s1 - t.s0 <= PONTA_PERDIDA) return false
    parou(t.andar < 0 ? 'rocha' : 'semMargem')
    return t.andar < 0
  }
  if (naParede(trechos[0]) && pisos.length) comecarNoPe(pisos[0])
  for (let k = 1; k < pisos.length; k += 1) {
    const [a, b] = [pisos[k - 1], pisos[k]]
    const entreEles = trechos.filter((t) => t.andar <= 0 && t.s0 >= a.s1 - 1e-6 && t.s1 <= b.s0 + 1e-6)
    if (!entreEles.length) {
      const lance = porLance(a, b)
      if (typeof lance === 'string') {
        parou(lance)
        if (a.andar < b.andar) acabarNoPe(a)
        else comecarNoPe(b)
      } else {
        lances.push(lance)
        ligacoes.push([k - 1, k])
      }
      continue
    }
    const comprida = b.s0 - a.s1
    if (entreEles.some((t) => t.andar < 0)) {
      parou('rocha')
      acabarNoPe(a)
      comecarNoPe(b)
    } else if (a.andar !== b.andar) parou('desnivel')
    else if (comprida > PONTE_DE_CORDA) parou('largo', comprida)
    else {
      const pedida = rua.travessia && rua.travessia !== 'auto' ? rua.travessia : null
      const tipo = comprida > PONTE_DE_PEDRA ? 'corda' : pedida || (rua.largura >= LARGA_PARA_PEDRA ? 'pedra' : 'corda')
      const [daqui, dali] = [cabeceira(a.s1, -1, a.andar), cabeceira(b.s0, 1, b.andar)]
      if (!daqui || !dali) {
        parou('margem')
        continue
      }
      pontes.push({ tipo, linha: pedaco(a.s1 - daqui, b.s0 + dali), largura: rua.largura, andar: a.andar, comprida })
      ligacoes.push([k - 1, k])
      // A rua entra um pouco por baixo da cabeça da ponte: a emenda não deixa ver a grama.
      a.ate = Math.max(a.de, a.s1 - daqui + 0.5)
      b.de = Math.min(b.s1, b.s0 + dali - 0.5)
    }
  }
  if (pisos.length && naParede(trechos[trechos.length - 1])) acabarNoPe(pisos[pisos.length - 1])
  const quais = new Map()
  pisos.forEach((t, k) => {
    // Rua que só encosta num andar não é rua dele.
    if (t.ate - t.de < 0.4) return
    quais.set(k, chao.length)
    chao.push({ linha: pedaco(t.de, t.ate), andar: t.andar })
  })
  return { chao: chao.map((c) => c.linha), andares: chao.map((c) => c.andar), obras: [], travessias: [], lances, pontes, paradas, ligacoes: ligacoes.filter((l) => l.every((k) => quais.has(k))).map((l) => l.map((k) => quais.get(k))) }

  /** Rua que para numa parede para no pé dela: o calçamento não sobe pela face. */
  function comecarNoPe(t) {
    t.de = Math.max(t.de, peDaParede(t.s0, 1))
    seSobrar(t)
  }
  function acabarNoPe(t) {
    t.ate = Math.min(t.ate, peDaParede(t.s1, -1))
    seSobrar(t)
  }
  /** Rua que já nasceu em cima da face não tem pé nenhum: o toco que sobra não é rua. */
  function seSobrar(t) { if (t.ate - t.de < SOBRA) t.ate = t.de }
  function peDaParede(beira, sentido) {
    const folgas = []
    for (let anda = 0; anda < FACE_DE_VIES; anda += 0.2) {
      const v = lerAndar(campo, ...pontoEm(beira + sentido * anda))
      if (sePisa(v.nivel) && (v.acima === NENHUM || v.sobe >= larguraDaFace(quedaEntre(campo, v.acima, v.nivel)))) return beira + sentido * anda
      folgas.push(sePisa(v.nivel) ? v.sobe : 0)
    }
    // No túnel apertado nada é pé: ela para onde a parede do fundo já não está mais perto que as dos lados.
    const quase = Math.max(...folgas) * 0.85
    return beira + sentido * 0.2 * folgas.findIndex((v) => v >= quase)
  }

  /** Quanto a ponte entra no chão deste lado: de viés, ou com o rio colado na beira, ela avança até pisar firme. */
  function cabeceira(beira, sentido, andar) {
    for (let anda = ENCONTRO; anda < ENCONTRO * 4; anda += 0.2) {
      const [x, y] = pontoEm(beira + sentido * anda)
      const v = lerAndar(campo, x, y)
      if (v.nivel === andar && v.desce > FIRME && v.sobe > FIRME && liquidoEm(campo, x, y) < -FIRME) return anda
    }
    return null
  }

  /** A passagem entre dois andares que se encostam em `a.s1`, ou o motivo de não caber. */
  function porLance(a, b) {
    if (Math.abs(a.andar - b.andar) !== 1) return 'doisAndares'
    const desce = a.andar > b.andar
    const [cima, baixo] = desce ? [a, b] : [b, a]
    const queda = quedaEntre(campo, cima.andar, baixo.andar)
    const tipo = rua.passagem && rua.passagem !== 'auto' ? rua.passagem : rua.largura >= LARGA_PARA_LADEIRA ? 'ladeira' : 'escadaria'
    const beira = a.s1
    const sentido = desce ? 1 : -1
    const face = larguraDaFace(queda) + 0.25
    // De viés a face é mais comprida: a rampa vai até sair dela.
    let anda = Math.max(COMPRIDA[tipo] * queda, face)
    const teto = Math.max(16, anda * 2.2)
    while (anda < teto && !noChaoPlano(beira + sentido * anda)) anda += 0.25
    const cabeEmbaixo = desce ? baixo.ate - beira : beira - baixo.de
    const cabeEmCima = desce ? beira - cima.de : cima.ate - beira
    // De viés o topo também entra mais no andar de cima, até pisar firme.
    let come = TOPO_DA_ESCADA
    while (come < TOPO_DA_ESCADA * 6 && !firmeEmCima(beira - sentido * come)) come += 0.2
    if (anda >= teto || anda + SOBRA > cabeEmbaixo || come >= TOPO_DA_ESCADA * 6 || come + 0.3 > cabeEmCima) return 'semChao'
    const [topo, pe] = [beira - sentido * come, beira + sentido * anda]
    if (desce) {
      cima.ate = topo + 0.4
      baixo.de = pe - 0.4
    } else {
      cima.de = topo - 0.4
      baixo.ate = pe + 0.4
    }
    const p = pedaco(Math.min(topo, pe), Math.max(topo, pe))
    return { tipo, linha: desce ? p : p.reverse(), largura: rua.largura, de: cima.andar, ate: baixo.andar, queda, comprida: anda }

    function noChaoPlano(s) {
      const [x, y] = pontoEm(s)
      const v = lerAndar(campo, x, y)
      return v.nivel === baixo.andar && v.sobe >= face && v.desce > FIRME
    }
    function firmeEmCima(s) {
      const v = lerAndar(campo, ...pontoEm(s))
      return v.nivel === cima.andar && v.desce > FIRME * 0.6
    }
  }

  function pontoEm(s) {
    const p = pedacoDaLinha(linha, Math.max(0, Math.min(total - 0.02, s)), Math.min(total, Math.max(0, s) + 0.02))
    return p[0]
  }
}

const MOTIVOS = {
  doisAndares: 'A rua parou na beira: entre um andar e outro só pode haver um degrau por vez. Desvie por um terraço do meio.',
  semChao: 'A rua parou na beira: falta chão plano para a rampa descer. Puxe a rua mais de frente para o penhasco ou alargue o terraço.',
  desnivel: 'A rua parou na beira: a ponte precisa dos dois lados no mesmo andar.',
  margem: 'A rua parou na beira: a ponte precisa de chão firme dos dois lados. Puxe a rua mais de frente para o vão.',
  semMargem: 'A rua parou na beira: para virar ponte, ela precisa chegar ao chão do outro lado.',
}
const MOTIVO_DA_ROCHA = {
  montanha: 'A rua parou na serra. Para ela passar, desça o chão com o Terraço.',
  caverna: 'A rua parou na rocha. Para ela passar, cave um caminho.',
}
const SEM_CHAO_NENHUM = {
  montanha: 'Aqui não há chão para uma rua. Comece num andar da encosta.',
  caverna: 'Aqui não há chão para uma rua. Comece no chão da caverna ou cave um caminho antes.',
}

/** Por que a rua não chega a existir: nenhum pedaço dela tem onde pisar. `null` se ela existe. */
export const recusaDoAlto = (estado, rua, linha) => (partesNoAlto(estado, rua, linha).chao.length ? null : SEM_CHAO_NENHUM[estado.relevo.feitio])

/** A frase que conta o que a rua virou no alto, ou `null`. */
export function dizerDoAlto(estado, rua, linha) {
  const { lances, pontes, paradas } = partesNoAlto(estado, rua, linha)
  const parada = paradas[0]
  if (parada && parada.motivo === 'largo') return `O vão tem ${Math.round(parada.comprida)} quadrados e a ponte de corda chega a ${PONTE_DE_CORDA}: a rua parou nas duas beiras.`
  if (parada) return parada.motivo === 'rocha' ? MOTIVO_DA_ROCHA[estado.relevo.feitio] : MOTIVOS[parada.motivo]
  const fez = []
  for (const [tipo, um, muitos] of [['ladeira', 'uma ladeira', 'ladeiras'], ['escadaria', 'uma escadaria', 'escadarias']]) {
    const n = lances.filter((l) => l.tipo === tipo).length
    if (n) fez.push(n === 1 ? um : `${n} ${muitos}`)
  }
  if (pontes.length) fez.push(pontes.length === 1 ? `uma ponte de ${pontes[0].tipo}` : `${pontes.length} pontes`)
  return fez.length ? `A rua ganhou ${fez.join(' e ')}.` : null
}
