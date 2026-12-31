/**
 * O DIESELPUNK (31/12/2026, pedido do dono: "hoje você fez muito moderno e medieval, vamos trabalhar nos outros punks"): as fichas das dezesseis
 * peças novas, no molde de `basesNoCeu.ts`. O que já existia ganhou versão (`../versoes.ts` e as fichas de `maquinas.ts`, `basePorFora.ts` e
 * `transporte.ts`) ou só aparece também no grupo (`TAMBEM_NO_GRUPO`). A lista, com as medidas, está em `docs/planos/dieselpunk/LISTA.md`.
 *
 * DECISÃO DO CLAUDE (31/12/2026): a esteira é desenho e não leva ficha; quem quer arrastar gente liga a Esteira da sala, que já existe. Barra quem
 * é máquina pesada, chaminé ou veículo; a esteira, a sirene e o relógio de ponto não barram.
 */
import type { IdDoDieselpunk } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DO_DIESEL = { redonda: false, epoca: 'moderno', grupo: 'dieselpunk' } as const
const PESADA = { ...DO_DIESEL, barra: true } as const
const DO_TEMA = ['dieselpunk', 'diesel', 'fábrica', 'indústria', 'usina'] as const
const DA_GUERRA = ['dieselpunk', 'diesel', 'guerra', 'exército', 'veículo'] as const
/** A moldura da pegada, `x` e `y` em frações da meia medida. */
const moldura = (x: number, y = x) => linha(-x, -y, x, -y, x, y, -x, y, -x, -y)

