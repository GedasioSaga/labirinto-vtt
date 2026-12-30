// O que ele diz. Frase curta, do jeito dele. `{p}` é o preço, `{i}` a coisa. O jeito fala primeiro; sem frase própria, vale a de todos.
import { escolher } from './sorteio.js'

const DE_TODOS = {
  contra: ['Faço por {p}.', 'Consigo {p}. E olhe lá.', '{p}, e embrulho para você.'],
  sobe: ['Pago {p}.', 'Chego em {p}. É justo.', '{p} por isso, e já vou longe.'],
  aceita: ['Fechado. {p}.', 'Negócio feito: {p}.', 'Leve por {p}, antes que eu mude de ideia.'],
  insulto: ['Isso é uma piada?', 'Por esse preço, nem o embrulho.', 'Você quer comprar ou me ofender?'],
  forca: ['Eu ouvi da primeira vez.', 'Repetir não abaixa preço.', 'Não insista assim.'],
  ultima: ['Última palavra: {p}.', '{p}. A vela apagou, acabou a conversa.', 'É {p}, ou fica para outro dia.'],
  perdeu: ['Acabou. Hoje não vendo isso para você.', 'Guarde sua bolsa. Não tem negócio.', 'Chega. Próximo.'],
  elogio: ['Olha só, alguém que entende.', 'Obrigado. Deu trabalho, sabe?'],
  elogioFrio: ['Elogio não enche cofre.', 'Hum. Continue olhando.'],
  repetiu: ['Você já disse isso.', 'De novo?'],
  defeito: ['Tá. Eu tinha visto isso também.', 'Bom olho. Tiro um pouco por isso.'],
  defeitoFalso: ['Que defeito? Mostre.', 'Não tem nada de errado aí.'],
  lote: ['Levando mais de um, a conta muda.', 'Aí sim. Faço um agrado.'],
  loteFalso: ['Mais de um? Só vejo um na bandeja.'],
  blefe: ['Espere! Dá para melhorar.', 'Calma, calma. Volte aqui.'],
  blefeFalso: ['A porta é logo ali.', 'Vá. Eu fico com a mercadoria.'],
  periciaOtima: ['Você devia vender, não comprar. {p}.'],
  periciaBoa: ['Está bem, me convenceu. {p}.'],
  periciaFraca: ['Boa tentativa. O preço é o da etiqueta.'],
  periciaRuim: ['Essa conversa não cola aqui.'],
  pagou: ['Foi um prazer.', 'Volte sempre.', 'Cuide bem disso.'],
  comprou: ['Isto eu vendo até sexta.', 'Bom. Tenho lugar para isso.'],
  trocou: ['Troca boa é a que os dois saem rindo.'],
  naoQuero: ['{i}? Não trabalho com isso.', 'Isso não vende aqui.'],
  semCaixa: ['Meu caixa não alcança. Volte amanhã.'],
  semBolsa: ['Falta moeda aí. Conte de novo.'],
  olhar: ['{i}. Boa escolha.', 'Pegue, sinta o peso.', 'Esse é dos bons.'],
  devolve: ['Mudou de ideia? Está aqui, pelo mesmo valor.'],
  encomenda: ['Deixe o sinal. Chega em {n}.'],
  chegou: ['Sua encomenda chegou! {i}.'],
  fiado: ['Anoto aqui. Não me faça ir buscar.'],
  fiadoNao: ['Fiado, só para quem eu conheço.'],
  cobra: ['E aquela conta de {p}?', 'Antes de olhar, lembra dos {p}?'],
  quitou: ['Conta limpa. Gosto assim.'],
  senha: ['...Feche a porta. Isto aqui não está na prateleira.'],
  senhaErrada: ['Não sei do que você está falando.'],
  amigaBalcao: ['Para você, eu tenho uma coisa guardada.'],
  espere: ['Um de cada vez. Já atendo você.'],
  suaVez: ['Agora sim. O que vai ser?'],
  disputa: ['Só tem um, e são dois querendo. Quem dá mais?'],
  leilaoAbre: ['Lote na mesa: {i}. Começa em {p}.'],
  leilaoVende: ['A vela apagou. Vendido por {p}!'],
  leilaoNada: ['Ninguém? Volta para o cofre.'],
  tchau: ['Até a próxima.', 'Vai com calma.'],
  dia: ['Dia novo, prateleira nova.'],
}

