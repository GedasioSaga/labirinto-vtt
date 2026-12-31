/**
 * VERSÕES DENTRO DO OBJETO (I0-a do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`): o mesmo
 * tipo com outra FORMA ou outro ESTADO (aberto, alagado, quebrado, com neve, a cor da chama), escolhido no painel do
 * objeto clicado ("Versão"). Um campo só no mapa, `Prop.mobiliaVersao`, para todo tipo desta tabela: tipo novo com
 * versões entra numa linha aqui e num arquivo de desenho (`texturas/meioTermo/moveis/versoes/<tipo>Versoes.ts`),
 * sem os 9 pontos de código por tipo da cova e da ponte.
 *
 * Regras (as mesmas de `mobiliaForma`):
 *
 * - a 1ª opção é a de partida, o desenho de hoje: o mapa não a grava (ausente = a 1ª);
 * - versão que o tipo não conhece (texto torto, versão futura, a de outro tipo) some na leitura e na travessia;
 * - toda versão tem a pegada do tipo, menos a que diz a dela em `tamanho` (a pilha de três, o trio). Trocar a versão
 *   leva a pegada de fábrica de uma para a da outra, no mesmo centro; a que o mestre esticou não muda
 *   (`lib/doMobilia/tamanhoDaVersao.ts`).
 *
 * Sem import de Pixi nem de `types/map.ts`: só a lista de tipos (`tipos.ts`, que não importa nada), sem ciclo.
 */
import { GRADES_QUE_ABREM } from '../../regras/abreEFecha/chave'
import { porMovelDaArteNova } from './doMovelDaArteNova/porMovel'
import { MOVEIS_DA_MARINHA } from './doMovelDeImagem/marinha'
import { MOVEIS_DO_CASSINO } from './doMovelDeImagem/cassino'
import type { TipoMobilia } from './tipos'

export interface OpcaoDeVersao {
  /** O que o mapa grava (e a chave do desenho em `moveis/versoes/<tipo>Versoes.ts`). */
  readonly id: string
  /** O nome no botão do painel. */
  readonly nome: string
  /** A versão apaga a luz do objeto (o lustre apagado ou caído); ausente = a luz do tipo, como sempre. */
  readonly semLuz?: true
  /**
   * Onde esta versão fica, quando não é onde o tipo mora: `chao` = marca rente (o estrago da explosão), por baixo de todo
   * objeto; `noAr` = presa na parede ou pendurada, sem encostar no chão. Ausente = a morada do tipo.
   */
  readonly mora?: 'chao' | 'noAr'
  /**
   * A versão que virou peça própria: o mapa que já a usa continua igual, e o painel só a mostra em quem está nela
   * (`opcoesDoPainel`). Nunca apague a linha: o id está gravado em mapa salvo.
   */
  readonly aposentada?: true
  /**
   * A pegada de fábrica desta versão, em casas, quando ela é outra coisa que não cabe na do tipo (três caixas no lugar
   * de uma). Ausente = a do tipo. A 1ª opção nunca tem: a pegada dela É a do tipo.
   */
  readonly tamanho?: { readonly largura: number; readonly altura: number }
  /**
   * A pegada de fábrica de ANTES, quando a peça cresceu depois de publicada. O objeto do mapa que ainda a tem não foi esticado
   * por ninguém: ele troca de versão na medida dele (`lib/doMobilia/tamanhoDaVersao.ts`). Só na peça em que alguma versão tem
   * `tamanho`, e em todas as versões dela.
   */
  readonly tamanhoDeAntes?: { readonly largura: number; readonly altura: number }
}

/** As cores da chama do L02 (o id é a cor de `corDaChama.ts`; a 1ª, a laranja de sempre). */
const CORES_DO_FOGO: VersoesDoMovel['opcoes'] = [
  { id: 'laranja', nome: 'Laranja' }, { id: 'azul', nome: 'Azul' }, { id: 'verde', nome: 'Verde' }, { id: 'roxa', nome: 'Roxa' },
]

/** Os brasões do L03, depois do de sempre (a flor de lis da tapeçaria, a asna do estandarte). */
function brasoesDepoisDe(deSempre: OpcaoDeVersao): VersoesDoMovel['opcoes'] {
  return [deSempre, { id: 'leao', nome: 'Leão' }, { id: 'dragao', nome: 'Dragão' }, { id: 'aguia', nome: 'Águia' }, { id: 'torre', nome: 'Torre' }]
}

export interface VersoesDoMovel {
  /** O nome do campo no painel. */
  readonly rotulo: string
  /** A ordem do painel; a 1ª é a de partida (o desenho de hoje, sem campo no mapa). */
  readonly opcoes: readonly [OpcaoDeVersao, OpcaoDeVersao, ...OpcaoDeVersao[]]
  /**
   * A versão troca NO MEIO DO JOGO (abrir e fechar), não só no editor: o desenho com textura já pede as outras
   * versões junto com a de agora, e a troca não mostra o desenho de linhas provisório até a imagem nova ficar pronta
   * (`pixi/drawPropSilhouettes.ts`). Ausente = troca só no editor, sem pré-pintar nada.
   */
  readonly trocaEmJogo?: true
}

/**
 * Os tipos com versão, e as versões de cada um. O desenho de cada versão que não é a 1ª mora em
 * `VERSOES_DESENHADAS` (`texturas/meioTermo/moveis/versoes/index.ts`), com o mesmo id.
 */
