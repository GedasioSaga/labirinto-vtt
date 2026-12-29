/**
 * OS GESTOS DO ALTO: o Terraço, que puxa a beira de um andar, sobe, desce e faz andar novo; o Cavar, que alarga a caverna,
 * abre túnel e tapa; e o que a cidade inteira escolhe (neve, o que há no fundo, escuridão). Mesma forma dos outros gestos.
 * O traço do mestre vira mais uma forma do relevo; sai só a casa que a mudança alcança, e o chão novo se enche em volta.
 */
import { caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, entre, enxugar, medirLinha, pontoMaisPerto } from '../contas.js'
import {
  apagar, avisoDasPresas, cantosDaCasa, casaNoChao, ehEscavada, encherVazios, encherZona, estaAberta, lugarDaCasa, meioDaFrente, mudarRua, porBairro, porMuralha, porRua, semMudar, sortearDeNovo, zonaDoGesto,
} from '../cidade.js'
import { pedacoDaLinha } from '../agua.js'
import { comEspacoNaRua } from '../gestosDaAgua.js'
import { linhaDaRua, partesDaRua } from '../ruas.js'
import { ABISMO, ANDAR_MAIS_ALTO, ROCHA, andarDoContorno, andarNoPonto, andaresDoEstado, lerAndar, naFace, proibeCasa, sePisa } from './andares.js'
import { casasSemCaminho, redeDasRuas } from './conferirAlto.js'
import { PASSEIO_DA_PORTA, inteiraNaRocha } from './escavadas.js'
import { dizerDoAlto, recusaDoAlto } from './passagens.js'

/** O traço que puxa a beira começa até esta distância dela. */
const PERTO_DA_BEIRA = 5
/** O começo do puxão é mais largo que a ponta: a beira nova sai arredondada, e não como um dedo. */
const OMBROS = [[1, 1], [0.6, 1.3], [0.3, 1.65]]
/** Chão novo mais longe que isto de uma rua ganha um beco. */
const LONGE_DA_RUA = 9
const BECO_NOVO = { largura: 2, chao: 'terra-batida' }
const RUA_DO_TUNEL = { largura: 2.6, chao: 'paralelepipedo' }
/** O túnel nunca é mais fino que a rua dele com a face das duas paredes. */
const TUNEL_MAIS_FINO = 9
const MARCOS_SEM_PENHASCO = ['menagem', 'sineira', 'vigia', 'fornalha', 'claraboia']
const NOMES_DOS_MARCOS = { menagem: 'A torre do castelo', sineira: 'A torre do sino', vigia: 'Uma torre de vigia', fornalha: 'Uma fornalha', mina: 'A mina', claraboia: 'O poço de luz' }
/** Muro com menos chão que isto embaixo não fecha nada: é menos que um portão estreito. */
const MENOR_MURO = 3
/** Quanto a ponta do muro cortado entra na parede. */
const PE_NA_ROCHA = 1
/** Ponta cortada mais curta que isto cabe embaixo da torre da quina: duas torres, ali, nasceriam uma em cima da outra. */
const TOCO = PE_NA_ROCHA + 2.2

export const O_QUE_O_TERRACO_FAZ = [['puxar', 'Puxar a beira'], ['subir', 'Subir'], ['descer', 'Descer'], ['novo', 'Andar novo']]
export const O_QUE_O_CAVAR_FAZ = [['alargar', 'Alargar'], ['tunel', 'Túnel'], ['tapar', 'Tapar']]

/**
 * O gesto de todas as cidades e, depois, a conferência da porta: becos refeitos, passagens que mudaram e bairros um em
 * cima do outro podem tirar a rua da frente de uma casa vizinha, e casa sem rua sai.
 */
const comPorta = (gesto) => (estado, ...args) => {
  const r = gesto(estado, ...args)
  if (r.estado === estado) return r
  const { trechos } = redeDasRuas(r.estado)
  const sem = r.estado.casas.filter((c) => !estaAberta(c) && !temRuaNaPorta(r.estado, trechos, c))
  if (!sem.length) return r
  const fora = new Set(sem.map((c) => lugarDaCasa(c).n))
  const novas = new Set(r.nasceu)
  return { ...r, estado: { ...r.estado, casas: r.estado.casas.filter((c) => !fora.has(lugarDaCasa(c).n)) }, saiu: [...r.saiu, ...[...fora].filter((n) => !novas.has(n))], nasceu: r.nasceu.filter((n) => !fora.has(n)) }
}

