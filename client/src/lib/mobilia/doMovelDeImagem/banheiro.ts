/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). Os móveis de imagem do banheiro (o estúdio em `~/jogos/texturas-labirinto/exportado/banheiro-lote1` e `-lote2`): a pegada, a imagem e o lado que encosta vêm do `.json` do estúdio; o nome, o grupo, a época, as palavras e o uso, da curadoria.
 */
import type { DadosDoMovelDeImagem } from './forma'
import type { IdDoBanheiro } from './ids'

export const MOVEIS_DO_BANHEIRO: Readonly<Record<IdDoBanheiro, DadosDoMovelDeImagem>> = {
  aquecedorDeBanho: {
    rotulo: 'Aquecedor de banho', artigo: 'um aquecedor de banho', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false,
    arquivo: 'aquecedorDeBanho.png', casasDaImagem: { largura: 0.5, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'moderno', glifo: 'tamborQuimico', lote: 'banheiro-lote1', estudio: 'aquecedorDeBanho',
    palavras: ['aquecedor', 'água quente', 'cobre', 'boiler'],
  },
  baciaDePes: {
    rotulo: 'Bacia de louça', artigo: 'uma bacia de louça', tamanho: { largura: 0.6, altura: 0.45 }, redonda: true,
    arquivo: 'baciaDePes.png', casasDaImagem: { largura: 0.6, altura: 0.45 }, encosta: null, onde: 'chao',
    grupo: 'banheiro', epoca: 'ambas', glifo: 'tinaDeMadeira', lote: 'banheiro-lote1', estudio: 'baciaDePes',
    palavras: ['bacia', 'bacia de pés', 'louça'],
  },
  baciaDePesDeZinco: {
    rotulo: 'Bacia de zinco', artigo: 'uma bacia de zinco', tamanho: { largura: 0.6, altura: 0.45 }, redonda: true,
    arquivo: 'baciaDePesDeZinco.png', casasDaImagem: { largura: 0.6, altura: 0.45 }, encosta: null, onde: 'chao',
    grupo: 'banheiro', epoca: 'ambas', glifo: 'tinaDeMadeira', lote: 'banheiro-lote1', estudio: 'baciaDePesDeZinco',
    palavras: ['bacia', 'bacia de pés', 'zinco'],
  },
  banheiraDePes: {
    rotulo: 'Banheira de pés de garra', artigo: 'uma banheira de pés de garra', tamanho: { largura: 1.7, altura: 0.8 }, redonda: false,
    arquivo: 'banheiraDePes.png', casasDaImagem: { largura: 1.7, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'moderno', glifo: 'banheira', lote: 'banheiro-lote1', estudio: 'banheiraDePes',
    palavras: ['banheira', 'pés de garra', 'banho'],
  },
  caixaSanitaria: {
    rotulo: 'Caixa-sanitária', artigo: 'uma caixa-sanitária', tamanho: { largura: 0.6, altura: 0.5 }, redonda: false,
    arquivo: 'caixaSanitaria.png', casasDaImagem: { largura: 0.6, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'medieval', glifo: 'privada', lote: 'banheiro-lote1', estudio: 'caixaSanitaria',
    palavras: ['caixa-sanitária', 'privada', 'cadeira furada', 'penico'],
  },
  caixaSanitariaAberta: {
    rotulo: 'Caixa-sanitária aberta', artigo: 'uma caixa-sanitária aberta', tamanho: { largura: 0.6, altura: 0.5 }, redonda: false,
    arquivo: 'caixaSanitariaAberta.png', casasDaImagem: { largura: 0.6, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'medieval', glifo: 'privada', lote: 'banheiro-lote1', estudio: 'caixaSanitariaAberta',
    palavras: ['caixa-sanitária', 'privada', 'cadeira furada', 'penico'],
  },
  latrinaDeBanco: {
    rotulo: 'Latrina coletiva', artigo: 'uma latrina coletiva', tamanho: { largura: 3, altura: 0.6 }, redonda: false,
    arquivo: 'latrinaDeBanco.png', casasDaImagem: { largura: 3, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'medieval', glifo: 'latrinaDeCela', lote: 'banheiro-lote1', estudio: 'latrinaDeBanco',
    palavras: ['latrina', 'privada', 'coletiva', 'furo'],
  },
  piaDeColuna: {
    rotulo: 'Pia de coluna', artigo: 'uma pia de coluna', tamanho: { largura: 0.6, altura: 0.5 }, redonda: false,
    arquivo: 'piaDeColuna.png', casasDaImagem: { largura: 0.6, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'moderno', glifo: 'pia', lote: 'banheiro-lote1', estudio: 'piaDeColuna',
    palavras: ['pia', 'lavatório', 'torneira', 'louça'],
  },
  piaDupla: {
    rotulo: 'Bancada de duas cubas', artigo: 'uma bancada de duas cubas', tamanho: { largura: 1.7, altura: 0.6 }, redonda: false,
    arquivo: 'piaDupla.png', casasDaImagem: { largura: 1.7, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'moderno', glifo: 'gabineteDeBanheiro', lote: 'banheiro-lote1', estudio: 'piaDupla',
    palavras: ['pia', 'cuba', 'bancada', 'mármore', 'gabinete'],
  },
  baiaDePrivada: {
    rotulo: 'Baia de privada', artigo: 'uma baia de privada', tamanho: { largura: 1, altura: 1.3 }, redonda: false,
    arquivo: 'baiaDePrivada.png', casasDaImagem: { largura: 1, altura: 1.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'moderno', glifo: 'vasoSanitarioModerno', lote: 'banheiro-lote2', estudio: 'baiaDePrivada',
    palavras: ['privada', 'vaso', 'cabine', 'sanitário', 'banheiro público'],
  },
  bancoDeSauna: {
    rotulo: 'Banco de sauna', artigo: 'um banco de sauna', tamanho: { largura: 2, altura: 1 }, redonda: false,
    arquivo: 'bancoDeSauna.png', casasDaImagem: { largura: 2, altura: 1 }, encosta: 'norte', onde: 'parede',
    grupo: 'esporteELazer', epoca: 'ambas', glifo: 'bancoCorrido', lote: 'banheiro-lote2', estudio: 'bancoDeSauna',
    palavras: ['sauna', 'banco', 'degrau', 'vapor'],
    uso: { papel: 'assento', frente: ['sul'], lugares: 2 },
  },
  bancoDeSaunaComBetula: {
    rotulo: 'Banco de sauna com bétula', artigo: 'um banco de sauna com bétula', tamanho: { largura: 2, altura: 1 }, redonda: false,
    arquivo: 'bancoDeSaunaComBetula.png', casasDaImagem: { largura: 2, altura: 1 }, encosta: 'norte', onde: 'parede',
    grupo: 'esporteELazer', epoca: 'ambas', glifo: 'bancoCorrido', lote: 'banheiro-lote2', estudio: 'bancoDeSaunaComBetula',
    palavras: ['sauna', 'banco', 'bétula', 'vapor'],
    uso: { papel: 'assento', frente: ['sul'], lugares: 2 },
  },
  banheiraEmbutida: {
    rotulo: 'Banheira embutida', artigo: 'uma banheira embutida', tamanho: { largura: 2, altura: 0.8 }, redonda: false,
    arquivo: 'banheiraEmbutida.png', casasDaImagem: { largura: 2, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'moderno', glifo: 'banheiraModerna', lote: 'banheiro-lote2', estudio: 'banheiraEmbutida',
    palavras: ['banheira', 'azulejo', 'ducha', 'banho'],
  },
  espelhoRedondo: {
    rotulo: 'Espelho redondo', artigo: 'um espelho redondo', tamanho: { largura: 0.6, altura: 0.15 }, redonda: false,
    arquivo: 'espelhoRedondo.png', casasDaImagem: { largura: 0.6, altura: 0.15 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'ambas', glifo: 'pintura', lote: 'banheiro-lote2', estudio: 'espelhoRedondo',
    palavras: ['espelho', 'moldura', 'parede'],
  },
  espelhoRetangular: {
    rotulo: 'Espelho de moldura entalhada', artigo: 'um espelho de moldura entalhada', tamanho: { largura: 0.8, altura: 0.15 }, redonda: false,
    arquivo: 'espelhoRetangular.png', casasDaImagem: { largura: 0.8, altura: 0.15 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'ambas', glifo: 'pintura', lote: 'banheiro-lote2', estudio: 'espelhoRetangular',
    palavras: ['espelho', 'moldura', 'parede'],
  },
  fogaoDePedras: {
    rotulo: 'Fogão de sauna', artigo: 'um fogão de sauna', tamanho: { largura: 0.7, altura: 0.7 }, redonda: false,
    arquivo: 'fogaoDePedras.png', casasDaImagem: { largura: 0.7, altura: 0.7 }, encosta: 'norte', onde: 'parede',
    grupo: 'esporteELazer', epoca: 'ambas', glifo: 'braseiro', lote: 'banheiro-lote2', estudio: 'fogaoDePedras',
    palavras: ['sauna', 'pedras', 'fogão', 'vapor'],
  },
  latrinaDeParede: {
    rotulo: 'Latrina de castelo', artigo: 'uma latrina de castelo', tamanho: { largura: 1, altura: 1.5 }, redonda: false,
    arquivo: 'latrinaDeParede.png', casasDaImagem: { largura: 1, altura: 1.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'castelo', epoca: 'medieval', glifo: 'latrinaDeCela', lote: 'banheiro-lote2', estudio: 'latrinaDeParede',
    palavras: ['latrina', 'garderobe', 'privada', 'muralha'],
  },
  mesaDeBanhoDoBebe: {
    rotulo: 'Mesa de banho do bebê', artigo: 'uma mesa de banho do bebê', tamanho: { largura: 1, altura: 0.6 }, redonda: false,
    arquivo: 'mesaDeBanhoDoBebe.png', casasDaImagem: { largura: 1, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'moderno', glifo: 'gabineteDeBanheiro', lote: 'banheiro-lote2', estudio: 'mesaDeBanhoDoBebe',
    palavras: ['bebê', 'banho', 'trocador', 'bacia'],
  },
  mictorioDeCalha: {
    rotulo: 'Mictório de calha', artigo: 'um mictório de calha', tamanho: { largura: 2.5, altura: 0.4 }, redonda: false,
    arquivo: 'mictorioDeCalha.png', casasDaImagem: { largura: 2.5, altura: 0.4 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'moderno', glifo: 'vasoSanitarioModerno', lote: 'banheiro-lote2', estudio: 'mictorioDeCalha',
    palavras: ['mictório', 'urinol', 'banheiro público', 'calha'],
  },
  tinaComDossel: {
    rotulo: 'Tina com dossel', artigo: 'uma tina com dossel', tamanho: { largura: 2, altura: 1.5 }, redonda: false,
    arquivo: 'tinaComDossel.png', casasDaImagem: { largura: 2, altura: 1.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'banheiro', epoca: 'medieval', glifo: 'tinaDeMadeira', lote: 'banheiro-lote2', estudio: 'tinaComDossel',
    palavras: ['tina', 'banho', 'dossel', 'cortina', 'banheira'],
  },
}

/** Um valor por móvel do banheiro, com a chave exata de cada um (sem cast). */
export function porMovelDoBanheiro<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDoBanheiro, T>> {
  const m = MOVEIS_DO_BANHEIRO
  return {
    aquecedorDeBanho: valor(m.aquecedorDeBanho),
    baciaDePes: valor(m.baciaDePes),
    baciaDePesDeZinco: valor(m.baciaDePesDeZinco),
    banheiraDePes: valor(m.banheiraDePes),
    caixaSanitaria: valor(m.caixaSanitaria),
    caixaSanitariaAberta: valor(m.caixaSanitariaAberta),
    latrinaDeBanco: valor(m.latrinaDeBanco),
    piaDeColuna: valor(m.piaDeColuna),
    piaDupla: valor(m.piaDupla),
    baiaDePrivada: valor(m.baiaDePrivada),
    bancoDeSauna: valor(m.bancoDeSauna),
    bancoDeSaunaComBetula: valor(m.bancoDeSaunaComBetula),
    banheiraEmbutida: valor(m.banheiraEmbutida),
    espelhoRedondo: valor(m.espelhoRedondo),
    espelhoRetangular: valor(m.espelhoRetangular),
    fogaoDePedras: valor(m.fogaoDePedras),
    latrinaDeParede: valor(m.latrinaDeParede),
    mesaDeBanhoDoBebe: valor(m.mesaDeBanhoDoBebe),
    mictorioDeCalha: valor(m.mictorioDeCalha),
    tinaComDossel: valor(m.tinaComDossel),
  }
}
