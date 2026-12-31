// O QUE ACONTECE: cada pino tem frases "assim que tal coisa, faça tal e tal". Aqui mora a conta: o que a frase diz em português, quando ela
// dispara e o que muda no jogo. Nada de tela, relógio ou sorteio solto. O mestre roda; a jogadora só recebe o resultado.
import { CENAS, dentroDaCaixa } from './cenas.js'
import { estadoPara } from './quemve.js'

export const SONS_DO_PINO = { sino: 'o sino', porta: 'a porta rangendo', moeda: 'moedas', sussurro: 'um sussurro', trovao: 'um trovão', achou: 'a descoberta' }

/** `campo`: o que se escolhe dentro da frase. `frase` recebe o valor já em texto. */
export const QUANDOS = {
  clicar: { nome: 'alguém tocar nele', icone: 'mao', frase: () => 'Quando alguém tocar no pino' },
  perto: { nome: 'alguém chegar perto', icone: 'pegadas', campo: 'casas', padrao: { casas: 3 }, frase: (q) => (q.casas === 0 ? 'Assim que alguém pisar nele' : `Assim que alguém chegar a ${q.casas} casa${q.casas === 1 ? '' : 's'}`) },
  entrar: { nome: 'alguém entrar na área', icone: 'porta', campo: 'area', padrao: { area: '' }, frase: (q, n) => `Assim que alguém entrar em ${n.area(q.area)}` },
  ver: { nome: 'alguém vir o pino', icone: 'olho', frase: () => 'Assim que alguém vir o pino' },
  depois: { nome: 'outro pino for usado', icone: 'passagem', campo: 'pino', padrao: { pino: '' }, frase: (q, n) => `Depois que usarem ${n.pino(q.pino)}` },
  minutos: { nome: 'passar um tempo', icone: 'relogio', campo: 'minutos', padrao: { minutos: 10 }, frase: (q) => `Depois de ${q.minutos} minuto${q.minutos === 1 ? '' : 's'} de jogo` },
  mestre: { nome: 'eu mandar', icone: 'bandeira', frase: () => 'Quando eu mandar' },
}
export const FAZERES = {
  cartao: { nome: 'mostrar o cartão', icone: 'carta', frase: () => 'mostrar o cartão' },
  foto: { nome: 'mostrar a foto na tela toda', icone: 'olho', frase: () => 'mostrar a foto na tela toda' },
  texto: { nome: 'contar o texto por partes', icone: 'pergaminho', frase: () => 'contar o texto por partes' },
  som: { nome: 'tocar um som', icone: 'sino', campo: 'som', padrao: { som: 'sino' }, frase: (f) => `tocar ${SONS_DO_PINO[f.som] ?? 'um som'}` },
  item: { nome: 'dar um item', icone: 'item', campo: 'item', padrao: { item: '' }, frase: (f) => `dar ${f.item ? `“${f.item}”` : 'um item'}` },
  porta: { nome: 'abrir uma porta', icone: 'porta', campo: 'porta', padrao: { porta: '' }, frase: (f, n) => `abrir ${n.porta(f.porta)}` },
  area: { nome: 'revelar uma área', icone: 'lua', campo: 'areaEscondida', padrao: { area: '' }, frase: (f, n) => `revelar ${n.area(f.area)}` },
  cena: { nome: 'levar para outra cena', icone: 'passagem', campo: 'cena', padrao: { cena: 'caverna' }, frase: (f) => `levar para ${CENAS[f.cena]?.nome.toLowerCase() ?? 'outra cena'}` },
  batalha: { nome: 'começar uma batalha', icone: 'espadas', frase: () => 'começar uma batalha' },
  diario: { nome: 'guardar no diário', icone: 'livro', frase: () => 'guardar no diário' },
  aparecer: { nome: 'fazer este pino aparecer', icone: 'estrela', frase: () => 'fazer este pino aparecer' },
  aviso: { nome: 'avisar só a mim', icone: 'exclamacao', frase: () => 'avisar só a mim' },
}
/** O que gasta o pino: depois disto ele conta como usado. */
const GASTAM = new Set(['item', 'porta', 'area', 'batalha'])

const f = (tipo, resto = {}) => ({ tipo, ligado: true, ...FAZERES[tipo].padrao, ...resto })
const quando = (tipo, resto = {}) => ({ tipo, ...QUANDOS[tipo].padrao, ...resto })
export const novaRegra = (q = 'clicar', faz = [f('cartao')], resto = {}) => ({ ligada: true, quando: quando(q), faz, uma: false, paraTodos: false, ...resto })

