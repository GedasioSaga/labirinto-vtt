// A CURADORIA DOS MÓVEIS DE IMAGEM DAS 8 SALAS (20/12/2026): o que o estúdio não diz e o catálogo precisa. Quem lê é
// `scripts/importar-moveis-de-imagem.cjs`; o resto (a pegada, a imagem, o lado que encosta) vem do `.json` do estúdio.
//
// Um item por objeto: `e` = o `nome` do `.json` do estúdio; `id` só quando o tipo do catálogo é outro (o padrão é o
// `nome` em camelCase); `rotulo` (o nome no painel); `f` = feminino (o artigo sai "uma"); `artigo` só quando não é
// "um/uma" + o rótulo; `grupo` (`doGrupoDoObjeto/grupos.ts`); `epoca` (`medieval`, `moderno` ou `ambas`, pelo título
// e pela nota do estúdio); `glifo` (o tipo de quem o ícone do painel é emprestado); `redonda`; `palavras` (a busca do
// dia a dia); `uso` (só o que senta ou apoia: `lib/mobilia/usoDoObjeto.ts`).
//
// Decisões do Claude (20/12/2026, o dono delegou: "o que falta para eu decidir faça o recomendado"):
// - A sauna (os 2 bancos e o fogão de pedras) vai a "Lazer, jogo e esporte", com o ofurô; a latrina de parede de
//   castelo, ao Castelo; o tear grande, a prensa de vara e o cavalete de raspar couro, à Fazenda (com o tear de pedal e
//   o lagar); as máquinas da oficina mecânica, a "Fábrica e usina"; a fornalha de alquimista, a "Magia e alquimia". Com
//   isso a Ferraria fica em 30, o teto da regra da PARTE-3. O Banheiro passa de 30: falta partir por lugar (ao dono).
// - A loja inteira entra no grupo novo "Loja e mercado" (`lojaEMercado`), que a PARTE-3 já reservava.
//   Em 28/12/2026 as 5 da lanchonete foram para o grupo delas (`lanchonete`), com a cabine e a máquina de café.
// - A cadeira alta de bebê não ganha uso de assento (a gente de fundo é adulta); o piano, a roda de oleiro e o tear
//   têm banco desenhado, mas é banco de trabalho, que a tabela de uso ainda não tem.
// - O banco de encosto alto v2 entra como peça própria: a nota do estúdio diz que ele troca o do lote 1, e a troca
//   (o PNG novo no tipo `bancoDeEncosto`) fica para o dono decidir.

const TODOS_OS_LADOS = ['norte', 'leste', 'sul', 'oeste']
const ASSENTO = { papel: 'assento', lugares: 1, frente: ['sul'] }

/** Os que ficam FORA até o estúdio refazer (as notas os apontam como os mais fracos): nome do estúdio -> motivo. */
const FORA = {
  estanteDeAnforas: 'a estante de ânforas da adega (o nome casa com 3 versões; todas fora)',
  estanteDeAnforas_v2: 'a estante de ânforas da adega (o nome casa com 3 versões; todas fora)',
  estanteDeAnforas_v2B: 'a estante de ânforas da adega (o nome casa com 3 versões; todas fora)',
  caixaRegistradora: 'as registradoras da loja',
  caixaRegistradoraModerna: 'as registradoras da loja',
  cavaleteDeToalha: 'o cavalete de toalha do banheiro',
  piaDePedra: 'a pia de pedra da cozinha (o nome casa com 2 versões; as duas fora)',
  piaDePedra_v2: 'a pia de pedra da cozinha (o nome casa com 2 versões; as duas fora)',
  armarioAlto: 'o armário alto da cozinha (o nome casa com 2 versões; as duas fora)',
  armarioAlto_v2: 'o armário alto da cozinha (o nome casa com 2 versões; as duas fora)',
}

/** A taverna, lote 1: já no catálogo desde o 3c4d48d19 (`lib/mobilia/moveisDeImagem.ts`), à mão. */
const JA_ENCAIXADOS = ['banco-de-encosto-alto', 'barril-no-cavalete', 'lareira-central', 'lareira-de-coifa', 'mesa-redonda-de-seis', 'prateleira-de-garrafas']

