/**
 * A MESA: o estado, o desfazer, o que está escolhido e o pincel na mão. Todo gesto passa por aqui; a tela e os painéis só
 * mostram. `tentar` mostra o resultado enquanto o dedo ainda arrasta; `firmar` guarda, e um gesto é sempre um desfazer só.
 */
import { acharCoisa } from './modelo.js'

export const DE_FABRICA = {
  bairro: { forma: 'mao', uso: 'simples', estilo: 'medieval', cor: null, tracado: 'torto', raio: 12, ficar: false },
  rua: { forma: 'mao', largura: 3, chao: 'paralelepipedo', feitio: '', comCasas: true, uso: 'simples', travessia: '', ficar: true },
  casa: { modelo: 'casa', loja: '', estilo: 'medieval', ima: true, ficar: true },
  arvore: { tipo: 'arvore', raio: 7, aperto: 0.55, ficar: true },
  muro: { forma: 'mao', ficar: false },
  agua: { que: 'rio', forma: 'mao', raio: 5, beira: 'praia', ficar: false },
  gente: { faz: 'mais', quantos: 2, raio: 8, npc: 'n1', ficar: true },
  apagar: { so: 'verde', raio: 7, ficar: true },
  /** Aumentar ou diminuir um bairro que já existe: `faz` 1 junta, 0 tira. */
  forma: { id: 0, faz: 1, raio: 8, ficar: true },
}
const PASSOS_GUARDADOS = 200
/** Acima disto o gesto não se mostra enquanto arrasta: só quando ele solta, para a mão não engasgar. */
const CARO = 130
/** Até aqui o gesto se mostra com o dedo andando; acima, só quando ele para um instante. O contorno segue o dedo sempre. */
const LEVE = 9
const [RESPIRO, PARADO] = [45, 80]

export function criarMesa() {
  let estado = null
  let provisorio = null
  let volta = []
  let ida = []
  let escolha = []
  let quarteirao = null
  let pincel = 'cursor'
  let tentando = { fazer: null, marcado: 0, custo: 0, ultimo: 0, pedido: 0, feito: null }
  const opcoes = structuredClone(DE_FABRICA)
  const ouvintes = []
  const avisar = (oQue, dados = {}) => { for (const f of ouvintes) f(oQue, dados) }
  const semTentativa = () => { cancelAnimationFrame(tentando.marcado); tentando = { fazer: null, marcado: 0, custo: tentando.custo, ultimo: 0, pedido: 0, feito: null } }
  const vivas = (refs) => refs.filter((r) => acharCoisa(estado, r))

  function comecar(novo, { guardar = false } = {}) {
    semTentativa()
    if (guardar && estado) { volta.push({ estado, escolha }); ida = [] } else { volta = []; ida = [] }
    provisorio = null
    estado = novo
    escolha = []
    quarteirao = null
    avisar('estado', { tudo: true })
  }
  /** Um passo da cidade pronta: não conta como gesto dele. */
  function acrescentar(novo, efeito) {
    estado = novo
    avisar('estado', { efeito })
  }

  function tentar(fazer) {
    tentando.fazer = fazer
    tentando.pedido = performance.now()
    if (!tentando.marcado) tentando.marcado = requestAnimationFrame(rodar)
  }
  function rodar() {
    tentando.marcado = 0
    const { fazer, custo, ultimo, pedido } = tentando
    if (!fazer || custo > CARO) return
    const agora = performance.now()
    if (agora - ultimo < RESPIRO || (custo > LEVE && agora - pedido < PARADO)) { tentando.marcado = requestAnimationFrame(rodar); return }
    const desde = performance.now()
    const r = fazer(estado)
    tentando.fazer = null
    tentando.feito = [fazer, r]
    if (r || provisorio) { provisorio = r ? r.estado : null; avisar('estado', { provisorio: true }) }
    tentando.ultimo = performance.now()
    tentando.custo = tentando.ultimo - desde
  }
  /** Guarda o gesto. `gesto`: o nome dele, para os desafios; `escolher: false` deixa a escolha como estava. */
  function firmar(fazer, { gesto = '', efeito, escolher = true, naoDeu, diz } = {}) {
    const { feito } = tentando
    const r = feito && feito[0] === fazer ? feito[1] : fazer(estado)
    const mostrava = provisorio !== null
    semTentativa()
    provisorio = null
    if (!r) {
      if (mostrava) avisar('estado')
      if (naoDeu) avisar('recado', { texto: naoDeu, ruim: true })
      return null
    }
    const antes = estado
    volta.push({ estado, escolha })
    if (volta.length > PASSOS_GUARDADOS) volta.shift()
    ida = []
    estado = r.estado
    if (escolher) { escolha = r.refs; quarteirao = null } else escolha = vivas(escolha)
    avisar('estado', { efeito, gesto, antes, refs: r.refs })
    const frase = typeof diz === 'function' ? diz(r) : diz
    if (frase) avisar('recado', { texto: frase })
    return r
  }
  function largarTentativa() {
    semTentativa()
    if (!provisorio) return
    provisorio = null
    avisar('estado')
  }
  function trocar(de, para) {
    largarTentativa()
    const v = de.pop()
    if (!v) return
    para.push({ estado, escolha })
    const mapaNovo = v.estado.largura !== estado.largura
    estado = v.estado
    escolha = vivas(v.escolha)
    quarteirao = null
    avisar('estado', { tudo: mapaNovo, gesto: 'desfazer' })
  }
  function escolherCoisas(refs, q = null) {
    escolha = refs
    quarteirao = q
    avisar('escolha')
  }
  function pegar(qual, campos) {
    if (campos) Object.assign(opcoes[qual], campos)
    largarTentativa()
    pincel = qual
    if (qual !== 'cursor' && qual !== 'forma') { escolha = []; quarteirao = null }
    avisar('pincel')
  }
  const mudarOpcao = (campos) => { Object.assign(opcoes[pincel], campos); avisar('pincel') }

  return {
    /** Há um gesto no dedo que o mapa ainda não mostra. */
    get atrasada() { return Boolean(tentando.fazer) },
    comecar, acrescentar, tentar, firmar, largarTentativa, escolher: escolherCoisas, pegar, mudarOpcao, opcoes,
    desfazer: () => trocar(volta, ida), refazer: () => trocar(ida, volta), recado: (texto, ruim) => avisar('recado', { texto, ruim }),
    /** O último ponto clicado no mapa: é ali que a rua se divide. */
    ondeClicou: null,
    escutar: (f) => ouvintes.push(f),
    get estado() { return provisorio || estado }, get firme() { return estado }, get escolha() { return escolha }, get quarteirao() { return quarteirao }, get pincel() { return pincel },
    get podeDesfazer() { return volta.length > 0 }, get podeRefazer() { return ida.length > 0 },
  }
}
