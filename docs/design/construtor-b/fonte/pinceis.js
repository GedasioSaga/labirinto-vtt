/** O que cada pincel faz com o traço dele: do desenho do dedo ao gesto puro. A tela pergunta aqui; o robô e os botões também podem. */
import { comprimento, enxugar } from '../../cidades/fonte/contas.js'
import { areaDaCasa, hospedar, moradoresDe } from './gente.js'
import { apagarComPincel, desenharArea, encherQuarteirao, noPonto, novaAgua, novaCasa, novaRua, novoMuro, pincelNaArea, pintarGente, plantar, ruaEmCirculo, ruasEmGrade } from './gestos.js'
import { formaAMao, mudarComPincel, roda } from './geometria.js'
import { FEITIOS } from './modelo.js'

/** De quantos quadrados o fim do traço à mão tem de chegar do começo para o muro se fechar. */
const FECHA = 9
const TRACO_CURTO = 4

/** Rio, cais, píer e quebra-mar são uma linha; mar, lago e aterro são uma forma. */
export const AGUAS = { rio: ['Rio', 'linha'], lago: ['Lago', 'forma'], mar: ['Mar', 'forma'], aterro: ['Aterro', 'forma'], cais: ['Cais de pedra', 'linha'], pier: ['Píer', 'linha'], quebramar: ['Quebra-mar', 'linha'] }
const DE_LINHA = [['mao', 'À mão', 'mao'], ['reta', 'Reta', 'reta'], ['curva', 'Curva', 'curva']]
const DE_FORMA = [['mao', 'À mão', 'mao'], ['pincel', 'Pincel', 'pincel'], ['retangulo', 'Retângulo', 'retangulo'], ['circulo', 'Círculo', 'circulo'], ['pontos', 'Ponto a ponto', 'pontos']]
export function formasDo(pincel, op) {
  if (pincel === 'bairro') return [...DE_FORMA, ['quarteirao', 'Encher quarteirão', 'quarteirao']]
  if (pincel === 'rua') return [...DE_LINHA, ['grade', 'Em grade', 'grade'], ['circulo', 'Em círculo', 'circulo']]
  if (pincel === 'muro') return DE_FORMA.filter(([v]) => v !== 'pincel')
  if (pincel === 'agua') return AGUAS[op.que][1] === 'linha' ? DE_LINHA : DE_FORMA
  return []
}
/** A forma em uso, ou a primeira da lista quando a guardada não serve para o que ele escolheu agora. */
export const formaAtual = (pincel, op) => { const f = formasDo(pincel, op).map(([v]) => v); return f.includes(op.forma) ? op.forma : f[0] }
export const porCliques = (forma) => forma === 'pontos' || forma === 'curva'
export const dePassar = (pincel) => ['arvore', 'gente', 'apagar', 'forma'].includes(pincel)

/** Os pontos do desenho e se ele se fecha: serve à prévia e ao gesto. `traco`: por onde o dedo passou. */
export function desenhoDe(pincel, op, traco) {
  const forma = formaAtual(pincel, op)
  const [a, b] = [traco[0], traco.at(-1)]
  const linha = pincel === 'rua' || (pincel === 'agua' && AGUAS[op.que][1] === 'linha')
  if (forma === 'reta') return { p: [a, b], fechada: false }
  if (porCliques(forma)) return { p: traco, fechada: !linha }
  if (forma === 'retangulo' || forma === 'grade') return { p: [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], fechada: true }
  if (forma === 'circulo') return { p: roda(a[0], a[1], Math.max(1, comprimento(b[0] - a[0], b[1] - a[1])), 14), fechada: true, macia: true }
  if (forma === 'pincel') return { p: mudarComPincel(null, traco, op.raio, 1) || [], fechada: true, macia: true }
  if (linha) return { p: enxugar(traco, 1), fechada: false }
  if (pincel === 'muro') { const volta = traco.length > 8 && comprimento(a[0] - b[0], a[1] - b[1]) < FECHA; return { p: enxugar(volta ? traco.slice(0, -1) : traco, 1.4), fechada: volta } }
  return { p: traco, fechada: true, amao: true }
}

/** O gesto do traço: `(estado) => { estado, refs } | null`. */
export function gestoDe(pincel, op, traco) {
  const forma = formaAtual(pincel, op)
  const [a, b] = [traco[0], traco.at(-1)]
  if (pincel === 'arvore') return (e) => plantar(e, traco, op.raio, op.tipo, op.aperto)
  if (pincel === 'forma') return (e) => pincelNaArea(e, op.id, traco, op.raio, op.faz)
  if (pincel === 'apagar') return (e) => apagarComPincel(e, traco, op.raio, op.so)
  if (pincel === 'gente' && op.faz === 'npc') return (e) => { const ref = noPonto(e, b[0], b[1], 0.5); return ref?.tipo === 'casa' ? hospedar(e, ref.id, op.npc) : null }
  if (pincel === 'gente') return (e) => pintarGente(e, traco, op.raio, op.faz === 'mais' ? op.quantos : -op.quantos, (c) => moradoresDe(c, areaDaCasa(e, c)))
  if (pincel === 'casa') return (e) => novaCasa(e, op.modelo, a[0], a[1], { estilo: op.estilo, ima: op.ima, ...(op.loja ? { loja: op.loja } : null) })
  if (pincel === 'bairro' && forma === 'quarteirao') return (e) => encherQuarteirao(e, b[0], b[1], { uso: op.uso })
  if (traco.length < 2) return () => null
  const d = desenhoDe(pincel, op, traco)
  if (pincel === 'rua') {
    const como = { largura: op.largura, chao: op.chao, comCasas: op.comCasas, uso: op.uso, travessia: op.travessia || undefined }
    if (forma === 'grade') return (e) => ruasEmGrade(e, [...a, ...b], como)
    if (forma === 'circulo') return (e) => ruaEmCirculo(e, a[0], a[1], comprimento(b[0] - a[0], b[1] - a[1]), como)
    return (e) => novaRua(e, d.p, { ...como, reta: forma === 'reta' })
  }
  if (pincel === 'muro') return (e) => novoMuro(e, d.p, { fechada: d.fechada })
  const p = d.amao ? formaAMao(traco) : d.p
  if (pincel === 'agua') {
    if (FEITIOS[op.que]) return (e) => novaRua(e, d.p, { feitio: op.que })
    if (op.que === 'rio') return (e) => (tamanhoDe(d.p) < TRACO_CURTO ? null : novaAgua(e, d.p, { raio: op.raio, beira: op.beira, reta: forma === 'reta' }))
    return (e) => (!p || p.length < 3 ? null : novaAgua(e, p, { faz: op.que === 'aterro' ? 'terra' : 'agua', beira: op.beira, nome: AGUAS[op.que][0], reta: !d.amao && !d.macia }))
  }
  return (e) => (!p || p.length < 3 || tamanhoDe(p) < TRACO_CURTO * 3 ? null : desenharArea(e, p, { uso: op.uso, estilo: op.estilo, cor: op.cor || undefined, tracado: op.tracado, curva: Boolean(d.amao || d.macia) }))
}
const tamanhoDe = (p) => p.reduce((s, v, i) => (i ? s + comprimento(v[0] - p[i - 1][0], v[1] - p[i - 1][1]) : 0), 0)
