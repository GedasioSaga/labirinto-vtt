// "Mais escolhas": toda mecânica tem liga e desliga e, quando cabe, um valor. De fábrica só fica ligado o simples.

/** [chave, grupo, nome, nota, ligada de fábrica, valor?: { nome, min, max, passo, fabrica, sufixo }] */
const LISTA = [
  ['cena', 'Na tela dela', 'Vitrine como cena', 'Desligada, a loja abre em lista.', true],
  ['pechincha', 'Pechincha', 'Pechinchar', 'Nunca é obrigatório: dá para pagar a etiqueta.', true, { nome: 'Desconto máximo', min: 5, max: 30, passo: 1, fabrica: 19, sufixo: '%' }],
  ['paciencia', 'Pechincha', 'Vela da paciência', 'Desligada, a loja escuta quantas ofertas ela quiser.', true, { nome: 'Ofertas até apagar', min: 2, max: 8, passo: 1, fabrica: 5, sufixo: '' }],
  ['conversa', 'Pechincha', 'Falas dela', 'Elogiar, apontar defeito, levar mais de um e ameaçar ir embora.', true],
  ['balanca', 'Pechincha', 'Balança que pende', 'Mostra se a oferta está longe, antes de ela oferecer.', true],
  ['pericia', 'Pechincha', 'Teste de perícia no lugar da conversa', 'Um dado com o bônus da ficha decide o desconto.', false, { nome: 'Dificuldade', min: 5, max: 25, passo: 1, fabrica: 13, sufixo: '' }],
  ['vender', 'Vender e trocar', 'Comprar da mochila dela', 'A loja paga uma parte do preço.', true, { nome: 'Paga do preço', min: 10, max: 100, passo: 5, fabrica: 50, sufixo: '%' }],
  ['compraTudo', 'Vender e trocar', 'Comprar qualquer coisa', 'Desligada, só compra o tipo de coisa que também vende.', false],
  ['troca', 'Vender e trocar', 'Trocar coisa por coisa', 'O que ela entrega desconta na mesma conta.', false],
  ['recompra', 'Vender e trocar', 'Pegar de volta', 'O que ela vendeu hoje volta pelo mesmo valor.', false],
  ['cofre', 'Vender e trocar', 'O caixa da loja acaba', 'Sem moeda no caixa, ela não compra.', false, { nome: 'Moedas no caixa', min: 0, max: 5000, passo: 50, fabrica: 600, sufixo: '' }],
  ['amizade', 'O mundo mexe no preço', 'Amizade', 'Quem compra e trata bem paga menos.', false, { nome: 'Desconto da amizade cheia', min: 0, max: 20, passo: 1, fabrica: 10, sufixo: '%' }],
  ['escassez', 'O mundo mexe no preço', 'Falta e sobra', 'Pouco estoque encarece; estoque demais, barateia.', false, { nome: 'Força', min: 5, max: 60, passo: 5, fabrica: 30, sufixo: '%' }],
  ['eventos', 'O mundo mexe no preço', 'Notícias do dia', 'A estrada fechou, a festa chegou.', false],
  ['renova', 'O mundo mexe no preço', 'Estoque renova por dia', 'A cada dia volta uma parte do que saiu.', false, { nome: 'Volta por dia', min: 10, max: 100, passo: 10, fabrica: 50, sufixo: '%' }],
  ['novidade', 'O mundo mexe no preço', 'Novidade da semana', 'Uma peça marcada como nova, com desconto.', false, { nome: 'Desconto', min: 0, max: 40, passo: 5, fabrica: 15, sufixo: '%' }],
  ['encomenda', 'Combinados', 'Encomenda', 'Ela paga um sinal e volta depois.', false, { nome: 'Chega em', min: 1, max: 14, passo: 1, fabrica: 3, sufixo: ' dias' }],
  ['fiado', 'Combinados', 'Fiado', 'Leva hoje e paga até o prazo.', false, { nome: 'Limite', min: 10, max: 500, passo: 10, fabrica: 80, sufixo: '' }],
  ['balcao', 'Combinados', 'Debaixo do balcão', 'Aparece com amizade ou com a senha.', false, { nome: 'Amizade para ver', min: 0, max: 100, passo: 5, fabrica: 65, sufixo: '' }],
  ['fila', 'Várias pessoas', 'Um de cada vez', 'Quem espera olha e escolhe, mas não fecha.', false],
  ['disputa', 'Várias pessoas', 'Disputar o último', 'Duas querem a mesma coisa: decide no lance.', false, { nome: 'Vela do lance', min: 3, max: 12, passo: 1, fabrica: 6, sufixo: ' s' }],
  ['mestreResponde', 'O mestre', 'Eu respondo as ofertas', 'Cada oferta espera você. Desligado, a loja responde sozinha.', false],
]

export const ESCOLHAS = LISTA.map(([chave, grupo, nome, nota, fabrica, valor]) => ({ chave, grupo, nome, nota, fabrica, valor }))
export const GRUPOS = [...new Set(ESCOLHAS.map((e) => e.grupo))]

export function deFabrica() {
  const e = {}
  for (const { chave, fabrica, valor } of ESCOLHAS) e[chave] = valor ? { liga: fabrica, valor: valor.fabrica } : { liga: fabrica }
  return e
}

/** Tudo ligado, para experimentar de uma vez. O teste de perícia e o "eu respondo" trocam a conversa por outra coisa, então ficam de fora. */
export function tudoLigado() {
  const e = deFabrica()
  for (const chave of Object.keys(e)) e[chave].liga = chave !== 'pericia' && chave !== 'mestreResponde'
  return e
}

export const igualAFabrica = (escolhas) => JSON.stringify(escolhas) === JSON.stringify(deFabrica())