/** Os modelos prontos: cada um troca as frases do pino por estas. */
export const MODELOS = {
  bau: { nome: 'Baú', icone: 'bau', regras: () => [novaRegra('clicar', [f('cartao'), f('som', { som: 'moeda' }), f('item', { item: 'Bolsa de moedas' })], { uma: true })], pino: { depois: 'lembranca' } },
  armadilha: { nome: 'Armadilha', icone: 'armadilha', regras: () => [{ ...novaRegra('perto', [f('aparecer'), f('som', { som: 'trovao' }), f('cartao'), f('batalha'), f('aviso')], { uma: true, paraTodos: true }), quando: { tipo: 'perto', casas: 1 } }], pino: { escondido: true, acharA: 0 } },
  carta: { nome: 'Carta', icone: 'carta', regras: () => [novaRegra('clicar', [f('texto'), f('diario')])] },
  placa: { nome: 'Placa', icone: 'exclamacao', regras: () => [novaRegra('clicar', [f('cartao')])] },
  conversa: { nome: 'NPC com pergunta', icone: 'fala', regras: () => [novaRegra('clicar', [f('texto'), f('aviso')])] },
  secreta: { nome: 'Passagem secreta', icone: 'porta', regras: () => [novaRegra('clicar', [f('som', { som: 'porta' }), f('area'), f('porta', { ligado: false }), f('cartao')], { uma: true, paraTodos: true })], pino: { escondido: true, acharA: 2 } },
  altar: { nome: 'Altar', icone: 'altar', regras: () => [novaRegra('clicar', [f('som', { som: 'sussurro' }), f('texto')]), { ...novaRegra('minutos', [f('aviso')]), quando: { tipo: 'minutos', minutos: 10 } }] },
}
/** Os que vêm com a intenção, além dos modelos do botão. */
const DA_INTENCAO = {
  pista: () => [novaRegra('clicar', [f('cartao'), f('diario'), f('som', { som: 'achou' })])],
  perigo: () => [novaRegra('perto', [f('cartao'), f('som', { som: 'sino' })], { uma: true }), novaRegra()],
  passagem: () => [novaRegra('clicar', [f('som', { som: 'porta' }), f('cena')])],
  missao: () => [novaRegra('clicar', [f('texto'), f('diario')])],
  som: () => [novaRegra('perto', [f('som', { som: 'sussurro' })])],
}
export const regrasDoModelo = (id) => (DA_INTENCAO[id] ?? MODELOS[id]?.regras ?? (() => []))()
export const pinoDoModelo = (id) => MODELOS[id]?.pino ?? {}
export const novoFazer = (tipo) => f(tipo)
export const novoQuando = (tipo) => quando(tipo)

