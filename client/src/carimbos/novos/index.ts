import type { DefinicaoDeCarimbo, Rgb } from '../embutidos'
import { carimbo as cerejeira, paleta as paletaDaCerejeira } from './cerejeira'
import { carimbo as bambuzal, paleta as paletaDoBambuzal } from './bambuzal'
import { carimbo as cogumeloGigante, paleta as paletaDoCogumeloGigante } from './cogumeloGigante'
import { carimbo as mangue, paleta as paletaDoMangue } from './mangue'
import { carimbo as carvalho, paleta as paletaDoCarvalho } from './carvalho'
import { carimbo as arvoreDeOutono, paleta as paletaDaArvoreDeOutono } from './arvoreDeOutono'
import { carimbo as salgueiro, paleta as paletaDoSalgueiro } from './salgueiro'
import { carimbo as betula, paleta as paletaDaBetula } from './betula'
import { carimbo as macieira, paleta as paletaDaMacieira } from './macieira'
import { carimbo as ipeAmarelo, paleta as paletaDoIpeAmarelo } from './ipeAmarelo'
import { carimbo as ipeRoxo, paleta as paletaDoIpeRoxo } from './ipeRoxo'
import { carimbo as araucaria, paleta as paletaDaAraucaria } from './araucaria'
import { carimbo as bananeira, paleta as paletaDaBananeira } from './bananeira'
import { carimbo as samambaia, paleta as paletaDaSamambaia } from './samambaia'
import { carimbo as capimAlto, paleta as paletaDoCapimAlto } from './capimAlto'
import { carimbo as floresDoCampo, paleta as paletaDasFloresDoCampo } from './floresDoCampo'
import { carimbo as girassois, paleta as paletaDosGirassois } from './girassois'
import { carimbo as girassol, paleta as paletaDoGirassol } from './girassol'
import { carimbo as arbustoComFrutinhas, paleta as paletaDoArbustoComFrutinhas } from './arbustoComFrutinhas'
import { carimbo as folhasSecas, paleta as paletaDasFolhasSecas } from './folhasSecas'
import { carimbo as galhosCaidos, paleta as paletaDosGalhosCaidos } from './galhosCaidos'
import { carimbo as seixos, paleta as paletaDosSeixos } from './seixos'
import { carimbo as lama, paleta as paletaDaLama } from './lama'
import { carimbo as musgo, paleta as paletaDoMusgo } from './musgo'
import { carimbo as vitoriaRegia, paleta as paletaDaVitoriaRegia } from './vitoriaRegia'
import { carimbo as conchas, paleta as paletaDasConchas } from './conchas'
import { carimbo as algas, paleta as paletaDasAlgas } from './algas'
import { carimbo as coral, paleta as paletaDoCoral } from './coral'
import { carimbo as cacto, paleta as paletaDoCacto } from './cacto'
import { carimbo as cactoRedondo, paleta as paletaDoCactoRedondo } from './cactoRedondo'
import { carimbo as arbustoQueRola, paleta as paletaDoArbustoQueRola } from './arbustoQueRola'
import { carimbo as cranioDeBoi, paleta as paletaDoCranioDeBoi } from './cranioDeBoi'
import { carimbo as monteDeNeve, paleta as paletaDoMonteDeNeve } from './monteDeNeve'
import { carimbo as arvoreCongelada, paleta as paletaDaArvoreCongelada } from './arvoreCongelada'
import { carimbo as blocoDeGelo, paleta as paletaDoBlocoDeGelo } from './blocoDeGelo'
import { carimbo as cristais, paleta as paletaDosCristais } from './cristais'
import { carimbo as estalagmite, paleta as paletaDaEstalagmite } from './estalagmite'
import { carimbo as cogumelosQueBrilham, paleta as paletaDosCogumelosQueBrilham } from './cogumelosQueBrilham'
import { carimbo as rochedoComMusgo, paleta as paletaDoRochedoComMusgo } from './rochedoComMusgo'
import { carimbo as rochaVulcanica, brilho as brilhoDaRochaVulcanica, paleta as paletaDaRochaVulcanica } from './rochaVulcanica'
import { carimbo as raizRetorcida, paleta as paletaDaRaizRetorcida } from './raizRetorcida'
import { carimbo as plantaCarnivora, paleta as paletaDaPlantaCarnivora } from './plantaCarnivora'
import { carimbo as florGigante, paleta as paletaDaFlorGigante } from './florGigante'
import { carimbo as arvoreDeDoces, paleta as paletaDaArvoreDeDoces } from './arvoreDeDoces'
import { carimbo as arbustoAzulado, paleta as paletaDoArbustoAzulado } from './arbustoAzulado'
import { carimbo as cristaisVerdes, paleta as paletaDosCristaisVerdes } from './cristaisVerdes'
import { carimbo as fendaEmBrasa, brilho as brilhoDaFendaEmBrasa, paleta as paletaDaFendaEmBrasa } from './fendaEmBrasa'
import { carimbo as pedrasDePasso, paleta as paletaDasPedrasDePasso } from './pedrasDePasso'
import { carimbo as sebeAparada, paleta as paletaDaSebeAparada } from './sebeAparada'
import { carimbo as palhaEspalhada, paleta as paletaDePalhaEspalhada } from './palhaEspalhada'
import { carimbo as respingosDeSangue, paleta as paletaDeRespingosDeSangue, tiposDeSangue } from './respingosDeSangue'
import { carimbo as brasasEspalhadas, brilho as brilhoDeBrasasEspalhadas, paleta as paletaDeBrasasEspalhadas } from './brasasEspalhadas'
import { carimbo as ratos, paleta as paletaDeRatos } from './ratos'
import { carimbo as cristaisCiano, paleta as paletaDeCristaisCiano } from './cristaisCiano'
import { carimbo as blocosDeCantaria, paleta as paletaDeBlocosDeCantaria } from './blocosDeCantaria'
import { carimbo as palmeiraDeSelva, paleta as paletaDePalmeiraDeSelva } from './palmeiraDeSelva'
import { carimbo as moitaTropical, paleta as paletaDeMoitaTropical } from './moitaTropical'
import { carimbo as ciposPendurados, paleta as paletaDeCiposPendurados } from './ciposPendurados'
import { carimbo as espumaDagua, paleta as paletaDeEspumaDagua } from './espumaDagua'
import { carimbo as lixoEspalhado, paleta as paletaDeLixoEspalhado } from './lixoEspalhado'
import { carimbo as matoNaFresta, paleta as paletaDeMatoNaFresta } from './matoNaFresta'
import { carimbo as pocaDeEsgoto, paleta as paletaDePocaDeEsgoto } from './pocaDeEsgoto'
import { carimbo as rachaduraNoChao, paleta as paletaDeRachaduraNoChao } from './rachaduraNoChao'
import { carimbo as runasNoChao, brilho as brilhoDasRunasNoChao, paleta as paletaDasRunasNoChao } from './runasNoChao'
import { carimbo as ossosEspalhados, paleta as paletaDosOssosEspalhados } from './ossosEspalhados'
import { carimbo as luzDeVitral, paleta as paletaDaLuzDeVitral } from './luzDeVitral'
import { carimbo as buracoNaRocha, paleta as paletaDoBuracoNaRocha } from './buracoNaRocha'
import { carimbo as pilarDeRocha, paleta as paletaDoPilarDeRocha } from './pilarDeRocha'
import { carimbo as morcegos, paleta as paletaDosMorcegos } from './morcegos'
import { carimbo as cristaisVermelhos, paleta as paletaDosCristaisVermelhos } from './cristaisVermelhos'
import { carimbo as limo, paleta as paletaDoLimo } from './limo'
import { carimbo as galinhas, paleta as paletaDasGalinhas } from './galinhas'
import { carimbo as pedrasComNeve, paleta as paletaDasPedrasComNeve } from './pedrasComNeve'
import { carimbo as pegadasNaNeve, paleta as paletaDasPegadasNaNeve } from './pegadasNaNeve'
import { carimbo as arvoreDeOssos, paleta as paletaDaArvoreDeOssos } from './arvoreDeOssos'
import { carimbo as tamareira, paleta as paletaDaTamareira } from './tamareira'
import { carimbo as pocaRoxa, paleta as paletaDaPocaRoxa } from './pocaRoxa'
import { carimbo as escorridoRoxo, paleta as paletaDoEscorridoRoxo } from './escorridoRoxo'
import { carimbo as nuvemDeGasRoxo, paleta as paletaDaNuvemDeGasRoxo } from './nuvemDeGasRoxo'
import { carimbo as nuvemDeFumacaEscura, paleta as paletaDaNuvemDeFumacaEscura } from './nuvemDeFumacaEscura'
import { carimbo as claraoDeJanela, paleta as paletaDoClaraoDeJanela } from './claraoDeJanela'
import { carimbo as manchaDeFerrugem, paleta as paletaDaManchaDeFerrugem } from './manchaDeFerrugem'
import { carimbo as fuligem, paleta as paletaDaFuligem } from './fuligem'
import { carimbo as vaporDeCano, paleta as paletaDoVaporDeCano } from './vaporDeCano'
import { carimbo as pegadasRoxas, paleta as paletaDasPegadasRoxas } from './pegadasRoxas'
import { carimbo as bolhasDoComposto, paleta as paletaDasBolhasDoComposto } from './bolhasDoComposto'
import { carimbo as cristalRoxoSeco, paleta as paletaDoCristalRoxoSeco } from './cristalRoxoSeco'
import { carimbo as peixesMortos, paleta as paletaDosPeixesMortos } from './peixesMortos'
import { carimbo as cabosNoChao, paleta as paletaDosCabosNoChao } from './cabosNoChao'
import { carimbo as faiscaEletrica, brilho as brilhoDaFaiscaEletrica, paleta as paletaDaFaiscaEletrica } from './faiscaEletrica'
import { carimbo as cartuchosEspalhados, paleta as paletaDosCartuchosEspalhados } from './cartuchosEspalhados'
import { carimbo as riscosDeContagem, paleta as paletaDosRiscosDeContagem } from './riscosDeContagem'
import { carimbo as marcasDeGarra, paleta as paletaDasMarcasDeGarra } from './marcasDeGarra'
import { carimbo as nuvemDeFumacaRosa, paleta as paletaDaNuvemDeFumacaRosa } from './nuvemDeFumacaRosa'
import { carimbo as telhadosLaEmbaixo, paleta as paletaDosTelhadosLaEmbaixo } from './telhadosLaEmbaixo'

