import { normalizarParaBusca } from '../../lib/buscaNoLivro'
import { NOMES_DAS_MEGAS } from '../../regras/megaestruturas/escolhas'
import { useFerramentaDasMegas } from '../../stores/ferramentaDasMegas'
import { TIPOS_DE_MEGA, type TipoDeMega } from '../../types/mapa/megaestruturas'

/** O que a busca do Objeto aceita para cada megaestrutura, além do nome dela. */
const DE_TODAS = ['megaestrutura', 'mega', 'estrutura', 'colossal', 'colosso', 'gigante', 'enorme', 'andares', 'steampunk', 'punk']
const APELIDOS: Readonly<Record<TipoDeMega, readonly string[]>> = {
  torreFabrica: ['poço', 'abismo', 'fundição', 'chaminé', 'usina', 'vapor', 'pontes', 'dirigível', 'heliponto'],
  barragem: ['represa', 'barragem', 'comporta', 'água', 'rio', 'reservatório', 'turbina', 'canhão', 'muralha', 'vale', 'hidrelétrica'],
  casteloGigante: ['castelo', 'gigante', 'fortaleza', 'palácio', 'estátua', 'trono', 'corpo', 'rosto', 'mão', 'pedra'],
  cidadeQueAnda: ['veículo', 'cidade', 'móvel', 'esteira', 'pernas', 'convés', 'fortaleza', 'casco', 'máquina', 'vapor', 'caminhante'],
}

export interface MegaAchada {
  readonly tipo: TipoDeMega
  readonly nome: string
}

/** As que têm todas as palavras da busca, no nome ou no apelido, pelo começo da palavra. */
export function acharMegas(consulta: string): readonly MegaAchada[] {
  const pedacos = normalizarParaBusca(consulta).split(' ').filter((p) => p !== '')
  if (pedacos.length === 0) return []
  return TIPOS_DE_MEGA.filter((tipo) => {
    const texto = ` ${normalizarParaBusca([NOMES_DAS_MEGAS[tipo].nome.replaceAll('-', ' '), ...APELIDOS[tipo], ...DE_TODAS].join(' '))}`
    return pedacos.every((pedaco) => texto.includes(` ${pedaco}`))
  }).map((tipo) => ({ tipo, nome: NOMES_DAS_MEGAS[tipo].nome }))
}

/** Abre a seção com ela já escolhida; a ferramenta na mão continua a mesma. */
export function escolherMega(id: string): void {
  const tipo = TIPOS_DE_MEGA.find((t) => t === id)
  if (tipo !== undefined) useFerramentaDasMegas.getState().abrirCom(tipo)
}
