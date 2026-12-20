/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). Os móveis de imagem da oficina (o estúdio em `~/jogos/texturas-labirinto/exportado/oficina-lote1` e `-lote2`): a pegada, a imagem e o lado que encosta vêm do `.json` do estúdio; o nome, o grupo, a época, as palavras e o uso, da curadoria.
 */
import type { DadosDoMovelDeImagem } from './forma'
import type { IdDaOficina } from './ids'

export const MOVEIS_DA_OFICINA: Readonly<Record<IdDaOficina, DadosDoMovelDeImagem>> = {
  bancaDeCarpinteiro: {
    rotulo: 'Banca de carpinteiro', artigo: 'uma banca de carpinteiro', tamanho: { largura: 3, altura: 1 }, redonda: false,
    arquivo: 'bancaDeCarpinteiro.png', casasDaImagem: { largura: 3, altura: 1 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'bancadaDeFerramentas', lote: 'oficina-lote1', estudio: 'bancaDeCarpinteiro',
    palavras: ['banca', 'bancada', 'carpinteiro', 'marcenaria', 'morsa', 'serrote'],
  },
  bancaDeCarpinteiroB: {
    rotulo: 'Banca de carpinteiro (B)', artigo: 'uma banca de carpinteiro (B)', tamanho: { largura: 3, altura: 1 }, redonda: false,
    arquivo: 'bancaDeCarpinteiroB.png', casasDaImagem: { largura: 3, altura: 1 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'bancadaDeFerramentas', lote: 'oficina-lote1', estudio: 'bancaDeCarpinteiroB',
    palavras: ['banca', 'bancada', 'carpinteiro', 'marcenaria', 'plaina'],
  },
  carrinhoDeFerramentas: {
    rotulo: 'Carrinho de ferramentas', artigo: 'um carrinho de ferramentas', tamanho: { largura: 1, altura: 0.6 }, redonda: false,
    arquivo: 'carrinhoDeFerramentas.png', casasDaImagem: { largura: 1, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'carrinhoDeMao', lote: 'oficina-lote1', estudio: 'carrinhoDeFerramentas',
    palavras: ['carrinho', 'ferramentas', 'chave', 'mecânico'],
  },
  escaninhoDeBarras: {
    rotulo: 'Escaninho de barras', artigo: 'um escaninho de barras', tamanho: { largura: 2, altura: 0.6 }, redonda: false,
    arquivo: 'escaninhoDeBarras.png', casasDaImagem: { largura: 2, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'prateleiraDeCanos', lote: 'oficina-lote1', estudio: 'escaninhoDeBarras',
    palavras: ['barras', 'ferro', 'vergalhão', 'escaninho', 'ferreiro'],
  },
  furadeiraDeColuna: {
    rotulo: 'Furadeira de coluna', artigo: 'uma furadeira de coluna', tamanho: { largura: 0.8, altura: 0.8 }, redonda: false,
    arquivo: 'furadeiraDeColuna.png', casasDaImagem: { largura: 0.8, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'engrenagem', lote: 'oficina-lote1', estudio: 'furadeiraDeColuna',
    palavras: ['furadeira', 'broca', 'máquina'],
  },
  morsaDePoste: {
    rotulo: 'Morsa de poste', artigo: 'uma morsa de poste', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false,
    arquivo: 'morsaDePoste.png', casasDaImagem: { largura: 0.5, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'bigorna', lote: 'oficina-lote1', estudio: 'morsaDePoste',
    palavras: ['morsa', 'torno de bancada', 'ferreiro'],
  },
  painelDeCarpinteiro: {
    rotulo: 'Painel de ferramentas de carpinteiro', artigo: 'um painel de ferramentas de carpinteiro', tamanho: { largura: 2, altura: 0.3 }, redonda: false,
    arquivo: 'painelDeCarpinteiro.png', casasDaImagem: { largura: 2, altura: 0.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'suporteDeArmas', lote: 'oficina-lote1', estudio: 'painelDeCarpinteiro',
    palavras: ['ferramentas', 'serrote', 'formão', 'carpinteiro', 'painel'],
  },
  painelDeFerreiro: {
    rotulo: 'Painel de ferraduras e tenazes', artigo: 'um painel de ferraduras e tenazes', tamanho: { largura: 2, altura: 0.3 }, redonda: false,
    arquivo: 'painelDeFerreiro.png', casasDaImagem: { largura: 2, altura: 0.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'suporteDeArmas', lote: 'oficina-lote1', estudio: 'painelDeFerreiro',
    palavras: ['ferradura', 'tenaz', 'martelo', 'ferreiro', 'painel'],
  },
  suporteDeTenazes: {
    rotulo: 'Suporte de tenazes', artigo: 'um suporte de tenazes', tamanho: { largura: 0.5, altura: 0.3 }, redonda: false,
    arquivo: 'suporteDeTenazes.png', casasDaImagem: { largura: 0.5, altura: 0.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'suporteDeArmas', lote: 'oficina-lote1', estudio: 'suporteDeTenazes',
    palavras: ['tenaz', 'tenazes', 'ferreiro', 'forja'],
  },
  tabuasEncostadas: {
    rotulo: 'Tábuas encostadas', artigo: 'umas tábuas encostadas', tamanho: { largura: 2, altura: 0.4 }, redonda: false,
    arquivo: 'tabuasEncostadas.png', casasDaImagem: { largura: 2, altura: 0.4 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'troncos', lote: 'oficina-lote1', estudio: 'tabuasEncostadas',
    palavras: ['tábuas', 'ripas', 'madeira', 'carpinteiro'],
  },
  tornoDeVolante: {
    rotulo: 'Torno de pedal', artigo: 'um torno de pedal', tamanho: { largura: 2, altura: 0.8 }, redonda: false,
    arquivo: 'tornoDeVolante.png', casasDaImagem: { largura: 2, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'rocaDeFiar', lote: 'oficina-lote1', estudio: 'tornoDeVolante',
    palavras: ['torno', 'tornear', 'pedal', 'volante', 'carpinteiro'],
  },
  cavaleteDeRasparCouro: {
    rotulo: 'Cavalete de raspar couro', artigo: 'um cavalete de raspar couro', tamanho: { largura: 2, altura: 0.7 }, redonda: false,
    arquivo: 'cavaleteDeRasparCouro.png', casasDaImagem: { largura: 2, altura: 0.7 }, encosta: null, onde: 'chao',
    grupo: 'fazenda', epoca: 'medieval', glifo: 'mesaDeCorte', lote: 'oficina-lote2', estudio: 'cavaleteDeRasparCouro',
    palavras: ['couro', 'curtume', 'pele', 'raspar'],
  },
  eixoDeTransmissao: {
    rotulo: 'Eixo de transmissão', artigo: 'um eixo de transmissão', tamanho: { largura: 4, altura: 0.3 }, redonda: false,
    arquivo: 'eixoDeTransmissao.png', casasDaImagem: { largura: 4, altura: 0.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'engrenagem', lote: 'oficina-lote2', estudio: 'eixoDeTransmissao',
    palavras: ['eixo', 'polia', 'correia', 'transmissão'],
  },
  estanteDePneus: {
    rotulo: 'Estante de pneus', artigo: 'uma estante de pneus', tamanho: { largura: 2, altura: 0.6 }, redonda: false,
    arquivo: 'estanteDePneus.png', casasDaImagem: { largura: 2, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'prateleiraDeCanos', lote: 'oficina-lote2', estudio: 'estanteDePneus',
    palavras: ['pneu', 'pneus', 'borracharia', 'estante'],
  },
  fornalhaDeAlquimista: {
    rotulo: 'Fornalha de alquimista', artigo: 'uma fornalha de alquimista', tamanho: { largura: 1.5, altura: 1 }, redonda: false,
    arquivo: 'fornalhaDeAlquimista.png', casasDaImagem: { largura: 1.5, altura: 1 }, encosta: 'norte', onde: 'parede',
    grupo: 'magiaEAlquimia', epoca: 'medieval', glifo: 'fornalha', lote: 'oficina-lote2', estudio: 'fornalhaDeAlquimista',
    palavras: ['alquimia', 'alambique', 'retorta', 'fornalha', 'destilar'],
  },
  fornoDeOleiro: {
    rotulo: 'Forno de oleiro', artigo: 'um forno de oleiro', tamanho: { largura: 1, altura: 2 }, redonda: false,
    arquivo: 'fornoDeOleiro.png', casasDaImagem: { largura: 1, altura: 2 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'fornoDePao', lote: 'oficina-lote2', estudio: 'fornoDeOleiro',
    palavras: ['forno', 'oleiro', 'cerâmica', 'olaria'],
  },
  guinchoDeMotor: {
    rotulo: 'Guincho de motor', artigo: 'um guincho de motor', tamanho: { largura: 2, altura: 1 }, redonda: false,
    arquivo: 'guinchoDeMotor.png', casasDaImagem: { largura: 2, altura: 1 }, encosta: null, onde: 'chao',
    grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'guinchoDeCorrente', lote: 'oficina-lote2', estudio: 'guinchoDeMotor',
    palavras: ['guincho', 'girafa', 'motor', 'mecânico'],
  },
  pilhaDePneus: {
    rotulo: 'Pilha de pneus', artigo: 'uma pilha de pneus', tamanho: { largura: 1, altura: 1 }, redonda: true,
    arquivo: 'pilhaDePneus.png', casasDaImagem: { largura: 1, altura: 1 }, encosta: null, onde: 'chao',
    grupo: 'fabricaEUsina', epoca: 'moderno', glifo: 'rodaDeCarroca', lote: 'oficina-lote2', estudio: 'pilhaDePneus',
    palavras: ['pneu', 'pneus', 'borracharia'],
  },
  rodaDeOleiro: {
    rotulo: 'Roda de oleiro', artigo: 'uma roda de oleiro', tamanho: { largura: 1, altura: 1 }, redonda: false,
    arquivo: 'rodaDeOleiro.png', casasDaImagem: { largura: 1, altura: 1 }, encosta: 'norte', onde: 'parede',
    grupo: 'oficina', epoca: 'ambas', glifo: 'rocaDeFiar', lote: 'oficina-lote2', estudio: 'rodaDeOleiro',
    palavras: ['roda de oleiro', 'oleiro', 'cerâmica', 'barro', 'olaria'],
  },
  suporteDeBarrasDoTeto: {
    rotulo: 'Suporte de barras do teto', artigo: 'um suporte de barras do teto', tamanho: { largura: 2, altura: 0.5 }, redonda: false,
    arquivo: 'suporteDeBarrasDoTeto.png', casasDaImagem: { largura: 2, altura: 0.5 }, encosta: null, onde: 'chao',
    grupo: 'oficina', epoca: 'ambas', glifo: 'prateleiraDeCanos', lote: 'oficina-lote2', estudio: 'suporteDeBarrasDoTeto',
    palavras: ['barras', 'ferro', 'teto', 'pendurado', 'vergalhão'],
  },
  tearGrande: {
    rotulo: 'Tear grande', artigo: 'um tear grande', tamanho: { largura: 3, altura: 3 }, redonda: false,
    arquivo: 'tearGrande.png', casasDaImagem: { largura: 3, altura: 3 }, encosta: 'norte', onde: 'parede',
    grupo: 'fazenda', epoca: 'medieval', glifo: 'tearDePedal', lote: 'oficina-lote2', estudio: 'tearGrande',
    palavras: ['tear', 'tecelão', 'pano', 'tecido', 'urdidura'],
  },
}

/** Um valor por móvel da oficina, com a chave exata de cada um (sem cast). */
export function porMovelDaOficina<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDaOficina, T>> {
  const m = MOVEIS_DA_OFICINA
  return {
    bancaDeCarpinteiro: valor(m.bancaDeCarpinteiro),
    bancaDeCarpinteiroB: valor(m.bancaDeCarpinteiroB),
    carrinhoDeFerramentas: valor(m.carrinhoDeFerramentas),
    escaninhoDeBarras: valor(m.escaninhoDeBarras),
    furadeiraDeColuna: valor(m.furadeiraDeColuna),
    morsaDePoste: valor(m.morsaDePoste),
    painelDeCarpinteiro: valor(m.painelDeCarpinteiro),
    painelDeFerreiro: valor(m.painelDeFerreiro),
    suporteDeTenazes: valor(m.suporteDeTenazes),
    tabuasEncostadas: valor(m.tabuasEncostadas),
    tornoDeVolante: valor(m.tornoDeVolante),
    cavaleteDeRasparCouro: valor(m.cavaleteDeRasparCouro),
    eixoDeTransmissao: valor(m.eixoDeTransmissao),
    estanteDePneus: valor(m.estanteDePneus),
    fornalhaDeAlquimista: valor(m.fornalhaDeAlquimista),
    fornoDeOleiro: valor(m.fornoDeOleiro),
    guinchoDeMotor: valor(m.guinchoDeMotor),
    pilhaDePneus: valor(m.pilhaDePneus),
    rodaDeOleiro: valor(m.rodaDeOleiro),
    suporteDeBarrasDoTeto: valor(m.suporteDeBarrasDoTeto),
    tearGrande: valor(m.tearGrande),
  }
}
