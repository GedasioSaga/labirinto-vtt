/**
 * OS APARELHOS DE TRANSMISSÃO (29/12/2026, pedido do dono): as fichas dos doze que falam, escutam e vigiam, no molde das de
 * `laboratorio.ts`. A lista, com as medidas e as fontes, está em `docs/planos/transmissao/LISTA.md`; o resto da sala, em `salaDeRadio.ts`.
 *
 * DECISÕES DO CLAUDE (29/12/2026): todas são das duas épocas (o telégrafo e a corneta convivem com o radar); o que é de mão mora em cima
 * da mesa; só as duas antenas barram a passagem; aceso e apagado é o interruptor da luz do objeto (`../luzesDosModernos.ts`), e as
 * versões mudam o material, o tamanho e o estrago. A versão com `semLuz` não clareia o mapa.
 */
import type { IdDaTransmissao } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DA_TRANSMISSAO = { redonda: false, epoca: 'ambas', grupo: 'radioETransmissao' } as const

export const FICHAS_DA_TRANSMISSAO: Readonly<Record<IdDaTransmissao, MovelDaArteNova>> = {
  bancadaDeRadio: {
    ...DA_TRANSMISSAO,
    rotulo: 'Bancada de rádio',
    artigo: 'uma bancada de rádio',
    tamanho: { largura: 3, altura: 1 },
    alturaDaSombra: 1.1,
    palavras: ['bancada', 'rádio', 'bancada de rádio', 'transmissão', 'transmissor', 'comunicação', 'painel', 'botões', 'mostradores', 'visor', 'mesa', 'escritório', 'quartel', 'operador', 'máquina'],
    versoes: [{ id: 'ligada', nome: 'Ligada' }, { id: 'desligada', nome: 'Desligada', semLuz: true }, { id: 'deMetal', nome: 'De metal' }],
    riscos: [linha(-0.98, -0.94, 0.98, -0.94, 0.98, 0.94, -0.98, 0.94, -0.98, -0.94), linha(-0.98, -0.1, 0.98, -0.1), linha(-0.24, -0.76, 0.24, -0.76, 0.24, -0.28, -0.24, -0.28, -0.24, -0.76), anel(-0.72, -0.52, 0.1, 0.28), anel(-0.44, -0.52, 0.1, 0.28), anel(0.44, -0.52, 0.1, 0.28), anel(0.72, -0.52, 0.1, 0.28), linha(-0.6, 0.4, 0.6, 0.4)],
  },
  radioDeMesa: {
    ...DA_TRANSMISSAO,
    rotulo: 'Rádio de mesa',
    artigo: 'um rádio de mesa',
    tamanho: { largura: 0.8, altura: 0.55 },
    alturaDaSombra: 0.35,
    mora: 'cima',
    palavras: ['rádio', 'rádio de mesa', 'aparelho', 'transmissão', 'comunicação', 'estação', 'música', 'notícia', 'mostrador', 'escritório'],
    versoes: [{ id: 'ligado', nome: 'Ligado' }, { id: 'desligado', nome: 'Desligado', semLuz: true }, { id: 'deMadeira', nome: 'De madeira' }],
    riscos: [linha(-0.94, -0.86, 0.94, -0.86, 0.94, 0.86, -0.94, 0.86, -0.94, -0.86), anel(0.42, 0, 0.34, 0.5), linha(-0.76, -0.4, -0.1, -0.4), linha(-0.76, 0, -0.1, 0), linha(-0.76, 0.4, -0.1, 0.4)],
  },
  gravadorDeRolo: {
    ...DA_TRANSMISSAO,
    rotulo: 'Gravador de rolo',
    artigo: 'um gravador de rolo',
    tamanho: { largura: 0.8, altura: 0.7 },
    alturaDaSombra: 0.25,
    mora: 'cima',
    palavras: ['gravador', 'gravador de rolo', 'fita', 'rolo', 'gravação', 'escuta', 'espionagem', 'interrogatório', 'som', 'voz', 'transmissão', 'escritório'],
    versoes: [{ id: 'gravando', nome: 'Gravando' }, { id: 'parado', nome: 'Parado' }, { id: 'deMadeira', nome: 'De madeira' }],
    riscos: [linha(-0.94, -0.92, 0.94, -0.92, 0.94, 0.92, -0.94, 0.92, -0.94, -0.92), anel(-0.48, -0.32, 0.4, 0.46), anel(0.48, -0.32, 0.4, 0.46), anel(-0.48, -0.32, 0.1, 0.12), anel(0.48, -0.32, 0.1, 0.12), linha(-0.6, 0.66, 0.6, 0.66)],
  },
  telegrafo: {
    ...DA_TRANSMISSAO,
    rotulo: 'Telégrafo',
    artigo: 'um telégrafo',
    tamanho: { largura: 0.6, altura: 0.5 },
    alturaDaSombra: 0.15,
    mora: 'cima',
    palavras: ['telégrafo', 'código', 'pontos e traços', 'mensagem', 'telegrama', 'sinal', 'transmissão', 'latão', 'fita de papel', 'escritório', 'antigo'],
    versoes: [{ id: 'deLatao', nome: 'De latão' }, { id: 'comFita', nome: 'Com fita de papel' }, { id: 'gasto', nome: 'Gasto' }],
    riscos: [linha(-0.9, -0.8, 0.9, -0.8, 0.9, 0.8, -0.9, 0.8, -0.9, -0.8), linha(-0.6, 0, 0.5, 0), anel(0.56, 0, 0.2, 0.26), anel(-0.4, -0.4, 0.2, 0.24), anel(-0.4, 0.4, 0.2, 0.24)],
  },
  microfoneDeMesa: {
    ...DA_TRANSMISSAO,
    rotulo: 'Microfone de mesa',
    artigo: 'um microfone de mesa',
    tamanho: { largura: 0.5, altura: 0.5 },
    alturaDaSombra: 0.35,
    mora: 'cima',
    palavras: ['microfone', 'microfone de mesa', 'voz', 'anúncio', 'aviso', 'locutor', 'discurso', 'transmissão', 'rádio', 'palco'],
    versoes: [{ id: 'deLatao', nome: 'De latão' }, { id: 'deHaste', nome: 'De haste' }],
    riscos: [anel(0, 0.4, 0.5, 0.5), linha(0, 0.3, 0, -0.1), anel(0, -0.4, 0.36, 0.44), linha(-0.3, -0.5, 0.3, -0.5), linha(-0.3, -0.3, 0.3, -0.3)],
  },
  foneDeOuvido: {
    ...DA_TRANSMISSAO,
    rotulo: 'Fone de ouvido',
    artigo: 'um fone de ouvido',
    tamanho: { largura: 0.5, altura: 0.5 },
    alturaDaSombra: 0.3,
    mora: 'cima',
    palavras: ['fone', 'fone de ouvido', 'escuta', 'ouvir', 'operador', 'espionagem', 'rádio', 'transmissão', 'música'],
    versoes: [{ id: 'noGancho', nome: 'No gancho' }, { id: 'naMesa', nome: 'Na mesa' }],
    riscos: [linha(-0.66, 0.2, -0.56, -0.4, -0.2, -0.74, 0.2, -0.74, 0.56, -0.4, 0.66, 0.2), anel(-0.66, 0.4, 0.2, 0.34), anel(0.66, 0.4, 0.2, 0.34), linha(-0.6, 0.76, -0.2, 0.92, 0.3, 0.84)],
  },
  telefoneConcha: {
    ...DA_TRANSMISSAO,
    rotulo: 'Telefone-concha',
    artigo: 'um telefone-concha',
    tamanho: { largura: 0.7, altura: 0.6 },
    alturaDaSombra: 0.3,
    mora: 'cima',
    palavras: ['telefone', 'telefone-concha', 'concha', 'caracol', 'búzio', 'náutilo', 'bicho', 'ligação', 'chamada', 'comunicação', 'mar', 'marinheiro', 'transmissão'],
    versoes: [{ id: 'caracol', nome: 'Caracol' }, { id: 'caracolDormindo', nome: 'Caracol dormindo' }, { id: 'buzio', nome: 'Búzio' }, { id: 'buzioDormindo', nome: 'Búzio dormindo' }, { id: 'nautilo', nome: 'Náutilo' }, { id: 'nautiloDormindo', nome: 'Náutilo dormindo' }],
    riscos: [anel(0.16, -0.1, 0.62, 0.72), anel(0.2, -0.06, 0.38, 0.44), anel(0.24, -0.02, 0.14, 0.18), linha(-0.4, 0.4, -0.9, 0.6, -0.9, 0.2, -0.44, 0), linha(-0.8, 0.2, -0.94, -0.3), linha(-0.62, 0.14, -0.66, -0.4)],
  },
  cornetaDeSom: {
    ...DA_TRANSMISSAO,
    rotulo: 'Corneta de som',
    artigo: 'uma corneta de som',
    tamanho: { largura: 0.8, altura: 1 },
    alturaDaSombra: 1.4,
    palavras: ['corneta', 'corneta de som', 'alto-falante', 'megafone', 'aviso', 'sirene', 'alarme', 'anúncio', 'som', 'transmissão', 'rádio', 'quartel'],
    versoes: [{ id: 'dePe', nome: 'De pé' }, { id: 'naParede', nome: 'Na parede' }, { id: 'gasta', nome: 'Gasta' }],
    riscos: [linha(-0.2, -0.8, 0.2, -0.8, 0.9, 0.5, -0.9, 0.5, -0.2, -0.8), anel(0, 0.5, 0.9, 0.36), anel(0, 0.5, 0.3, 0.12)],
  },
  radarDeParede: {
    ...DA_TRANSMISSAO,
    rotulo: 'Radar de parede',
    artigo: 'um radar de parede',
    tamanho: { largura: 2, altura: 1.6 },
    alturaDaSombra: 1.5,
    palavras: ['radar', 'radar de parede', 'tela', 'sonar', 'ponteiro', 'vigia', 'vigilância', 'alvo', 'navio', 'torre de controle', 'transmissão', 'quartel', 'marinha', 'máquina'],
    versoes: [{ id: 'medio', nome: 'Médio' }, { id: 'grande', nome: 'Grande', tamanho: { largura: 3, altura: 2.4 } }, { id: 'quebrado', nome: 'Quebrado', semLuz: true }],
    riscos: [linha(-0.94, -0.94, 0.94, -0.94, 0.94, 0.94, -0.94, 0.94, -0.94, -0.94), anel(0, -0.15, 0.54, 0.67), anel(0, -0.15, 0.34, 0.42), anel(0, -0.15, 0.14, 0.18), linha(0, -0.15, 0.4, -0.6), linha(-0.44, 0.76, 0.44, 0.76)],
  },
  consoleDeControle: {
    ...DA_TRANSMISSAO,
    rotulo: 'Console de controle',
    artigo: 'um console de controle',
    tamanho: { largura: 2, altura: 0.9 },
    alturaDaSombra: 0.95,
    palavras: ['console', 'console de controle', 'painel de controle', 'comando', 'botões', 'chaves', 'alavanca', 'sala de controle', 'máquina', 'transmissão', 'quartel', 'mesa'],
    versoes: [{ id: 'ligado', nome: 'Ligado' }, { id: 'desligado', nome: 'Desligado', semLuz: true }, { id: 'deMetal', nome: 'De metal' }],
    riscos: [linha(-0.96, -0.9, 0.96, -0.9, 0.96, 0.9, -0.96, 0.9, -0.96, -0.9), linha(-0.24, -0.6, 0.24, -0.6, 0.24, 0.1, -0.24, 0.1, -0.24, -0.6), anel(-0.6, -0.3, 0.16, 0.3), anel(0.6, -0.3, 0.16, 0.3), linha(-0.8, 0.5, 0.8, 0.5)],
  },
  antenaGiratoria: {
    ...DA_TRANSMISSAO,
    rotulo: 'Antena giratória',
    artigo: 'uma antena giratória',
    tamanho: { largura: 3, altura: 3 },
    alturaDaSombra: 1.6,
    barra: true,
    palavras: ['antena', 'antena giratória', 'prato', 'parabólica', 'antena parabólica grande', 'base de máquina', 'radar', 'satélite', 'sinal', 'transmissão', 'telhado', 'quartel', 'base', 'máquina'],
    versoes: [{ id: 'grande', nome: 'Grande' }, { id: 'pequena', nome: 'Pequena', tamanho: { largura: 1.6, altura: 1.6 } }, { id: 'enferrujada', nome: 'Enferrujada' }, { id: 'colossal', nome: 'Colossal', tamanho: { largura: 6, altura: 6 } }],
    riscos: [linha(-0.96, -0.96, 0.96, -0.96, 0.96, 0.96, -0.96, 0.96, -0.96, -0.96), anel(0.06, 0, 0.7, 0.88), anel(0.06, 0, 0.36, 0.44), anel(0.32, 0, 0.1, 0.1), linha(0.32, 0, -0.4, 0.5), linha(0.32, 0, -0.4, -0.5)],
  },
  torreDeHastes: {
    ...DA_TRANSMISSAO,
    rotulo: 'Torre de hastes',
    artigo: 'uma torre de hastes',
    tamanho: { largura: 4, altura: 4 },
    alturaDaSombra: 3,
    barra: true,
    palavras: ['torre', 'torre de hastes', 'torre de treliça', 'roda de hastes', 'antena', 'torre de rádio', 'torre de transmissão', 'treliça', 'mastro', 'farol', 'sinal', 'transmissão', 'telhado', 'quartel', 'base'],
    versoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'enferrujada', nome: 'Enferrujada', semLuz: true }, { id: 'grande', nome: 'Grande', tamanho: { largura: 6, altura: 6 } }],
    riscos: [linha(-0.6, -0.6, 0.6, -0.6, 0.6, 0.6, -0.6, 0.6, -0.6, -0.6), linha(-0.6, -0.6, 0.6, 0.6), linha(0.6, -0.6, -0.6, 0.6), anel(0, 0, 0.3, 0.3), linha(0, -0.96, 0, 0.96), linha(-0.96, 0, 0.96, 0)],
  },
}