export const GESTOS_DO_ALTO = {
  porTerreno: comPorta(porTerreno),
  porBairro: comPorta((estado, ...args) => comEspacoNaRua(porBairro(estado, ...args))),
  apagar: comPorta(apagar),
  sortearDeNovo: comPorta(sortearDeNovo),
  encherVazios: comPorta(encherVazios),
  porMuralha: comPorta(porMuralha),
  porRua: comPorta((estado, traco, jeito) => {
    // Fora do mapa não há andar nenhum: o traço que saiu dele para na moldura.
    const noMapa = ([x, y]) => [entre(x, 0.3, estado.largura - 0.3), entre(y, 0.3, estado.altura - 0.3)]
    const r = porRua(estado, traco.map(noMapa), jeito)
    if (r.estado === estado) return r
    const rua = r.estado.ruas.find((v) => v.id === r.id)
    const recusa = recusaDoAlto(r.estado, rua, linhaDaRua(rua))
    return recusa ? semMudar(estado, recusa) : { ...r, nota: dizerDoAlto(r.estado, rua, linhaDaRua(rua)) }
  }),
  mudar(estado, tipo, id, muda) {
    if (tipo === 'cidade') return mudarOAlto(estado, muda)
    // A rua muda de passagem ou de ponte no mesmo lugar.
    if (tipo === 'rua') return mudarARua(estado, id, muda)
    return null
  },
}
const mudarARua = comPorta(mudarRua)

/** Neve, o que há no fundo, a escuridão e a força da luz. O lago e a lava dividem o mesmo leito: nenhuma casa se mexe. */
function mudarOAlto(estado, muda) {
  if (!Object.keys(muda).some((k) => estado[k] !== muda[k])) return semMudar(estado)
  return { ...semMudar(estado), estado: { ...estado, ...muda } }
}

/** Um traço no relevo. `faz` é uma das opções das duas listas de cima. */
export function porTerreno(estado, traco, { faz, tamanho = 12 } = {}) {
  let p = enxugar(traco, 0.5).map(([x, y]) => [curto(entre(x, 0, estado.largura)), curto(entre(y, 0, estado.altura))])
  if (p.length < 2) p = [p[0], [curto(p[0][0] + 0.1), p[0][1]]]
  const pedido = FAZ[faz](estado, andaresDoEstado(estado), p, tamanho / 2)
  if (typeof pedido === 'string') return semMudar(estado, pedido)
  const r = comOChao(estado, pedido.formas, pedido)
  if (r.estado === estado) return r
  if (!pedido.rua) return comOAvisoDasIlhadas(estado, r)
  const comRua = porRua(r.estado, daRuaMaisPerto(r.estado, pedido), RUA_DO_TUNEL)
  return comOAvisoDasIlhadas(estado, { estado: comRua.estado, saiu: [...r.saiu, ...comRua.saiu], nasceu: [...r.nasceu, ...comRua.nasceu], avisos: [...r.avisos, ...comRua.avisos], nota: 'Túnel aberto, com uma rua no meio.' })
}

/**
 * O gesto pode cortar um caminho do mestre, mas não calado. Conta a casa sem caminho agora cujo lugar tinha um antes: na
 * cidade que ainda não tem saída, ou no canto que o mestre nunca ligou, nada foi cortado.
 */
function comOAvisoDasIlhadas(antes, r) {
  const semCaminho = casasSemCaminho(r.estado)
  const ilhadas = semCaminho.length - casasSemCaminho(antes, semCaminho).length
  if (!ilhadas) return r
  return { ...r, avisos: [...r.avisos, `${ilhadas === 1 ? '1 casa ficou' : `${ilhadas} casas ficaram`} sem caminho até ${r.estado.muralhas.length ? 'o portão' : 'a saída do mapa'}: puxe uma rua para ligar os dois lados.`] }
}

/** A rua do túnel começa na rua que já existe mais perto da boca dele, se dá para ir reto até lá. */
function daRuaMaisPerto(estado, { rua, andar }) {
  const campo = andaresDoEstado(estado)
  let perto = null
  for (const r of estado.ruas) {
    const { chao, andares } = partesDaRua(estado, r)
    chao.forEach((l, k) => {
      const v = pontoMaisPerto(l, ...rua[0])
      if (andares[k] === andar && (!perto || v.d < perto.d)) perto = v
    })
  }
  if (!perto || perto.d < 1 || perto.d > 40 || !caminhoLivre(campo, [perto.x, perto.y], rua[0], andar)) return rua
  return [[perto.x, perto.y], ...rua]
}