export const VERSOES_DO_MOVEL: Readonly<Partial<Record<TipoMobilia, VersoesDoMovel>>> = {
  // O lóculo da cripta (L05 de 24/11/2026): a laje inteira ou partida, com os ossos à vista. Desenhado desde 24/11,
  // sem botão até o I0-a.
  nichoFunerario: { rotulo: 'Versão', opcoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }] },
  // O templo da selva (L08 de 24/11/2026): os degraus secos ou cada um virando tanque raso.
  piramideEmDegraus: { rotulo: 'Versão', opcoes: [{ id: 'seca', nome: 'Seca' }, { id: 'alagada', nome: 'Alagada' }] },
  // Os sacos de areia (30/12/2026): o trecho de mureta de sempre, o ninho em meia-lua e a pilha.
  sacosDeAreia: { rotulo: 'Versão', opcoes: [{ id: 'mureta', nome: 'Mureta' }, { id: 'emCurva', nome: 'Em curva', tamanho: { largura: 3, altura: 1.8 } }, { id: 'pilhaAlta', nome: 'Pilha alta', tamanho: { largura: 2, altura: 1.2 } }] },
  // Lote L01 do plano de arte por tema (28/11/2026): baús, celas e armadilhas da masmorra e da prisão.
  bau: { rotulo: 'Versão', opcoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'comTesouro', nome: 'Aberto com tesouro' }, { id: 'vazio', nome: 'Aberto vazio' }] },
  celaComGrade: { rotulo: 'Versão', opcoes: [{ id: 'fechada', nome: 'Fechada' }, { id: 'aberta', nome: 'Aberta' }, { id: 'arrombada', nome: 'Arrombada' }] },
  alcapao: { rotulo: 'Versão', opcoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }] },
  armadilhaDeEspinhos: { rotulo: 'Versão', opcoes: [{ id: 'armada', nome: 'Armada' }, { id: 'recolhida', nome: 'Recolhida' }] },
  gaiolaSuspensa: { rotulo: 'Versão', opcoes: [{ id: 'fechada', nome: 'Fechada' }, { id: 'abertaVazia', nome: 'Aberta vazia' }, { id: 'comOssos', nome: 'Com ossos' }] },
  placaDePressao: { rotulo: 'Versão', opcoes: [{ id: 'quadrada', nome: 'Quadrada' }, { id: 'losango', nome: 'Losango' }, { id: 'afundada', nome: 'Afundada' }, { id: 'losangoAfundado', nome: 'Losango afundado' }, { id: 'metal', nome: 'De metal' }, { id: 'metalAfundada', nome: 'De metal, afundada' }, { id: 'escondida', nome: 'Rente ao piso' }, { id: 'escondidaAfundada', nome: 'Rente, afundada' }] },
  escadaDeMao: { rotulo: 'Versão', opcoes: [{ id: 'encostada', nome: 'Encostada' }, { id: 'deitada', nome: 'Deitada' }] },
  correntePendurada: { rotulo: 'Versão', opcoes: [{ id: 'comGancho', nome: 'Com gancho' }, { id: 'comGrilhao', nome: 'Com grilhão' }] },
  portaoDeJaula: { rotulo: 'Versão', opcoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }] },
  // Lote L02: a cor da chama (o id 'azul', 'verde' ou 'roxa' pinta a chama, a fagulha e a luz: `corDaChama.ts`), os
  // grilhões com esqueleto e a estante revirada ou vazia. A lâmina pendular entrou em 29/11/2026, com o animador
  // `oscilar` ligado na tela (I0-e): a "Balançando" balança no mapa, e a imagem inteira dela (catálogo, 3/4) tem o braço.
  laminaPendular: { rotulo: 'Versão', opcoes: [{ id: 'parada', nome: 'Parada' }, { id: 'balancando', nome: 'Balançando' }] },
  braseiro: { rotulo: 'Chama', opcoes: CORES_DO_FOGO },
  tochaDeParede: { rotulo: 'Chama', opcoes: CORES_DO_FOGO },
  tochaDePe: { rotulo: 'Chama', opcoes: CORES_DO_FOGO },
  pilarComBraseiro: { rotulo: 'Chama', opcoes: CORES_DO_FOGO },
  grilhoesDeParede: { rotulo: 'Versão', opcoes: [{ id: 'vazios', nome: 'Vazios' }, { id: 'comEsqueleto', nome: 'Com esqueleto' }] },
  estanteDeLivros: { rotulo: 'Versão', opcoes: [{ id: 'cheia', nome: 'Cheia' }, { id: 'revirada', nome: 'Revirada' }, { id: 'vaziaComTeias', nome: 'Vazia com teias' }] },
  // Lote L03: o castelo e o xadrez. A tapeçaria e o estandarte dividem os brasões (heráldica original).
  tronoReal: { rotulo: 'Versão', opcoes: [{ id: 'real', nome: 'Real' }, { id: 'gelo', nome: 'De gelo' }, { id: 'obsidiana', nome: 'De obsidiana' }, { id: 'ossos', nome: 'De ossos' }] },
  tapecariaDeParede: { rotulo: 'Brasão', opcoes: brasoesDepoisDe({ id: 'florDeLis', nome: 'Flor de lis' }) },
  estandarteDePe: { rotulo: 'Brasão', opcoes: brasoesDepoisDe({ id: 'asna', nome: 'Asna' }) },
  lustreDeVelas: { rotulo: 'Versão', opcoes: [{ id: 'aceso', nome: 'Aceso' }, { id: 'apagado', nome: 'Apagado', semLuz: true }, { id: 'caido', nome: 'Caído', semLuz: true }] },
  lareira: { rotulo: 'Versão', opcoes: [{ id: 'simples', nome: 'Simples' }, { id: 'salao', nome: 'De salão' }] },
  estatua: { rotulo: 'Figura', opcoes: [{ id: 'heroi', nome: 'Herói' }, { id: 'cavaleiro', nome: 'Cavaleiro' }, { id: 'rei', nome: 'Rei' }, { id: 'dama', nome: 'Dama' }, { id: 'deco', nome: 'Déco, de asas', tamanho: { largura: 3, altura: 3 } }, { id: 'congelada', nome: 'Congelada' }] },
  pecaDeXadrez: {
    rotulo: 'Peça',
    opcoes: [
      { id: 'peao', nome: 'Peão' }, { id: 'torre', nome: 'Torre' }, { id: 'cavalo', nome: 'Cavalo' }, { id: 'bispo', nome: 'Bispo' },
      { id: 'rainha', nome: 'Rainha' }, { id: 'rei', nome: 'Rei' }, { id: 'tombada', nome: 'Tombada' },
    ],
  },
  // A onda 2 (28/11/2026). Lote L04: a mina. O trilho reto é o que estica; a curva e o batente são pedaços da linha.
  carrinhoDeMina: { rotulo: 'Versão', opcoes: [{ id: 'vazio', nome: 'Vazio' }, { id: 'comMinerio', nome: 'Com minério' }, { id: 'comOuro', nome: 'Com ouro' }, { id: 'comCarvao', nome: 'Com carvão' }] },
  trilhoDeMina: { rotulo: 'Versão', opcoes: [{ id: 'reto', nome: 'Reto' }, { id: 'curva', nome: 'Curva' }, { id: 'batente', nome: 'Batente' }] },
  escoraDeMina: { rotulo: 'Versão', opcoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'quebrada', nome: 'Quebrada' }, { id: 'dupla', nome: 'Dupla', tamanho: { largura: 2, altura: 1.4 } }] },
  pilhaDeMinerio: { rotulo: 'Minério', opcoes: [{ id: 'ferro', nome: 'Ferro' }, { id: 'ouro', nome: 'Ouro' }, { id: 'cristal', nome: 'Cristal' }, { id: 'prata', nome: 'Prata' }, { id: 'cobre', nome: 'Cobre' }, { id: 'carvao', nome: 'Carvão' }, { id: 'carvaoComNeve', nome: 'Carvão com neve' }] },
  // A mina do dono (29/12/2026): a de forja é o desenho de sempre.
  bigorna: { rotulo: 'Versão', opcoes: [{ id: 'deForja', nome: 'De forja' }, { id: 'deCampo', nome: 'De campo' }] },
  // Lote L05: o esgoto. A saída Escorrendo tem o fio de água do animador (`pixi/fioDeAgua.ts`).
  cano: { rotulo: 'Versão', opcoes: [{ id: 'reto', nome: 'Reto' }, { id: 'cotovelo', nome: 'Cotovelo' }, { id: 'juncaoEmT', nome: 'Junção em T' }, { id: 'comValvula', nome: 'Com válvula' }, { id: 'cruz', nome: 'Cruz' }, { id: 'comRegistro', nome: 'Com registro' }, { id: 'juntaVazando', nome: 'Junta vazando' }, { id: 'bocaAberta', nome: 'Boca aberta' }] },
  // O fole do ferreiro é o de sempre; o de fábrica e o rasgado são do céu steampunk (29/12/2026), como as outras versões de vapor desta lista.
  fole: { rotulo: 'Versão', opcoes: [{ id: 'deFerreiro', nome: 'De ferreiro' }, { id: 'deFabrica', nome: 'De fábrica', tamanho: { largura: 2.4, altura: 1.2 } }, { id: 'rasgado', nome: 'Rasgado' }] },
  saidaDeEsgoto: { rotulo: 'Versão', opcoes: [{ id: 'seca', nome: 'Seca' }, { id: 'escorrendo', nome: 'Escorrendo' }] },
  // A comporta abre e fecha no meio do jogo (14/12/2026, `lib/agua/comporta.ts`): a outra versão fica pré-pintada.
  // Os dois pares da cancela e o da ponte (29/12/2026): a 1ª versão de cada uma é o desenho de sempre.
  cancelaListrada: {
    rotulo: 'Versão',
    opcoes: [{ id: 'abaixada', nome: 'Abaixada' }, { id: 'erguida', nome: 'Erguida' }, { id: 'deTrem', nome: 'De trem, abaixada' }, { id: 'deTremErguida', nome: 'De trem, erguida' }],
  },
  ponteLevadica: { rotulo: 'Versão', opcoes: [{ id: 'baixada', nome: 'Baixada' }, { id: 'erguida', nome: 'Erguida' }] },
  comporta: { rotulo: 'Versão', opcoes: [{ id: 'fechada', nome: 'Fechada' }, { id: 'aberta', nome: 'Aberta' }], trocaEmJogo: true },
  // ABRE E FECHA (26/12/2026, `regras/abreEFecha/tabela.ts`): o portão de antes é o aberto, e a jaula de antes, a do preso.
  ...(GRADES_QUE_ABREM
    ? {
        portaoComGradeLevadica: { rotulo: 'Versão', opcoes: [{ id: 'aberta', nome: 'Grade erguida' }, { id: 'fechada', nome: 'Grade abaixada' }], trocaEmJogo: true },
        jaulaDeChao: { rotulo: 'Versão', opcoes: [{ id: 'fechada', nome: 'Fechada, com um preso' }, { id: 'fechadaVazia', nome: 'Fechada e vazia' }, { id: 'aberta', nome: 'Aberta' }], trocaEmJogo: true },
      }
    : {}),
  bueiro: { rotulo: 'Versão', opcoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }] },
  // A cisterna do esgoto (08/12/2026, protótipo aprovado `docs/design/agua-niveis/`): com água parada (a de partida) ou seca.
  cisterna: { rotulo: 'Água', opcoes: [{ id: 'comAgua', nome: 'Com água' }, { id: 'seca', nome: 'Seca' }] },
  raloDeMasmorra: { rotulo: 'Versão', opcoes: [{ id: 'seco', nome: 'Seco' }, { id: 'transbordando', nome: 'Transbordando' }] },
  // A aberta (27/12/2026, abre e fecha) corre para dentro da parede: entra no fim, e a inteira segue a de partida.
  gradeDeCorredor: { rotulo: 'Versão', opcoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'arrombada', nome: 'Arrombada' }, ...(GRADES_QUE_ABREM ? [{ id: 'aberta', nome: 'Aberta' }] : [])] },
  // Lote L06: a cidade medieval. A placa de hoje é a da caneca (a taverna); a Correndo da fonte tem o fio de água.
  placaDeLoja: {
    rotulo: 'Ofício',
    opcoes: [
      { id: 'caneca', nome: 'Caneca' }, { id: 'ferreiro', nome: 'Ferreiro' }, { id: 'alquimista', nome: 'Alquimista' },
      { id: 'padaria', nome: 'Padaria' }, { id: 'armaduras', nome: 'Armaduras' }, { id: 'estalagem', nome: 'Estalagem' },
    ],
  },
  carroca: { rotulo: 'Versão', opcoes: [{ id: 'vazia', nome: 'Vazia' }, { id: 'comFeno', nome: 'Com feno' }, { id: 'comBarris', nome: 'Com barris' }, { id: 'coberta', nome: 'Coberta' }] },
  barraca: { rotulo: 'Versão', opcoes: [{ id: 'simples', nome: 'Simples' }, { id: 'tecidos', nome: 'Tecidos' }, { id: 'ceramica', nome: 'Cerâmica' }, { id: 'peixe', nome: 'Peixe' }] },
  lampiao: { rotulo: 'Versão', opcoes: [{ id: 'dePe', nome: 'De pé' }, { id: 'posteDeRua', nome: 'Poste de rua' }, { id: 'posteAGas', nome: 'Poste a gás' }, { id: 'posteApagado', nome: 'Poste de rua, apagado', semLuz: true }, { id: 'gasComNeve', nome: 'Poste a gás, com neve' }, { id: 'gasApagado', nome: 'Poste a gás, congelado', semLuz: true }] },
  poco: { rotulo: 'Versão', opcoes: [{ id: 'simples', nome: 'Simples' }, { id: 'comTelhado', nome: 'Com telhado' }, { id: 'comManivela', nome: 'Com manivela' }] },
  fonteDeParede: { rotulo: 'Versão', opcoes: [{ id: 'correndo', nome: 'Correndo' }, { id: 'seca', nome: 'Seca' }] },
  // A onda 3 (28/11/2026). Lote L07: a vila e a fazenda. As quatro cercas seguem a curva e o esticar.
  cerca: { rotulo: 'Versão', opcoes: [{ id: 'tabuas', nome: 'Tábuas' }, { id: 'estacas', nome: 'Estacas' }, { id: 'vime', nome: 'Vime' }, { id: 'comNeve', nome: 'Tábuas com neve' }] },
  horta: { rotulo: 'Versão', opcoes: [{ id: 'legumes', nome: 'Legumes' }, { id: 'aboboras', nome: 'Abóboras' }, { id: 'repolhos', nome: 'Repolhos' }] },
  barril: { rotulo: 'Versão', opcoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto com água' }, { id: 'tombado', nome: 'Tombado' }] },
  rodaDeCarroca: { rotulo: 'Versão', opcoes: [{ id: 'encostada', nome: 'Encostada' }, { id: 'deitada', nome: 'Deitada' }] },
  bancoDeTronco: { rotulo: 'Versão', opcoes: [{ id: 'tronco', nome: 'Tronco' }, { id: 'tabuaSobreTocos', nome: 'Tábua sobre tocos' }] },
  casinhaDeCachorro: { rotulo: 'Versão', opcoes: [{ id: 'vazia', nome: 'Vazia' }, { id: 'comTigela', nome: 'Com tigela' }] },
  // Lote L08: a neve. O iglu em ruína não tem a lamparina acesa na porta.
  muroBaixoDePedra: { rotulo: 'Versão', opcoes: [{ id: 'semNeve', nome: 'Sem neve' }, { id: 'comNeve', nome: 'Com neve' }] },
  bancoDePraca: { rotulo: 'Versão', opcoes: [{ id: 'semNeve', nome: 'Sem neve' }, { id: 'comNeve', nome: 'Com neve' }] },
  bonecoDeNeve: { rotulo: 'Versão', opcoes: [{ id: 'classico', nome: 'Clássico' }, { id: 'derretendo', nome: 'Derretendo' }] },
  iglu: { rotulo: 'Versão', opcoes: [{ id: 'inteiro', nome: 'Inteiro' }, { id: 'emRuina', nome: 'Em ruína', semLuz: true }] },
  treno: { rotulo: 'Versão', opcoes: [{ id: 'deCarga', nome: 'De carga' }, { id: 'pequeno', nome: 'Pequeno' }, { id: 'deCacadores', nome: 'De caçadores' }] },
  // Lote L09: a lava e o inferno. O portal apagado e o respiradouro adormecido não acendem; o caldeirão só acende no
  // Verde borbulhando (a luz verde é a da chama colorida, `corDaChama.ts`: o id da versão é a cor).
  portalMagico: { rotulo: 'Versão', opcoes: [{ id: 'infernal', nome: 'Infernal' }, { id: 'arcano', nome: 'Arcano' }, { id: 'gelo', nome: 'Gelo' }, { id: 'apagado', nome: 'Apagado', semLuz: true }] },
  respiradouroVulcanico: { rotulo: 'Versão', opcoes: [{ id: 'ativo', nome: 'Ativo' }, { id: 'adormecido', nome: 'Adormecido', semLuz: true }, { id: 'soFumaca', nome: 'Só fumaça', semLuz: true }] },
  // As versões do vulcão das peças de antes (30/12/2026): a 1ª de cada uma é a que já existia.
  ponteDeCorrente: { rotulo: 'Versão', opcoes: [{ id: 'firme', nome: 'Firme' }, { id: 'emBrasa', nome: 'Em brasa' }, { id: 'partida', nome: 'Partida' }] },
  ossadaGigante: { rotulo: 'Versão', opcoes: [{ id: 'naAreia', nome: 'Na areia' }, { id: 'petrificada', nome: 'Petrificada' }, { id: 'emBrasa', nome: 'Em brasa' }] },
  estacaComCranio: { rotulo: 'Versão', opcoes: [{ id: 'uma', nome: 'Uma' }, { id: 'tres', nome: 'Três' }] },
  caldeirao: { rotulo: 'Versão', opcoes: [{ id: 'caldo', nome: 'Caldo' }, { id: 'verde', nome: 'Verde borbulhando' }] },
  // Lote L10: os mecanismos. A caldeira fria não tem o fogo da fornalha.
  // A média era a "Simples": só o nome mudou (29/12/2026). Os dentes têm o mesmo tamanho em todas (`regras/engrenagem/rodas.ts`).
  engrenagem: {
    rotulo: 'Versão',
    opcoes: [
      { id: 'simples', nome: 'Média' }, { id: 'par', nome: 'Par engrenado' }, { id: 'catraca', nome: 'Com catraca' }, { id: 'pequena', nome: 'Pequena', tamanho: { largura: 1, altura: 1 } },
      { id: 'grande', nome: 'Grande', tamanho: { largura: 4, altura: 4 } }, { id: 'gigante', nome: 'Gigante', tamanho: { largura: 6, altura: 6 } }, { id: 'quebrada', nome: 'Quebrada' },
    ],
  },
  relogioDePe: { rotulo: 'Versão', opcoes: [{ id: 'classico', nome: 'Clássico' }, { id: 'quebrado', nome: 'Quebrado' }] },
  caldeiraAVapor: { rotulo: 'Versão', opcoes: [{ id: 'ligada', nome: 'Ligada' }, { id: 'fria', nome: 'Fria', semLuz: true }, { id: 'rachada', nome: 'Rachada', semLuz: true }] },
  painelDeValvulas: { rotulo: 'Versão', opcoes: [{ id: 'comValvulas', nome: 'Com válvulas' }, { id: 'comManometros', nome: 'Com manômetros' }, { id: 'estourado', nome: 'Estourado' }] },
  automato: { rotulo: 'Versão', opcoes: [{ id: 'deCorda', nome: 'De corda' }, { id: 'aVapor', nome: 'A vapor' }, { id: 'desmontado', nome: 'Desmontado' }] },
  mostradorDeRelogio: { rotulo: 'Versão', opcoes: [{ id: 'inteiro', nome: 'Inteiro' }, { id: 'quebrado', nome: 'Quebrado' }] },
  esferaArmilar: { rotulo: 'Versão', opcoes: [{ id: 'armilar', nome: 'Esfera armilar' }, { id: 'planetario', nome: 'Planetário' }] },
  // Lote L11: a cidade moderna. A luz do semáforo é a do foco aceso; o Ciclo fica sem luz (`lib/luzDoFogo.ts`).
  posteDeLuzModerno: { rotulo: 'Versão', opcoes: [{ id: 'simples', nome: 'Simples' }, { id: 'duplo', nome: 'Duplo' }] },
  semaforo: { rotulo: 'Versão', opcoes: [{ id: 'verde', nome: 'Verde' }, { id: 'amarelo', nome: 'Amarelo' }, { id: 'vermelho', nome: 'Vermelho' }, { id: 'ciclo', nome: 'Ciclo' }] },
  placaDeTransito: { rotulo: 'Versão', opcoes: [{ id: 'pare', nome: 'Pare' }, { id: 'preferencia', nome: 'Preferência' }, { id: 'proibidoEstacionar', nome: 'Proibido estacionar' }, { id: 'pedestres', nome: 'Pedestres' }, { id: 'velocidade', nome: 'Velocidade' }] },
  lixeiraDeRua: { rotulo: 'Versão', opcoes: [{ id: 'lixeira', nome: 'Lixeira' }, { id: 'conteiner', nome: 'Contêiner', aposentada: true }, { id: 'cacamba', nome: 'Caçamba', aposentada: true }] },
  carroModerno: { rotulo: 'Versão', opcoes: [{ id: 'seda', nome: 'Sedã' }, { id: 'hatch', nome: 'Hatch' }, { id: 'taxi', nome: 'Táxi' }, { id: 'viatura', nome: 'Viatura', aposentada: true }, { id: 'ambulancia', nome: 'Ambulância', aposentada: true }] },
  coneDeTransito: { rotulo: 'Versão', opcoes: [{ id: 'cone', nome: 'Cone' }, { id: 'cavalete', nome: 'Cavalete', aposentada: true }, { id: 'barril', nome: 'Barril listrado' }] },
  // Lote L12: o deserto. A 1ª tenda é a de sempre, a lona de hoje.
  tenda: { rotulo: 'Versão', opcoes: [{ id: 'simples', nome: 'Simples' }, { id: 'beduina', nome: 'Beduína' }, { id: 'comNeve', nome: 'Com neve' }] },
  esfinge: { rotulo: 'Versão', opcoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'emRuina', nome: 'Em ruína' }] },
  colunaEgipcia: { rotulo: 'Versão', opcoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'quebrada', nome: 'Quebrada' }] },
  // A pintura de parede (28/11/2026, docs/design/pintura-objeto/): as 6 de fábrica e a imagem do mestre (o encaixe
  // abre no painel: `components/PinturaControls.tsx`).
  pintura: {
    rotulo: 'Pintura',
    opcoes: [
      { id: 'paisagem', nome: 'Paisagem' }, { id: 'retrato', nome: 'Retrato de nobre' }, { id: 'naturezaMorta', nome: 'Natureza-morta' },
      { id: 'mar', nome: 'Mar com navio' }, { id: 'castelo', nome: 'Castelo' }, { id: 'abstrato', nome: 'Abstrato escuro' }, { id: 'imagemSua', nome: 'Imagem sua' },
    ],
  },
  // A leva de 14/12/2026. A fábrica: os canos e a viga em módulos que se emendam (reto, curva, junção, ponta), e a caldeira
  // apagada ou rachada não ilumina.
  tubulao: { rotulo: 'Versão', opcoes: [{ id: 'reto', nome: 'Reto' }, { id: 'cotovelo', nome: 'Cotovelo' }, { id: 'juncaoEmT', nome: 'Junção em T' }, { id: 'valvulao', nome: 'Com válvula' }, { id: 'boca', nome: 'Boca aberta' }, { id: 'rompido', nome: 'Rompido' }] },
  tubulaoVertical: { rotulo: 'Versão', opcoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }, { id: 'comEscada', nome: 'Com escada' }] },
  feixeDeCanos: { rotulo: 'Versão', opcoes: [{ id: 'reto', nome: 'Reto' }, { id: 'cotovelo', nome: 'Cotovelo' }, { id: 'descendo', nome: 'Descendo no ralo' }] },
  chamineIndustrial: { rotulo: 'Versão', opcoes: [{ id: 'aco', nome: 'De aço' }, { id: 'tijolo', nome: 'De tijolo' }, { id: 'apagada', nome: 'Apagada' }, { id: 'deLatao', nome: 'De latão' }] },
  caldeiraColossal: { rotulo: 'Versão', opcoes: [{ id: 'acesa', nome: 'Acesa' }, { id: 'fria', nome: 'Fria', semLuz: true }, { id: 'rachada', nome: 'Rachada', semLuz: true }] },
  tamborQuimico: { rotulo: 'Versão', opcoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }, { id: 'tombado', nome: 'Tombado' }] },
  vigaTrelicada: { rotulo: 'Versão', opcoes: [{ id: 'reta', nome: 'Reta' }, { id: 'comPassarela', nome: 'Com passarela' }, { id: 'partida', nome: 'Partida' }] },
  guardaCorpoDeAco: { rotulo: 'Versão', opcoes: [{ id: 'reto', nome: 'Reto' }, { id: 'canto', nome: 'Canto' }, { id: 'quebrado', nome: 'Quebrado' }] },
  respiroBlindado: { rotulo: 'Versão', opcoes: [{ id: 'redondo', nome: 'Redondo' }, { id: 'persiana', nome: 'Persiana' }, { id: 'soltandoGas', nome: 'Soltando gás' }, { id: 'soltandoVapor', nome: 'Soltando vapor' }] },
  guindasteDeTorre: { rotulo: 'Versão', opcoes: [{ id: 'comCarga', nome: 'Com a carga' }, { id: 'vazio', nome: 'Vazio' }, { id: 'enferrujado', nome: 'Enferrujado, vazio' }] },
  // A fortaleza: o canhão pronto ou aberto, recolhido, recuado; a pedra inteira ou quebrada; a estufa quebrada não ilumina.
  // O canhão visto de frente não tem versão.
  canhaoColossal: { rotulo: 'Versão', opcoes: [{ id: 'pronto', nome: 'Pronto' }, { id: 'culatraAberta', nome: 'Culatra aberta' }] },
  canhaoDeCasamata: { rotulo: 'Versão', opcoes: [{ id: 'pronto', nome: 'Pronto' }, { id: 'recolhido', nome: 'Recolhido' }] },
  canhaoDeMuralha: { rotulo: 'Versão', opcoes: [{ id: 'pronto', nome: 'Pronto' }, { id: 'recuado', nome: 'Recuado' }] },
  torretaEmDomo: { rotulo: 'Versão', opcoes: [{ id: 'dupla', nome: 'Dupla' }, { id: 'simples', nome: 'Simples' }, { id: 'tripla', nome: 'Tripla' }] },
  torreaoComCanhao: { rotulo: 'Versão', opcoes: [{ id: 'cupulaVinho', nome: 'Com cúpula' }, { id: 'ameias', nome: 'Topo com ameias' }] },
  parapeitoComAmeias: { rotulo: 'Versão', opcoes: [{ id: 'reto', nome: 'Reto' }, { id: 'canto', nome: 'Canto' }, { id: 'quebrado', nome: 'Quebrado' }] },
  lanceDeDegraus: { rotulo: 'Versão', opcoes: [{ id: 'inteiro', nome: 'Inteiro' }, { id: 'gasto', nome: 'Gasto' }] },
  frontaoDeTemplo: { rotulo: 'Versão', opcoes: [{ id: 'inteiro', nome: 'Inteiro' }, { id: 'remendado', nome: 'Remendado' }] },
  predioDeJanelas: { rotulo: 'Versão', opcoes: [{ id: 'aceso', nome: 'Aceso' }, { id: 'apagado', nome: 'Apagado' }, { id: 'comCupula', nome: 'Com cúpula' }] },
  estufaDeVidro: { rotulo: 'Versão', opcoes: [{ id: 'acesa', nome: 'Acesa' }, { id: 'quebrada', nome: 'Quebrada', semLuz: true }, { id: 'comHorta', nome: 'Com horta, no frio' }, { id: 'congelada', nome: 'Congelada', semLuz: true }] },
  // A leva de 15/12/2026. A versão apagada do cadinho, da coluna de descarga, da bússola de pedestal e do tanque não
  // ilumina (`semLuz`); o canhão órgão e a mesa de calibragem têm uma versão só.
  bombaDePistao: { rotulo: 'Versão', opcoes: [{ id: 'batendo', nome: 'Batendo' }, { id: 'parada', nome: 'Parada' }, { id: 'vazando', nome: 'Vazando' }] },
  cadinhoDeFundicao: { rotulo: 'Versão', opcoes: [{ id: 'cheio', nome: 'Cheio' }, { id: 'vazio', nome: 'Vazio', semLuz: true }, { id: 'rachado', nome: 'Rachado, frio', semLuz: true }] },
  colunaDeDescarga: { rotulo: 'Versão', opcoes: [{ id: 'ativa', nome: 'Ativa' }, { id: 'apagada', nome: 'Apagada', semLuz: true }] },
  cubaDeComposto: { rotulo: 'Versão', opcoes: [{ id: 'cheia', nome: 'Cheia' }, { id: 'vazia', nome: 'Vazia' }, { id: 'transbordando', nome: 'Transbordando' }] },
  destiladorIndustrial: { rotulo: 'Versão', opcoes: [{ id: 'fervendo', nome: 'Fervendo' }, { id: 'parado', nome: 'Parado' }] },
  dinamoGigante: { rotulo: 'Versão', opcoes: [{ id: 'girando', nome: 'Girando' }, { id: 'parado', nome: 'Parado' }, { id: 'queimado', nome: 'Queimado' }] },
  escadaDeMarinheiro: { rotulo: 'Versão', opcoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'comGaiola', nome: 'Com gaiola' }, { id: 'partida', nome: 'Partida' }] },
  quadroDeDisjuntores: { rotulo: 'Versão', opcoes: [{ id: 'ligado', nome: 'Ligado' }, { id: 'desligado', nome: 'Desligado' }, { id: 'queimado', nome: 'Queimado' }] },
  rodaDeEmpurrar: { rotulo: 'Versão', opcoes: [{ id: 'parada', nome: 'Parada' }, { id: 'girando', nome: 'Girando' }, { id: 'partida', nome: 'Partida' }] },
  ventiladorGigante: { rotulo: 'Versão', opcoes: [{ id: 'girando', nome: 'Girando' }, { id: 'parado', nome: 'Parado' }] },
  canhaoAntiaereo: { rotulo: 'Versão', opcoes: [{ id: 'duplo', nome: 'Duplo' }, { id: 'quadruplo', nome: 'Quádruplo' }] },
  canhaoDeJato: { rotulo: 'Versão', opcoes: [{ id: 'cheio', nome: 'Cheio' }, { id: 'vazio', nome: 'Vazio' }] },
  canhaoLongo: { rotulo: 'Versão', opcoes: [{ id: 'pronto', nome: 'Pronto' }, { id: 'quebrado', nome: 'Quebrado' }] },
  cupulaBlindada: { rotulo: 'Versão', opcoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'comFenda', nome: 'Com fenda' }, { id: 'comMastro', nome: 'Com mastro' }] },
  morteiroDeCerco: { rotulo: 'Versão', opcoes: [{ id: 'vazio', nome: 'Vazio' }, { id: 'carregado', nome: 'Carregado' }] },
  prateleiraDeCanos: { rotulo: 'Versão', opcoes: [{ id: 'cheia', nome: 'Cheia' }, { id: 'meia', nome: 'Meia' }] },
  bussolaDeAmpulheta: { rotulo: 'Versão', opcoes: [{ id: 'emPe', nome: 'Em pé' }, { id: 'deitada', nome: 'Deitada' }] },
  bussolaDeEsfera: { rotulo: 'Versão', opcoes: [{ id: 'umaAgulha', nome: 'Uma agulha' }, { id: 'tresAgulhas', nome: 'Três agulhas' }, { id: 'quebrada', nome: 'Quebrada' }] },
  bussolaDePedestal: { rotulo: 'Versão', opcoes: [{ id: 'girando', nome: 'Girando' }, { id: 'apontando', nome: 'Apontando' }, { id: 'apagada', nome: 'Apagada', semLuz: true }] },
  estanteDeBussolas: { rotulo: 'Versão', opcoes: [{ id: 'cheia', nome: 'Cheia' }, { id: 'saqueada', nome: 'Saqueada' }] },
  mastroDeSinais: { rotulo: 'Versão', opcoes: [{ id: 'comMirante', nome: 'Com o mirante' }, { id: 'comBandeiras', nome: 'Com bandeiras' }] },
  relogioEmblema: { rotulo: 'Versão', opcoes: [{ id: 'andando', nome: 'Andando' }, { id: 'parado', nome: 'Parado' }, { id: 'avesso', nome: 'Avesso' }] },
  sobradoDeArdosia: { rotulo: 'Versão', opcoes: [{ id: 'aceso', nome: 'Aceso' }, { id: 'apagado', nome: 'Apagado' }, { id: 'comTorreta', nome: 'Com torreta' }] },
  tanqueDeVidro: { rotulo: 'Versão', opcoes: [{ id: 'liquido', nome: 'Com líquido' }, { id: 'vulto', nome: 'Com um vulto' }, { id: 'quebrado', nome: 'Quebrado', semLuz: true }] },
  // A arte nova (22/12/2026, item 16): as versões vêm da ficha de cada móvel (`doMovelDaArteNova/moveis.ts`).
  // O armário de cozinha de hoje (28/12/2026, lote M4 da Cidade viva).
  armario: { rotulo: 'Versão', opcoes: [{ id: 'deMadeira', nome: 'De madeira' }, { id: 'deHoje', nome: 'De hoje' }, { id: 'deHojeAberto', nome: 'De hoje, aberto' }] },
  // A cadeira de girar (29/12/2026, a sala de rádio): a 1ª é a de antes.
  cadeiraGiratoria: { rotulo: 'Versão', opcoes: [{ id: 'deHospital', nome: 'De hospital' }, { id: 'deCouro', nome: 'De couro azul' }, { id: 'deCouroGasta', nome: 'De couro, gasta' }] },
  // Os pontos turísticos (30/12/2026): a 1ª de cada uma é a de antes, igual.
  rodaGigante: { rotulo: 'Versão', opcoes: [{ id: 'deMadeira', nome: 'De madeira' }, { id: 'deFerro', nome: 'De ferro', tamanho: { largura: 9, altura: 9 } }, { id: 'colorida', nome: 'Colorida', tamanho: { largura: 9, altura: 9 } }, { id: 'enferrujada', nome: 'Enferrujada, parada', tamanho: { largura: 9, altura: 9 } }] },
  carrossel: { rotulo: 'Versão', opcoes: [{ id: 'pequeno', nome: 'Pequeno' }, { id: 'grande', nome: 'Grande', tamanho: { largura: 6, altura: 6 } }, { id: 'doisAndares', nome: 'De dois andares', tamanho: { largura: 6, altura: 6 } }, { id: 'enferrujado', nome: 'Enferrujado, parado', tamanho: { largura: 6, altura: 6 } }] },
  coreto: { rotulo: 'Versão', opcoes: [{ id: 'pequeno', nome: 'Pequeno' }, { id: 'grande', nome: 'Grande', tamanho: { largura: 5, altura: 5 } }, { id: 'deFerro', nome: 'De ferro', tamanho: { largura: 5, altura: 5 } }] },
  barracaDeJogosDaFeira: { rotulo: 'Versão', opcoes: [{ id: 'pequena', nome: 'Pequena' }, { id: 'tiroAoAlvo', nome: 'Tiro ao alvo', tamanho: { largura: 3, altura: 2 } }, { id: 'argolas', nome: 'Argolas', tamanho: { largura: 3, altura: 2 } }, { id: 'pescaria', nome: 'Pescaria', tamanho: { largura: 3, altura: 2 } }] },
  // O frostpunk (31/12/2026): a 1ª de cada uma é a de antes, igual.
  tendaMilitar: { rotulo: 'Versão', opcoes: [{ id: 'deCampanha', nome: 'De campanha' }, { id: 'comNeve', nome: 'Com neve' }, { id: 'enfermaria', nome: 'Enfermaria, com neve' }] },
  torreDeVigia: { rotulo: 'Versão', opcoes: [{ id: 'dePe', nome: 'De pé' }, { id: 'comNeve', nome: 'Com neve' }, { id: 'caida', nome: 'Caída' }] },
  arvoreSeca: { rotulo: 'Versão', opcoes: [{ id: 'seca', nome: 'Seca' }, { id: 'comGelo', nome: 'Com gelo' }] },
  // O dieselpunk (31/12/2026): a 1ª de cada uma é a de antes, igual.
  tanqueDeCombustivel: { rotulo: 'Versão', opcoes: [{ id: 'deitado', nome: 'Deitado' }, { id: 'rebitado', nome: 'Redondo, rebitado', tamanho: { largura: 4, altura: 4 } }, { id: 'estourado', nome: 'Redondo, estourado', tamanho: { largura: 4, altura: 4 } }] },
  siloDeGraos: { rotulo: 'Versão', opcoes: [{ id: 'deTijolo', nome: 'De tijolo' }, { id: 'deAco', nome: 'De aço' }, { id: 'bateria', nome: 'Três em fila', tamanho: { largura: 6, altura: 2.4 } }] },
  bunkerDeConcreto: { rotulo: 'Versão', opcoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'comSeteiras', nome: 'Com seteiras' }, { id: 'arrombado', nome: 'Arrombado' }] },
  barreiraDeConcreto: { rotulo: 'Versão', opcoes: [{ id: 'comprida', nome: 'Comprida' }, { id: 'dentes', nome: 'Dentes de concreto', tamanho: { largura: 4, altura: 1.4 } }, { id: 'lascada', nome: 'Comprida, lascada' }, { id: 'partida', nome: 'Comprida, partida' }] },
  arameFarpado: { rotulo: 'Versão', opcoes: [{ id: 'novo', nome: 'Novo' }, { id: 'enferrujado', nome: 'Enferrujado' }, { id: 'cortado', nome: 'Cortado no meio' }] },
  armarioDeFerro: { rotulo: 'Versão', opcoes: [{ id: 'novo', nome: 'Novo' }, { id: 'enferrujado', nome: 'Enferrujado' }, { id: 'arrombado', nome: 'Arrombado' }] },
  gerador: { rotulo: 'Versão', opcoes: [{ id: 'novo', nome: 'Novo' }, { id: 'gasto', nome: 'Gasto' }, { id: 'queimado', nome: 'Queimado' }] },
  ouricoAntitanque: { rotulo: 'Versão', opcoes: [{ id: 'inteiro', nome: 'Inteiro' }, { id: 'enferrujado', nome: 'Enferrujado' }, { id: 'partido', nome: 'Com um braço partido' }] },
  // As bases da Marinha (31/12/2026): a 1ª de cada uma é a de antes, igual.
  beliche: { rotulo: 'Versão', opcoes: [{ id: 'simples', nome: 'Simples' }, { id: 'daTropa', nome: 'Da tropa' }] },
  sinoNoSuporte: { rotulo: 'Versão', opcoes: [{ id: 'daPraca', nome: 'Da praça' }, { id: 'deAlarme', nome: 'De alarme' }] },
  caixasDeMunicao: { rotulo: 'Versão', opcoes: [{ id: 'deCampanha', nome: 'De campanha' }, { id: 'daMarinha', nome: 'Da Marinha' }] },
  pilhaDeBalasDeCanhao: { rotulo: 'Versão', opcoes: [{ id: 'noQuadro', nome: 'No quadro de madeira' }, { id: 'noBerco', nome: 'No berço de ferro' }] },
  alvoDeArcoEFlecha: { rotulo: 'Versão', opcoes: [{ id: 'dePalha', nome: 'De palha' }, { id: 'deTiro', nome: 'De tiro' }] },
  ...porMovelDaArteNova((m): VersoesDoMovel => ({ rotulo: 'Versão', opcoes: m.versoes })),
  // Os móveis de imagem com versão (a casa de rádio com e sem telhado, a máquina parada e jogando): a tabela e as
  // imagens vêm do estúdio.
  ...Object.fromEntries(Object.entries({ ...MOVEIS_DA_MARINHA, ...MOVEIS_DO_CASSINO }).flatMap(([tipo, m]) => (m.versoes === undefined ? [] : [[tipo, { rotulo: 'Versão', opcoes: m.versoes }]]))),
}

