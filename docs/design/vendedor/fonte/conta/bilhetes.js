// OS BILHETES DA LOJA: o que ela responde, em meia dúzia de palavras. Quem fala é a loja, nunca uma pessoa. `{p}` é o preço, `{i}` a coisa,
// `{n}` o prazo. O jeito de negociar escreve primeiro; sem frase própria, vale a de todas.
import { escolher } from './sorteio.js'

const DE_TODAS = {
  ola: ['Aberto. Pode olhar à vontade.', 'Porta aberta, preço na etiqueta.', 'Pegue, olhe de perto, sem pressa.'],
  contra: ['Sai por {p}.', 'Novo preço: {p}.', '{p}, e vai embrulhado.'],
  sobe: ['A loja paga {p}.', 'Chega em {p}. É justo.', '{p} por isso, e já é bastante.'],
  aceita: ['Fechado. {p}.', 'Negócio feito: {p}.', 'Combinado em {p}.'],
  insulto: ['Por esse preço, nem o embrulho.', 'Assim não. A etiqueta voltou a subir.', 'Longe demais para ser sério.'],
  forca: ['Essa oferta já foi feita.', 'Repetir não abaixa o preço.', 'Aqui não se insiste.'],
  ultima: ['Última palavra: {p}.', '{p}. A vela apagou.', '{p}, ou fica para outro dia.'],
  perdeu: ['Hoje isto não está mais à venda.', 'Conversa encerrada.', 'Volte outro dia por isto.'],
  elogio: ['Bom gosto merece bom preço.', 'Elogio bem recebido.'],
  elogioFrio: ['Elogio não enche o caixa.', 'Bonito, sim. O preço é o mesmo.'],
  repetiu: ['Isso já foi dito.', 'De novo?'],
  defeito: ['É verdade. Desconta um pouco.', 'Bem visto. Sai mais barato por isso.'],
  defeitoFalso: ['Não há defeito nenhum aqui.', 'Que defeito? A peça está perfeita.'],
  lote: ['Levando mais de um, a conta muda.', 'Em quantidade, sai melhor.'],
  loteFalso: ['Só há um na bandeja.'],
  blefe: ['Espere! Dá para melhorar.', 'Não vá ainda. Vale rever o preço.'],
  blefeFalso: ['A porta está aberta.', 'A peça fica. Boa caminhada.'],
  periciaOtima: ['Que lábia! {p}.'],
  periciaBoa: ['Argumento aceito. {p}.'],
  periciaFraca: ['Boa tentativa. Vale a etiqueta.'],
  periciaRuim: ['Essa conversa não cola aqui.'],
  pagou: ['Obrigado. Volte sempre.', 'Bom proveito!', 'Embrulhado e entregue.'],
  comprou: ['Isto vai direto para a vitrine.', 'Já tem lugar na vitrine.'],
  trocou: ['Troca boa: os dois saem ganhando.'],
  naoQuero: ['{i}: a loja não trabalha com isso.', 'Isto não vende aqui.'],
  semCaixa: ['O caixa não alcança. Volte amanhã.'],
  semBolsa: ['Faltam moedas. Conte de novo.'],
  olhar: ['{i}. Boa escolha.', 'Pode pegar na mão.', 'Peça bem cuidada.'],
  devolve: ['Desfeito, pelo mesmo valor.'],
  encomenda: ['Sinal anotado. Chega em {n}.'],
  chegou: ['Chegou a encomenda: {i}.'],
  fiadoNao: ['Fiado, só para quem já é da casa.'],
  cobra: ['Há uma conta aberta de {p}.', 'Antes de olhar: faltam {p} no caderno.'],
  quitou: ['Conta limpa. Obrigado.'],
  senha: ['Certo. Olhe também embaixo do balcão.'],
  senhaErrada: ['Não há nada com esse nome aqui.'],
  amigaBalcao: ['Para quem é da casa, há mais embaixo do balcão.'],
  espere: ['Um de cada vez. Sua vez já chega.'],
  suaVez: ['Agora é a sua vez.'],
  disputa: ['Só há um, e são dois querendo. Quem dá mais?'],
  leilaoAbre: ['Lote na mesa: {i}. Começa em {p}.'],
  leilaoVende: ['A vela apagou. Vendido por {p}!'],
  leilaoNada: ['Sem lance. O lote volta para a vitrine.'],
  tchau: ['Até a próxima.', 'Volte sempre.'],
}

const DO_JEITO = {
  generoso: {
    ola: ['Entre! Hoje tudo se conversa.'],
    contra: ['Por {p}, com gosto.', '{p}. Leve sem peso na consciência.'],
    aceita: ['{p} está ótimo.', '{p}, e um brinde de lembrança.'],
    insulto: ['Assim a loja fecha. Pense de novo.', 'Tenha dó. Um pouco mais.'],
  },
  avarento: {
    ola: ['Olhar é de graça. Só olhar.'],
    contra: ['{p}. E já é prejuízo.', 'Uma moeda a menos. Uma. {p}.'],
    aceita: ['{p}. Moeda contada na mesa.', 'Feito, {p}. Sem troco.'],
    insulto: ['Contado duas vezes, continua pouco.', 'Falta quase tudo nessa oferta.'],
    elogioFrio: ['Bonito, sim. E caro.', 'Elogio é de graça. Isto não.'],
  },
  orgulhoso: {
    ola: ['Só peça escolhida a dedo.'],
    contra: ['{p}. Peça boa tem preço.', '{p}, por respeito, não por pressa.'],
    aceita: ['{p}. Reconheceu o que é bom.', 'Fechado em {p}. Use com honra.'],
    insulto: ['Esta peça merece respeito.', 'Quem oferece isso não viu a peça.'],
    elogio: ['Olho bom. Isso conta.', 'Reparou no acabamento? Isso conta.'],
    defeito: ['Marca de uso. Mas está bem.', 'Nunca ninguém reclamou. Desconta.'],
  },
  medroso: {
    ola: ['Entre, entre! Já vai levar algo?'],
    contra: ['Se for {p}, você leva?', '{p}? Está bom assim?'],
    aceita: ['{p}! Combinado, combinado.', '{p}. Que alívio.'],
    insulto: ['Assim não dá mesmo.', 'Com esse preço, a loja quebra.'],
    blefe: ['Não vá! Dá para abaixar.', 'Espere, dá para conversar!'],
  },
  apressado: {
    ola: ['Pegou, pagou, próximo.'],
    contra: ['{p}. Sim ou não?', 'Rápido: {p} e pronto.'],
    aceita: ['{p}, feito!', '{p}. Próximo!'],
    insulto: ['Sem tempo para isso.', 'Isso só atrasa a fila.'],
    forca: ['Já respondido.', 'O relógio não para.'],
    ultima: ['{p}. Acabou o tempo.'],
  },
}

export function bilhete(r, jeito, qual, dados = {}) {
  const proprio = DO_JEITO[jeito]?.[qual]
  // A frase do jeito sai mais vezes que a de todas, mas não sempre: a segunda oferta não repete a primeira.
  const lista = proprio ? [...proprio, ...proprio, ...DE_TODAS[qual]] : DE_TODAS[qual]
  if (!lista) return ''
  return escolher(r, lista).replace('{p}', dados.p ?? '').replace('{i}', dados.i ?? '').replace('{n}', dados.n ?? '')
}

/** Bilhetes que o mestre manda num clique. */
export const BILHETES_PRONTOS = ['Isto chegou ontem à noite.', 'Hoje a loja fecha mais cedo.', 'Cuidado com a ponte ao sair.']
