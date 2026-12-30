// A LOJA INTEIRA: o lugar, o que há na vitrine, quem está nela, as bandejas e tudo o que cada um pode fazer. `agir(mundo, acao)` devolve um
// mundo novo e o que aconteceu; o mundo antigo fica como estava, e é por isso que o Desfazer é só voltar a ele. Sem tela e sem relógio.
import { coisaDe } from './catalogo.js'
import { EVENTOS } from './jeitos.js'
import { deFabrica } from './escolhas.js'
import { sorteio, misturar } from './sorteio.js'
import { bilhete } from './bilhetes.js'
import { HUMOR_DE_SEMPRE } from './perguntas.js'
import { DELA } from './dela.js'
import { DO_MESTRE } from './domestre.js'

const BILHETES_GUARDADOS = 14
/** As cenas do protótipo: cada uma tem a sua loja, e todas começam vazias. */
export const CENAS = { praca: 'Praça do mercado', porto: 'Rua do porto', estrada: 'Pouso da estrada' }

/** As três pessoas do protótipo, com o que já trazem na mochila. */
function pessoasDeExemplo() {
  const vaga = (id, item, qtd = 1, mais = {}) => ({ id, coisa: coisaDe(item), qtd, ...mais })
  const gente = (nome, bolsa, labia, amizade, mochila) => ({ nome, bolsa, labia, amizade, mochila, dentro: true, bandeja: { leva: [], entrega: [] }, olhando: null, viu: {}, sabeSenha: false, negocio: null, acordo: null, barrado: {}, conversado: {}, esperandoMestre: null })
  return {
    garoa: gente('Garoa', 320, 4, 10, [vaga('v1', 'adaga', 1, { usa: true }), vaga('v2', 'lampiao', 1, { usa: true }), vaga('v3', 'pocaoVermelha', 2), vaga('v4', 'livroVermelho'), vaga('v5', 'anelPrata'), vaga('v6', 'queijo', 3), vaga('v7', 'ervaSeca', 2), vaga('v8', 'mapaVelho'), vaga('v9', 'seda'), vaga('v10', 'martelo')]),
    tordo: gente('Tordo', 240, 1, 0, [vaga('w1', 'espadaCurta', 1, { usa: true }), vaga('w2', 'escudo', 1, { usa: true }), vaga('w3', 'corda'), vaga('w4', 'aguardente', 2)]),
    lume: gente('Lume', 410, 6, 45, [vaga('x1', 'capuz', 1, { usa: true }), vaga('x2', 'lupa', 1, { usa: true }), vaga('x3', 'pergaminho', 4), vaga('x4', 'safira')]),
  }
}

/** A loja de fábrica: um lugar, uma prateleira e nada nela. Nome e dono ficam em branco até alguém escrever. */
export const lojaVazia = (cenario = 'feira') => ({
  cenario, fundo: null, nome: '', quem: { nome: '', imagem: null }, jeito: 'generoso', humor: HUMOR_DE_SEMPRE, noLance: false, porPagina: 24, senha: 'lua nova', proximo: 0,
  prateleiras: [{ id: 's0', nome: 'Vitrine' }], estoque: [], eventos: EVENTOS.map((e) => ({ ...e, ligado: false })), encomendas: [], fiados: [], recompra: [], caixa: { tem: 600, entrou: 0, saiu: 0 },
})

export function criarMundo({ semente = 7, cenario = 'feira', escolhas = deFabrica(), pessoas = pessoasDeExemplo() } = {}) {
  return { semente, vez: 0, dia: 1, cena: 'praca', loja: lojaVazia(cenario), outras: {}, modelos: [], pessoas, fila: Object.keys(pessoas), bilhetes: [], leilao: null, escolhas }
}
/** Um mundo já com a loja cheia de exemplos daquele lugar. */
export const mundoCheio = (o = {}) => agir(criarMundo(o), { t: 'encher' }).mundo

const ACOES = { ...DELA, ...DO_MESTRE }
/** O que vale para quem está fora da loja: entrar, e o que o mestre muda nela. */
const DE_FORA = new Set(['entrar', 'mudarPessoa'])

/** O que só ela faz passa por `quem`; o resto é do mestre ou do tempo. */
export function agir(antes, acao) {
  const faz = ACOES[acao.t]
  if (!faz) throw new Error(`ação desconhecida: ${acao.t}`)
  const mundo = structuredClone(antes)
  mundo.vez++
  const r = sorteio(misturar(mundo.semente, mundo.vez, acao.t))
  const eventos = []
  const p = acao.quem ? mundo.pessoas[acao.quem] : undefined
  const conta = (e) => eventos.push(e)
  /** `sentido` menor que 1: comentário solto não sai toda vez. Resposta de verdade sai sempre. */
  const diz = (qual, dados = {}, sentido, para = acao.quem) => {
    if (typeof sentido === 'number' && sentido < 1 && r() > sentido) return
    const texto = bilhete(r, mundo.loja.jeito, qual, dados)
    if (texto === '') return
    mundo.bilhetes.push({ texto, para, qual, vez: mundo.vez })
    eventos.push({ t: 'bilhete', qual, texto, para })
  }
  // Quem já saiu não mexe em nada: a bandeja dela não conta mais, e o que pusesse nela seria vendido duas vezes.
  const fora = p && !p.dentro && !DE_FORA.has(acao.t)
  const nao = fora ? `${p.nome} não está na loja.` : faz({ mundo, p, a: acao, r, quem: acao.quem, diz, conta })
  if (mundo.bilhetes.length > BILHETES_GUARDADOS) mundo.bilhetes = mundo.bilhetes.slice(-BILHETES_GUARDADOS)
  if (typeof nao === 'string') {
    // A recusa não muda nada, mas o bilhete dela ("faltam moedas") ainda aparece.
    const disse = eventos.filter((e) => e.t === 'bilhete')
    return { mundo: disse.length ? { ...antes, vez: mundo.vez, bilhetes: mundo.bilhetes } : antes, eventos: disse, erro: nao }
  }
  return { mundo, eventos, erro: null }
}