export const FICHAS_DO_DIESELPUNK: Readonly<Record<IdDoDieselpunk, MovelDaArteNova>> = {
  chamineDeFabrica: {
    ...PESADA,
    redonda: true,
    rotulo: 'Chaminé de fábrica',
    artigo: 'uma chaminé de fábrica',
    tamanho: { largura: 2.6, altura: 2.6 },
    alturaDaSombra: 3,
    palavras: ['chaminé', 'fumaça', 'fumaça preta', 'fuligem', 'tijolo', ...DO_TEMA],
    versoes: [{ id: 'media', nome: 'Média' }, { id: 'baixa', nome: 'Baixa', tamanho: { largura: 2, altura: 2 } }, { id: 'alta', nome: 'Alta', tamanho: { largura: 3.4, altura: 3.4 } }, { id: 'quebrada', nome: 'Quebrada, sem fumaça' }],
    riscos: [anel(0, 0, 0.94, 0.94), anel(0, 0, 0.62, 0.62), anel(0, 0, 0.38, 0.38)],
  },
  turbogerador: {
    ...PESADA,
    rotulo: 'Turbogerador',
    artigo: 'um turbogerador',
    tamanho: { largura: 5, altura: 2 },
    alturaDaSombra: 1.1,
    palavras: ['turbina', 'gerador', 'turbina de usina', 'energia', 'eletricidade', 'casa de força', ...DO_TEMA],
    versoes: [{ id: 'girando', nome: 'Girando' }, { id: 'gasto', nome: 'Gasto, girando' }, { id: 'queimado', nome: 'Queimado, parado' }],
    riscos: [moldura(0.96, 0.9), linha(-0.86, -0.5, 0, -0.66, 0, 0.66, -0.86, 0.5, -0.86, -0.5), linha(0.12, -0.6, 0.86, -0.6, 0.86, 0.6, 0.12, 0.6, 0.12, -0.6)],
  },
  motorADiesel: {
    ...PESADA,
    rotulo: 'Motor a diesel',
    artigo: 'um motor a diesel',
    tamanho: { largura: 6, altura: 2.4 },
    alturaDaSombra: 1.2,
    palavras: ['motor', 'pistões', 'volante', 'óleo', 'gerador a diesel', 'casa de máquinas', ...DO_TEMA],
    versoes: [{ id: 'girando', nome: 'Girando' }, { id: 'gasto', nome: 'Gasto, girando' }, { id: 'partido', nome: 'Partido, parado' }],
    riscos: [moldura(0.96, 0.92), linha(-0.7, -0.6, 0.62, -0.6, 0.62, 0.6, -0.7, 0.6, -0.7, -0.6), anel(-0.44, 0, 0.12, 0.3), anel(-0.12, 0, 0.12, 0.3), anel(0.2, 0, 0.12, 0.3), linha(0.76, -0.74, 0.76, 0.74)],
  },
  esteiraDeCarga: {
    ...DO_DIESEL,
    rotulo: 'Esteira de carga',
    artigo: 'uma esteira de carga',
    tamanho: { largura: 4, altura: 1.2 },
    alturaDaSombra: 0.7,
    palavras: ['esteira', 'esteira rolante', 'linha de montagem', 'transportador', 'correia', 'caixas', 'carvão', 'frostpunk', 'gelo', ...DO_TEMA],
    versoes: [{ id: 'caixas', nome: 'Com caixas' }, { id: 'carvao', nome: 'Com carvão' }, { id: 'pecas', nome: 'Com peças' }, { id: 'parada', nome: 'Rasgada, parada' }, { id: 'congelada', nome: 'Congelada, parada' }],
    riscos: [moldura(0.97, 0.86), linha(-0.9, -0.6, 0.9, -0.6), linha(-0.9, 0.6, 0.9, 0.6), linha(-0.5, -0.4, -0.3, -0.4, -0.3, 0.4, -0.5, 0.4, -0.5, -0.4), linha(0.3, -0.4, 0.5, -0.4, 0.5, 0.4, 0.3, 0.4, 0.3, -0.4)],
  },
  prensaHidraulica: {
    ...PESADA,
    rotulo: 'Prensa hidráulica',
    artigo: 'uma prensa hidráulica',
    tamanho: { largura: 2.4, altura: 2.4 },
    alturaDaSombra: 1.8,
    palavras: ['prensa', 'estampo', 'estamparia', 'martelo', 'chapa', 'pistão', ...DO_TEMA],
    versoes: [{ id: 'batendo', nome: 'Batendo' }, { id: 'gasta', nome: 'Gasta, batendo' }, { id: 'travada', nome: 'Travada' }],
    riscos: [moldura(0.92), linha(-0.7, -0.74, 0.7, -0.74, 0.7, -0.2, -0.7, -0.2, -0.7, -0.74), linha(-0.5, 0.1, 0.5, 0.1, 0.5, 0.7, -0.5, 0.7, -0.5, 0.1)],
  },
  fornoDeFundicao: {
    ...PESADA,
    rotulo: 'Forno de fundição',
    artigo: 'um forno de fundição',
    tamanho: { largura: 4, altura: 3 },
    alturaDaSombra: 1.6,
    palavras: ['forno', 'alto-forno', 'fundição', 'metal derretido', 'aço líquido', 'siderúrgica', 'calor', ...DO_TEMA],
    versoes: [{ id: 'aceso', nome: 'Aceso' }, { id: 'gasto', nome: 'Gasto, aceso' }, { id: 'apagado', nome: 'Rachado, apagado', semLuz: true }],
    riscos: [linha(-0.94, -0.84, 0.12, -0.84, 0.12, 0.8, -0.94, 0.8, -0.94, -0.84), anel(-0.4, -0.05, 0.3, 0.38), linha(0.12, 0.4, 0.54, 0.4, 0.54, 0.7), linha(0.3, 0.6, 0.9, 0.6, 0.9, 0.9, 0.3, 0.9, 0.3, 0.6)],
  },
  ponteRolante: {
    ...DO_DIESEL,
    rotulo: 'Ponte rolante',
    artigo: 'uma ponte rolante',
    tamanho: { largura: 8, altura: 3 },
    alturaDaSombra: 0,
    palavras: ['guindaste', 'guindaste de teto', 'ponte', 'talha', 'gancho', 'viga', 'galpão', ...DO_TEMA],
    versoes: [{ id: 'andando', nome: 'Andando vazia' }, { id: 'comCarga', nome: 'Levando carga' }, { id: 'parada', nome: 'Enferrujada, parada' }],
    riscos: [linha(-0.94, -0.96, -0.94, 0.96), linha(0.94, -0.96, 0.94, 0.96), linha(-0.94, -0.36, 0.94, -0.36), linha(-0.94, 0.36, 0.94, 0.36), linha(-0.2, -0.6, 0.12, -0.6, 0.12, 0.6, -0.2, 0.6, -0.2, -0.6)],
  },
  letreiroDeco: {
    ...DO_DIESEL,
    rotulo: 'Letreiro déco',
    artigo: 'um letreiro déco',
    tamanho: { largura: 6, altura: 1.4 },
    alturaDaSombra: 0,
    palavras: ['letreiro', 'placa', 'fachada', 'art déco', 'déco', 'nome do lugar', 'neon', 'hotel', 'cinema', 'cidade', ...DO_TEMA],
    versoes: [{ id: 'aceso', nome: 'Aceso' }, { id: 'gasto', nome: 'Gasto, aceso' }, { id: 'apagado', nome: 'Quebrado, apagado', semLuz: true }],
    riscos: [linha(-0.96, -0.56, -0.86, -0.56, -0.86, -0.94, 0.86, -0.94, 0.86, -0.56, 0.96, -0.56, 0.96, 0.56, 0.86, 0.56, 0.86, 0.94, -0.86, 0.94, -0.86, 0.56, -0.96, 0.56, -0.96, -0.56), moldura(0.68, 0.5)],
  },
  sirene: {
    ...DO_DIESEL,
    redonda: true,
    rotulo: 'Sirene',
    artigo: 'uma sirene',
    tamanho: { largura: 1.2, altura: 1.2 },
    alturaDaSombra: 0.8,
    palavras: ['alarme', 'corneta', 'aviso', 'ataque aéreo', 'luz vermelha', 'giroflex', 'bunker', ...DO_TEMA],
    versoes: [{ id: 'tocando', nome: 'Tocando' }, { id: 'muda', nome: 'Muda', semLuz: true }, { id: 'quebrada', nome: 'Quebrada', semLuz: true }],
    riscos: [anel(0, 0, 0.42, 0.42), linha(0.3, 0.3, 0.8, 0.5), linha(-0.4, 0.16, -0.86, 0.2), linha(0.06, -0.4, 0.2, -0.86)],
  },
  relogioDePonto: {
    ...DO_DIESEL,
    rotulo: 'Relógio de ponto',
    artigo: 'um relógio de ponto',
    tamanho: { largura: 1.2, altura: 0.6 },
    alturaDaSombra: 0.8,
    palavras: ['relógio', 'ponto', 'cartão', 'turno', 'operário', 'escritório', ...DO_TEMA],
    versoes: [{ id: 'deAco', nome: 'De aço' }, { id: 'deMadeira', nome: 'De madeira' }, { id: 'parado', nome: 'Quebrado, parado' }],
    riscos: [moldura(0.92, 0.84), anel(-0.42, 0, 0.34, 0.7), linha(0.1, -0.6, 0.1, 0.4), linha(0.4, -0.6, 0.4, 0.4), linha(0.7, -0.6, 0.7, 0.4)],
  },
  bombaDePetroleo: {
    ...PESADA,
    rotulo: 'Bomba de petróleo',
    artigo: 'uma bomba de petróleo',
    tamanho: { largura: 4, altura: 1.6 },
    alturaDaSombra: 1.6,
    palavras: ['bomba', 'petróleo', 'poço', 'cavalo de pau', 'balancim', 'óleo', 'refinaria', ...DO_TEMA],
    versoes: [{ id: 'bombeando', nome: 'Bombeando' }, { id: 'gasta', nome: 'Gasta, bombeando' }, { id: 'parada', nome: 'Quebrada, parada' }],
    riscos: [moldura(0.97, 0.88), linha(-0.64, -0.14, 0.86, -0.14, 0.86, 0.14, -0.64, 0.14, -0.64, -0.14), linha(-0.16, -0.58, 0.04, 0, -0.16, 0.58), linha(0.2, -0.58, 0.04, 0, 0.2, 0.58), anel(0.84, 0, 0.1, 0.24)],
  },
  bombaDeGasolina: {
    ...DO_DIESEL,
    rotulo: 'Bomba de gasolina antiga',
    artigo: 'uma bomba de gasolina antiga',
    tamanho: { largura: 1.4, altura: 1 },
    alturaDaSombra: 1,
    palavras: ['bomba de gasolina', 'posto', 'combustível', 'mangueira', 'estrada', 'cidade', ...DO_TEMA],
    versoes: [{ id: 'nova', nome: 'Nova' }, { id: 'gasta', nome: 'Gasta' }, { id: 'quebrada', nome: 'Quebrada', semLuz: true }],
    riscos: [moldura(0.92, 0.88), linha(-0.4, -0.5, 0.4, -0.5, 0.4, 0.5, -0.4, 0.5, -0.4, -0.5), anel(0, 0, 0.22, 0.3), linha(0.4, 0.2, 0.7, 0.4, 0.6, 0.76)],
  },
  caminhaoAntigo: {
    ...PESADA,
    rotulo: 'Caminhão antigo',
    artigo: 'um caminhão antigo',
    tamanho: { largura: 5, altura: 2.2 },
    alturaDaSombra: 1.2,
    palavras: ['caminhão', 'lona', 'carga', 'tanque', 'transporte', 'estrada', 'fábrica', 'usina', ...DA_GUERRA],
    versoes: [{ id: 'deLona', nome: 'De lona' }, { id: 'deCarga', nome: 'Aberto, gasto' }, { id: 'deTanque', nome: 'Com tanque' }, { id: 'queimado', nome: 'Queimado', semLuz: true }],
    riscos: [linha(-0.94, -0.76, 0.06, -0.76, 0.06, 0.76, -0.94, 0.76, -0.94, -0.76), linha(0.1, -0.66, 0.46, -0.66, 0.46, 0.66, 0.1, 0.66, 0.1, -0.66), linha(0.46, -0.46, 0.94, -0.3, 0.94, 0.3, 0.46, 0.46)],
  },
  meiaLagarta: {
    ...PESADA,
    rotulo: 'Meia-lagarta',
    artigo: 'uma meia-lagarta',
    tamanho: { largura: 5, altura: 2.2 },
    alturaDaSombra: 1.2,
    palavras: ['meia lagarta', 'blindado', 'tropa', 'esteiras', 'transporte', ...DA_GUERRA],
    versoes: [{ id: 'aberta', nome: 'Aberta' }, { id: 'deLona', nome: 'De lona, gasta' }, { id: 'queimada', nome: 'Queimada', semLuz: true }],
    riscos: [linha(-0.94, -0.86, 0.1, -0.86, 0.1, -0.6, -0.94, -0.6, -0.94, -0.86), linha(-0.94, 0.86, 0.1, 0.86, 0.1, 0.6, -0.94, 0.6, -0.94, 0.86), linha(-0.92, -0.56, 0.44, -0.56, 0.94, -0.34, 0.94, 0.34, 0.44, 0.56, -0.92, 0.56, -0.92, -0.56)],
  },
  tanqueDeGuerra: {
    ...PESADA,
    rotulo: 'Tanque de guerra',
    artigo: 'um tanque de guerra',
    tamanho: { largura: 5, altura: 3 },
    alturaDaSombra: 1.3,
    palavras: ['tanque', 'blindado', 'canhão', 'esteiras', 'artilharia', ...DA_GUERRA],
    versoes: [{ id: 'medio', nome: 'De um canhão' }, { id: 'deDoisCanhoes', nome: 'De dois canhões, gasto' }, { id: 'queimado', nome: 'Queimado', semLuz: true }],
    riscos: [linha(-0.92, -0.9, 0.86, -0.9, 0.86, -0.56, -0.92, -0.56, -0.92, -0.9), linha(-0.92, 0.9, 0.86, 0.9, 0.86, 0.56, -0.92, 0.56, -0.92, 0.9), anel(-0.1, 0, 0.32, 0.46), linha(0.2, -0.08, 0.94, -0.08, 0.94, 0.08, 0.2, 0.08)],
  },
  aviaoAHelice: {
    ...PESADA,
    rotulo: 'Avião a hélice',
    artigo: 'um avião a hélice',
    tamanho: { largura: 8, altura: 7 },
    alturaDaSombra: 1.4,
    palavras: ['avião', 'aeronave', 'hélice', 'bombardeiro', 'aeroporto', 'pista', 'hangar', ...DA_GUERRA],
    versoes: [{ id: 'ligado', nome: 'Com as hélices girando' }, { id: 'parado', nome: 'Gasto, parado' }, { id: 'caido', nome: 'Caído' }],
    riscos: [linha(-0.96, -0.06, 0.8, -0.14, 0.96, 0, 0.8, 0.14, -0.96, 0.06, -0.96, -0.06), linha(-0.1, -0.12, 0.06, -0.94, 0.28, -0.94, 0.4, -0.12), linha(-0.1, 0.12, 0.06, 0.94, 0.28, 0.94, 0.4, 0.12), linha(-0.9, -0.06, -0.92, -0.36, -0.72, -0.36, -0.66, -0.06), linha(-0.9, 0.06, -0.92, 0.36, -0.72, 0.36, -0.66, 0.06)],
  },
}
