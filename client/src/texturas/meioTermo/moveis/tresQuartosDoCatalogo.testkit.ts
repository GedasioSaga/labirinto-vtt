import { describe, expect, it } from 'vitest'
import type { Prop, TipoMobilia } from '../../../types/map'
import { criarMovel } from '../../../lib/mobilia'
import { TIPOS_MOBILIA } from '../../../lib/mobilia/tipos'
import { ehMovelDeImagem } from '../../../lib/mobilia/moveisDeImagem'
import { ALTURA_DA_LENHA_EM_TRES_QUARTOS, DESLOCAMENTO_DA_CHAMA_EM_TRES_QUARTOS } from '../../../lib/mobilia/vistaTresQuartos'
import { chaveDoMovel, giroDaImagem, textoDaChave } from '../../../pixi/rasterDosMoveis'
import { MATERIAIS } from '../materiais'
import { G } from './contexto'
import { ALTURA_DA_TRAVE } from './campinho'
import { escalaDoNivel, GRADE_DE_REFERENCIA, montarCena, pintarMovel, type DesenhoDoMovel } from './index'
import { PISO_DE_LUZ, type LimitesDaImagem } from './motor'
import { ALFA_DE_PECA, ALFA_OPACO, digitalDosPixels, medirImagem } from './medidas.testkit'
import { PERFIS, perfilDoTresQuartos } from './tresQuartos'

/**
 * VISTA 3/4 (MT11): todo tipo do catálogo tem a 3/4, com a semente do APP
 * (`chaveDoMovel`), nas regras de cor das peças de antes; a mesa mostra as
 * pernas da frente; o giro de quarto de volta deixa a frente embaixo na tela;
 * sem a vista, a chave é a de antes.
 */

const CASA = GRADE_DE_REFERENCIA

function movel(tipo: TipoMobilia, extra: Partial<Prop> = {}): Prop {
  return { ...criarMovel(tipo, { x: 0, y: 0 }, CASA, `t-${tipo}`), ...extra }
}

function desenho(prop: Prop, vista?: 'tres-quartos'): DesenhoDoMovel {
  const chave = chaveDoMovel(prop, 1, 1, vista)
  if (chave === null) throw new Error(`${prop.mobilia}: sem desenho com textura`)
  return chave.desenho
}

interface Pintura {
  readonly limites: LimitesDaImagem
  readonly pixels: Uint8ClampedArray
  readonly S: number
}

function pintar(d: DesenhoDoMovel, nivel: number): Pintura {
  const S = escalaDoNivel(nivel)
  return { ...pintarMovel(d, S), S }
}

/** O y (px do protótipo, em volta do centro) da linha mais alta com pixel de peça. */
function topoDasPecas(p: Pintura): number {
  const { W, H, y0 } = p.limites
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) if (p.pixels[(j * W + i) * 4 + 3] >= ALFA_DE_PECA) return y0 + j / p.S
  return Infinity
}

/** Soma do alfa da sombra no chão (pixels que não são de peça). */
function alfaDaSombra(p: Pintura): number {
  let soma = 0
  for (let k = 3; k < p.pixels.length; k += 4) if (p.pixels[k] < ALFA_DE_PECA) soma += p.pixels[k]
  return soma
}

function alfaNoPonto(p: Pintura, x: number, y: number): number {
  const i = Math.floor((x - p.limites.x0) * p.S)
  const j = Math.floor((y - p.limites.y0) * p.S)
  if (i < 0 || j < 0 || i >= p.limites.W || j >= p.limites.H) return 0
  return p.pixels[(j * p.limites.W + i) * 4 + 3]
}

/** Em quantos arquivos o catálogo é pintado: `tresQuartosPorPartes/parteNN.test.ts`. */
export const PARTES_DO_CATALOGO = 10

/**
 * O catálogo passou de 800 tipos e, num arquivo só, estourava o tempo do teste curto do GitHub (31/12/2026). Cada arquivo de
 * `tresQuartosPorPartes/` pinta um pedaço: de 1 a `PARTES_DO_CATALOGO`; a parte 0 fica com as regras que não são por tipo.
 * As listas de exceção continuam aqui, num lugar só. O recuo de fora ficou como era, para a história do arquivo se ler.
 */