// ---------------------------------------------------------------- a frase
const juntarE = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`)
export function nomes(mapa, cena) {
  const c = CENAS[cena]
  const minusculo = (s) => s.charAt(0).toLowerCase() + s.slice(1)
  return {
    pino: (id) => (mapa.pinos[id] ? `“${mapa.pinos[id].nome || 'pino sem nome'}”` : 'outro pino'),
    porta: (id) => { const p = c.portas.find((x) => x.id === id); return p ? minusculo(p.nome) : 'uma porta' },
    area: (id) => { const a = c.areas.find((x) => x.id === id); return a ? minusculo(a.nome) : 'uma área' },
  }
}
/** A regra inteira numa frase só. Bloco desligado não entra. */
export function fraseDaRegra(regra, mapa, cena) {
  const n = nomes(mapa, cena)
  const faz = regra.faz.filter((x) => x.ligado).map((x) => FAZERES[x.tipo].frase(x, n))
  const fim = `${regra.paraTodos ? ', para todos' : ''}${regra.uma ? ', só uma vez' : ''}.`
  return `${QUANDOS[regra.quando.tipo].frase(regra.quando, n)}, ${faz.length ? juntarE(faz) : 'nada ainda'}${fim}`
}
/** O que falta escolher para a frase valer. `null`: está inteira. */
export function oQueFalta(regra, mapa, cena) {
  const c = CENAS[cena]
  if (regra.quando.tipo === 'entrar' && !c.areas.some((a) => a.id === regra.quando.area)) return 'Escolha a área.'
  if (regra.quando.tipo === 'depois' && !mapa.pinos[regra.quando.pino]) return 'Escolha o outro pino.'
  for (const x of regra.faz.filter((y) => y.ligado)) {
    if (x.tipo === 'porta' && !c.portas.some((p) => p.id === x.porta)) return c.portas.length ? 'Escolha a porta.' : 'Esta cena não tem porta.'
    if (x.tipo === 'area' && !c.areas.some((a) => a.id === x.area)) return 'Escolha a área que se revela.'
    if (x.tipo === 'item' && !x.item.trim()) return 'Escreva o nome do item.'
  }
  return null
}
/** As partes do texto: cada linha em branco separa uma da outra. */
export const partesDoTexto = (texto) => texto.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)

// ---------------------------------------------------------------- disparar
const VOLTAS = 12
const perto = (a, p) => Math.hypot(a.x - p.x, a.y - p.y)
const daCena = (mundo, cena) => mundo.mapa.ordem.map((id) => mundo.mapa.pinos[id]).filter((p) => p.cena === cena)

/** Marca coisas do jogo sem mexer no objeto antigo. */
const marcar = (jogo, chave, id, valor) => ({ ...jogo, [chave]: { ...jogo[chave], [id]: valor } })
const somar = (jogo, chave, id, quem) => { const antes = jogo[chave][id] ?? []; return antes.includes(quem) ? jogo : marcar(jogo, chave, id, [...antes, quem]) }

/** Roda uma frase do pino. Devolve o jogo novo e os efeitos, cada um com `para`: quem os recebe. */
function rodar(mundo, pino, i, quem, efeitos) {
  const regra = pino.regras[i]
  const chave = `${pino.id}.${i}`
  if (!regra.ligada || (regra.uma && mundo.jogo.disparos[chave]) || oQueFalta(regra, mundo.mapa, pino.cena)) return mundo
  let jogo = marcar(mundo.jogo, 'disparos', chave, (mundo.jogo.disparos[chave] ?? 0) + 1)
  const daqui = Object.keys(jogo.pessoas).filter((p) => jogo.pessoas[p].cena === pino.cena)
  const para = regra.paraTodos || !quem ? daqui : [quem]
  const por = (tipo, resto = {}) => efeitos.push({ tipo, pino: pino.id, quem, para, ...resto })
  let gastou = regra.uma
  for (const x of regra.faz) {
    if (!x.ligado) continue
    if (GASTAM.has(x.tipo)) gastou = true
    if (x.tipo === 'cartao' || x.tipo === 'texto' || x.tipo === 'foto') { for (const p of para) jogo = somar(jogo, 'vistos', pino.id, p); por(x.tipo) }
    else if (x.tipo === 'som') por('som', { som: x.som })
    else if (x.tipo === 'item') { const dono = quem ?? para[0]; if (dono) { const d = jogo.pessoas[dono]; jogo = marcar(jogo, 'pessoas', dono, { ...d, tem: [...d.tem, x.item.trim()] }); por('item', { item: x.item.trim(), para: [dono] }) } }
    else if (x.tipo === 'porta') { jogo = marcar(jogo, 'portas', `${pino.cena}.${x.porta}`, true); por('porta', { porta: x.porta, cena: pino.cena, para: daqui }) }
    else if (x.tipo === 'area') { jogo = marcar(jogo, 'areas', `${pino.cena}.${x.area}`, true); por('area', { area: x.area, cena: pino.cena, para: daqui }) }
    else if (x.tipo === 'cena') { for (const p of para) { const [cx, cy] = CENAS[x.cena].entrada; jogo = marcar(jogo, 'pessoas', p, { ...jogo.pessoas[p], cena: x.cena, x: cx + Object.keys(jogo.pessoas).indexOf(p) * 1.1 - 1.1, y: cy }) } por('cena', { cena: x.cena }) }
    else if (x.tipo === 'diario') { for (const p of para) if (!(jogo.diario[p] ?? []).includes(pino.id)) jogo = marcar(jogo, 'diario', p, [...(jogo.diario[p] ?? []), pino.id]); por('diario') }
    else if (x.tipo === 'aparecer') { for (const p of para) jogo = somar(jogo, 'achados', pino.id, p); por('aparecer') }
    else if (x.tipo === 'aviso') por('aviso', { para: [] })
    else por(x.tipo)
  }
  if (gastou && !jogo.usados[pino.id]) jogo = marcar(jogo, 'usados', pino.id, true)
  return { ...mundo, jogo }
}
/** Pino usado acorda quem espera por ele. O limite de voltas segura dois pinos que esperam um pelo outro. */
function corrente(mundo, antes, efeitos) {
  for (let v = 0; v < VOLTAS; v++) {
    const novos = Object.keys(mundo.jogo.usados).filter((id) => !antes[id])
    if (!novos.length) return mundo
    antes = mundo.jogo.usados
    for (const id of mundo.mapa.ordem) { const p = mundo.mapa.pinos[id]; p.regras.forEach((r, i) => { if (r.quando.tipo === 'depois' && novos.includes(r.quando.pino)) mundo = rodar(mundo, p, i, null, efeitos) }) }
  }
  return mundo
}
const doTipo = (mundo, pino, tipo, quem, efeitos, vale = () => true) => { pino.regras.forEach((r, i) => { if (r.quando.tipo === tipo && vale(r.quando)) mundo = rodar(mundo, pino, i, quem, efeitos) }); return mundo }

/**
 * Uma coisa aconteceu na mesa. Eventos: { tocar, pino, quem }, { tentar, pino, quem, resposta }, { andar, quem, x, y }, { tempo, minutos } e
 * { mandar, pino }. Devolve { mundo, efeitos }. Dispara quando algo MUDA: quem já estava perto não dispara de novo.
 */
export function acontecer(mundo, e) {
  const efeitos = []
  const antes = mundo.jogo.usados
  if (e.tipo === 'tocar' || e.tipo === 'tentar') {
    const pino = mundo.mapa.pinos[e.pino]
    if (!pino || estadoPara(mundo, pino, e.quem) === null) return { mundo, efeitos }
    if (pino.tranca && !mundo.jogo.abertos[pino.id]) {
      const { tipo, valor } = pino.tranca
      const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()
      const abre = tipo === 'item' ? mundo.jogo.pessoas[e.quem].tem.some((x) => igual(x, valor)) : e.tipo === 'tentar' && igual(e.resposta, valor)
      if (!abre) { efeitos.push({ tipo: 'trancado', pino: pino.id, quem: e.quem, para: [e.quem], jeito: tipo, errou: e.tipo === 'tentar' }); return { mundo: { ...mundo, jogo: somar(mundo.jogo, 'vistos', pino.id, e.quem) }, efeitos } }
      mundo = { ...mundo, jogo: marcar(mundo.jogo, 'abertos', pino.id, true) }
      efeitos.push({ tipo: 'destrancou', pino: pino.id, quem: e.quem, para: [e.quem] })
    }
    mundo = { ...mundo, jogo: somar(mundo.jogo, 'vistos', pino.id, e.quem) }
    mundo = doTipo(mundo, pino, 'clicar', e.quem, efeitos)
  }
  if (e.tipo === 'andar') {
    const de = mundo.jogo.pessoas[e.quem]
    const agora = { ...de, x: e.x, y: e.y }
    const via = new Set(daCena(mundo, de.cena).filter((p) => estadoPara(mundo, p, e.quem) !== null).map((p) => p.id))
    mundo = { ...mundo, jogo: marcar(mundo.jogo, 'pessoas', e.quem, agora) }
    for (const p of daCena(mundo, de.cena)) {
      if (mundo.jogo.pessoas[e.quem].cena !== de.cena) break
      const [d0, d1] = [perto(de, p), perto(agora, p)]
      if (p.escondido && p.acharA > 0 && d1 <= p.acharA && !(mundo.jogo.achados[p.id] ?? []).includes(e.quem)) {
        const antesDeAchar = mundo
        mundo = { ...mundo, jogo: somar(mundo.jogo, 'achados', p.id, e.quem) }
        if (estadoPara(mundo, p, e.quem) !== null) efeitos.push({ tipo: 'achou', pino: p.id, quem: e.quem, para: [e.quem] })
        else mundo = antesDeAchar
      }
      // Pino trancado, só do mestre ou que esta pessoa não pode ver não dispara com o passo dela. O escondido dispara: é a armadilha.
      if (p.quem.modo === 'mestre' || (!p.escondido && estadoPara(mundo, p, e.quem) === null) || (p.tranca && !mundo.jogo.abertos[p.id])) continue
      mundo = doTipo(mundo, p, 'perto', e.quem, efeitos, (q) => { const r = Math.max(0.6, q.casas); return d0 > r && d1 <= r })
      mundo = doTipo(mundo, p, 'entrar', e.quem, efeitos, (q) => { const a = CENAS[p.cena].areas.find((x) => x.id === q.area); return a && !dentroDaCaixa(a.caixa, de.x, de.y) && dentroDaCaixa(a.caixa, agora.x, agora.y) })
      if (!via.has(p.id) && estadoPara(mundo, p, e.quem) !== null) mundo = doTipo(mundo, p, 'ver', e.quem, efeitos)
    }
  }
  if (e.tipo === 'tempo') {
    const [de, ate] = [mundo.jogo.minutos, mundo.jogo.minutos + e.minutos]
    mundo = { ...mundo, jogo: { ...mundo.jogo, minutos: ate } }
    for (const id of mundo.mapa.ordem) mundo = doTipo(mundo, mundo.mapa.pinos[id], 'minutos', null, efeitos, (q) => q.minutos > de && q.minutos <= ate)
  }
  if (e.tipo === 'mandar') { const p = mundo.mapa.pinos[e.pino]; if (p) p.regras.forEach((r, i) => { if (e.regra === undefined ? r.quando.tipo === 'mestre' : i === e.regra) mundo = rodar(mundo, p, i, e.quem ?? null, efeitos) }) }
  mundo = corrente(mundo, antes, efeitos)
  return { mundo, efeitos }
}
