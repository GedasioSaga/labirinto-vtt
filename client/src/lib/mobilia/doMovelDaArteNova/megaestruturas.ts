/**
 * AS MEGAESTRUTURAS (31/12/2026, pedido do dono): as fichas das peças que só elas têm. O resto delas é feito do que já existia. As prontas
 * (`regras/megaestruturas/`) põem todas estas; as medidas e as fontes estão em `docs/planos/megaestruturas/LISTA.md`.
 *
 * DECISÕES DO CLAUDE (31/12/2026): a ponte não barra, porque quem segura a ficha é o vão dos dois lados; a sombra é tinta no chão, também não barra
 * nem faz outra sombra, e o mestre a estica e gira como qualquer objeto.
 */
import type { IdDaMega } from './ids'
import type { MovelDaArteNova } from './moveis'
import { linha } from './riscos'

const DAS_MEGAS = { redonda: false, epoca: 'ambas', grupo: 'megaestruturas' } as const
const DO_TEMA = ['megaestrutura', 'colosso', 'colossal', 'gigante', 'enorme'] as const
/** A treliça de um dos lados da ponte. */
const trelica = (y0: number, y1: number) => linha(...Array.from({ length: 13 }, (_, i) => [-0.96 + i * 0.16, i % 2 === 0 ? y0 : y1]).flat())

export const FICHAS_DAS_MEGAS: Readonly<Record<IdDaMega, MovelDaArteNova>> = {
  ponteDeTrelica: {
    ...DAS_MEGAS,
    rotulo: 'Ponte de treliça',
    artigo: 'uma ponte de treliça',
    tamanho: { largura: 12, altura: 5 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['ponte', 'treliça', 'abismo', 'vão', 'buraco', 'poço', 'passarela', 'ferro', 'viga', ...DO_TEMA],
    versoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'gasta', nome: 'Gasta' }, { id: 'caida', nome: 'Caída' }],
    riscos: [linha(-0.98, -0.62, 0.98, -0.62), linha(-0.98, 0.62, 0.98, 0.62), trelica(-0.94, -0.66), trelica(0.66, 0.94)],
  },
  sombraDeColosso: {
    ...DAS_MEGAS,
    rotulo: 'Sombra comprida',
    artigo: 'uma sombra comprida',
    tamanho: { largura: 16, altura: 16 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['sombra', 'sombra no chão', 'sombra comprida', 'sombra de prédio', 'altura', ...DO_TEMA],
    versoes: [{ id: 'torre', nome: 'De torre' }, { id: 'muralha', nome: 'De muralha' }, { id: 'gigante', nome: 'De gigante' }, { id: 'cidade', nome: 'De cidade' }],
    riscos: [linha(-0.9, -0.5, -0.5, -0.9, 0.7, 0.4, 0.9, 0.9, 0.4, 0.7, -0.9, -0.5)],
  },
}