/**
 * OS CARIMBOS NOVOS de 14/11/2026 (itens 111 a 152 da lista do mestre,
 * `tmp/objetos-2026-11-14/LISTA.md`): um arquivo por carimbo nesta pasta,
 * desenhado pelo desenhista do lote, e registrado AQUI pelo integrador. Moram
 * fora de `embutidos.ts` porque importam `css`/`misturar` de lá: registrar lá
 * seria import circular. O 126, Girassóis, e o par dele, o Girassol, entraram
 * na correção da auditoria de 14/11/2026, com o desenho do pacote (os ids
 * `girassois` e `girassol` de `animacoes/carimbo/`, importados de lá): a
 * biblioteca ganha do pacote, e o pacote continua levando os dois para o app
 * mais velho.
 *
 * O catálogo (`catalogo.ts`) põe estes depois dos 12 de hoje, na ordem da
 * lista, e todos contam como biblioteca: o pacote não pode repetir o id.
 * As regras do desenho são as de `embutidos.ts` (o quadro, a luz de cima à
 * esquerda, as cores contidas, a sombra que o app faz pelo `sombra`).
 *
 * Por lote:
 * - C1: cerejeira, bambuzal, cogumelo gigante, mangue, carvalho grande e
 *   árvore de outono (o 115 e o 116 vieram do C2 da tabela);
 * - C2: salgueiro-chorão, bétula, macieira, os dois ipês (o desenho dividido
 *   em `_ipe.ts`, que não é carimbo), araucária, bananeira e samambaia;
 * - C3: capim alto, flores do campo, arbusto com frutinhas, folhas secas e
 *   galhos caídos (o 128 e o 129 vieram do C4 da tabela);
 * - C4: seixos de rio, lama, musgo, vitória-régia, conchas e estrela-do-mar,
 *   algas na areia e coral;
 * - C5: cacto, cacto redondo, arbusto seco que rola, crânio de boi, monte de
 *   neve, árvore congelada e bloco de gelo;
 * - C6: cristais, estalagmite, cogumelos que brilham, rochedo com musgo e
 *   rocha vulcânica (a rocha facetada dos três dividida em `_rochaFacetada.ts`,
 *   que não é carimbo, como o `_ipe.ts`);
 * - C7: raiz retorcida, planta carnívora, flor gigante (tamanho 11, não o 9
 *   da tabela: com 9 lia como flor comum) e árvore de doces (a cor da copa
 *   muda com a semente, de propósito).
 *
 * Dois do C6 fazem mais que o desenho: os cogumelos que brilham e a rocha
 * vulcânica ILUMINAM em volta (a tabela `LUZ_DOS_CARIMBOS` de
 * `lib/luzDoFogo.ts`, por id), e a rocha tem a BRASA QUE PULSA: o `brilho`, a
 * parte que acende, no mesmo quadro do desenho, somada por cima dele no palco
 * (`pixi/brilhoDosCarimbos.ts`).
 *
 * Depois deles, o lote L3 das referências de 15/11/2026 (o que faltava das 4
 * referências que o mestre mandou, `tmp/referencias-2026-11-15/FALTA.md`,
 * versões originais): arbusto azulado, cristais verdes, fenda em brasa e
 * pedras de passo. Os cristais verdes iluminam parados, como os cogumelos (o
 * brilho pintado no corpo); a fenda ilumina tremendo e tem o `brilho` que
 * pulsa, como a rocha vulcânica.
 *
 * Por último, a sebe aparada (Fase 6, 16/11/2026), a sebe que saiu do Objeto
 * (`lib/naturezaNoCarimbo.ts`): um módulo que emenda no vizinho, para o
 * mestre desenhar a sebe comprida clicando um ao lado do outro.
 */

