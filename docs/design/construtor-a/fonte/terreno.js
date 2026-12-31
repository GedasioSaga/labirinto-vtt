/**
 * OS GESTOS DO TERRENO: água, cais, muralha, praça, plantação e tudo o que se planta. Cada coisa guarda os pontos que o
 * mestre deu, e por isso continua com alças: nada vira desenho morto depois de criado.
 */
import { caixaDosPontos, comprimento, curto, distanciaAoTrecho, enxugar, ruido, sorte } from '../../cidades/fonte/contas.js'
import { tracoDaForma } from '../../cidades/fonte/agua.js'
import { linhaDoCais, linhaDoPier } from '../../cidades/fonte/ruas.js'
import { Recusa } from './mesa.js'
import { caixasDaLinha, caixasDaMudanca, folgaDaAgua, linhaDaRua, linhaDoMuro } from './cidade.js'
import { contornoDaMancha, distanciaAoContorno, juntarManchas } from './indice.js'
import { OBRAS, PLANTAS, SOLTAS } from './catalogo.js'
import { fazer } from './gestos.js'

const arredonda = (p) => p.map((v) => v.map(curto))
/** Pontos demais viram alças demais: a forma à mão guarda só os que fazem diferença. */
const TOLERANCIA_DA_FORMA = 1.6
const MENOR_AREA = 5

// ---------------------------------------------------------------- água

/** `qual`: mar, rio, lago ou terra (que tira água). Rio e pincel são linha com `raio`; os outros, contorno. */
export function porAgua(c, qual, p, { raio = 0, beira = 'praia', mao = false } = {}) {
  return fazer(c, `Pôr ${{ mar: 'mar', rio: 'rio', lago: 'lago', terra: 'terra' }[qual]}`, null, () => {
    const ordem = 1 + Math.max(0, ...[...c.mesa.t.aguas.values()].map((a) => a.ordem))
    const pontos = arredonda(mao ? enxugar(p, TOLERANCIA_DA_FORMA) : p)
    if (pontos.length < (raio ? 2 : 3)) throw new Recusa('A forma ficou pequena demais. Arraste mais longe.')
    const forma = c.mesa.poe('aguas', { qual, faz: qual === 'terra' ? 'terra' : 'agua', p: pontos, ...(raio ? { raio } : { folga: 0 }), beira, ordem })
    c.acomodar(caixasDaForma(forma))
    return forma.id
  })
}
const caixasDaForma = (forma) => (forma.raio ? caixasDaLinha(tracoDaForma(forma), forma.raio + 7) : [caixaDosPontos(tracoDaForma(forma), (forma.folga || 0) + 7)])

export function mudarAgua(c, id, partes, nome = 'Mudar a água') {
  return fazer(c, nome, null, () => {
    const antes = c.pega('aguas', id)
    const depois = c.mesa.troca('aguas', id, partes)
    c.acomodar('p' in partes && !('raio' in partes) ? caixasDaMudanca(tracoDaForma(antes), tracoDaForma(depois), folgaDaAgua(antes, depois)) : [...caixasDaForma(antes), ...caixasDaForma(depois)])
    return id
  })
}

// ---------------------------------------------------------------- cais, píer e quebra-mar

export function porObra(c, feitio, p, { largura } = {}) {
  const obra = OBRAS[feitio]
  return fazer(c, `Fazer ${obra.nome.toLowerCase()}`, null, () => {
    let pontos = enxugar(p, 0.8)
    if (feitio === 'cais') pontos = linhaDoCais(c.campo(), p, largura || obra.largura)
    else if (feitio === 'pier') pontos = linhaDoPier(c.campo(), p) || pontos
    if (!pontos || pontos.length < 2) throw new Recusa(feitio === 'cais' ? 'O cais acompanha a margem: comece e termine perto da água.' : 'Ficou curto demais. Arraste mais longe.')
    pontos = enxugar(arredonda(pontos), 0.5)
    const posta = c.mesa.poe('obras', { feitio, p: pontos, largura: largura || obra.largura, chao: obra.chao, reta: feitio !== 'quebramar', faixas: SEM_FAIXAS })
    c.acomodar(caixasDaLinha(linhaDaRua(posta), posta.largura / 2 + 3))
    return posta.id
  })
}
const SEM_FAIXAS = { e: [], d: [] }