/** A versão apaga a luz do objeto (o lustre apagado e o caído): `lib/luzDoFogo.ts` não a acende. */
export function versaoSemLuz(tipo: TipoMobilia | undefined, valor: unknown): boolean {
  const versao = normalizarVersaoDoMovel(tipo, valor)
  return versao !== undefined && versoesDoMovel(tipo)?.opcoes.find((opcao) => opcao.id === versao)?.semLuz === true
}

/** Onde a versão gravada fica, quando ela diz (`OpcaoDeVersao.mora`). A 1ª, que o mapa não grava, fica sempre onde o tipo mora. */
export function moradaDaVersao(tipo: TipoMobilia | undefined, valor: unknown): OpcaoDeVersao['mora'] {
  return valor === undefined ? undefined : versoesDoMovel(tipo)?.opcoes.find((opcao) => opcao.id === valor)?.mora
}

/** As versões do tipo (`undefined` = o tipo não tem versão, e o painel não mostra o campo). */
export function versoesDoMovel(tipo: TipoMobilia | undefined): VersoesDoMovel | undefined {
  return tipo === undefined ? undefined : VERSOES_DO_MOVEL[tipo]
}

/** A versão gravada que o tipo aceita: só um id da tabela que não seja o 1º. O resto (o 1º, texto torto, outro tipo) vira `undefined`. */
export function normalizarVersaoDoMovel(tipo: TipoMobilia | undefined, valor: unknown): string | undefined {
  const versoes = versoesDoMovel(tipo)
  if (versoes === undefined || typeof valor !== 'string' || valor === versoes.opcoes[0].id) return undefined
  return versoes.opcoes.some((opcao) => opcao.id === valor) ? valor : undefined
}