export const CARIMBOS_NOVOS: readonly DefinicaoDeCarimbo[] = [
  cerejeira,
  bambuzal,
  cogumeloGigante,
  mangue,
  carvalho,
  arvoreDeOutono,
  salgueiro,
  betula,
  macieira,
  ipeAmarelo,
  ipeRoxo,
  araucaria,
  bananeira,
  samambaia,
  capimAlto,
  floresDoCampo,
  girassois,
  girassol,
  arbustoComFrutinhas,
  folhasSecas,
  galhosCaidos,
  seixos,
  lama,
  musgo,
  vitoriaRegia,
  conchas,
  algas,
  coral,
  cacto,
  cactoRedondo,
  arbustoQueRola,
  cranioDeBoi,
  monteDeNeve,
  arvoreCongelada,
  blocoDeGelo,
  cristais,
  estalagmite,
  cogumelosQueBrilham,
  rochedoComMusgo,
  // O desenhista exporta o brilho à parte (o pedido da folha o lê do módulo); o catálogo o leva na definição.
  { ...rochaVulcanica, brilho: brilhoDaRochaVulcanica },
  raizRetorcida,
  plantaCarnivora,
  florGigante,
  arvoreDeDoces,
  // Lote L3 das referências de 15/11/2026.
  arbustoAzulado,
  cristaisVerdes,
  { ...fendaEmBrasa, brilho: brilhoDaFendaEmBrasa },
  pedrasDePasso,
  // A natureza que saiu do Objeto na Fase 6.
  sebeAparada,
  // A leva de 24/11/2026 (docs/design/objetos-24-11/LISTA.md). As brasas espalhadas acendem como a fenda em brasa.
  palhaEspalhada,
  // O Sangue espalhado está aposentado (26/11/2026): fica para os mapas que já o têm; o painel mostra os quatro tipos.
  respingosDeSangue,
  ...tiposDeSangue,
  { ...brasasEspalhadas, brilho: brilhoDeBrasasEspalhadas },
  ratos,
  cristaisCiano,
  blocosDeCantaria,
  palmeiraDeSelva,
  moitaTropical,
  ciposPendurados,
  espumaDagua,
  lixoEspalhado,
  matoNaFresta,
  pocaDeEsgoto,
  rachaduraNoChao,
  // O plano de arte por tema de 28/11/2026 (L02 e L03). As runas pulsam no tom da chama azul e acendem (`lib/luzDoFogo.ts`);
  // a luz de vitral acende parada, sem `brilho` (luz de sol pelo vidro não pulsa).
  { ...runasNoChao, brilho: brilhoDasRunasNoChao },
  ossosEspalhados,
  luzDeVitral,
  // A onda 2 (L04 e L05): a caverna e o esgoto. Os cristais vermelhos acendem parados (`lib/luzDoFogo.ts`), sem `brilho`.
  buracoNaRocha,
  pilarDeRocha,
  morcegos,
  cristaisVermelhos,
  limo,
  // A onda 3 (L07): a fazenda. As galinhas mudam de pose e de arranjo pela semente, sem sombra.
  galinhas,
  // L08: a neve. As pegadas são de traço: seguem o rumo do arrasto (`traco`).
  pedrasComNeve,
  pegadasNaNeve,
  // L09: o inferno. A árvore de ossos é a árvore congelada em vértebras, costelas e dedos.
  arvoreDeOssos,
  // L12: o deserto. A tamareira ficou fora até pintar no tempo das outras árvores (29/11/2026: 616 ms para 259 ms na régua).
  tamareira,
  // A leva de 14/12/2026: a poça e o escorrido roxos, as duas nuvens, o clarão de janela (ilumina fraco, por
  // `LUZ_DOS_CARIMBOS`) e a mancha de ferrugem. A beira mole dos líquidos e os tons das nuvens são divididos em
  // `_beiraMole.ts` e `_nuvemEmTons.ts`, que não são carimbos.
  pocaRoxa,
  escorridoRoxo,
  nuvemDeGasRoxo,
  nuvemDeFumacaEscura,
  claraoDeJanela,
  manchaDeFerrugem,
  // A leva de 15/12/2026: a fuligem, o vapor de cano, as pegadas e as bolhas roxas, o cristal seco, os peixes mortos, os
  // cabos, a faísca (com brilho e luz, por `LUZ_DOS_CARIMBOS`), os cartuchos, os riscos, as garras, a nuvem rosa e os
  // telhados vistos do alto. Os gomos das nuvens são divididos em `_gomosDeNuvem.ts`, que não é carimbo.
  fuligem,
  vaporDeCano,
  pegadasRoxas,
  bolhasDoComposto,
  cristalRoxoSeco,
  peixesMortos,
  cabosNoChao,
  { ...faiscaEletrica, brilho: brilhoDaFaiscaEletrica },
  cartuchosEspalhados,
  riscosDeContagem,
  marcasDeGarra,
  nuvemDeFumacaRosa,
  telhadosLaEmbaixo,
]

