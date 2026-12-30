// Os tipos prontos de vendedor. Um clique monta a loja inteira: nome, cara, jeito, balcão e estoque. Tudo se edita depois.

/** O jeito dele. `cede`: a fração do caminho que anda por oferta. `folga`: soma no corte máximo. `paciencia`: soma na vela. */
export const JEITOS = {
  generoso: { nome: 'Generoso', nota: 'Cede fácil e perdoa.', cede: 0.42, folga: 0.03, paciencia: 1, aguenta: 0.44, elogio: 12, blefe: 0.55, magoa: 20, perdoa: 0.6 },
  avarento: { nome: 'Avarento', nota: 'Conta cada moeda.', cede: 0.26, folga: -0.03, paciencia: 0, aguenta: 0.34, elogio: 5, blefe: 0.45, magoa: 30, perdoa: 0.35 },
  orgulhoso: { nome: 'Orgulhoso', nota: 'Elogio abre a porta, defeito fecha.', cede: 0.33, folga: 0, paciencia: 0, aguenta: 0.28, elogio: 24, blefe: 0.15, magoa: 45, perdoa: 0.15 },
  medroso: { nome: 'Medroso', nota: 'Tem medo de perder a venda.', cede: 0.42, folga: 0.02, paciencia: 0, aguenta: 0.4, elogio: 12, blefe: 0.85, magoa: 28, perdoa: 0.45 },
  apressado: { nome: 'Apressado', nota: 'Quer resolver logo.', cede: 0.46, folga: 0, paciencia: -1, aguenta: 0.34, elogio: 4, blefe: 0.7, magoa: 30, perdoa: 0.25 },
}

/**
 * `venda`: o que fica à vista, na ordem da prateleira. `balcao`: o que fica embaixo dele. `gosta`: quanto paga por categoria, sobre a
 * parte que a loja paga (1 = a parte inteira; o que não está na lista ele não compra).
 */