// ---------------------------------------------------------------- muralha

export function porMuro(c, p, { largura = 2, fechada = false } = {}) {
  return fazer(c, 'Fazer a muralha', null, () => {
    const pontos = arredonda(enxugar(fechada ? [...p, p[0]] : p, 1)).slice(0, fechada ? -1 : undefined)
    if (pontos.length < (fechada ? 3 : 2)) throw new Recusa('A muralha ficou curta demais. Arraste mais longe.')
    const muro = c.mesa.poe('muros', { p: pontos, fechada, largura, cadaTorre: 20, quina: 25 })
    c.acomodar(caixasDaLinha(linhaDoMuro(muro), largura / 2 + 2))
    return muro.id
  })
}

/** Obra ou muro: largura, torres, pontos. */
export function mudarLinha(c, tabela, id, partes, nome) {
  return fazer(c, nome, null, () => {
    const linha = tabela === 'muros' ? linhaDoMuro : linhaDaRua
    const antes = c.pega(tabela, id)
    const depois = c.mesa.troca(tabela, id, partes)
    const folga = Math.max(antes.largura, depois.largura) / 2 + 4
    c.acomodar([...caixasDaLinha(linha(antes), folga), ...caixasDaLinha(linha(depois), folga)])
    return id
  })
}

/** Puxar, pôr e tirar ponto em qualquer coisa de contorno ou linha, menos rua. */
export function moverPonto(c, tabela, id, k, alvo) {
  const r = c.pega(tabela, id)
  return comPontos(c, tabela, id, r.p.map((v, i) => (i === k ? alvo.map(curto) : v)), 'Puxar o ponto')
}
export function porPonto(c, tabela, id, k, alvo) {
  const { p } = c.pega(tabela, id)
  return comPontos(c, tabela, id, [...p.slice(0, k), alvo.map(curto), ...p.slice(k)], 'Pôr um ponto')
}
export function tirarPonto(c, tabela, id, k) {
  const r = c.pega(tabela, id)
  const menor = tabela === 'areas' || (tabela === 'aguas' && !r.raio) || r.fechada ? 3 : 2
  if (r.p.length <= menor) return { ok: false, frase: `Esta forma precisa de pelo menos ${menor} pontos.` }
  return comPontos(c, tabela, id, r.p.filter((_, i) => i !== k), 'Tirar um ponto')
}
function comPontos(c, tabela, id, p, nome) {
  if (tabela === 'aguas') return mudarAgua(c, id, { p }, nome)
  if (tabela === 'areas') return mudarArea(c, id, { p }, nome)
  return mudarLinha(c, tabela, id, { p }, nome)
}

/** Entre que pontos cai este lugar da forma: é onde o ponto novo entra. */
export function ondeEntra(r, x, y, fechada) {
  let melhor = { d: Infinity, k: 1 }
  const n = r.p.length
  for (let i = 0; i < (fechada ? n : n - 1); i += 1) {
    const [a, b] = [r.p[i], r.p[(i + 1) % n]]
    const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
    if (d < melhor.d) melhor = { d, k: i + 1 }
  }
  return melhor.k
}

// ---------------------------------------------------------------- praça e plantação