const SALAS = {
  taverna: {
    pasta: 'taverna',
    lote2: [
      { e: 'banco-de-encosto-alto-v2', rotulo: 'Banco de espaldar alto', grupo: 'tavernaEFesta', epoca: 'medieval', glifo: 'bancoDeEncosto', palavras: ['banco', 'banco de taverna', 'assento', 'espaldar', 'encosto'], uso: { papel: 'assento', lugares: 2, frente: ['sul'] } },
      { e: 'canecas-e-jarro', rotulo: 'Canecas e jarro', artigo: 'umas canecas e um jarro', grupo: 'tavernaEFesta', epoca: 'ambas', glifo: 'pratos', palavras: ['caneca', 'jarro', 'cerveja', 'bebida', 'copo'] },
      { e: 'cesto-do-teto', rotulo: 'Cesto pendurado no teto', grupo: 'tavernaEFesta', epoca: 'ambas', glifo: 'cestoDeVime', redonda: true, palavras: ['cesto', 'vime', 'pendurado', 'teto', 'corda'] },
      { e: 'chapeu-e-capa-no-prego', rotulo: 'Chapéu e capa no prego', artigo: 'um chapéu e uma capa no prego', grupo: 'tavernaEFesta', epoca: 'medieval', glifo: 'varalDeRoupa', palavras: ['chapéu', 'capa', 'prego', 'cabide', 'roupa'] },
      { e: 'estante-de-adega', rotulo: 'Estante de barris em baias', f: true, grupo: 'tavernaEFesta', epoca: 'ambas', glifo: 'barrisDeitados', palavras: ['barril', 'barris', 'estante', 'adega', 'tonel', 'vinho'] },
      // A mesa encosta na parede norte; os bancos ficam a oeste e a leste dela, a entrada é pelo sul.
      { e: 'reservado-medieval', rotulo: 'Reservado de taverna', grupo: 'tavernaEFesta', epoca: 'medieval', glifo: 'mesaDePatio', palavras: ['reservado', 'mesa', 'banco', 'divisória', 'cabine'], uso: { papel: 'mesa', frente: ['leste', 'oeste'], lugares: 4 } },
      { e: 'soleira-de-lareira', rotulo: 'Soleira de lareira', f: true, grupo: 'tavernaEFesta', epoca: 'ambas', glifo: 'lareira', palavras: ['soleira', 'lareira', 'laje', 'pedra'] },
    ],
  },
  salaDeEstar: {
    pasta: 'sala-de-estar',
    lote1: [
      { e: 'aparadorDeBaixela', rotulo: 'Aparador de baixela', grupo: 'sala', epoca: 'medieval', glifo: 'aparador', palavras: ['aparador', 'baixela', 'prataria', 'louça', 'credência'] },
      { e: 'cadeiraDeBalanco', rotulo: 'Cadeira de balanço', f: true, grupo: 'sala', epoca: 'ambas', glifo: 'cadeira', palavras: ['cadeira', 'balanço', 'cadeira de balanço', 'assento'], uso: ASSENTO },
      { e: 'mesaComTapete', rotulo: 'Mesa com tapete turco', f: true, grupo: 'sala', epoca: 'medieval', glifo: 'mesa', palavras: ['mesa', 'tapete', 'toalha', 'solar'], uso: { papel: 'mesa', frente: TODOS_OS_LADOS } },
      { e: 'mesaDeCentro', rotulo: 'Mesa de centro', f: true, grupo: 'sala', epoca: 'moderno', glifo: 'mesaQuadrada', palavras: ['mesa', 'mesa de centro', 'mesinha', 'sala'], uso: { papel: 'mesa', frente: ['norte', 'sul'] } },
      { e: 'mesinhaComAbajur', rotulo: 'Mesinha com abajur', f: true, grupo: 'sala', epoca: 'moderno', glifo: 'criadoMudo', palavras: ['mesinha', 'abajur', 'luminária', 'mesa de canto', 'lâmpada'] },
      { e: 'paraFogo', rotulo: 'Para-fogo', grupo: 'sala', epoca: 'ambas', glifo: 'biombo', palavras: ['para-fogo', 'lareira', 'tela', 'grade da lareira'] },
      { e: 'tvComRack', rotulo: 'TV com rack', artigo: 'uma TV com rack', grupo: 'sala', epoca: 'moderno', glifo: 'aparador', palavras: ['tv', 'televisão', 'televisor', 'rack'] },
    ],
    lote2: [
      { e: 'abajurDePe', rotulo: 'Abajur de pé', grupo: 'enfeites', epoca: 'moderno', glifo: 'candelabroDeChao', redonda: true, palavras: ['abajur', 'luminária', 'lâmpada', 'luz', 'luminária de chão'] },
      { e: 'dosselDoSenhor', rotulo: 'Dossel do senhor', grupo: 'sala', epoca: 'medieval', glifo: 'tronoReal', palavras: ['dossel', 'cadeira de honra', 'trono', 'estrado', 'senhor'], uso: ASSENTO },
      { e: 'espelhoDeParede', rotulo: 'Espelho de parede', grupo: 'enfeites', epoca: 'ambas', glifo: 'pintura', palavras: ['espelho', 'moldura', 'parede'] },
      { e: 'pianoDeCauda', rotulo: 'Piano de cauda', grupo: 'sala', epoca: 'moderno', glifo: 'piano', palavras: ['piano', 'piano de cauda', 'música', 'instrumento'] },
      { e: 'radioComRetratos', rotulo: 'Rádio com porta-retratos', grupo: 'enfeites', epoca: 'moderno', glifo: 'maquinaDeEscrever', palavras: ['rádio', 'porta-retrato', 'retrato', 'foto'] },
      // O encosto corre no norte e no oeste: quem senta olha para o sudeste.
      { e: 'sofaDeCanto', rotulo: 'Sofá de canto', grupo: 'sala', epoca: 'moderno', glifo: 'sofa', palavras: ['sofá', 'sofá de canto', 'estofado', 'assento'], uso: { papel: 'assento', lugares: 1, frente: ['sul', 'leste'] } },
    ],
  },
  quarto: {
    pasta: 'quarto',
    lote1: [
      { e: 'bercoDeBalanco', rotulo: 'Berço de balanço', grupo: 'quarto', epoca: 'medieval', glifo: 'berco', palavras: ['berço', 'bebê', 'balanço', 'capota'] },
      { e: 'cabideDeParede', rotulo: 'Cabide de parede', grupo: 'quarto', epoca: 'ambas', glifo: 'varalDeRoupa', palavras: ['cabide', 'capa', 'chapéu', 'avental', 'roupa'] },
      { e: 'camaArmario', rotulo: 'Cama-armário', f: true, grupo: 'quarto', epoca: 'medieval', glifo: 'camaDeCasal', palavras: ['cama', 'cama-armário', 'alcova', 'cortina', 'dormir'] },
      { e: 'comoda', rotulo: 'Cômoda', f: true, grupo: 'quarto', epoca: 'ambas', glifo: 'guardaRoupa', palavras: ['cômoda', 'gaveta', 'bacia', 'jarro'] },
      { e: 'comodaComEspelho', rotulo: 'Cômoda com espelho', f: true, grupo: 'quarto', epoca: 'moderno', glifo: 'guardaRoupa', palavras: ['cômoda', 'espelho', 'gaveta'] },
      { e: 'esquentadorDeCama', rotulo: 'Esquentador de cama', grupo: 'quarto', epoca: 'medieval', glifo: 'caldeirao', palavras: ['esquentador', 'aquecedor de cama', 'cobre', 'brasa'] },
      { e: 'mala', rotulo: 'Mala de couro', f: true, grupo: 'quarto', epoca: 'ambas', glifo: 'bau', palavras: ['mala', 'bagagem', 'couro', 'viagem'] },
      { e: 'penteadeiraComBanquinho', rotulo: 'Penteadeira com banquinho', f: true, grupo: 'quarto', epoca: 'moderno', glifo: 'escrivaninha', palavras: ['penteadeira', 'espelho', 'banquinho', 'maquiagem'], uso: { papel: 'mesa', frente: ['sul'], lugares: 1 } },
    ],
    lote2: [
      { e: 'bercoDeVime', rotulo: 'Berço de vime', grupo: 'quarto', epoca: 'medieval', glifo: 'berco', palavras: ['berço', 'vime', 'bebê', 'capota'] },
      { e: 'closetEmbutido', rotulo: 'Closet embutido', grupo: 'quarto', epoca: 'moderno', glifo: 'guardaRoupa', palavras: ['closet', 'armário', 'guarda-roupa', 'roupas'] },
      { e: 'criadoMudoModerno', rotulo: 'Criado-mudo moderno', grupo: 'quarto', epoca: 'moderno', glifo: 'criadoMudo', palavras: ['criado-mudo', 'mesa de cabeceira', 'abajur', 'despertador'] },
      { e: 'criadoMudoModernoEspelhado', rotulo: 'Criado-mudo moderno (espelhado)', grupo: 'quarto', epoca: 'moderno', glifo: 'criadoMudo', palavras: ['criado-mudo', 'mesa de cabeceira', 'abajur', 'despertador'] },
      { e: 'estradoDeDossel', rotulo: 'Estrado de cama', grupo: 'quarto', epoca: 'ambas', glifo: 'deckDeMadeira', palavras: ['estrado', 'degrau', 'tablado', 'cama'] },
      { e: 'estradoDeDosselGrande', rotulo: 'Estrado de cama grande', grupo: 'quarto', epoca: 'ambas', glifo: 'deckDeMadeira', palavras: ['estrado', 'degrau', 'tablado', 'cama', 'dossel'] },
      { e: 'penico', rotulo: 'Penico de louça', grupo: 'quarto', epoca: 'ambas', glifo: 'baldeDeDejetos', redonda: true, palavras: ['penico', 'urinol', 'louça'] },
      { e: 'penicoDeFerro', rotulo: 'Penico de ferro', grupo: 'quarto', epoca: 'ambas', glifo: 'baldeDeDejetos', redonda: true, palavras: ['penico', 'urinol', 'ferro esmaltado'] },
    ],
  },
  cozinha: {
    pasta: 'cozinha',
    lote1: [
      { e: 'bancadaDeCanto', rotulo: 'Bancada de canto', f: true, grupo: 'cozinha', epoca: 'ambas', glifo: 'balcao', palavras: ['bancada', 'canto', 'tampo', 'balcão de cozinha'] },
      { e: 'bancadaModular', rotulo: 'Bancada de cozinha', f: true, grupo: 'cozinha', epoca: 'ambas', glifo: 'balcao', palavras: ['bancada', 'tábua', 'faca', 'tampo', 'balcão de cozinha'] },
      { e: 'bancadaModularB', rotulo: 'Bancada de cozinha (B)', f: true, grupo: 'cozinha', epoca: 'ambas', glifo: 'balcao', palavras: ['bancada', 'ovos', 'pano de prato', 'tampo'] },
      { e: 'caixaDeLenha', rotulo: 'Caixa de lenha', f: true, grupo: 'cozinha', epoca: 'ambas', glifo: 'troncos', palavras: ['lenha', 'achas', 'caixa de lenha', 'cavacos'] },
      { e: 'fogaoAGas', rotulo: 'Fogão a gás', grupo: 'cozinha', epoca: 'moderno', glifo: 'fogao', palavras: ['fogão', 'gás', 'panela', 'bocas'] },
      { e: 'fogaoALenhaDeFerro', rotulo: 'Fogão a lenha de ferro', grupo: 'cozinha', epoca: 'moderno', glifo: 'fogao', palavras: ['fogão', 'fogão a lenha', 'forno', 'ferro fundido'] },
      // O tampo na faixa norte e as 2 banquetas na faixa sul.
      { e: 'ilhaDeCozinha', rotulo: 'Ilha de cozinha', f: true, grupo: 'cozinha', epoca: 'moderno', glifo: 'balcao', palavras: ['ilha', 'bancada', 'banqueta', 'granito'], uso: { papel: 'mesa', frente: ['sul'], lugares: 2 } },
      { e: 'prateleiraDePratos', rotulo: 'Prateleira de pratos', f: true, grupo: 'cozinha', epoca: 'medieval', glifo: 'prateleiraDePotes', palavras: ['prateleira', 'pratos', 'louça', 'canecas', 'estanho'] },
    ],
    lote2: [
      { e: 'aroDeCaca', rotulo: 'Aro de caça do teto', grupo: 'cozinha', epoca: 'medieval', glifo: 'ganchoComCarne', redonda: true, palavras: ['caça', 'faisão', 'presunto', 'pendurado', 'teto', 'alho'] },
      { e: 'barraDePanelas', rotulo: 'Barra de panelas', f: true, grupo: 'cozinha', epoca: 'ambas', glifo: 'prateleiraDePotes', palavras: ['panela', 'panelas de cobre', 'frigideira', 'concha', 'ganchos'] },
      { e: 'cadeiraDeBebe', rotulo: 'Cadeira alta de bebê', f: true, grupo: 'mesasEAssentos', epoca: 'ambas', glifo: 'cadeira', palavras: ['cadeira de bebê', 'cadeirão', 'bebê', 'papinha'] },
      { e: 'cepoDeCortar', rotulo: 'Cepo de cortar', grupo: 'cozinha', epoca: 'ambas', glifo: 'tocoComMachado', redonda: true, palavras: ['cepo', 'cutelo', 'tronco', 'açougue', 'cortar carne'] },
      { e: 'espetoDaLareira', rotulo: 'Espeto da lareira', grupo: 'cozinha', epoca: 'medieval', glifo: 'churrasqueira', palavras: ['espeto', 'assado', 'grelha', 'lareira', 'pernil'] },
      { e: 'fogaoVitoriano', rotulo: 'Fogão vitoriano', grupo: 'cozinha', epoca: 'moderno', glifo: 'fogao', palavras: ['fogão', 'fogão de ferro', 'forno', 'vitoriano'] },
      { e: 'fornoDePaoDeParede', rotulo: 'Forno de pão de parede', grupo: 'cozinha', epoca: 'medieval', glifo: 'fornoDePao', palavras: ['forno', 'pão', 'padeiro', 'forno de barro'] },
      { e: 'trempeComPanela', rotulo: 'Trempe com panela', f: true, grupo: 'cozinha', epoca: 'medieval', glifo: 'caldeirao', palavras: ['trempe', 'panela', 'caçarola', 'fogo de chão', 'brasa'] },
    ],
  },
  banheiro: {
    pasta: 'banheiro',
    lote1: [
      { e: 'aquecedorDeBanho', rotulo: 'Aquecedor de banho', grupo: 'banheiro', epoca: 'moderno', glifo: 'tamborQuimico', palavras: ['aquecedor', 'água quente', 'cobre', 'boiler'] },
      { e: 'baciaDePes', rotulo: 'Bacia de louça', f: true, grupo: 'banheiro', epoca: 'ambas', glifo: 'tinaDeMadeira', redonda: true, palavras: ['bacia', 'bacia de pés', 'louça'] },
      { e: 'baciaDePesDeZinco', rotulo: 'Bacia de zinco', f: true, grupo: 'banheiro', epoca: 'ambas', glifo: 'tinaDeMadeira', redonda: true, palavras: ['bacia', 'bacia de pés', 'zinco'] },
      { e: 'banheiraDePes', rotulo: 'Banheira de pés de garra', f: true, grupo: 'banheiro', epoca: 'moderno', glifo: 'banheira', palavras: ['banheira', 'pés de garra', 'banho'] },
      { e: 'caixaSanitaria', rotulo: 'Caixa-sanitária', f: true, grupo: 'banheiro', epoca: 'medieval', glifo: 'privada', palavras: ['caixa-sanitária', 'privada', 'cadeira furada', 'penico'] },
      { e: 'caixaSanitariaAberta', rotulo: 'Caixa-sanitária aberta', f: true, grupo: 'banheiro', epoca: 'medieval', glifo: 'privada', palavras: ['caixa-sanitária', 'privada', 'cadeira furada', 'penico'] },
      { e: 'latrinaDeBanco', rotulo: 'Latrina coletiva', f: true, grupo: 'banheiro', epoca: 'medieval', glifo: 'latrinaDeCela', palavras: ['latrina', 'privada', 'coletiva', 'furo'] },
      { e: 'piaDeColuna', rotulo: 'Pia de coluna', f: true, grupo: 'banheiro', epoca: 'moderno', glifo: 'pia', palavras: ['pia', 'lavatório', 'torneira', 'louça'] },
      { e: 'piaDupla', rotulo: 'Bancada de duas cubas', f: true, grupo: 'banheiro', epoca: 'moderno', glifo: 'gabineteDeBanheiro', palavras: ['pia', 'cuba', 'bancada', 'mármore', 'gabinete'] },
    ],
    lote2: [
      { e: 'baiaDePrivada', rotulo: 'Baia de privada', f: true, grupo: 'banheiro', epoca: 'moderno', glifo: 'vasoSanitarioModerno', palavras: ['privada', 'vaso', 'cabine', 'sanitário', 'banheiro público'] },
      { e: 'bancoDeSauna', rotulo: 'Banco de sauna', grupo: 'esporteELazer', epoca: 'ambas', glifo: 'bancoCorrido', palavras: ['sauna', 'banco', 'degrau', 'vapor'], uso: { papel: 'assento', lugares: 2, frente: ['sul'] } },
      { e: 'bancoDeSaunaComBetula', rotulo: 'Banco de sauna com bétula', grupo: 'esporteELazer', epoca: 'ambas', glifo: 'bancoCorrido', palavras: ['sauna', 'banco', 'bétula', 'vapor'], uso: { papel: 'assento', lugares: 2, frente: ['sul'] } },
      { e: 'banheiraEmbutida', rotulo: 'Banheira embutida', f: true, grupo: 'banheiro', epoca: 'moderno', glifo: 'banheiraModerna', palavras: ['banheira', 'azulejo', 'ducha', 'banho'] },
      { e: 'espelhoRedondo', rotulo: 'Espelho redondo', grupo: 'banheiro', epoca: 'ambas', glifo: 'pintura', palavras: ['espelho', 'moldura', 'parede'] },
      { e: 'espelhoRetangular', rotulo: 'Espelho de moldura entalhada', grupo: 'banheiro', epoca: 'ambas', glifo: 'pintura', palavras: ['espelho', 'moldura', 'parede'] },
      { e: 'fogaoDePedras', rotulo: 'Fogão de sauna', grupo: 'esporteELazer', epoca: 'ambas', glifo: 'braseiro', palavras: ['sauna', 'pedras', 'fogão', 'vapor'] },
      { e: 'latrinaDeParede', rotulo: 'Latrina de castelo', f: true, grupo: 'castelo', epoca: 'medieval', glifo: 'latrinaDeCela', palavras: ['latrina', 'garderobe', 'privada', 'muralha'] },
      { e: 'mesaDeBanhoDoBebe', rotulo: 'Mesa de banho do bebê', f: true, grupo: 'banheiro', epoca: 'moderno', glifo: 'gabineteDeBanheiro', palavras: ['bebê', 'banho', 'trocador', 'bacia'] },
      { e: 'mictorioDeCalha', rotulo: 'Mictório de calha', grupo: 'banheiro', epoca: 'moderno', glifo: 'vasoSanitarioModerno', palavras: ['mictório', 'urinol', 'banheiro público', 'calha'] },
      { e: 'tinaComDossel', rotulo: 'Tina com dossel', f: true, grupo: 'banheiro', epoca: 'medieval', glifo: 'tinaDeMadeira', palavras: ['tina', 'banho', 'dossel', 'cortina', 'banheira'] },
    ],
  },
  loja: {
    pasta: 'loja',
    lote1: [
      { e: 'armarioVitrine', rotulo: 'Armário-vitrine', grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'armario', palavras: ['vitrine', 'armário', 'mostruário', 'loja'] },
      { e: 'balancaDeMostrador', rotulo: 'Balança de mostrador', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balancaDeMercador', palavras: ['balança', 'pesar', 'mostrador', 'mercearia'] },
      // As costas (as fechaduras) ao norte, do lado do dono; o freguês fica embaixo.
      { e: 'balcaoVitrine', rotulo: 'Balcão-vitrine', grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balcao', palavras: ['balcão', 'vitrine', 'vitrine de balcão', 'loja', 'mostruário', 'vidro'], uso: { papel: 'balcao', frente: ['sul'] } },
      { e: 'balcaoVitrineB', rotulo: 'Balcão-vitrine (B)', grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balcao', palavras: ['balcão', 'vitrine', 'vitrine de balcão', 'loja', 'mostruário', 'vidro'], uso: { papel: 'balcao', frente: ['sul'] } },
      { e: 'gaveteiroDeBoticario', rotulo: 'Gaveteiro de boticário', grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'estanteDePocoes', palavras: ['boticário', 'gaveteiro', 'farmácia', 'gavetinhas', 'frascos'] },
      { e: 'gondola', rotulo: 'Gôndola de mercado', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'prateleiraDeDeposito', palavras: ['gôndola', 'prateleira', 'mercado', 'supermercado', 'mercadoria'] },
      { e: 'gondolaB', rotulo: 'Gôndola de mercado (B)', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'prateleiraDeDeposito', palavras: ['gôndola', 'prateleira', 'mercado', 'supermercado', 'mercadoria'] },
      { e: 'pontaDeGondola', rotulo: 'Ponta de gôndola', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'pilhaDeCaixas', palavras: ['gôndola', 'oferta', 'latas', 'promoção'] },
      { e: 'tabuaDeJanela', rotulo: 'Tábua de janela', f: true, grupo: 'lojaEMercado', epoca: 'medieval', glifo: 'bancaDeFrutas', palavras: ['tábua de janela', 'balcão', 'peitoril', 'toldo', 'loja'] },
      { e: 'vitrineRefrigerada', rotulo: 'Vitrine refrigerada', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', palavras: ['vitrine', 'refrigerada', 'geladeira', 'frios'] },
      { e: 'vitrineRefrigeradaB', rotulo: 'Vitrine refrigerada (B)', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', palavras: ['vitrine', 'refrigerada', 'geladeira', 'frios'] },
    ],
    lote2: [
      { e: 'almofarizDeChao', rotulo: 'Almofariz de bronze', grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'caldeirao', redonda: true, palavras: ['almofariz', 'pilão', 'bronze', 'boticário'] },
      // O atendente ao norte, o freguês ao sul.
      { e: 'balcaoDeSoda', rotulo: 'Balcão de soda', grupo: 'lanchonete', epoca: 'moderno', glifo: 'balcaoDeTaverna', palavras: ['balcão', 'soda', 'lanchonete', 'sorvete', 'refrigerante'], uso: { papel: 'balcao', frente: ['sul'] } },
      { e: 'banquetaDeSoda', rotulo: 'Banqueta de lanchonete', f: true, grupo: 'lanchonete', epoca: 'moderno', glifo: 'banqueta', redonda: true, palavras: ['banqueta', 'banquinho', 'banco', 'assento', 'lanchonete'], uso: { papel: 'assento', lugares: 1, frente: TODOS_OS_LADOS } },
      { e: 'banquetaDeSodaMadeira', rotulo: 'Banqueta de palhinha', f: true, grupo: 'lanchonete', epoca: 'ambas', glifo: 'banqueta', redonda: true, palavras: ['banqueta', 'banquinho', 'banco', 'palhinha', 'assento'], uso: { papel: 'assento', lugares: 1, frente: TODOS_OS_LADOS } },
      { e: 'engradados', rotulo: 'Engradados', artigo: 'uns engradados', grupo: 'lanchonete', epoca: 'moderno', glifo: 'pilhaDeCaixas', palavras: ['engradado', 'refrigerante', 'garrafas', 'caixote'] },
      { e: 'escadaDeTrilho', rotulo: 'Escada de trilho', f: true, grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'escadaDeMao', palavras: ['escada', 'trilho', 'estante', 'biblioteca'] },
      { e: 'escrivaninhaAlta', rotulo: 'Escrivaninha do caixeiro', f: true, grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'escrivaninha', palavras: ['escrivaninha', 'livro-caixa', 'caixeiro', 'tinteiro'], uso: { papel: 'mesa', frente: ['sul'], lugares: 1 } },
      { e: 'expositorGiratorio', rotulo: 'Expositor de cartões', grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'globoTerrestre', redonda: true, palavras: ['expositor', 'cartões', 'postais', 'giratório'] },
      { e: 'fatiador', rotulo: 'Fatiador de frios', grupo: 'lanchonete', epoca: 'moderno', glifo: 'mesaDeCorte', palavras: ['fatiador', 'frios', 'salame', 'presunto'] },
      { e: 'geladeiraDePortaDeVidro', rotulo: 'Geladeira de porta de vidro', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', palavras: ['geladeira', 'refrigerador', 'bebidas', 'refrigerante', 'cerveja', 'garrafas'] },
      { e: 'pontaDeBalcaoVitrineLeste', rotulo: 'Ponta do balcão-vitrine (leste)', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balcao', palavras: ['balcão', 'vitrine', 'ponta'] },
      { e: 'pontaDeBalcaoVitrineOeste', rotulo: 'Ponta do balcão-vitrine (oeste)', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balcao', palavras: ['balcão', 'vitrine', 'ponta'] },
      { e: 'pontaDeVitrineRefrigeradaLeste', rotulo: 'Ponta da vitrine refrigerada (leste)', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', palavras: ['vitrine', 'refrigerada', 'ponta'] },
      { e: 'pontaDeVitrineRefrigeradaOeste', rotulo: 'Ponta da vitrine refrigerada (oeste)', f: true, grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', palavras: ['vitrine', 'refrigerada', 'ponta'] },
      { e: 'varaDePendurar', rotulo: 'Vara de pendurar', f: true, grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'ganchoComCarne', palavras: ['vara', 'presunto', 'cebola', 'ervas', 'linguiça', 'pendurado'] },
    ],
  },
  adega: {
    pasta: 'adega',
    lote1: [
      { e: 'barrilMesa', rotulo: 'Barril-mesa', grupo: 'armazenagem', epoca: 'ambas', glifo: 'barril', redonda: true, palavras: ['barril', 'mesa', 'provar', 'vinho', 'adega'], uso: { papel: 'mesa', frente: TODOS_OS_LADOS } },
      { e: 'barrisEmDuasCamadas', rotulo: 'Barris em duas camadas', artigo: 'uns barris em duas camadas', grupo: 'armazenagem', epoca: 'ambas', glifo: 'barrisDeitados', palavras: ['barril', 'barris', 'tonel', 'adega', 'vinho'] },
      { e: 'cadeiraDeBarril', rotulo: 'Cadeira de barril', f: true, grupo: 'armazenagem', epoca: 'ambas', glifo: 'cadeira', redonda: true, palavras: ['cadeira', 'barril', 'assento', 'adega'], uso: ASSENTO },
      { e: 'cestoDeGarrafas', rotulo: 'Cesto de garrafas', grupo: 'armazenagem', epoca: 'ambas', glifo: 'cestoDeVime', palavras: ['cesto', 'garrafa', 'vime', 'vinho'] },
      { e: 'garrafeira', rotulo: 'Garrafeira', f: true, grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDeDeposito', palavras: ['garrafeira', 'garrafa', 'vinho', 'adega', 'estante'] },
      { e: 'garrafeiraB', rotulo: 'Garrafeira (B)', f: true, grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDeDeposito', palavras: ['garrafeira', 'garrafa', 'vinho', 'adega', 'estante'] },
      { e: 'garrafeiraDupla', rotulo: 'Garrafeira dupla', f: true, grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDeDeposito', palavras: ['garrafeira', 'garrafa', 'vinho', 'adega', 'estante'] },
      { e: 'prensaDeVara', rotulo: 'Prensa de vara', f: true, grupo: 'fazenda', epoca: 'medieval', glifo: 'lagarDeUva', palavras: ['prensa', 'lagar', 'uva', 'vinho', 'fuso'] },
    ],
    lote2: [
      { e: 'barrilNoCavaleteNS', rotulo: 'Barril no cavalete (de frente)', grupo: 'armazenagem', epoca: 'ambas', glifo: 'barrilNoCavalete', palavras: ['barril', 'cavalete', 'torneira', 'tonel', 'vinho', 'cerveja'] },
      { e: 'escadaDePedra', rotulo: 'Escada de pedra de porão', f: true, grupo: 'armazenagem', epoca: 'ambas', glifo: 'lanceDeDegraus', palavras: ['escada', 'degraus', 'porão', 'pedra'] },
      { e: 'garrafeiraC', rotulo: 'Garrafeira (C)', f: true, grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDeDeposito', palavras: ['garrafeira', 'garrafa', 'vinho', 'adega', 'estante'] },
      { e: 'moinhoDeMalte', rotulo: 'Moinho de malte', grupo: 'armazenagem', epoca: 'ambas', glifo: 'moDePedra', palavras: ['moinho', 'malte', 'cerveja', 'cervejaria', 'moega'] },
      { e: 'nichoDeCopos', rotulo: 'Nicho de copos', grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDePotes', palavras: ['nicho', 'copos', 'vela', 'parede'] },
      { e: 'suporteDeFunis', rotulo: 'Suporte de funis do teto', grupo: 'armazenagem', epoca: 'ambas', glifo: 'lustreDeVelas', redonda: true, palavras: ['funil', 'funis', 'jarros', 'conchas', 'teto', 'pendurado'] },
    ],
  },
  oficina: {
    pasta: 'oficina',
    lote1: [
      { e: 'bancaDeCarpinteiro', rotulo: 'Banca de carpinteiro', f: true, grupo: 'oficina', epoca: 'ambas', glifo: 'bancadaDeFerramentas', palavras: ['banca', 'bancada', 'carpinteiro', 'marcenaria', 'morsa', 'serrote'] },
      { e: 'bancaDeCarpinteiroB', rotulo: 'Banca de carpinteiro (B)', f: true, grupo: 'oficina', epoca: 'ambas', glifo: 'bancadaDeFerramentas', palavras: ['banca', 'bancada', 'carpinteiro', 'marcenaria', 'plaina'] },
      { e: 'carrinhoDeFerramentas', rotulo: 'Carrinho de ferramentas', grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'carrinhoDeMao', palavras: ['carrinho', 'ferramentas', 'chave', 'mecânico'] },
      { e: 'escaninhoDeBarras', rotulo: 'Escaninho de barras', grupo: 'oficina', epoca: 'ambas', glifo: 'prateleiraDeCanos', palavras: ['barras', 'ferro', 'vergalhão', 'escaninho', 'ferreiro'] },
      { e: 'furadeiraDeColuna', rotulo: 'Furadeira de coluna', f: true, grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'engrenagem', palavras: ['furadeira', 'broca', 'máquina'] },
      { e: 'morsaDePoste', rotulo: 'Morsa de poste', f: true, grupo: 'oficina', epoca: 'ambas', glifo: 'bigorna', palavras: ['morsa', 'torno de bancada', 'ferreiro'] },
      { e: 'painelDeCarpinteiro', rotulo: 'Painel de ferramentas de carpinteiro', grupo: 'oficina', epoca: 'ambas', glifo: 'suporteDeArmas', palavras: ['ferramentas', 'serrote', 'formão', 'carpinteiro', 'painel'] },
      { e: 'painelDeFerreiro', rotulo: 'Painel de ferraduras e tenazes', grupo: 'oficina', epoca: 'ambas', glifo: 'suporteDeArmas', palavras: ['ferradura', 'tenaz', 'martelo', 'ferreiro', 'painel'] },
      { e: 'suporteDeTenazes', rotulo: 'Suporte de tenazes', grupo: 'oficina', epoca: 'ambas', glifo: 'suporteDeArmas', palavras: ['tenaz', 'tenazes', 'ferreiro', 'forja'] },
      { e: 'tabuasEncostadas', rotulo: 'Tábuas encostadas', artigo: 'umas tábuas encostadas', grupo: 'oficina', epoca: 'ambas', glifo: 'troncos', palavras: ['tábuas', 'ripas', 'madeira', 'carpinteiro'] },
      { e: 'tornoDeVolante', rotulo: 'Torno de pedal', grupo: 'oficina', epoca: 'ambas', glifo: 'rocaDeFiar', palavras: ['torno', 'tornear', 'pedal', 'volante', 'carpinteiro'] },
    ],
    lote2: [
      { e: 'cavaleteDeRasparCouro', rotulo: 'Cavalete de raspar couro', grupo: 'fazenda', epoca: 'medieval', glifo: 'mesaDeCorte', palavras: ['couro', 'curtume', 'pele', 'raspar'] },
      { e: 'eixoDeTransmissao', rotulo: 'Eixo de transmissão', grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'engrenagem', palavras: ['eixo', 'polia', 'correia', 'transmissão'] },
      { e: 'estanteDePneus', rotulo: 'Estante de pneus', f: true, grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'prateleiraDeCanos', palavras: ['pneu', 'pneus', 'borracharia', 'estante'] },
      { e: 'fornalhaDeAlquimista', rotulo: 'Fornalha de alquimista', f: true, grupo: 'magiaEAlquimia', epoca: 'medieval', glifo: 'fornalha', palavras: ['alquimia', 'alambique', 'retorta', 'fornalha', 'destilar'] },
      { e: 'fornoDeOleiro', rotulo: 'Forno de oleiro', grupo: 'oficina', epoca: 'ambas', glifo: 'fornoDePao', palavras: ['forno', 'oleiro', 'cerâmica', 'olaria'] },
      { e: 'guinchoDeMotor', rotulo: 'Guincho de motor', grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'guinchoDeCorrente', palavras: ['guincho', 'girafa', 'motor', 'mecânico'] },
      { e: 'pilhaDePneus', rotulo: 'Pilha de pneus', f: true, grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'rodaDeCarroca', redonda: true, palavras: ['pneu', 'pneus', 'borracharia'] },
      { e: 'rodaDeOleiro', rotulo: 'Roda de oleiro', f: true, grupo: 'oficina', epoca: 'ambas', glifo: 'rocaDeFiar', palavras: ['roda de oleiro', 'oleiro', 'cerâmica', 'barro', 'olaria'] },
      { e: 'suporteDeBarrasDoTeto', rotulo: 'Suporte de barras do teto', grupo: 'oficina', epoca: 'ambas', glifo: 'prateleiraDeCanos', palavras: ['barras', 'ferro', 'teto', 'pendurado', 'vergalhão'] },
      { e: 'tearGrande', rotulo: 'Tear grande', grupo: 'fazenda', epoca: 'medieval', glifo: 'tearDePedal', palavras: ['tear', 'tecelão', 'pano', 'tecido', 'urdidura'] },
    ],
  },
  // A MARINHA (25/12/2026, `docs/planos/objetos-da-marinha-2026-12-25.md`): um lote só, com a cor à escolha (`pinta` no
  // `.json` do estúdio, que também diz a altura da sombra, as versões e a luz de nascença).
  marinha: {
    pasta: 'marinha',
    lote1: [
      { e: 'torreDeComunicacoes', rotulo: 'Torre de comunicações', f: true, grupo: 'marinha', epoca: 'moderno', glifo: 'torreDeRadio', palavras: ['torre', 'antena', 'rádio', 'comunicação', 'treliça', 'sinal', 'quartel', 'base naval'] },
      { e: 'torrePequenaDeSinal', rotulo: 'Torre de comunicações pequena', f: true, grupo: 'marinha', epoca: 'moderno', glifo: 'torreDeRadio', palavras: ['torre', 'antena', 'rádio', 'comunicação', 'treliça', 'repetidora'] },
      { e: 'mastroDeAntena', rotulo: 'Mastro de antena com estais', grupo: 'marinha', epoca: 'moderno', glifo: 'torreDeRadio', palavras: ['antena', 'mastro', 'cabo', 'estai', 'rádio', 'comunicação'] },
      { e: 'casaDeRadio', rotulo: 'Casa de rádio', f: true, grupo: 'marinha', epoca: 'moderno', glifo: 'guarita', palavras: ['casa', 'cabine', 'guarita', 'posto', 'estação', 'rádio', 'telhado', 'comunicação'] },
      { e: 'posteDeFio', rotulo: 'Poste de fio', grupo: 'marinha', epoca: 'moderno', glifo: 'posteDeLuzModerno', palavras: ['poste', 'fio', 'telégrafo', 'telefone', 'isolador', 'cruzeta', 'rede elétrica'] },
      { e: 'carretelDeCabo', rotulo: 'Carretel de cabo', grupo: 'marinha', epoca: 'moderno', glifo: 'cordasEnroladas', palavras: ['carretel', 'bobina', 'cabo', 'fio', 'rolo'] },
      { e: 'caixaDeJuncao', rotulo: 'Caixa de junção', f: true, grupo: 'marinha', epoca: 'moderno', glifo: 'quadroDeDisjuntores', palavras: ['caixa', 'junção', 'fio', 'eletricidade', 'força', 'ligação', 'derivação'] },
      { e: 'painelComunicador', rotulo: 'Painel comunicador', grupo: 'marinha', epoca: 'moderno', glifo: 'quadroDeDisjuntores', palavras: ['painel', 'comunicador', 'console', 'mostrador', 'chave', 'botão', 'luz', 'controle', 'rádio'] },
      { e: 'mesaDeComunicacoes', rotulo: 'Mesa de comunicações', f: true, grupo: 'marinha', epoca: 'moderno', glifo: 'radioDeCampanha', palavras: ['mesa', 'rádio', 'telégrafo', 'código morse', 'fone', 'operador', 'cadeira'], uso: { papel: 'mesa', frente: ['sul'], lugares: 1 } },
      { e: 'painelDeBotoes', rotulo: 'Painel de botões', grupo: 'marinha', epoca: 'moderno', glifo: 'painelDeAlavancas', palavras: ['painel', 'botão', 'console', 'comando', 'controle', 'chave'] },
      { e: 'mapaComLuzes', rotulo: 'Mapa de parede com luzes', grupo: 'marinha', epoca: 'moderno', glifo: 'mesaDeNavegacao', palavras: ['mapa', 'carta náutica', 'luz', 'rota', 'parede', 'quadro'] },
      { e: 'lanternaDeSinais', rotulo: 'Lanterna de sinais', f: true, grupo: 'marinha', epoca: 'moderno', glifo: 'holofote', palavras: ['lanterna', 'sinal', 'luz', 'código morse', 'veneziana', 'holofote', 'farolete'] },
      { e: 'altoFalanteNoPoste', rotulo: 'Alto-falante no poste', grupo: 'marinha', epoca: 'moderno', glifo: 'posteDeLuzModerno', palavras: ['alto-falante', 'corneta', 'sirene', 'aviso', 'som', 'megafone', 'poste'] },
      { e: 'fioEsticado', rotulo: 'Fio esticado', grupo: 'marinha', epoca: 'moderno', glifo: 'cordaEsticada', palavras: ['fio', 'cabo', 'linha', 'telégrafo', 'telefone', 'poste', 'rede elétrica'] },
      { e: 'fioNoChao', rotulo: 'Fio no chão', grupo: 'marinha', epoca: 'moderno', glifo: 'cordasEnroladas', palavras: ['cabo', 'mangueira', 'extensão', 'chão', 'eletricidade'] },
      { e: 'boiaDeSinal', rotulo: 'Boia de sinal', f: true, grupo: 'marinha', epoca: 'moderno', glifo: 'farol', redonda: true, palavras: ['boia', 'água', 'mar', 'luz', 'sinal', 'canal', 'porto'] },
      { e: 'pratoDeSinal', rotulo: 'Prato de sinal', grupo: 'marinha', epoca: 'moderno', glifo: 'antenaParabolica', palavras: ['prato', 'antena', 'antena parabólica', 'satélite', 'radar', 'sinal', 'rádio', 'comunicação'] },
      { e: 'mastroComBandeiraDaMarinha', rotulo: 'Mastro com bandeira da Marinha', grupo: 'marinha', epoca: 'moderno', glifo: 'mastroComBandeira', palavras: ['bandeira', 'mastro', 'marinha', 'pavilhão', 'quartel', 'base naval'] },
    ],
  },
  // O CASSINO (26/12/2026, `docs/planos/cassino-2026-12-26.md`): um lote até aqui. A paleta das cores, as versões (parada e
  // jogando), onde estão as lâmpadas e o que se repete vêm do `.json` do estúdio.
  cassino: {
    pasta: 'cassino',
    lote1: [
      { e: 'cacaNiquelAntigo', rotulo: 'Caça-níquel antigo', grupo: 'cassino', epoca: 'moderno', glifo: 'cofre', palavras: ['caça-níquel', 'caça níqueis', 'máquina', 'alavanca', 'moeda', 'jogo de azar', 'aposta', '777'] },
      { e: 'cacaNiquelModerno', rotulo: 'Caça-níquel moderno', grupo: 'cassino', epoca: 'moderno', glifo: 'cofre', palavras: ['caça-níquel', 'caça níqueis', 'máquina', 'tela', 'jogo de azar', 'aposta', '777'] },
      { e: 'cacaNiquelPirata', rotulo: 'Caça-níquel pirata', grupo: 'cassino', epoca: 'moderno', glifo: 'cofre', palavras: ['caça-níquel', 'caça níqueis', 'máquina', 'pirata', 'caveira', 'jogo de azar'] },
      { e: 'ilhaDeCacaNiqueis', rotulo: 'Ilha de caça-níqueis', f: true, grupo: 'cassino', epoca: 'moderno', glifo: 'cofre', palavras: ['caça-níquel', 'caça níqueis', 'máquinas', 'fileira', 'salão', 'jogo de azar'] },
      { e: 'maquinaDePachinko', rotulo: 'Máquina de pachinko', f: true, grupo: 'cassino', epoca: 'moderno', glifo: 'cofre', palavras: ['pachinko', 'bolinha', 'pinos', 'máquina', 'jogo de azar'] },
      { e: 'fileiraDePachinko', rotulo: 'Fileira de pachinko', f: true, grupo: 'cassino', epoca: 'moderno', glifo: 'cofre', palavras: ['pachinko', 'bolinha', 'máquinas', 'salão', 'jogo de azar'] },
      { e: 'painelDeKeno', rotulo: 'Painel de keno', grupo: 'cassino', epoca: 'moderno', glifo: 'quadroDeAvisos', palavras: ['keno', 'números', 'sorteio', 'loteria', 'placar', 'telão'] },
      { e: 'globoDeBingo', rotulo: 'Globo de bingo', grupo: 'cassino', epoca: 'ambas', glifo: 'globoTerrestre', palavras: ['bingo', 'bolas', 'gaiola', 'sorteio', 'loteria', 'manivela'] },
      { e: 'mesaDoCantador', rotulo: 'Mesa do cantador', f: true, grupo: 'cassino', epoca: 'moderno', glifo: 'mesaDeJogo', palavras: ['bingo', 'cantador', 'microfone', 'sorteio', 'locutor'], uso: { papel: 'mesa', frente: ['norte'], lugares: 1 } },
      { e: 'painelDeBingo', rotulo: 'Painel de números do bingo', grupo: 'cassino', epoca: 'moderno', glifo: 'quadroDeAvisos', palavras: ['bingo', 'números', 'placar', 'sorteio', 'telão'] },
      { e: 'mesaDePoquer', rotulo: 'Mesa de pôquer', f: true, grupo: 'cassino', epoca: 'ambas', glifo: 'mesaDeJogo', palavras: ['pôquer', 'poker', "hold'em", 'cartas', 'baralho', 'fichas', 'oval', 'feltro'], uso: { papel: 'mesa', frente: ['norte', 'sul', 'leste', 'oeste'], lugares: 9 } },
      { e: 'mesaDeVinteEUm', rotulo: 'Mesa de vinte e um', f: true, grupo: 'cassino', epoca: 'ambas', glifo: 'mesaDeJogo', palavras: ['blackjack', 'vinte e um', '21', 'cartas', 'baralho', 'crupiê', 'feltro'], uso: { papel: 'mesa', frente: ['sul', 'leste', 'oeste'], lugares: 7 } },
      { e: 'mesaDeRoleta', rotulo: 'Mesa de roleta', f: true, grupo: 'cassino', epoca: 'ambas', glifo: 'mesaDeJogo', palavras: ['roleta', 'bolinha', 'vermelho e preto', 'crupiê', 'aposta', 'feltro'], uso: { papel: 'mesa', frente: ['sul', 'leste'], lugares: 6 } },
      { e: 'mesaDeDados', rotulo: 'Mesa de dados', f: true, grupo: 'cassino', epoca: 'ambas', glifo: 'mesaDeJogo', palavras: ['dados', 'craps', 'banheira', 'aposta', 'feltro'], uso: { papel: 'mesa', frente: ['sul', 'leste', 'oeste'], lugares: 8 } },
      { e: 'mesaDeBacara', rotulo: 'Mesa de bacará', f: true, grupo: 'cassino', epoca: 'ambas', glifo: 'mesaDeJogo', palavras: ['bacará', 'baccarat', 'punto banco', 'cartas', 'banca', 'crupiê', 'feltro'], uso: { papel: 'mesa', frente: ['sul', 'leste', 'oeste'], lugares: 9 } },
      { e: 'rodaDaFortuna', rotulo: 'Roda da fortuna', f: true, grupo: 'cassino', epoca: 'ambas', glifo: 'rodaDeCarroca', palavras: ['roda', 'fortuna', 'sorte', 'girar', 'prêmio', 'parque', 'feira'] },
      { e: 'balcaoDeFichas', rotulo: 'Balcão de fichas', grupo: 'cassino', epoca: 'ambas', glifo: 'balcao', palavras: ['caixa', 'guichê', 'grade', 'fichas', 'troco', 'dinheiro', 'banco'], uso: { papel: 'balcao', frente: ['sul'], lugares: 3 } },
      { e: 'torreDeFichas', rotulo: 'Torre de fichas', f: true, grupo: 'cassino', epoca: 'ambas', glifo: 'moedaDeOuro', palavras: ['fichas', 'pilha', 'aposta', 'prêmio'] },
      { e: 'cadeiraDoCrupie', rotulo: 'Cadeira do crupiê', f: true, grupo: 'cassino', epoca: 'moderno', glifo: 'cadeira', palavras: ['cadeira', 'crupiê', 'assento', 'giratória'], uso: { papel: 'assento', frente: ['sul'], lugares: 1 } },
      { e: 'banquetaAlta', rotulo: 'Banqueta alta', f: true, grupo: 'cassino', epoca: 'ambas', glifo: 'banqueta', redonda: true, palavras: ['banqueta', 'banco alto', 'bar', 'assento'], uso: { papel: 'assento', frente: ['norte', 'sul', 'leste', 'oeste'], lugares: 1 } },
      { e: 'cordaoDeVeludo', rotulo: 'Cordão de veludo', grupo: 'cassino', epoca: 'ambas', glifo: 'cordaEsticada', palavras: ['cordão', 'corda', 'veludo', 'fila', 'isolamento', 'vip', 'poste'] },
      { e: 'letreiroDeNeon', rotulo: 'Letreiro de néon', grupo: 'cassino', epoca: 'moderno', glifo: 'placaDeLoja', palavras: ['letreiro', 'néon', 'neon', 'placa', 'luminoso', 'fachada', 'nome'] },
      { e: 'tapeteDeCassino', rotulo: 'Tapete de cassino', grupo: 'cassino', epoca: 'ambas', glifo: 'tapete', palavras: ['tapete', 'carpete', 'salão', 'chão'] },
    ],
  },
}

module.exports = { SALAS, FORA, JA_ENCAIXADOS }
