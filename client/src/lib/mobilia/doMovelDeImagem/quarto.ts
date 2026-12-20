/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). Os móveis de imagem do quarto (o estúdio em `~/jogos/texturas-labirinto/exportado/quarto-lote1` e `-lote2`): a pegada, a imagem e o lado que encosta vêm do `.json` do estúdio; o nome, o grupo, a época, as palavras e o uso, da curadoria.
 */
import type { DadosDoMovelDeImagem } from './forma'
import type { IdDoQuarto } from './ids'

export const MOVEIS_DO_QUARTO: Readonly<Record<IdDoQuarto, DadosDoMovelDeImagem>> = {
  bercoDeBalanco: {
    rotulo: 'Berço de balanço', artigo: 'um berço de balanço', tamanho: { largura: 1, altura: 0.55 }, redonda: false,
    arquivo: 'bercoDeBalanco.png', casasDaImagem: { largura: 1, altura: 0.55 }, encosta: null, onde: 'chao',
    grupo: 'quarto', epoca: 'medieval', glifo: 'berco', lote: 'quarto-lote1', estudio: 'bercoDeBalanco',
    palavras: ['berço', 'bebê', 'balanço', 'capota'],
  },
  cabideDeParede: {
    rotulo: 'Cabide de parede', artigo: 'um cabide de parede', tamanho: { largura: 1.5, altura: 0.3 }, redonda: false,
    arquivo: 'cabideDeParede.png', casasDaImagem: { largura: 1.5, altura: 0.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'ambas', glifo: 'varalDeRoupa', lote: 'quarto-lote1', estudio: 'cabideDeParede',
    palavras: ['cabide', 'capa', 'chapéu', 'avental', 'roupa'],
  },
  camaArmario: {
    rotulo: 'Cama-armário', artigo: 'uma cama-armário', tamanho: { largura: 2, altura: 1.4 }, redonda: false,
    arquivo: 'camaArmario.png', casasDaImagem: { largura: 2, altura: 1.4 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'medieval', glifo: 'camaDeCasal', lote: 'quarto-lote1', estudio: 'camaArmario',
    palavras: ['cama', 'cama-armário', 'alcova', 'cortina', 'dormir'],
  },
  comoda: {
    rotulo: 'Cômoda', artigo: 'uma cômoda', tamanho: { largura: 1, altura: 0.5 }, redonda: false,
    arquivo: 'comoda.png', casasDaImagem: { largura: 1, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'ambas', glifo: 'guardaRoupa', lote: 'quarto-lote1', estudio: 'comoda',
    palavras: ['cômoda', 'gaveta', 'bacia', 'jarro'],
  },
  comodaComEspelho: {
    rotulo: 'Cômoda com espelho', artigo: 'uma cômoda com espelho', tamanho: { largura: 1, altura: 0.5 }, redonda: false,
    arquivo: 'comodaComEspelho.png', casasDaImagem: { largura: 1, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'moderno', glifo: 'guardaRoupa', lote: 'quarto-lote1', estudio: 'comodaComEspelho',
    palavras: ['cômoda', 'espelho', 'gaveta'],
  },
  esquentadorDeCama: {
    rotulo: 'Esquentador de cama', artigo: 'um esquentador de cama', tamanho: { largura: 0.3, altura: 0.8 }, redonda: false,
    arquivo: 'esquentadorDeCama.png', casasDaImagem: { largura: 0.3, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'medieval', glifo: 'caldeirao', lote: 'quarto-lote1', estudio: 'esquentadorDeCama',
    palavras: ['esquentador', 'aquecedor de cama', 'cobre', 'brasa'],
  },
  mala: {
    rotulo: 'Mala de couro', artigo: 'uma mala de couro', tamanho: { largura: 0.8, altura: 0.5 }, redonda: false,
    arquivo: 'mala.png', casasDaImagem: { largura: 0.8, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'ambas', glifo: 'bau', lote: 'quarto-lote1', estudio: 'mala',
    palavras: ['mala', 'bagagem', 'couro', 'viagem'],
  },
  penteadeiraComBanquinho: {
    rotulo: 'Penteadeira com banquinho', artigo: 'uma penteadeira com banquinho', tamanho: { largura: 1.25, altura: 0.85 }, redonda: false,
    arquivo: 'penteadeiraComBanquinho.png', casasDaImagem: { largura: 1.25, altura: 0.85 }, encosta: 'norte', onde: 'mesa',
    grupo: 'quarto', epoca: 'moderno', glifo: 'escrivaninha', lote: 'quarto-lote1', estudio: 'penteadeiraComBanquinho',
    palavras: ['penteadeira', 'espelho', 'banquinho', 'maquiagem'],
    uso: { papel: 'mesa', frente: ['sul'], lugares: 1 },
  },
  bercoDeVime: {
    rotulo: 'Berço de vime', artigo: 'um berço de vime', tamanho: { largura: 1, altura: 0.55 }, redonda: false,
    arquivo: 'bercoDeVime.png', casasDaImagem: { largura: 1, altura: 0.55 }, encosta: null, onde: 'chao',
    grupo: 'quarto', epoca: 'medieval', glifo: 'berco', lote: 'quarto-lote2', estudio: 'bercoDeVime',
    palavras: ['berço', 'vime', 'bebê', 'capota'],
  },
  closetEmbutido: {
    rotulo: 'Closet embutido', artigo: 'um closet embutido', tamanho: { largura: 2, altura: 0.6 }, redonda: false,
    arquivo: 'closetEmbutido.png', casasDaImagem: { largura: 2, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'moderno', glifo: 'guardaRoupa', lote: 'quarto-lote2', estudio: 'closetEmbutido',
    palavras: ['closet', 'armário', 'guarda-roupa', 'roupas'],
  },
  criadoMudoModerno: {
    rotulo: 'Criado-mudo moderno', artigo: 'um criado-mudo moderno', tamanho: { largura: 0.6, altura: 0.5 }, redonda: false,
    arquivo: 'criadoMudoModerno.png', casasDaImagem: { largura: 0.6, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'moderno', glifo: 'criadoMudo', lote: 'quarto-lote2', estudio: 'criadoMudoModerno',
    palavras: ['criado-mudo', 'mesa de cabeceira', 'abajur', 'despertador'],
  },
  criadoMudoModernoEspelhado: {
    rotulo: 'Criado-mudo moderno (espelhado)', artigo: 'um criado-mudo moderno (espelhado)', tamanho: { largura: 0.6, altura: 0.5 }, redonda: false,
    arquivo: 'criadoMudoModernoEspelhado.png', casasDaImagem: { largura: 0.6, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'moderno', glifo: 'criadoMudo', lote: 'quarto-lote2', estudio: 'criadoMudoModernoEspelhado',
    palavras: ['criado-mudo', 'mesa de cabeceira', 'abajur', 'despertador'],
  },
  estradoDeDossel: {
    rotulo: 'Estrado de cama', artigo: 'um estrado de cama', tamanho: { largura: 2.6, altura: 2.3 }, redonda: false,
    arquivo: 'estradoDeDossel.png', casasDaImagem: { largura: 2.6, altura: 2.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'ambas', glifo: 'deckDeMadeira', lote: 'quarto-lote2', estudio: 'estradoDeDossel',
    palavras: ['estrado', 'degrau', 'tablado', 'cama'],
  },
  estradoDeDosselGrande: {
    rotulo: 'Estrado de cama grande', artigo: 'um estrado de cama grande', tamanho: { largura: 2.8, altura: 2.9 }, redonda: false,
    arquivo: 'estradoDeDosselGrande.png', casasDaImagem: { largura: 2.8, altura: 2.9 }, encosta: 'norte', onde: 'parede',
    grupo: 'quarto', epoca: 'ambas', glifo: 'deckDeMadeira', lote: 'quarto-lote2', estudio: 'estradoDeDosselGrande',
    palavras: ['estrado', 'degrau', 'tablado', 'cama', 'dossel'],
  },
  penico: {
    rotulo: 'Penico de louça', artigo: 'um penico de louça', tamanho: { largura: 0.3, altura: 0.3 }, redonda: true,
    arquivo: 'penico.png', casasDaImagem: { largura: 0.3, altura: 0.3 }, encosta: null, onde: 'chao',
    grupo: 'quarto', epoca: 'ambas', glifo: 'baldeDeDejetos', lote: 'quarto-lote2', estudio: 'penico',
    palavras: ['penico', 'urinol', 'louça'],
  },
  penicoDeFerro: {
    rotulo: 'Penico de ferro', artigo: 'um penico de ferro', tamanho: { largura: 0.3, altura: 0.3 }, redonda: true,
    arquivo: 'penicoDeFerro.png', casasDaImagem: { largura: 0.3, altura: 0.3 }, encosta: null, onde: 'chao',
    grupo: 'quarto', epoca: 'ambas', glifo: 'baldeDeDejetos', lote: 'quarto-lote2', estudio: 'penicoDeFerro',
    palavras: ['penico', 'urinol', 'ferro esmaltado'],
  },
}

/** Um valor por móvel do quarto, com a chave exata de cada um (sem cast). */
export function porMovelDoQuarto<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDoQuarto, T>> {
  const m = MOVEIS_DO_QUARTO
  return {
    bercoDeBalanco: valor(m.bercoDeBalanco),
    cabideDeParede: valor(m.cabideDeParede),
    camaArmario: valor(m.camaArmario),
    comoda: valor(m.comoda),
    comodaComEspelho: valor(m.comodaComEspelho),
    esquentadorDeCama: valor(m.esquentadorDeCama),
    mala: valor(m.mala),
    penteadeiraComBanquinho: valor(m.penteadeiraComBanquinho),
    bercoDeVime: valor(m.bercoDeVime),
    closetEmbutido: valor(m.closetEmbutido),
    criadoMudoModerno: valor(m.criadoMudoModerno),
    criadoMudoModernoEspelhado: valor(m.criadoMudoModernoEspelhado),
    estradoDeDossel: valor(m.estradoDeDossel),
    estradoDeDosselGrande: valor(m.estradoDeDosselGrande),
    penico: valor(m.penico),
    penicoDeFerro: valor(m.penicoDeFerro),
  }
}