export const TIPOS = {
  ferreiro: {
    nome: 'Ferreiro', placas: ['Bigorna Velha', 'Fogo e Ferro', 'A Boa Têmpera'], jeito: 'orgulhoso',
    venda: ['espadaCurta', 'espadaLonga', 'adaga', 'machado', 'escudo', 'elmo', 'couraca', 'picareta', 'martelo', 'panela', 'ferradura', 'pregos'], balcao: ['espadaVelha'],
    gosta: { arma: 1, armadura: 1, ferramenta: 0.8, casa: 0.4 },
    ola: ['Pode pegar. Aço bom não morde quem respeita.', 'Fale alto, o fogo faz barulho.', 'Se quebrar, foi você. Se durar, fui eu.'],
  },
  boticario: {
    nome: 'Boticário', placas: ['Folha e Raiz', 'O Almofariz', 'Casa das Ervas'], jeito: 'generoso',
    venda: ['pocaoVermelha', 'pocaoAzul', 'antidoto', 'xarope', 'unguento', 'bandagem', 'ervaSeca', 'lavanda', 'cogumelo', 'almofariz'], balcao: ['veneno'],
    gosta: { remedio: 1, erva: 1, bebida: 0.4, casa: 0.4 },
    ola: ['Entre, entre. Onde dói?', 'Não toque no azul sem luva.', 'Cheirou lavanda? É para acalmar os clientes.'],
  },
  taverna: {
    nome: 'Taverna', placas: ['O Javali Manso', 'Três Canecas', 'A Lareira'], jeito: 'generoso',
    venda: ['cerveja', 'vinho', 'aguardente', 'pao', 'queijo', 'presunto', 'torta', 'ensopado', 'quartoChave'], balcao: ['dados'],
    gosta: { comida: 1, bebida: 1, curiosidade: 0.5, casa: 0.5 },
    ola: ['Senta onde couber. O que vai ser?', 'O ensopado saiu agora. Aproveita.', 'Se for brigar, é lá fora. Se for comer, é aqui.'],
  },
  livraria: {
    nome: 'Livraria', placas: ['Página Virada', 'O Canto da Traça', 'Tinta Fresca'], jeito: 'medroso',
    venda: ['livroVerde', 'livroVermelho', 'livroAzul', 'livroPreto', 'pergaminho', 'mapaVelho', 'tinteiro', 'lupa', 'luneta'], balcao: ['mapaTunel'],
    gosta: { livro: 1, papel: 1, curiosidade: 0.7 },
    ola: ['Ah! Você me assustou. Procura algum título?', 'Mãos limpas, por favor. Só isso.', 'Esse aí morde. Brincadeira. Acho.'],
  },
  joalheiro: {
    nome: 'Joalheiro', placas: ['O Brilho Certo', 'Prata e Promessa', 'Casa do Sinete'], jeito: 'avarento',
    venda: ['anelPrata', 'anelOuro', 'colar', 'broche', 'rubi', 'safira', 'esmeralda', 'relogio'], balcao: ['coroa'],
    gosta: { joia: 1, curiosidade: 0.6 },
    ola: ['Olhar é de graça. Só olhar.', 'Eu conto as pedras quando o cliente sai.', 'Tem bom gosto. Tem bolsa também?'],
  },
  armazem: {
    nome: 'Armazém', placas: ['Tem de Tudo', 'O Secos e Molhados', 'Barril Cheio'], jeito: 'apressado',
    venda: ['corda', 'lampiao', 'tocha', 'farinha', 'sal', 'manta', 'mochilaCouro', 'sabao', 'velas', 'balde', 'pregos', 'bandagem'], balcao: ['aguardente'],
    gosta: { ferramenta: 1, comida: 0.9, casa: 1, tecido: 0.8, erva: 0.6, arma: 0.5 },
    ola: ['Fala rápido que a carroça já vai chegar.', 'Pega, paga, próximo.', 'Se não está na prateleira, não existe.'],
  },
  viajante: {
    nome: 'Mercador de viagem', placas: ['A Carroça Listrada', 'Caravana do Sul', 'Estrada Afora'], jeito: 'medroso',
    venda: ['seda', 'especiarias', 'cha', 'bussola', 'mascara', 'tapete', 'frutaSeca', 'sino', 'luneta'], balcao: ['corvo'],
    gosta: { tecido: 1, curiosidade: 1, joia: 0.8, comida: 0.7, livro: 0.7, bebida: 0.7, arma: 0.6 },
    ola: ['Amanhã eu já estou em outra vila. Aproveite.', 'Isto veio do outro lado das montanhas.', 'Chegue perto, a sombra é de graça.'],
  },
  clandestino: {
    nome: 'Clandestino', placas: ['Sem placa', 'A Porta dos Fundos', 'Ninguém Viu'], jeito: 'avarento',
    venda: ['gazua', 'passe', 'capuz', 'adaga', 'dados', 'veneno'], balcao: ['mapaTunel', 'corvo', 'coroa'],
    gosta: { segredo: 1, joia: 1, curiosidade: 1, arma: 0.8, papel: 0.8, livro: 0.6, remedio: 0.5, tecido: 0.5 },
    ola: ['Fecha a porta. Devagar.', 'Eu não te vi. Você não me viu.', 'Pergunta o preço. Não pergunta de onde veio.'],
  },
  leilao: {
    nome: 'Leilão', placas: ['Casa do Martelo', 'O Último Lance', 'Salão das Velas'], jeito: 'orgulhoso',
    venda: ['vasoAzul', 'quadro', 'espadaVelha', 'coroa', 'corvo', 'relogio'], balcao: [],
    gosta: { joia: 0.8, curiosidade: 1, casa: 0.6 },
    ola: ['Senhoras, senhores, a vela já vai ser acesa.', 'Mão levantada é lance dado.', 'Lote raro hoje. Muito raro.'],
  },
}

/** O dia da loja: o que o mestre pode anunciar. `pct` é o de fábrica e se troca. */
export const EVENTOS = [
  { id: 'estrada', nome: 'A estrada fechou', categoria: 'remedio', pct: 50 },
  { id: 'guerra', nome: 'Rumor de guerra', categoria: 'arma', pct: 40 },
  { id: 'colheita', nome: 'Colheita farta', categoria: 'comida', pct: -30 },
  { id: 'festa', nome: 'Festa na vila', categoria: 'bebida', pct: 35 },
  { id: 'nobres', nome: 'Nobres de passagem', categoria: 'joia', pct: 25 },
  { id: 'frio', nome: 'Frio fora de época', categoria: 'tecido', pct: 30 },
  { id: 'naufragio', nome: 'Chegou carga demais', categoria: 'ferramenta', pct: -25 },
]

/** A amizade em palavras: é só isto que ela lê. */
export const DEGRAUS_DA_AMIZADE = [[0, 'Desconhecida'], [20, 'Já veio aqui'], [40, 'Freguesa'], [65, 'Amiga da casa'], [90, 'Da família']]
export const degrauDaAmizade = (n) => DEGRAUS_DA_AMIZADE.filter(([de]) => n >= de).at(-1)[1]