const DO_JEITO = {
  generoso: {
    contra: ['Ah, faço {p} para você.', 'Vá lá, {p}. Todo mundo precisa comer.'],
    aceita: ['Leve, leve. {p} está ótimo.', '{p}, e um sorriso de troco.'],
    insulto: ['Assim eu fico sem jantar, criatura.', 'Tenha dó. Pense de novo.'],
    pagou: ['Se precisar trocar, é só voltar.', 'Vá com sorte!'],
  },
  avarento: {
    contra: ['{p}. E já estou perdendo dinheiro.', 'Tiro uma moeda. Uma. {p}.'],
    aceita: ['{p}. Vou me arrepender disso.', 'Feito, {p}. Conte na minha frente.'],
    insulto: ['Quer que eu pague para você levar?', 'Eu contei duas vezes e continua sendo pouco.'],
    elogioFrio: ['Bonito, sim. E caro.', 'Elogio é de graça. Isto não é.'],
    pagou: ['Uma, duas, três... certo.', 'Moeda boa, essa sua.'],
  },
  orgulhoso: {
    contra: ['{p}. É o que vale meu nome.', 'Abaixo para {p}. Por respeito, não por pressa.'],
    aceita: ['{p}. Você reconhece trabalho bom.', 'Fechado em {p}. Use com honra.'],
    insulto: ['Meu avô fazia isso. Tenha respeito.', 'Você não sabe o que tem na mão.'],
    elogio: ['Repare no acabamento. Fui eu.', 'Finalmente alguém com olhos.'],
    defeito: ['...Isso é marca de uso. Mas está bem.', 'Hum. Ninguém nunca reclamou.'],
    blefeFalso: ['Vá. Volte quando souber o que quer.'],
  },
  medroso: {
    contra: ['P-pode ser {p}? {p} é bom?', 'Se eu fizer {p}, você fica?'],
    aceita: ['Tudo bem, tudo bem. {p}!', '{p}. Ufa. Obrigado.'],
    insulto: ['Assim o patrão me esfola!', 'Não, não, isso não dá mesmo.'],
    blefe: ['Não vá! Eu abaixo, eu abaixo.', 'Espere, por favor, dá para conversar!'],
    forca: ['Você está me deixando nervoso.', 'Por que está olhando assim?'],
  },
  apressado: {
    contra: ['{p}. Sim ou não?', 'Rápido: {p} e pronto.'],
    aceita: ['{p}, feito, próximo!', 'Isso. {p}. Tchau.'],
    insulto: ['Não tenho tempo para isso.', 'Está me atrasando de graça.'],
    forca: ['Já respondi. Anda.', 'O relógio não para.'],
    ultima: ['{p}. Acabou o tempo.'],
    blefe: ['Tá, tá, abaixo. Anda logo.'],
    pagou: ['Próximo!', 'Valeu. Cuidado com o degrau.'],
  },
}

export function fala(r, jeito, qual, dados = {}) {
  const propria = DO_JEITO[jeito]?.[qual]
  // A frase do jeito sai mais vezes que a de todos, mas não sempre: a segunda oferta não repete a primeira.
  const lista = propria ? [...propria, ...propria, ...(DE_TODOS[qual] ?? [])] : DE_TODOS[qual]
  if (!lista) return ''
  return escolher(r, lista).replace('{p}', dados.p ?? '').replace('{p}', dados.p ?? '').replace('{i}', dados.i ?? '').replace('{n}', dados.n ?? '')
}

/** Frases que o mestre pode mandar num clique, falando pela boca dele. */
export const FALAS_DO_MESTRE = ['Conheço você de algum lugar.', 'Isso chegou ontem à noite. Não pergunte.', 'Cuidado com a ponte ao sair.', 'Tem gente procurando por vocês.', 'Hoje não é um bom dia.', 'Fale baixo.']