function caminhoLivre(campo, a, b, andar) {
  const passos = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]))
  for (let k = 1; k < passos; k += 1) if (proibeCasa(campo, a[0] + ((b[0] - a[0]) * k) / passos, a[1] + ((b[1] - a[1]) * k) / passos, andar)) return false
  return true
}

const FAZ = {
  puxar(estado, campo, p, raio) {
    const { nivel, desce, abaixo, sobe, acima } = lerAndar(campo, ...p[0])
    if (Math.min(desce, sobe) > PERTO_DA_BEIRA) return 'Comece o traço na beira de um andar: é ela que você puxa.'
    const [alto, baixo] = desce < sobe ? [nivel, abaixo] : [acima, nivel]
    const longe = Math.min(desce, sobe)
    const total = medirLinha(p).total
    if (total < 2) return 'Puxe a beira para um dos lados: para baixo o andar avança, para cima ele recua.'
    // Para o lado baixo o andar de cima avança; para o alto, é o de baixo que entra por ele.
    const avanca = lerAndar(campo, ...p[p.length - 1]).nivel <= baixo
    const formas = OMBROS.map(([ate, larga], k) => ({ andar: avanca ? alto : baixo, p: k ? comeco(p, total * ate) : p, raio: Math.max(raio * larga, k ? longe + 1 : 0) }))
    return { formas, andar: avanca ? alto : baixo }
  },
  subir(estado, campo, p, raio) {
    const { nivel } = lerAndar(campo, ...p[0])
    if (nivel >= ANDAR_MAIS_ALTO) return nivel > ANDAR_MAIS_ALTO ? 'Aqui já é a serra. Use Descer para abrir chão nela.' : `Este já é o andar mais alto: são ${ANDAR_MAIS_ALTO} no máximo.`
    return { formas: [{ andar: nivel + 1, p, raio }], andar: nivel + 1 }
  },
  descer(estado, campo, p, raio) {
    const { nivel } = lerAndar(campo, ...p[0])
    if (nivel === ABISMO) return 'Aqui já é o abismo: não dá para descer mais.'
    // Da serra se desce para o andar mais alto da encosta, seja ele qual for.
    const andar = nivel > ANDAR_MAIS_ALTO ? Math.max(1, ...estado.relevo.formas.map((f) => f.andar).filter(sePisa)) : nivel - 1
    return { formas: [{ andar, p, raio }], andar }
  },
  novo(estado, campo, p) {
    const [x0, y0, x1, y1] = caixaDosPontos(p)
    if (p.length < 3 || x1 - x0 < 8 || y1 - y0 < 8) return 'O contorno ficou pequeno demais: um andar precisa de pelo menos 8 x 8 quadrados.'
    const embaixo = andarDoContorno(campo, p)
    if (embaixo >= ANDAR_MAIS_ALTO) return `Este já é o andar mais alto: são ${ANDAR_MAIS_ALTO} no máximo.`
    return { formas: [{ andar: embaixo + 1, p }], andar: embaixo + 1 }
  },
  alargar(estado, campo, p, raio) {
    const andar = chaoVizinho(campo, p)
    return andar ? { formas: [{ andar, p, raio }], andar } : 'Comece perto da caverna: o que se cava precisa ligar com o chão que já existe.'
  },
  tunel(estado, campo, p, raio) {
    const andar = chaoVizinho(campo, p)
    if (!andar) return 'Comece o túnel no chão da caverna ou num outro túnel.'
    if (medirLinha(p).total < 8) return 'O túnel ficou curto demais: puxe pelo menos 8 quadrados.'
    return { formas: [{ andar, p, raio: Math.max(raio, TUNEL_MAIS_FINO / 2) }], andar, rua: p }
  },
  tapar: (estado, campo, p, raio) => ({ formas: [{ andar: ROCHA, p, raio }], andar: ROCHA }),
}

/** O andar em que se cava: o do chão onde o traço começa ou, na rocha, o do chão mais perto. */
function chaoVizinho(campo, p) {
  for (const ponto of p) {
    const { nivel, abaixo, desce } = lerAndar(campo, ...ponto)
    if (sePisa(nivel)) return nivel
    if (nivel === ROCHA && desce < 12 && sePisa(abaixo)) return abaixo
  }
  return null
}

