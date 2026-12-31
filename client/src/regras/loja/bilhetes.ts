import type { JeitoDaLoja } from '../../types/mapa/loja'
import { escolher, type Sorte } from './sorteio'

/**
 * OS BILHETES DA LOJA: o que ela responde, em meia dúzia de palavras. Quem fala é a loja, nunca uma pessoa. `{p}` é o preço; `{i}`, a
 * coisa, fica no texto até a vista de quem lê (`vista.ts`), que põe o nome que ela conhece. O jeito de negociar escreve primeiro; sem
 * frase própria, vale a de todas.
 */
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
  pagou: ['Obrigado. Volte sempre.', 'Bom proveito!', 'Embrulhado e entregue.'],
  comprou: ['Isto vai direto para a vitrine.', 'Já tem lugar na vitrine.'],
  trocou: ['Troca boa: os dois saem ganhando.'],
  naoQuero: ['{i}: a loja não trabalha com isso.', 'Isto não vende aqui.'],
  semBolsa: ['Faltam moedas. Conte de novo.'],
  olhar: ['{i}. Boa escolha.', 'Pode pegar na mão.', 'Peça bem cuidada.'],
  devolve: ['Desfeito, pelo mesmo valor.'],
  senha: ['Certo. Olhe também embaixo do balcão.'],
  senhaErrada: ['Não há nada com esse nome aqui.'],
  espere: ['Um de cada vez. Sua vez já chega.'],
  suaVez: ['Agora é a sua vez.'],
  tchau: ['Até a próxima.', 'Volte sempre.'],
  mudou: ['O preço mudou na etiqueta. Confira a conta.'],
  acabou: ['{i} acabou de sair da vitrine.'],
  mestreAceitou: ['Pode levar. É seu.'],
  mestreRecusou: ['Hoje não vai dar.'],
  testeBom: ['Boa conversa. Dá para ouvir mais um pouco.', 'Falando assim, a conta muda.'],
  testeRuim: ['Essa conversa não convenceu.', 'Conversa bonita, preço igual.'],
  presente: ['Que gentileza. Vai para um bom lugar.', 'Isto não se esquece.'],
} as const satisfies Record<string, readonly string[]>

export type QualBilhete = keyof typeof DE_TODAS

const DO_JEITO: Readonly<Record<JeitoDaLoja, Partial<Record<QualBilhete, readonly string[]>>>> = {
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

export function bilhete(r: Sorte, jeito: JeitoDaLoja, qual: QualBilhete, preco?: number): string {
  const proprio = DO_JEITO[jeito][qual]
  // A frase do jeito sai mais vezes que a de todas, mas não sempre: a segunda oferta não repete a primeira.
  const lista: readonly string[] = proprio === undefined ? DE_TODAS[qual] : [...proprio, ...proprio, ...DE_TODAS[qual]]
  return escolher(r, lista).replace('{p}', preco === undefined ? '' : preco.toLocaleString('pt-BR'))
}

/** Bilhetes que o mestre manda num clique. */
export const BILHETES_PRONTOS: readonly string[] = ['Isto chegou ontem à noite.', 'Hoje a loja fecha mais cedo.', 'Cuidado com a ponte ao sair.']
