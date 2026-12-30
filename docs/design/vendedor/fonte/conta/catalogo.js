// As mercadorias do protótipo. Cada uma: nome, categoria, preço de tabela, desenho (o pintor e as cores), o texto, para que serve,
// os números que ela compara com o que já usa, e o defeito que só aparece olhando de perto.

export const CATEGORIAS = {
  arma: 'Armas', armadura: 'Proteção', ferramenta: 'Ferramentas', remedio: 'Remédios', erva: 'Ervas', comida: 'Comida', bebida: 'Bebida',
  livro: 'Livros', papel: 'Papéis', joia: 'Joias', tecido: 'Tecidos', casa: 'Coisas de casa', curiosidade: 'Curiosidades', segredo: 'Proibidos',
}

const c = (nome, tipo, preco, desenho, texto, serve, mais = {}) => ({ nome, tipo, preco, desenho, texto, serve, ...mais })

export const ITENS = {
  // ferreiro
  espadaCurta: c('Espada curta', 'arma', 120, ['espada', { lamina: '#b9c2c6', cabo: '#6f4a30', guarda: '#b08a4a', comp: 0.86 }], 'Lâmina larga, boa de briga em lugar apertado.', 'Ataque de perto com uma mão.', { grupo: 'arma', numeros: { Corte: 6, Alcance: 2, Peso: 2 }, defeito: 'há um dente na lâmina, perto da guarda' }),
  espadaLonga: c('Espada longa', 'arma', 260, ['espada', { lamina: '#c6cfd3', cabo: '#4d3a52', guarda: '#8d9396', comp: 1.05 }], 'Comprida e bem equilibrada. Pede braço firme.', 'Ataque de perto com mais alcance.', { grupo: 'arma', numeros: { Corte: 8, Alcance: 3, Peso: 4 }, defeito: 'a lâmina puxa um pouco para a esquerda' }),
  adaga: c('Adaga', 'arma', 45, ['espada', { lamina: '#c3cbce', cabo: '#7a3f35', guarda: '#a88b52', comp: 0.58 }], 'Pequena, cabe na bota.', 'Ataque rápido, fácil de esconder.', { grupo: 'arma', numeros: { Corte: 4, Alcance: 1, Peso: 1 } }),
  machado: c('Machado de lenha', 'arma', 70, ['machado', { ferro: '#8f999e', cabo: '#8d6640' }], 'Racha lenha e, se precisar, porta.', 'Ataque pesado. Abre madeira.', { grupo: 'arma', numeros: { Corte: 7, Alcance: 2, Peso: 4 }, defeito: 'o cabo está lascado na ponta' }),
  martelo: c('Martelo de forja', 'ferramenta', 55, ['martelo', { ferro: '#6f787d', cabo: '#92683f' }], 'Pesado, com a boca gasta de tanto uso.', 'Conserta armadura e porta emperrada.', { defeito: 'a cabeça está frouxa no cabo' }),
  escudo: c('Escudo redondo', 'armadura', 110, ['escudo', { madeira: '#8a5f3c', aro: '#8b9397', tinta: '#5d7f93' }], 'Tábuas de carvalho com aro de ferro.', 'Protege de golpe e de flecha.', { grupo: 'escudo', numeros: { Proteção: 4, Peso: 3 }, defeito: 'uma das tábuas tem uma rachadura fina' }),
  elmo: c('Elmo simples', 'armadura', 90, ['elmo', { ferro: '#98a1a5', faixa: '#b08a4a' }], 'Ferro batido, forrado de feltro.', 'Protege a cabeça.', { grupo: 'cabeca', numeros: { Proteção: 2, Peso: 2 } }),
  couraca: c('Peitoral de aço', 'armadura', 380, ['couraca', { ferro: '#a5afb3', couro: '#6b4a32' }], 'Feito sob medida para alguém do seu tamanho.', 'Protege o tronco. Faz barulho.', { grupo: 'corpo', numeros: { Proteção: 7, Peso: 6 }, defeito: 'falta uma fivela na lateral' }),
  ferradura: c('Ferradura', 'ferramenta', 12, ['ferradura', { ferro: '#7f888c' }], 'Dizem que dá sorte. O cavalo só diz que serve.', 'Ferra cavalo. Pendurada, enfeita.'),
  picareta: c('Picareta', 'ferramenta', 60, ['picareta', { ferro: '#7c868b', cabo: '#96703f' }], 'Ponta temperada, abre pedra.', 'Cava rocha e abre passagem.'),
  pregos: c('Saco de pregos', 'ferramenta', 8, ['saco', { pano: '#a58c68', dentro: '#7d868a' }], 'Uns cem, de tamanhos misturados.', 'Prende tábua, arma armadilha.'),
  panela: c('Panela de ferro', 'casa', 30, ['panela', { ferro: '#5b6468' }], 'Dura três gerações.', 'Cozinha para seis.', { defeito: 'o fundo está um pouco torto' }),
  // boticário
  pocaoVermelha: c('Tônico de fôlego', 'remedio', 50, ['frasco', { forma: 'redondo', liquido: '#b7504b', rolha: '#a57a4c' }], 'Morno, com gosto de cravo e ferrugem.', 'Devolve parte da vida.'),
  pocaoAzul: c('Gota da calma', 'remedio', 65, ['frasco', { forma: 'alto', liquido: '#5a7fae', rolha: '#a57a4c' }], 'Três gotas bastam. Quatro dão sono.', 'Tira o medo e a tontura.'),
  antidoto: c('Antídoto', 'remedio', 80, ['frasco', { forma: 'conico', liquido: '#7f9f58', rolha: '#7d5b3a' }], 'Amargo de doer. Funciona.', 'Corta veneno comum.', { defeito: 'o lacre já foi aberto uma vez' }),
  xarope: c('Xarope de tosse', 'remedio', 18, ['frasco', { forma: 'quadrado', liquido: '#8a5436', rolha: '#c3a46f' }], 'Mel, tomilho e mais mel.', 'Cura tosse e rouquidão.'),
  unguento: c('Unguento de arnica', 'remedio', 28, ['pote', { barro: '#d8cdb8', tampa: '#7f9a64' }], 'Pasta verde que esfria a pele.', 'Alivia pancada e queimadura.'),
  bandagem: c('Bandagens limpas', 'remedio', 10, ['rolo', { pano: '#e4dccb', fita: '#a9524a' }], 'Fervidas ontem à noite.', 'Estanca sangramento.'),
  ervaSeca: c('Maço de erva-lua', 'erva', 22, ['maco', { folha: '#7f9f74', fita: '#b98a52' }], 'Colhida de noite, seca à sombra.', 'Base de chá e de remédio.'),
  cogumelo: c('Cogumelo azulado', 'erva', 35, ['cogumelo', { chapeu: '#6d87a8', haste: '#e1d6c0' }], 'Não coma cru. Sério.', 'Faz enxergar no escuro por uma hora.'),
  almofariz: c('Almofariz de pedra', 'casa', 40, ['almofariz', { pedra: '#a9a69a' }], 'Pesado, com o fundo polido.', 'Mói erva e semente.'),
  lavanda: c('Lavanda', 'erva', 14, ['maco', { folha: '#8d93b5', fita: '#7f9a64' }], 'O cheiro toma a sala inteira.', 'Acalma e espanta traça.'),
  // taverna
  cerveja: c('Caneca de cerveja', 'bebida', 4, ['caneca', { corpo: '#9a7045', aro: '#8b9397', espuma: '#f1e8d2' }], 'Escura, tirada agora.', 'Aquece e solta a língua.'),
  vinho: c('Vinho da serra', 'bebida', 24, ['garrafa', { vidro: '#5d7256', rotulo: '#dfd2b2', lacre: '#8e3f3f' }], 'Safra boa, dizem os que beberam.', 'Presente que abre portas.', { defeito: 'a rolha está um pouco para fora' }),
  aguardente: c('Aguardente da casa', 'bebida', 16, ['garrafa', { vidro: '#b98b4e', rotulo: '#ede3c9', lacre: '#c3a46f' }], 'Queima na ida e na volta.', 'Limpa ferida. E garganta.'),
  pao: c('Pão de forno', 'comida', 3, ['pao', { massa: '#c98f4f' }], 'A casca ainda estala.', 'Mata a fome por meio dia.'),
  queijo: c('Queijo curado', 'comida', 12, ['queijo', { massa: '#e0bf6b', casca: '#b98a42' }], 'Seis meses de prateleira.', 'Ração que não estraga.'),
  presunto: c('Presunto defumado', 'comida', 28, ['presunto', { carne: '#b4655a', gordura: '#ead2b4' }], 'Sal, fumaça e paciência.', 'Alimenta o grupo por um dia.'),
  torta: c('Torta de maçã', 'comida', 9, ['torta', { massa: '#cf9a58', recheio: '#a9553f' }], 'Ninguém sai sem um pedaço.', 'Melhora qualquer conversa.'),
  ensopado: c('Ensopado do dia', 'comida', 6, ['tigela', { barro: '#8c6a4f', caldo: '#b8763f' }], 'O que tinha na cozinha, com capricho.', 'Refeição quente.'),
  quartoChave: c('Quarto por uma noite', 'casa', 15, ['chave', { metal: '#b08a4a', etiqueta: '#dfd2b2' }], 'Cama limpa e tranca que funciona.', 'Descanso completo.'),
  // livraria
  livroVerde: c('Plantas do vale', 'livro', 60, ['livro', { capa: '#5f7f5b', detalhe: '#d6b56a' }], 'Cada página, uma folha desenhada à mão.', 'Ajuda a achar ervas.', { defeito: 'faltam duas páginas no fim' }),
  livroVermelho: c('Contos do inverno', 'livro', 35, ['livro', { capa: '#97504a', detalhe: '#e0cfa4' }], 'Histórias para ler com a porta trancada.', 'Passa o tempo e dá assunto.'),
  livroAzul: c('Mapas das estrelas', 'livro', 140, ['livro', { capa: '#4a6187', detalhe: '#d9d3bd', selo: 'estrela' }], 'As estrelas de cada estação.', 'Orienta de noite, sem bússola.'),
  livroPreto: c('Diário sem dono', 'livro', 90, ['livro', { capa: '#5a4d55', detalhe: '#a78c6a', selo: 'olho' }], 'A letra muda na metade.', 'Esconde uma pista. Talvez.', { defeito: 'a capa foi colada de novo' }),
  pergaminho: c('Pergaminho em branco', 'papel', 6, ['pergaminho', { papel: '#e6d8b4', fita: '#8e3f3f' }], 'Bem raspado, aceita qualquer tinta.', 'Escreve carta, mapa ou contrato.'),
  mapaVelho: c('Mapa antigo', 'papel', 75, ['mapa', { papel: '#d9c492', tinta: '#7a5a3c' }], 'Alguém riscou um caminho a mais.', 'Mostra trilhas da região.', { defeito: 'um canto foi queimado' }),
  tinteiro: c('Pena e tinta', 'papel', 14, ['tinteiro', { vidro: '#4f5f78', pena: '#e8e0cf' }], 'Tinta que não borra na chuva.', 'Escreve e copia.'),
  luneta: c('Luneta de latão', 'curiosidade', 180, ['luneta', { metal: '#b89552', couro: '#6b4a32' }], 'Três partes que deslizam sem ranger.', 'Vê longe.', { grupo: 'olho', numeros: { Alcance: 6, Peso: 1 }, defeito: 'a lente da ponta tem um risco' }),
  lupa: c('Lupa', 'curiosidade', 48, ['lupa', { metal: '#a98c52', cabo: '#5e4230' }], 'Aumenta tudo, até a dúvida.', 'Acha detalhe e pista.', { grupo: 'olho', numeros: { Alcance: 1, Peso: 1 } }),
  // joalheiro
  anelPrata: c('Anel de prata', 'joia', 95, ['anel', { metal: '#c3cace', gema: '#6f93b3' }], 'Aro fino, pedra clara.', 'Presente. Ou promessa.', { grupo: 'dedo', numeros: { Brilho: 3 } }),
  anelOuro: c('Anel de sinete', 'joia', 220, ['anel', { metal: '#d6ab55', gema: '#a34d4a' }], 'O sinete é de uma família que ninguém lembra.', 'Sela carta. Abre conversa com nobre.', { grupo: 'dedo', numeros: { Brilho: 5 }, defeito: 'o sinete está gasto de um lado' }),
  colar: c('Colar de contas', 'joia', 130, ['colar', { fio: '#b89552', gema: '#5f9a8b' }], 'Contas verdes, cada uma de um tom.', 'Chama atenção em festa.', { grupo: 'pescoco', numeros: { Brilho: 4 } }),
  broche: c('Broche de folha', 'joia', 70, ['broche', { metal: '#c9a052', gema: '#7f9f58' }], 'Parece folha de verdade, até pegar na mão.', 'Prende capa.', { defeito: 'o fecho não trava direito' }),
  rubi: c('Pedra vermelha', 'joia', 300, ['gema', { cor: '#b0484c' }], 'Fogo parado dentro da pedra.', 'Vale o mesmo em qualquer cidade.'),
  safira: c('Pedra azul', 'joia', 280, ['gema', { cor: '#4f79ad' }], 'Fria, mesmo na mão fechada.', 'Vale o mesmo em qualquer cidade.'),
  esmeralda: c('Pedra verde', 'joia', 340, ['gema', { cor: '#4f9270' }], 'Tem uma sombra no meio, como folha.', 'Vale o mesmo em qualquer cidade.', { defeito: 'há uma trinca bem no meio' }),
  relogio: c('Relógio de bolso', 'joia', 240, ['relogio', { metal: '#caa256', mostrador: '#efe7d3' }], 'Atrasa um minuto por dia. Só um.', 'Diz a hora certa.', { defeito: 'o ponteiro menor está solto' }),
  // armazém
  corda: c('Corda de cânhamo', 'ferramenta', 10, ['corda', { fibra: '#bf9f68' }], 'Quinze metros, sem emenda.', 'Escala, amarra, desce.', { defeito: 'há um trecho puído no meio' }),
  lampiao: c('Lampião', 'ferramenta', 26, ['lampiao', { metal: '#6f787b', luz: '#f0c46a' }], 'Queima seis horas com pouco óleo.', 'Ilumina o caminho.', { grupo: 'luz', numeros: { Luz: 5, Peso: 1 } }),
  tocha: c('Tocha', 'ferramenta', 3, ['tocha', { cabo: '#80603f' }], 'Pano, breu e madeira.', 'Ilumina por uma hora.', { grupo: 'luz', numeros: { Luz: 3, Peso: 1 } }),
  farinha: c('Saco de farinha', 'comida', 7, ['saco', { pano: '#d8c8a4', dentro: '#f1ead9' }], 'Moída na semana.', 'Vira pão para muita gente.'),
  sal: c('Pote de sal', 'comida', 9, ['pote', { barro: '#b9c0be', tampa: '#8d6640' }], 'Grosso, do mar.', 'Conserva carne. Fecha círculo.'),
  manta: c('Manta de lã', 'tecido', 32, ['manta', { cor: '#8c5f58', faixa: '#dcc79a' }], 'Pesada e quente.', 'Dorme no frio sem adoecer.', { defeito: 'uma traça passou por aqui' }),
  mochilaCouro: c('Mochila de couro', 'ferramenta', 48, ['mochila', { couro: '#86603c', fivela: '#b89552' }], 'Dois bolsos por fora, um escondido.', 'Carrega mais coisas.', { grupo: 'costas', numeros: { Espaço: 6, Peso: 1 } }),
  sabao: c('Sabão', 'casa', 4, ['sabao', { cor: '#cbbf98' }], 'Cheira a alecrim.', 'Tira cheiro, tinta e rastro.'),
  velas: c('Maço de velas', 'casa', 6, ['velas', { cera: '#eadfbe' }], 'Seis velas de sebo bom.', 'Luz fraca por muito tempo.'),
  balde: c('Balde', 'casa', 8, ['balde', { madeira: '#93704a', aro: '#838c90' }], 'Não vaza. Quase.', 'Leva água.'),
  // mercador de viagem
  seda: c('Rolo de seda', 'tecido', 160, ['tecido', { cor: '#8a5f86', borda: '#d8b25f' }], 'Vem de longe e pesa como nada.', 'Veste bem. Vende melhor.', { defeito: 'a ponta do rolo desbotou' }),
  especiarias: c('Especiarias', 'comida', 55, ['temperos', { a: '#c67a3f', b: '#a9463c', d: '#d6ae4c' }], 'Três cores, três cheiros.', 'Conserva, tempera, presenteia.'),
  cha: c('Chá prensado', 'bebida', 38, ['caixinha', { cor: '#6d7c55', selo: '#b4504a' }], 'Um tijolo escuro que dura o inverno.', 'Descansa e aquece.'),
  bussola: c('Bússola', 'curiosidade', 110, ['bussola', { metal: '#b89552', fundo: '#e9dfc6' }], 'Aponta para o norte. Em geral.', 'Não deixa se perder.', { defeito: 'a agulha treme antes de parar' }),
  mascara: c('Máscara de festa', 'curiosidade', 85, ['mascara', { cor: '#a8504a', detalhe: '#dcb45e' }], 'Os olhos parecem seguir você.', 'Esconde o rosto.', { grupo: 'cabeca', numeros: { Disfarce: 4, Peso: 1 } }),
  tapete: c('Tapete de caravana', 'tecido', 210, ['manta', { cor: '#8f4a44', faixa: '#d8b25f', franja: true }], 'O desenho conta uma viagem.', 'Enfeita e esquenta o chão.'),
  frutaSeca: c('Frutas secas', 'comida', 11, ['saco', { pano: '#b6925c', dentro: '#a65b3c' }], 'Figo, damasco e tâmara.', 'Dá energia na estrada.'),
  sino: c('Sino de camelo', 'curiosidade', 20, ['sino', { metal: '#b48d49' }], 'Toca grave, de longe.', 'Avisa quem chega.'),
  // clandestino
  gazua: c('Jogo de gazuas', 'segredo', 75, ['gazuas', { metal: '#8b9498', couro: '#5a4030' }], 'Doze ganchos num estojo mole.', 'Abre fechadura sem chave.', { grupo: 'mao', numeros: { Sutileza: 4 } }),
  veneno: c('Frasco sem rótulo', 'segredo', 150, ['frasco', { forma: 'conico', liquido: '#6c5a84', rolha: '#4a4038' }], 'Não cheire.', 'Um corte, e o alvo dorme.'),
  passe: c('Salvo-conduto', 'segredo', 200, ['carta', { papel: '#e4d6b0', selo: '#97403f' }], 'O selo é verdadeiro. O resto, não.', 'Passa por portão vigiado.', { defeito: 'o nome do capitão está escrito errado' }),
  mapaTunel: c('Mapa dos túneis', 'segredo', 180, ['mapa', { papel: '#c6b48b', tinta: '#5b4a3c' }], 'Desenhado por quem saiu de lá.', 'Mostra um caminho por baixo.'),
  capuz: c('Capa escura', 'tecido', 65, ['capa', { cor: '#5b5766', fecho: '#9a8a62' }], 'Some na sombra.', 'Ajuda a se esconder.', { grupo: 'corpo', numeros: { Disfarce: 3, Peso: 1 } }),
  dados: c('Dados viciados', 'segredo', 40, ['dados', { osso: '#e9dfc9' }], 'Dão seis quando você quer. Quase sempre.', 'Ganha aposta. Perde amigo.'),
  corvo: c('Corvo de bronze', 'curiosidade', 260, ['estatueta', { metal: '#8b7347' }], 'Frio demais para bronze.', 'Alguém paga bem por ele.', { defeito: 'uma das asas foi soldada' }),
  coroa: c('Coroa sem reino', 'joia', 520, ['coroa', { metal: '#d3a84f', gema: '#a5484b' }], 'Pequena. De criança, talvez.', 'Prova uma história antiga.', { defeito: 'uma das pontas foi refeita' }),
  vasoAzul: c('Vaso pintado', 'casa', 190, ['vaso', { barro: '#e3dcc9', tinta: '#54789b' }], 'Cada lado mostra uma estação.', 'Peça de coleção.', { defeito: 'há um remendo na base' }),
  quadro: c('Retrato antigo', 'curiosidade', 310, ['quadro', { moldura: '#b08a4a', fundo: '#6f7c6a' }], 'Quem é? O verso diz, mas foi raspado.', 'Peça de coleção.'),
  espadaVelha: c('Espada do salão', 'arma', 420, ['espada', { lamina: '#ced6d8', cabo: '#7c3636', guarda: '#d3a84f', comp: 1.08 }], 'Nunca foi usada. Ou limparam muito bem.', 'Arma de cerimônia, com fio.', { grupo: 'arma', numeros: { Corte: 9, Alcance: 3, Peso: 3 }, defeito: 'o fio foi refeito há pouco' }),
}

/** Os pintores que o mestre pode escolher para uma mercadoria inventada por ele: nome na tela e um item que empresta o desenho. */
export const DESENHOS_PRONTOS = [
  ['Frasco', 'pocaoVermelha'], ['Livro', 'livroVerde'], ['Espada', 'espadaCurta'], ['Saco', 'farinha'], ['Pote', 'unguento'], ['Joia', 'rubi'],
  ['Papel', 'passe'], ['Chave', 'quartoChave'], ['Tecido', 'seda'], ['Estátua', 'corvo'], ['Garrafa', 'vinho'], ['Caixa', 'cha'],
]