function comeco(p, ate) {
  const medida = medirLinha(p)
  const n = Math.max(2, Math.ceil(ate / 1.5))
  return Array.from({ length: n + 1 }, (_, k) => medida.em(Math.min(medida.total, (ate * k) / n)).map(curto))
}

/** O relevo com as formas novas, e a cidade acertada em volta delas. */
function comOChao(estado, formas, { andar }) {
  let { proximo } = estado
  const novas = formas.map((f) => ({ id: proximo++, ...f }))
  const comRelevo = { ...estado, proximo, relevo: { ...estado.relevo, formas: [...estado.relevo.formas, ...novas] } }
  const traco = novas[0].p
  const raio = Math.max(...novas.map((f) => f.raio || 0))
  const caixa = caixaDosPontos(traco, raio + 6)
  const [antes, campo] = [andaresDoEstado(estado), andaresDoEstado(comRelevo)]
  const mudou = pontosMudados(antes, campo, [caixa[0], caixa[1], Math.min(caixa[2], estado.largura), Math.min(caixa[3], estado.altura)])
  if (!mudou.length) return semMudar(estado, 'Aqui o chão já está assim.')

  const avisos = []
  let base = comRelevo
  const marcos = (estado.marcos || []).filter((m) => !marcoFica(antes, m) || marcoFica(campo, m) || !avisos.push(`${NOMES_DOS_MARCOS[m.tipo]} perdeu o chão e saiu.`))
  if (marcos.length < (estado.marcos || []).length) base = { ...base, marcos }
  base = semMurosEnterrados(semPracasPartidas(base, campo, avisos), antes, campo, avisos)

  const { trechos } = redeDasRuas(base)
  const VIZINHO = 24
  const naZona = (x, y) => x > caixa[0] - VIZINHO && x < caixa[2] + VIZINHO && y > caixa[1] - VIZINHO && y < caixa[3] + VIZINHO
  const [saiu, presas] = [[], []]
  const andares = new Map(base.bairros.map((b) => [b.id, b.andar]))
  const casas = base.casas.filter((c) => {
    const { x, y, bairro } = lugarDaCasa(c)
    // Mais longe a mudança só chega pela rua: a escada que se mexeu leva a frente de quem dava para ela.
    if (!naZona(x, y)) return true
    const noChao = ehEscavada(c) ? inteiraNaRocha(cantosDaCasa(c, -0.12), (u, v) => andarNoPonto(base.relevo, u, v) === ROCHA) : casaNoChao(campo, c, andares.get(bairro))
    if (noChao && temRuaNaPorta(base, trechos, c)) return true
    if (estaAberta(c)) {
      if (!noChao) presas.push(c)
      return true
    }
    saiu.push(c)
    return false
  })
  base = { ...base, casas }
  avisos.push(...avisoDasPresas('O penhasco', presas), ...ruasQueParam(estado, base))
  const bairros = crescerNoChaoNovo(base, campo, mudou, andar, novas)
  if (bairros) base = { ...base, bairros }

  const nasceu = []
  const encher = (e, linha, alcance) => {
    const r = encherZona(e, zonaDoGesto(saiu, linha, alcance), caixaDosPontos(linha, alcance + 6))
    nasceu.push(...r.nasceu)
    return r.estado
  }
  const fora = saiu.map((c) => lugarDaCasa(c).n)
  const beco = sePisa(andar) && caminhoDoChaoNovo(base, campo, mudou, andar)
  if (beco) {
    const r = porRua(base, beco, BECO_NOVO)
    fora.push(...r.saiu)
    nasceu.push(...r.nasceu)
    base = r.estado
  }
  base = encher(base, traco.length > 1 ? traco : [traco[0], traco[0]], raio + 5)
  const saiuDeVez = new Set(fora)
  const semBairro = !fora.length && !nasceu.length && sePisa(andar) && !mudou.some(([x, y]) => base.bairros.some((b) => dentroDoContorno(b.contorno, x, y)))
  return { estado: base, saiu: fora, nasceu: nasceu.filter((n) => !saiuDeVez.has(n)), avisos, ...(semBairro ? { nota: 'O chão mudou, mas nenhum bairro chega até aqui. Contorne um para nascerem casas.' } : null) }
}