/** A versão que vale (a gravada ou a 1ª); `undefined` só no tipo sem versão. */
export function versaoEmVigor(tipo: TipoMobilia | undefined, valor: unknown): string | undefined {
  const versoes = versoesDoMovel(tipo)
  if (versoes === undefined) return undefined
  return normalizarVersaoDoMovel(tipo, valor) ?? versoes.opcoes[0].id
}

/** As versões que o painel oferece: a aposentada só aparece no objeto que já está nela, para a escolha dele não sumir da tela. */
export function opcoesDoPainel(tipo: TipoMobilia | undefined, valor: unknown): readonly OpcaoDeVersao[] {
  const emVigor = versaoEmVigor(tipo, valor)
  return versoesDoMovel(tipo)?.opcoes.filter((opcao) => opcao.aposentada !== true || opcao.id === emVigor) ?? []
}

const NENHUMA_VERSAO: readonly string[] = []

/**
 * As versões que o desenho pede junto com a de agora (`trocaEmJogo`): todas menos a que vale. O tipo que troca só no
 * editor devolve a lista vazia (a mesma, sem criar lista nova: quem chama passa aqui a cada móvel desenhado).
 */
export function versoesParaPrePintar(tipo: TipoMobilia | undefined, valor: unknown): readonly string[] {
  const versoes = versoesDoMovel(tipo)
  if (versoes?.trocaEmJogo !== true) return NENHUMA_VERSAO
  const agora = versaoEmVigor(tipo, valor)
  return versoes.opcoes.filter((opcao) => opcao.id !== agora).map((opcao) => opcao.id)
}