/** `forma`: `{ contorno }`, `{ linha, raio }` (pincel) ou `{ quarteirao }`. O pincel que encosta numa do mesmo tipo a aumenta. */
export function porArea(c, tipo, forma, jeito = {}) {
  return fazer(c, tipo === 'praca' ? 'Fazer a praça' : 'Fazer a plantação', null, () => {
    const [vizinha] = forma.linha ? c.areas.perto(caixaDosPontos(forma.linha, forma.raio)).filter((a) => a.tipo === tipo && forma.linha.some(([x, y]) => distanciaAoContorno(a.p, x, y) < forma.raio)) : []
    const p = contornoDaForma(forma, vizinha)
    if (!p || Math.min(...[0, 1].map((e) => Math.max(...p.map((v) => v[e])) - Math.min(...p.map((v) => v[e])))) < MENOR_AREA) throw new Recusa('Ficou pequeno demais. Faça uma mancha maior.')
    if (vizinha) return trocarArea(c, vizinha, { p: arredonda(p) }).id
    const semente = c.mesa.semente * 100 + c.mesa.proximo
    const area = c.mesa.poe('areas', { tipo, p: arredonda(p), semente, ...(tipo === 'praca' ? { meio: 'chafariz', barracas: true, arvores: true } : { lavoura: 'trigo', giro: Math.round(sorte(semente, 4) * 314) / 100, cerca: true }), ...jeito })
    c.acomodar([caixaDosPontos(area.p, 2)])
    return area.id
  })
}

function contornoDaForma(forma, vizinha) {
  if (forma.quarteirao) {
    const { dentro, L, caixa } = forma.quarteirao
    const [x0, y0] = [Math.floor(caixa[0]) - 1, Math.floor(caixa[1]) - 1]
    const M = { x0, y0, L: (Math.ceil(caixa[2]) - x0 + 1) * 2, A: (Math.ceil(caixa[3]) - y0 + 1) * 2 }
    M.m = new Uint8Array(M.L * M.A)
    for (const q of dentro) M.m[(Math.floor(q / L) - y0 * 2) * M.L + (q % L) - x0 * 2] = 1
    return contornoDaMancha(M, 0.8)
  }
  if (forma.linha) return juntarManchas(vizinha ? [vizinha.p] : [], [forma])
  return forma.contorno.length > 40 ? enxugar([...forma.contorno, forma.contorno[0]], TOLERANCIA_DA_FORMA * 0.6).slice(0, -1) : forma.contorno
}

/** O pincel que come um pedaço da praça ou da plantação. */
export function comerArea(c, linha, raio) {
  return fazer(c, 'Diminuir a mancha', null, () => {
    let mexeu = 0
    for (const a of c.areas.perto(caixaDosPontos(linha, raio))) {
      if (!linha.some(([x, y]) => distanciaAoContorno(a.p, x, y) < raio)) continue
      const p = juntarManchas([a.p], [], [{ linha, raio }])
      if (p) trocarArea(c, a, { p: arredonda(p) })
      else c.mesa.tira('areas', a.id)
      mexeu += 1
    }
    if (!mexeu) throw new Recusa('Não há praça nem plantação embaixo do pincel.')
    return mexeu
  })
}

function trocarArea(c, area, partes) {
  const nova = c.mesa.troca('areas', area.id, partes)
  if (partes.p) c.acomodar([caixaDosPontos([...area.p, ...partes.p], 2)])
  return nova
}
export const mudarArea = (c, id, partes, nome = 'Mudar a mancha') => fazer(c, nome, null, () => trocarArea(c, c.pega('areas', id), partes).id)

// ---------------------------------------------------------------- plantar e tirar

/** O pincel planta: `quanto` de 0,2 (ralo) a 1,5 (fechado). Não planta em cima de rua, casa, água ou praça. */
export function plantar(c, grupo, mancha, quanto = 1) {
  return fazer(c, `Plantar ${PLANTAS[grupo].nome.toLowerCase()}`, null, () => {
    let n = 0
    for (const planta of sementeira(c, grupo, mancha, quanto, c.mesa.proximo)) {
      if (c.pisada(planta) || c.plantas.perto(caixaDaPlanta(planta)).some((o) => comprimento(o.x - planta.x, o.y - planta.y) < (o.r + planta.r) * 0.62)) continue
      c.mesa.poe('plantas', { ...planta, mao: true })
      n += 1
    }
    if (!n) throw new Recusa('Aqui não cabe mais nada: já está cheio, ou é rua, casa ou água.')
    return n
  })
}
const caixaDaPlanta = (p) => [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]