/** Os pontos da malha que trocaram de andar, de dois em dois quadrados. */
function pontosMudados(antes, campo, [x0, y0, x1, y1]) {
  const pontos = []
  for (let y = Math.max(0.5, Math.floor(y0) + 0.5); y < y1; y += 1.5) for (let x = Math.max(0.5, Math.floor(x0) + 0.5); x < x1; x += 1.5) {
    const era = lerAndar(antes, x, y).nivel
    const { nivel } = lerAndar(campo, x, y)
    if (era !== nivel) pontos.push([x, y, nivel])
  }
  return pontos
}

function marcoFica(campo, { tipo, x, y }) {
  if (tipo === 'mina') return naFace(campo, x, y)
  if (!MARCOS_SEM_PENHASCO.includes(tipo)) return true
  const { nivel } = lerAndar(campo, x, y)
  return sePisa(nivel) && !proibeCasa(campo, x, y, nivel)
}

/** Praça em dois andares não é praça: sai com a rua em volta dela. */
function semPracasPartidas(estado, campo, avisos) {
  const partidas = estado.pracas.filter(({ p }) => {
    const andar = lerAndar(campo, ...p[0]).nivel
    return !sePisa(andar) || p.some(([x, y]) => proibeCasa(campo, x, y, andar))
  })
  if (!partidas.length) return estado
  avisos.push('A praça perdeu o chão plano e saiu.')
  const quais = new Set(partidas.map((v) => v.id))
  return { ...estado, pracas: estado.pracas.filter((v) => !quais.has(v.id)), ruas: estado.ruas.filter((r) => !quais.has(r.praca)) }
}

/** O muro perde o pedaço que a rocha ou o vão tomou, com o portão que estava nele; o que ainda tem chão fica. */
function semMurosEnterrados(estado, antes, campo, avisos) {
  let { proximo } = estado
  const muralhas = estado.muralhas.flatMap((m) => {
    const linha = m.fechada ? [...m.p, m.p[0]] : m.p
    const { total, em } = medirLinha(linha)
    const passos = Math.ceil(total * 2)
    const passo = total / passos
    const pisa = (c, k) => sePisa(lerAndar(c, ...em(Math.min(total - 1e-6, k * passo))).nivel)
    const chao = Array.from({ length: passos + 1 }, (_, k) => pisa(campo, k))
    const ficam = chao.map((tem, k) => tem || !pisa(antes, k))
    if (ficam.every(Boolean)) return [m]
    let pedacos = []
    ficam.forEach((fica, k) => {
      if (fica && (!k || !ficam[k - 1])) pedacos.push([k, k])
      else if (fica) pedacos[pedacos.length - 1][1] = k
    })
    // Na volta fechada, o começo e o fim do traço são o mesmo pedaço.
    const daVolta = m.fechada && pedacos.length > 1 && ficam[0] && ficam[passos] ? pedacos.pop() : null
    pedacos = pedacos.map(([a, b], i) => (!i && daVolta ? [daVolta, [a, b]] : [[a, b]]))
      .filter((partes) => partes.reduce((s, [a, b]) => s + chao.slice(a, b + 1).filter(Boolean).length, 0) * passo >= MENOR_MURO)
    avisos.push(pedacos.length ? 'A muralha perdeu o pedaço que ficou sem chão.' : 'Uma muralha ficou sem chão e saiu.')
    return pedacos.map((partes, i) => {
      const p = partes.flatMap(([a, b], k) => pedacoDaLinha(linha, Math.max(0, a * passo - (k ? 0 : PE_NA_ROCHA)), Math.min(total, b * passo + (k < partes.length - 1 ? 0 : PE_NA_ROCHA))).slice(k ? 1 : 0))
      return { ...m, id: i ? proximo++ : m.id, p: semTocos(enxugar(p, 0.3), partes[0][0] > 0, partes[partes.length - 1][1] < passos).map((v) => v.map(curto)), fechada: false }
    })
  })
  return muralhas.some((m, i) => m !== estado.muralhas[i]) || muralhas.length < estado.muralhas.length ? { ...estado, proximo, muralhas } : estado
}

/** `noComeco` e `noFim` dizem que pontas foram cortadas. */
function semTocos(p, noComeco, noFim) {
  const curta = (a, b) => comprimento(a[0] - b[0], a[1] - b[1]) < TOCO
  const de = noComeco && p.length > 2 && curta(p[0], p[1]) ? 1 : 0
  const ate = noFim && p.length - de > 2 && curta(p[p.length - 1], p[p.length - 2]) ? p.length - 1 : p.length
  return p.slice(de, ate)
}