export function provarATresQuartos(parte: number): void {
/** O teste de uma regra só: roda na parte 0. */
const regra: typeof it = parte === 0 ? it : (((): void => undefined) as unknown as typeof it)

describe(`vista 3/4: o catálogo inteiro (parte ${parte})`, () => {
  regra('todo tipo do catálogo tem perfil e chave 3/4 (falha se um tipo novo entrar sem ela)', () => {
    for (const tipo of TIPOS_MOBILIA) {
      expect(PERFIS[tipo], tipo).toBeDefined()
      // O móvel de imagem (20/12/2026) não tem chave do Atual: o PNG do estúdio vai pela chave dele.
      if (ehMovelDeImagem(tipo)) continue
      const d = desenho(movel(tipo), 'tres-quartos')
      expect(d.vista, tipo).toBe('tres-quartos')
      // A mesma semente da vista de cima: o veio não muda ao trocar a vista.
      expect(d.semente, tipo).toBe(desenho(movel(tipo)).semente)
    }
  })

  // O FOGO fica fora desta regra: a imagem dele é só o chão queimado, rente ao chão (sem altura nem
  // sombra), e as chamas, que são a parte em pé, já sobem na tela pela camada animada (`pixi/fogosDoMapa.ts`).
  // Na 3/4 a imagem dele não muda (teste logo abaixo).
  // O CAMPINHO tem 10 x 6 casas: no nível 3 este teste pinta 1520 x 906 px três vezes (no app a imagem não
  // passa de 1024 px de lado, `LADO_MAXIMO_DA_IMAGEM`) e ordena 1,4 milhão de saturações. Com o desenho já
  // barateado leva ~2 s sozinho; com a suíte inteira carregando a máquina, passava dos 5 s do padrão e
  // falhava por tempo, não por imagem. Só ele ganha o teto maior.
  // Era 20 s; a arquibancada em arco (30/12/2026), a mais pesada do catálogo, passou disso com a máquina ocupada.
  const TETO_DO_CAMPINHO_MS = 60_000
  // Quem mais ganha o teto do campinho (o porquê de cada um, no laço abaixo).
  const LENTOS: readonly TipoMobilia[] = [
    'campinho', 'torreDePedra', 'torreDoDragao', 'montanhaPequena', 'montanhaMedia', 'montanhaGrande', 'camaDeDossel', 'arquibancadaDeTorneio', 'barracaDeJogosDaFeira',
    'portaoComGradeLevadica', 'obelisco', 'torreDoSino', 'torreDeCerco', 'conteiner', 'estatuaEquestre', 'torreDeRadio', 'forcaComCadafalso',
    'guindasteDePorto', 'coreto', 'quiosque', 'baiaDeCavalo', 'siloDeGraos', 'farol', 'posteComRelogio',
    'chiqueiroCercado', 'rodaDagua', 'pombal',
    // As grandes de 29 e 30/12/2026, que com a máquina cheia passam dos 5 s.
    'dinamoGigante', 'arcoNatural', 'predioRedondo', 'balaoDeSustentacao', 'torreFarol', 'circuloDePouso',
    // A leva de 14/12/2026: as peças grandes que levam de 0,9 a 3,1 s nas seis pinturas deste teste com a máquina livre.
    'tubulaoVertical', 'caldeiraColossal', 'guindasteDeTorre', 'canhaoColossal', 'canhaoColossalDeFrente', 'canhaoDeCasamata',
    'torreaoComCanhao', 'frontaoDeTemplo', 'predioDeJanelas', 'estufaDeVidro',
    // A leva de 15/12/2026: o relógio e o sobrado, que o desenhista mediu acima de 1 s com a máquina ocupada.
    'relogioEmblema', 'sobradoDeArdosia',
    // A roda de empurrar passou do prazo padrão com a suíte em paralelo e passa sozinha (15/12/2026).
    'rodaDeEmpurrar',
    // Os três dirigíveis grandes (30/12/2026): 14 casas de comprido, uns 2 s por pintura no nível 3, e este teste faz três delas.
    'dirigivelDeGomos', 'dirigivelDeCarga', 'dirigivelDeGuerra',
    // As peças de 5 a 12 casas dos pontos turísticos (30/12/2026).
    'montanhaRussa', 'picadeiro', 'arquibancadaEmArco', 'palcoDeTeatro', 'fonteDancante',
    // A Marinha de guerra (31/12/2026): a muralha com andar e as peças de 5 a 13 casas.
    'muralhaReta', 'muralhaQuina', 'muralhaTorre', 'muralhaPortao', 'bateriaEmArco', 'docaSeca', 'guindasteDeCais', 'torreDeComando', 'rampaDeBarcos', 'celaDoMar',
    // E as da 2ª parte deles (31/12/2026): de 4 a 20 casas de comprido.
    'torreDoRelogio', 'piscinaDeTermas', 'quadraDeAreia', 'esqueletoGigante', 'arquibancadaLonga', 'campoDoEstadio', 'corridaDeAnimais', 'torreDeLuz',
    // O frostpunk (31/12/2026): as de 4 a 10 casas.
    'geradorCentral', 'tuboGigante', 'portaoDeEngrenagem', 'serrariaAVapor', 'siloComFaixa', 'casaDeLata',
    // As das megaestruturas (31/12/2026): de 6 a 24 casas.
    'ponteDeTrelica', 'sombraDeColosso', 'barragemReta', 'barragemTorre', 'paramentoDaBarragem', 'canhaoDeBarragem', 'rostoDoColosso', 'maoDoColosso', 'cidadeQueAnda',
  ]
  // Os objetos RENTES ao chão, como o fogo (a plantação em fileiras, o círculo mágico e o sangue no chão,
  // 11/11/2026, e a teia de aranha, 12/11/2026): nenhuma sombra deles tem altura, então nada sobe e a 3/4 sai
  // igual à vista de cima. Seguem as regras de cor e a de "mesma entrada, mesma imagem", mas ficam fora da troca
  // do desenho e do tampo que sobe. Objeto rente novo entra nesta lista (o bueiro, 14/11/2026: a moldura de pedra e a
  // grade são rentes, e o buraco é pintado).
  // O alçapão (16/11/2026) também: a tampa fica rente e só os nós das dobradiças e a chapa da argola sobem um nada.
  const RENTES: readonly TipoMobilia[] = ['plantacaoEmFileiras', 'circuloMagico', 'sangueNoChao', 'teiaDeAranha', 'bueiro', 'alcapao',
    // A leva de 24/11/2026: os rentes dela (a latrina e o ralo da cela, o quadro de chaves pintado na parede, o fosso do
    // salão, os selos, a laje tumular, a calçada sobre a água e a passarela de tábuas), todos desenhados no plano do chão.
    'latrinaDeCela', 'quadroDeChaves', 'raloDeMasmorra', 'fossoDoSalao', 'seloDeOrbitas', 'lajeTumular', 'seloDeCristal', 'calcadaSobreAgua', 'passarelaDeTabuas',
    // O plano de arte por tema de 28/11/2026: a placa de pressão, rente no chão (na 3/4 fica como de cima), e o trilho
    // de mina (a onda 2), também rente.
    'placaDePressao', 'trilhoDeMina',
    // As alavancas de parede (07/12/2026): a alavanca e o painel ficam pendurados na parede, como o quadro de chaves. O quadro de
    // investigação (28/12/2026) também.
    'alavancaDeParede', 'painelDeAlavancas', 'quadroDeInvestigacao',
    // O esgoto (08/12/2026): os degraus para o canal e a cisterna descem do chão; a fundura é pintada, nada sobe.
    'degrausParaOCanal', 'cisterna',
    // O lance de degraus (14/12/2026): os quatro degraus são pintados no plano do chão, como os do canal.
    'lanceDeDegraus',
    // A arte nova (22/12/2026, item 16): a pele de animal e os fios de teia, estendidos no chão.
    'peleDeAnimal', 'teiaEsticada',
    // A mina e a caverna (29/12/2026): a rachadura e a poça, no plano do chão, e a pintura, no plano da parede.
    'rachaduraNoChao', 'pocaQuePinga', 'pinturaRupestre',
  ]
  // Os quatro MONTES do tesouro (12/11/2026) são chão com altura: o anel e o miolo sobem em degraus baixos (a 3/4
  // muda o desenho), mas a beira de cima da imagem é uma peça solta no chão, que não sobe. A regra do tampo não
  // se aplica a eles, como ao campinho.
  const MONTES: readonly TipoMobilia[] = ['monteDeOuro', 'monteDeMoedasDeOuro', 'monteDeDiamantes', 'monteDeJoias']
  // RÉGUAS ACERTADAS (12/11/2026, decisão 28 do mestre): estas quatro falhavam desde a 0.5.60 por régua, não por
  // defeito que se veja (o buscador visual olhou as quatro na 3/4, achado V8: "sem defeito que se veja"). Só o
  // necessário: o chafariz e a cova têm o pixel mais escuro a 0,0428 e 0,0418 de luz linear (a régua pedia 0,043; o
  // protótipo aceita 0,03); o cata-vento de brinquedo e a ponte ganham ~1% de sombra embaixo na 3/4 (a régua pedia 2%).
  const FOLGA_DO_PISO: Partial<Record<TipoMobilia, number>> = { chafariz: 0.004, cova: 0.004,
    // O vulcão (30/12/2026): o vermelho mais fundo da lava, encostado na crosta, chega a 0,0417, como o da cova.
    pocaDeLava: 0.004, canalDeLava: 0.004, altarDeLava: 0.004, forjaDeLava: 0.004 }
  // O arcossólio (24/11/2026) é um arco cavado na parede: a sombra de baixo cresce 1,6% na 3/4 (a régua pede 2%).
  const GANHO_DA_SOMBRA: Partial<Record<TipoMobilia, number>> = { cataVentoBrinquedo: 1.005, ponte: 1.005, arcossolio: 1.01,
    // O caixote aberto (22/12/2026) é baixo e a sombra dele já sai no desenho de cima: a de baixo cresce 0,7%. O
    // caixote com neve, refeito em 23/12 sem neve pendurada para fora, é o mesmo corpo: 0,9%.
    caixoteAberto: 1.005, caixoteNevado: 1.005 }
  // O OSSÁRIO (24/11/2026) é desenhado de frente nas duas vistas e a base dele enche a pegada: a sombra da 3/4 cai
  // embaixo do próprio desenho e a imagem sai igual. Segue as regras de cor; fica fora da troca do desenho e da sombra.
  // O canhão colossal visto de frente (14/12/2026) também: o desenho já é a vista de quem está na frente da boca.
  // O lampião de mesa, as ferramentas de bancada e o casulo (22/12/2026) trazem a própria altura e a própria luz no
  // desenho (`propria`, em `daTresQuartos/perfisDaArteNova.ts`): a 3/4 passa a peça como está.
  const IGUAIS_NA_TRES_QUARTOS: readonly TipoMobilia[] = ['ossario', 'canhaoColossalDeFrente', 'lampiaoDeMesa', 'ferramentasSoltas', 'casuloDeTeia',
    'papeisETinteiro', 'pilhaDeLivros', 'pedraDesabada', 'bocaDeCaverna',
    'camaDesfeita', 'mesaVelha', 'cadeiraTombada', 'velasEmPunhado', 'casticalDeTresVelas', 'lareiraDeCima', 'muroQuebrado', 'colunaTombada',
    'palicadaDeToras', 'cordaSolta', 'cordaEsticada', 'picaretaEPa', 'vagoneteTombado', 'sacoDeDormir', 'fogueiraApagada', 'barcoNaufragado', 'mastroDeCima', 'mesaDeAlquimia',
    // A cena do crime (28/12/2026), rente ao chão ou miúda.
    'marcadorDeProva', 'contornoDeGiz', 'capsulasNoChao', 'pegadasNoChao', 'marcaDeArrasto', 'manchaDeLuminol', 'pistolaNoChao', 'celularNoChao',
    // O poste de rede (28/12/2026), porque o fio esticado não sobe na 3/4, e a faixa de pedestre, que é tinta no asfalto.
    'posteDeRede', 'faixaDePedestre',
    // A sala de rádio (29/12/2026): o que se vê de frente na parede, o radar inclinado e a escada, que descem do próprio desenho.
    'radarDeParede', 'mapaDeParede', 'papeisPregados', 'bandeiraComprida', 'escadaLarga',
    // A mina e a caverna (29/12/2026): as quatro que já trazem a altura e a luz no desenho.
    'andaimeDeMadeira', 'ninhoDeGalhos', 'ossoGigante', 'ponteDeRochas',
    // O relógio e a engrenagem de parede e o ventilador na grade do chão (29/12/2026): rentes, com o desenho de cima.
    'relogioDeEngrenagens', 'engrenagemDeParede', 'ventiladorDeChao',
    // A hélice solta e a escada de corda (30/12/2026): estendidas no chão, com o desenho de cima.
    'heliceDeAeronave', 'escadaDeCorda',
    // As bases no céu (30/12/2026): a turbina, rente no convés, e o que não tem pé (a água que cai, a nuvem e os pássaros).
    'turbinaDeSustentacao', 'cascataDoCeu', 'nuvemSolta', 'passarosLonge',
    // A base de transmissão por fora (30/12/2026): o círculo de pouso, pintado no chão, e o que fica rente à parede.
    'circuloDePouso', 'trepadeiraDeParede', 'canosDeParede', 'radiografia',
    // Os pontos turísticos, 2ª parte (31/12/2026): a água, a areia, o gramado e a pista são chão; o bicho e o degrau baixo ficam com o desenho de cima.
    'piscinaDeTermas', 'quadraDeAreia', 'bichoDoZoologico', 'arquibancadaLonga', 'campoDoEstadio', 'corridaDeAnimais']
  // Com a chama e o clarão pintados na imagem (22/12/2026), o fogo é boa parte do desenho e passa da saturação dos outros.
  const SATURACAO_DO_FOGO: Partial<Record<TipoMobilia, number>> = { velasEmPunhado: 0.66, casticalDeTresVelas: 0.64, lareiraDeCima: 0.69,
    // A cascata do céu (30/12/2026) é só a água, e ela brilha em azul de propósito.
    cascataDoCeu: 0.78,
    // A tinta azul da base de transmissão (30/12/2026) cobre boa parte destas quatro, e é a cor que o mestre troca.
    guaritaDePedra: 0.66, antenaMastro: 0.66, posteDeAltoFalantes: 0.66, portaoDaBase: 0.66,
    // O vulcão (30/12/2026): nestas a lava acesa é boa parte da peça, e é ela que diz o que a peça é.
    pocaDeLava: 0.84, canalDeLava: 0.84, bombaVulcanica: 0.73, altarDeLava: 0.74, forjaDeLava: 0.74,
    // A sirene (31/12/2026): a lâmpada vermelha acesa é o que ela tem de maior, e é o aviso.
    sirene: 0.65,
    // A torre de calor (31/12/2026): a fornalha acesa no meio dela é o que derrete a neve, e é o que ela é.
    torreDeCalor: 0.68 }
  // A CABEÇA COLOSSAL (24/11/2026) tem 3/4 própria: a cabeça de pé, de frente, cujo alto fica 3,5 px abaixo do alto da
  // vista de cima (que mostra o topo da cabeça). A regra do tampo não se aplica a ela, como aos montes.
  // A bússola de pedestal (15/12/2026) também: a 3/4 dela é a bússola de frente, desenhada à parte da de cima (o octógono
  // visto do alto), e a sombra de baixo é a do desenho de frente, não a de cima que sobe.
  // O gêiser (30/12/2026) é um cone de rocha: quem sobe é a boca, no meio dele, e a beira de trás fica rente no chão.
  // A bomba vulcânica também: a pedra sobe no meio, e a beira da imagem é a cinza espalhada em volta do buraco, que é chão.
  const SEM_REGRA_DO_TAMPO: readonly TipoMobilia[] = ['cabecaColossal', 'bussolaDePedestal', 'geiserDeVapor', 'bombaVulcanica']
  // O muro de fogo (15/11/2026) fica de fora como o fogo: só chão queimado, plano, sem contorno nem tampo. O móvel de
  // imagem (20/12/2026) também: o desenho é o PNG do estúdio, não o Meio-Termo.
  const pintados = TIPOS_MOBILIA.filter((t) => t !== 'fogo' && t !== 'muroDeFogo' && !ehMovelDeImagem(t))
  // Os lentos primeiro, para cada parte levar a mesma quantidade deles.
  const emOrdem = [...pintados.filter((t) => LENTOS.includes(t)), ...pintados.filter((t) => !LENTOS.includes(t))]
  for (const tipo of emOrdem.filter((_, i) => i % PARTES_DO_CATALOGO === parte - 1)) {
    const rente = RENTES.includes(tipo) || IGUAIS_NA_TRES_QUARTOS.includes(tipo)
    // A torre de pedra (12/11/2026) pinta em 2,3 s com a máquina livre e 4,8 s ocupada: o teto do campinho, para falhar por imagem e não por tempo.
    // A cama de dossel (14/11/2026) também: o portão da folha mediu 1,7 s por pintura da 3/4, e o teste pinta mais de uma.
    // E a arquibancada de torneio (14/11/2026), que o portão da folha mediu em 1,6 s.
    // E a barraca de jogos da feira (14/11/2026), que a folha mediu em 0,7 s e, com a máquina carregada, em 1,4 s.
    // E as construções de 14/11/2026 que o portão da folha mediu acima de 1 s: o portão com grade levadiça (4,3 s), o
    // obelisco (3,7 s), a torre do sino (3,0 s), a torre de cerco (2,5 s), o contêiner (2,2 s), a estátua equestre
    // (2,1 s), a torre de rádio (1,8 s) e a forca (1,5 s).
    // E as cinco da cidade e porto e as cinco da vila e campo (lotes L17 e L18), que o portão da folha mediu com a
    // máquina ocupada: o guindaste de porto (3,6 s), o coreto (3,5 s), o quiosque (2,8 s), a baia de cavalo (2,3 s), o
    // silo (2,3 s), o farol (2,1 s), o poste com relógio (1,1 s) e, perto de 1 s como a barraca de jogos, o chiqueiro
    // (0,9 s), a roda d'água (0,9 s) e o pombal (0,9 s); o teste pinta três vezes.
    const teto = LENTOS.includes(tipo) ? { timeout: TETO_DO_CAMPINHO_MS } : {}
    it(rente ? `${tipo}: rente ao chão, a 3/4 segue as regras de cor` : `${tipo}: a 3/4 muda o desenho, sobe o tampo (ou ganha a sombra de baixo) e segue as regras de cor`, teto, () => {
      const prop = movel(tipo)
      const deCima = desenho(prop)
      const tres = desenho(prop, 'tres-quartos')
      const emPe = perfilDoTresQuartos(tipo, deCima.lado).modo === 'em-pe'
      for (const nivel of [1, 3]) {
        const a = pintar(deCima, nivel)
        const b = pintar(tres, nivel)
        if (!rente) expect(digitalDosPixels(b.pixels), `${tipo} nível ${nivel}`).not.toBe(digitalDosPixels(a.pixels))
        // Mesma entrada, mesma imagem.
        expect(digitalDosPixels(pintar(tres, nivel).pixels)).toBe(digitalDosPixels(b.pixels))
        const m = medirImagem(b.pixels, b.limites.W, b.limites.H, deCima.casasW * deCima.casasH * G * G * b.S * b.S)
        expect(m.saturacaoP95, `${tipo} nível ${nivel} saturação`).toBeLessThanOrEqual(SATURACAO_DO_FOGO[tipo] ?? 0.62)
        expect(m.luminanciaLinearMinima, `${tipo} nível ${nivel} piso de luz`).toBeGreaterThanOrEqual(PISO_DE_LUZ - (FOLGA_DO_PISO[tipo] ?? 0.002))
        expect(m.contornoMinimo, `${tipo} nível ${nivel} contorno`).toBeGreaterThanOrEqual(0.06)
        // O CAMPINHO (10/11/2026) é chão: o gramado fica onde está e só as traves sobem, no meio da altura
        // dele. A beira de cima da imagem é o gramado, que não muda: a regra do tampo não se aplica a ele (a
        // troca do desenho e as regras de cor, logo acima, sim). Nem aos rentes, que não sobem nada, nem aos montes.
        if (nivel !== 3 || tipo === 'campinho' || rente || MONTES.includes(tipo) || SEM_REGRA_DO_TAMPO.includes(tipo)) continue
        if (emPe) expect(alfaDaSombra(b), `${tipo}: sombra de baixo`).toBeGreaterThan(alfaDaSombra(a) * (GANHO_DA_SOMBRA[tipo] ?? 1.02))
        else expect(topoDasPecas(b), `${tipo}: o tampo sobe`).toBeLessThanOrEqual(topoDasPecas(a) - 1)
      }
    })
  }

  regra('fogo: o chão queimado é plano, então a 3/4 sai igual à vista de cima', () => {
    const prop = movel('fogo')
    for (const nivel of [1, 3]) {
      expect(digitalDosPixels(pintar(desenho(prop, 'tres-quartos'), nivel).pixels), `nível ${nivel}`).toBe(digitalDosPixels(pintar(desenho(prop), nivel).pixels))
    }
  })

  regra('campinho: o gramado e a rede ficam no chão, e os 4 postes e os 2 travessões sobem a altura da trave', () => {
    const prop = movel('campinho')
    expect(montarCena(desenho(prop)).partes.every((p) => p.dy === 0)).toBe(true)
    const tres = montarCena(desenho(prop, 'tres-quartos'))
    // O gramado é a primeira peça da cena (a de baixo de todas).
    expect(tres.partes[0].dy).toBe(0)
    const subida = ALTURA_DA_TRAVE * G
    expect(tres.partes.filter((p) => Math.abs(p.dy + subida) < 1e-9)).toHaveLength(6)
    // Nada sobe a outra altura: o resto (gramado, rede, a barra de trás e a frente dos postes) fica no chão,
    // e a frente de cada travessão para logo abaixo dele.
    expect(tres.partes.filter((p) => p.dy < -subida - 1e-9)).toEqual([])
  })

  regra('a fogueira sobe a lenha o mesmo que a chama sobe na tela', () => {
    expect(PERFIS.fogueira.alturaSolta).toBe(ALTURA_DA_LENHA_EM_TRES_QUARTOS)
    expect(DESLOCAMENTO_DA_CHAMA_EM_TRES_QUARTOS).toBeCloseTo(-(ALTURA_DA_LENHA_EM_TRES_QUARTOS * GRADE_DE_REFERENCIA) / G, 10)
  })
})

if (parte !== 0) return

describe('vista 3/4: as mesas', () => {
  const MADEIRAS = ['carvalho', 'nogueira', 'velha'] as const
  const FORMAS: readonly { tipo: TipoMobilia; w: number; h: number }[] = [
    { tipo: 'mesa', w: 2, h: 1 },
    { tipo: 'mesaQuadrada', w: 1, h: 1 },
    { tipo: 'mesaRedonda', w: 1.25, h: 1.25 },
  ]
  for (const forma of FORMAS) {
    for (const madeira of MADEIRAS) {
      it(`${forma.tipo} em ${madeira}: as pernas da frente à mostra, o chão entre elas, cor no limite`, () => {
        const prop = movel(forma.tipo, { width: forma.w * CASA, height: forma.h * CASA, mobiliaCor: MATERIAIS[madeira].hex })
        for (const nivel of [1, 3]) {
          const p = pintar(desenho(prop, 'tres-quartos'), nivel)
          const m = medirImagem(p.pixels, p.limites.W, p.limites.H, forma.w * forma.h * G * G * p.S * p.S)
          expect(m.saturacaoP95).toBeLessThanOrEqual(0.62)
          expect(m.luminanciaLinearMinima).toBeGreaterThanOrEqual(PISO_DE_LUZ - 0.002)
          if (nivel !== 3) continue
          const hw = (forma.w * G) / 2
          const hh = (forma.h * G) / 2
          // Logo acima do chão, na frente: a perna da quina é peça; o meio, entre as pernas, é chão.
          // A redonda tem as pernas nas diagonais da elipse; as outras, nas quinas da pegada.
          const redonda = forma.tipo === 'mesaRedonda'
          const y = redonda ? hh * 0.7 : hh - 0.08 * G
          const xPerna = redonda ? -hw * 0.72 : -hw + 0.05 * G
          expect(alfaNoPonto(p, xPerna, y), 'perna da frente').toBeGreaterThanOrEqual(ALFA_OPACO)
          expect(alfaNoPonto(p, 0, y), 'entre as pernas').toBeLessThan(ALFA_DE_PECA)
        }
      })
    }
  }
})

describe('vista 3/4: o giro e a chave', () => {
  it('sem a vista a chave é a de antes; a 3/4 é outra imagem', () => {
    const prop = movel('barril')
    const antes = chaveDoMovel(prop, 2, 1)
    expect(chaveDoMovel(prop, 2, 1, undefined)).toEqual(antes)
    expect(antes?.desenho.vista).toBeUndefined()
    expect(antes === null ? '' : textoDaChave(antes)).toContain('|de-cima|')
    const tres = chaveDoMovel(prop, 2, 1, 'tres-quartos')
    expect(tres === null ? '' : textoDaChave(tres)).toContain('|tres-quartos|')
  })

  it('a cama girada um quarto de volta: o giro é pintado, a frente fica embaixo na tela', () => {
    const cama = movel('catre', { rotation: 90 })
    // Caça 12/11/2026 (V2): o quarto de volta é pintado também de cima (a sombra não gira junto), igual nas duas vistas.
    expect(giroDaImagem(cama)).toBe(90)
    expect(giroDaImagem(cama, 'tres-quartos')).toBe(90)
    const d = desenho(cama, 'tres-quartos')
    expect(d.giro).toBe(90)
    const p = pintar(d, 3)
    const largura = p.limites.W / p.S
    // A pegada girada fica deitada na tela (a cama de 1 x 2 vira 2 x 1) e o tampo sobe acima dela.
    expect(largura).toBeGreaterThanOrEqual(d.casasH * G * 0.95)
    expect(topoDasPecas(p)).toBeLessThan(-(d.casasW * G) / 2 - 4)
    // Placa de seta e móvel em pé: o giro de sempre.
    expect(giroDaImagem(movel('lapide', { rotation: 90 }), 'tres-quartos')).toBe(0)
    expect(giroDaImagem(movel('placaDeSeta', { rotation: 90 }), 'tres-quartos')).toBe(90)
  })

  it('caça 12/11 (P31): a tocha da parede de BAIXO encosta a chapa na linha da parede na 3/4; a de cima fica como era', () => {
    const d = desenho(movel('tochaDeParede', { rotation: 180 }), 'tres-quartos')
    const p = pintar(d, 3)
    const linha = (d.casasH * G) / 2
    // Logo acima da linha da parede, no meio da chapa: peça. Antes ali era o chão (a fresta de ~1,5 px de mundo).
    for (const acima of [0.3, 0.8, 1.3]) expect(alfaNoPonto(p, 0, linha - acima), `${acima} px acima da linha`).toBeGreaterThanOrEqual(ALFA_DE_PECA)
    // Só a de baixo ganha a chapa em coluna (com o contato no pé); nas outras três paredes ela continua tampo solto.
    const contatos = (rotation: number) => montarCena(desenho(movel('tochaDeParede', { rotation }), 'tres-quartos')).sombras.filter((s) => (s.forca ?? 0) > 0).length
    expect([0, 90, 180, 270].map(contatos)).toEqual([0, 0, 1, 0])
  })
})
}