/** Todas as cores chapadas dos novos, para o teste de "não estoura" (`embutidos.test.ts`). */
export const PALETA_DOS_NOVOS: readonly Rgb[] = [
  ...paletaDaCerejeira,
  ...paletaDoBambuzal,
  ...paletaDoCogumeloGigante,
  ...paletaDoMangue,
  ...paletaDoCarvalho,
  ...paletaDaArvoreDeOutono,
  ...paletaDoSalgueiro,
  ...paletaDaBetula,
  ...paletaDaMacieira,
  ...paletaDoIpeAmarelo,
  ...paletaDoIpeRoxo,
  ...paletaDaAraucaria,
  ...paletaDaBananeira,
  ...paletaDaSamambaia,
  ...paletaDoCapimAlto,
  ...paletaDasFloresDoCampo,
  ...paletaDosGirassois,
  ...paletaDoGirassol,
  ...paletaDoArbustoComFrutinhas,
  ...paletaDasFolhasSecas,
  ...paletaDosGalhosCaidos,
  ...paletaDosSeixos,
  ...paletaDaLama,
  ...paletaDoMusgo,
  ...paletaDaVitoriaRegia,
  ...paletaDasConchas,
  ...paletaDasAlgas,
  ...paletaDoCoral,
  ...paletaDoCacto,
  ...paletaDoCactoRedondo,
  ...paletaDoArbustoQueRola,
  ...paletaDoCranioDeBoi,
  ...paletaDoMonteDeNeve,
  ...paletaDaArvoreCongelada,
  ...paletaDoBlocoDeGelo,
  ...paletaDosCristais,
  ...paletaDaEstalagmite,
  ...paletaDosCogumelosQueBrilham,
  ...paletaDoRochedoComMusgo,
  // Só as cores chapadas do corpo: as da brasa (o `brilho`) ficam fora, como pede o briefing do desenhista.
  ...paletaDaRochaVulcanica,
  ...paletaDaRaizRetorcida,
  ...paletaDaPlantaCarnivora,
  ...paletaDaFlorGigante,
  ...paletaDaArvoreDeDoces,
  ...paletaDoArbustoAzulado,
  ...paletaDosCristaisVerdes,
  // Como a da rocha: só o corpo, sem as cores do `brilho`.
  ...paletaDaFendaEmBrasa,
  ...paletaDasPedrasDePasso,
  ...paletaDaSebeAparada,
  // A leva de 24/11/2026 (docs/design/objetos-24-11/LISTA.md). Das brasas, só o corpo, sem as cores do `brilho`.
  ...paletaDePalhaEspalhada,
  // A mesma paleta serve aos quatro tipos de sangue.
  ...paletaDeRespingosDeSangue,
  ...paletaDeBrasasEspalhadas,
  ...paletaDeRatos,
  ...paletaDeCristaisCiano,
  ...paletaDeBlocosDeCantaria,
  ...paletaDePalmeiraDeSelva,
  ...paletaDeMoitaTropical,
  ...paletaDeCiposPendurados,
  ...paletaDeEspumaDagua,
  ...paletaDeLixoEspalhado,
  ...paletaDeMatoNaFresta,
  ...paletaDePocaDeEsgoto,
  ...paletaDeRachaduraNoChao,
  // O plano de arte por tema de 28/11/2026. Das runas, só o corpo, sem as cores do `brilho`.
  ...paletaDasRunasNoChao,
  ...paletaDosOssosEspalhados,
  ...paletaDaLuzDeVitral,
  // A onda 2 (L04 e L05).
  ...paletaDoBuracoNaRocha,
  ...paletaDoPilarDeRocha,
  ...paletaDosMorcegos,
  ...paletaDosCristaisVermelhos,
  ...paletaDoLimo,
  // A onda 3 (L07).
  ...paletaDasGalinhas,
  ...paletaDasPedrasComNeve,
  ...paletaDasPegadasNaNeve,
  ...paletaDaArvoreDeOssos,
  ...paletaDaTamareira,
  // A leva de 14/12/2026.
  ...paletaDaPocaRoxa,
  ...paletaDoEscorridoRoxo,
  ...paletaDaNuvemDeGasRoxo,
  ...paletaDaNuvemDeFumacaEscura,
  ...paletaDoClaraoDeJanela,
  ...paletaDaManchaDeFerrugem,
  // A leva de 15/12/2026.
  ...paletaDaFuligem,
  ...paletaDoVaporDeCano,
  ...paletaDasPegadasRoxas,
  ...paletaDasBolhasDoComposto,
  ...paletaDoCristalRoxoSeco,
  ...paletaDosPeixesMortos,
  ...paletaDosCabosNoChao,
  ...paletaDaFaiscaEletrica,
  ...paletaDosCartuchosEspalhados,
  ...paletaDosRiscosDeContagem,
  ...paletaDasMarcasDeGarra,
  ...paletaDaNuvemDeFumacaRosa,
  ...paletaDosTelhadosLaEmbaixo,
]