function temRuaNaPorta(estado, trechos, casa) {
  const [x, y] = meioDaFrente(estado, casa)
  const limite = ehEscavada(casa) ? PASSEIO_DA_PORTA : 1.2
  return trechos.indice.perto([x - 5, y - 5, x + 5, y + 5]).some((t) => distanciaAoTrecho(x, y, ...t.a, ...t.b) - t.r <= limite)
}

/** A rua que perdeu a passagem com este gesto diz por quê; uma frase basta. */
function ruasQueParam(antes, depois) {
  for (const rua of depois.ruas) {
    const quantas = partesDaRua(depois, rua).paradas.length
    if (quantas && quantas > (antes.ruas.includes(rua) ? partesDaRua(antes, rua).paradas.length : 0)) return [dizerDoAlto(depois, rua, linhaDaRua(rua))]
  }
  return []
}

/** O bairro mais perto do chão novo cresce até ele; `null` quando já o cobre ou não há bairro por perto. */
function crescerNoChaoNovo(estado, campo, mudou, andar, formas) {
  const novo = mudou.filter(([, , nivel]) => nivel === andar)
  if (!sePisa(andar) || !novo.length) return null
  // O bairro que ficou sem casa nenhuma no andar de antes passa para o de agora.
  const comCasa = new Set(estado.casas.map((c) => lugarDaCasa(c).bairro))
  const bairros = estado.bairros.map((b) => (comCasa.has(b.id) || !novo.some(([x, y]) => dentroDoContorno(b.contorno, x, y)) ? b : { ...b, andar: andarDoContorno(campo, b.contorno) }))
  const deles = bairros.filter((b) => b.andar === andar)
  const soltos = novo.filter(([x, y]) => !deles.some((b) => dentroDoContorno(b.contorno, x, y)))
  if (soltos.length < novo.length * 0.25) return bairros
  let melhor = null
  for (const b of deles) for (const [x, y] of soltos) {
    const { d } = pontoMaisPerto([...b.contorno, b.contorno[0]], x, y)
    if (d < 7 && (!melhor || d < melhor.d)) melhor = { d, b }
  }
  if (!melhor) return bairros
  const contorno = casco([...melhor.b.contorno, ...soltos.map(([x, y]) => [curto(x), curto(y)]), ...formas[0].p.filter(([x, y]) => lerAndar(campo, x, y).nivel === andar)])
  return bairros.map((b) => (b === melhor.b ? { ...b, contorno } : b))
}

/** O contorno convexo de uma porção de pontos. */
function casco(pontos) {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const metade = (lista) => {
    const feito = []
    for (const v of lista) {
      while (feito.length > 1) {
        const [a, b] = [feito[feito.length - 2], feito[feito.length - 1]]
        if ((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0]) > 0) break
        feito.pop()
      }
      feito.push(v)
    }
    return feito.slice(0, -1)
  }
  return [...metade(p), ...metade(p.reverse())]
}

/** Da rua mais perto até o fundo do chão novo, se ele ficou longe de todas e o caminho é todo no mesmo andar. */
function caminhoDoChaoNovo(estado, campo, mudou, andar) {
  if (!estado.bairros.some((b) => b.andar === andar && mudou.some(([x, y]) => dentroDoContorno(b.contorno, x, y)))) return null
  const linhas = estado.ruas.flatMap((r) => partesDaRua(estado, r).chao.filter((_, k) => partesDaRua(estado, r).andares[k] === andar))
  let fundo = null
  for (const [x, y, nivel] of mudou) {
    if (nivel !== andar || proibeCasa(campo, x, y, andar)) continue
    let perto = null
    for (const l of linhas) {
      const v = pontoMaisPerto(l, x, y)
      if (!perto || v.d < perto.d) perto = v
    }
    if (perto && perto.d < 60 && (!fundo || perto.d > fundo.perto.d)) fundo = { p: [x, y], perto }
  }
  if (!fundo || fundo.perto.d < LONGE_DA_RUA) return null
  const { p, perto } = fundo
  return caminhoLivre(campo, [perto.x, perto.y], p, andar) ? [[perto.x, perto.y], p] : null
}