function sementeira(c, grupo, { dentro, caixa }, quanto, semente) {
  const { pecas, raio, passo } = PLANTAS[grupo]
  const lado = passo / Math.sqrt(quanto)
  const o = []
  for (let j = Math.floor(caixa[1] / lado); j * lado <= caixa[3]; j += 1) {
    for (let i = Math.floor(caixa[0] / lado); i * lado <= caixa[2]; i += 1) {
      const h = (k) => sorte(semente, i, j, k)
      const [x, y] = [(i + 0.15 + h(1) * 0.7) * lado, (j + 0.15 + h(2) * 0.7) * lado]
      if (x < 1 || y < 1 || x > c.mesa.largura - 1 || y > c.mesa.altura - 1 || !dentro(x, y)) continue
      const tam = Math.round((0.75 + h(3) * 0.5) * 100) / 100
      const peca = pecas[Math.floor(h(4) * pecas.length)]
      o.push({ grupo, peca, x: curto(x), y: curto(y), giro: Math.round(h(5) * 628) / 100, tam, r: curto((/^copa[456]/.test(peca) ? raio * 1.45 : raio) * tam) })
    }
  }
  return o
}

/** Tira do lugar só o que ele escolheu: `grupos` é um conjunto (árvore, moita, pedra…), ou nulo para tudo. */
export function arrancar(c, { dentro, caixa }, grupos) {
  return fazer(c, 'Tirar plantas', null, () => {
    let n = 0
    for (const p of c.plantas.perto(caixa)) {
      if ((grupos && !grupos.has(p.grupo)) || (!grupos && p.grupo === 'solta') || !dentro(p.x, p.y)) continue
      c.mesa.tira('plantas', p.id)
      n += 1
    }
    if (!n) throw new Recusa('Não há nada disso aqui para tirar.')
    return n
  })
}

export function porSolta(c, id, [x, y], giro = 0) {
  const s = SOLTAS.find((v) => v.id === id)
  return fazer(c, `Pôr ${s.nome.toLowerCase()}`, null, () => {
    const peca = { grupo: 'solta', qual: id, peca: s.peca, x: curto(x), y: curto(y), giro, tam: 1, r: s.raio, mao: true }
    if (c.pisada({ ...peca, r: s.raio * 0.8 })) throw new Recusa('Não cabe: há rua, casa, muro ou água aqui.')
    return c.mesa.poe('plantas', peca).id
  })
}
export const mudarPlanta = (c, id, partes, nome = 'Mudar') => fazer(c, nome, null, () => c.mesa.troca('plantas', id, { ...partes, mao: true }).id)

/** A mata do começo: moitas e copas grandes onde o ruído manda, com uma clareira perto da costa. */
export function semearMata(c, clareira) {
  const { largura, altura, semente } = c.mesa
  const mancha = { caixa: [0, 0, largura, altura], dentro: (x, y) => vontade(x, y) > sorte(semente, Math.round(x * 9), Math.round(y * 9)) }
  function vontade(x, y) {
    const longe = Math.min(1, Math.max(0, (comprimento((x - clareira[0]) / 1.25, y - clareira[1]) - 105) / 70))
    const n = ruido(x * 0.021 + semente, y * 0.021) + ruido(x * 0.06, y * 0.06 + semente) * 0.5
    return longe * Math.min(1, Math.max(0, (n + 0.16) * 3.2)) + (ruido(x * 0.05 + 80, y * 0.05) > 0.36 ? 0.1 : 0.004)
  }
  for (const [grupo, quanto] of [['arvore', 0.3], ['pedra', 0.04], ['moita', 0.07]]) {
    for (const p of sementeira(c, grupo, mancha, quanto, semente + grupo.length)) {
      if (grupo !== 'arvore' && sorte(semente, Math.round(p.x * 5), Math.round(p.y * 5)) < 0.35) continue
      if (c.pisada(p) || c.plantas.perto(caixaDaPlanta(p)).some((o) => comprimento(o.x - p.x, o.y - p.y) < (o.r + p.r) * 0.6)) continue
      c.mesa.poe('plantas', { ...p, mao: false })
    }
  }
}
