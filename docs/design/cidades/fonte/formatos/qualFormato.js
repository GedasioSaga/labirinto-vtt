/** Que formato a cidade tem e se é o gerador novo que a faz. Sozinho num arquivo porque a capital também pergunta. */
export const MAIS_BAIRROS = 9
/** Nestes o castelo faz parte do formato; nos outros é escolha. */
export const COM_CASTELO = ['circulos', 'degraus', 'fortaleza']

export const formatoDe = (jeito) => jeito?.formato || 'centro'
const NOVAS = ['formato', 'castelo', 'rios', 'anel', 'lago', 'bairros', 'caras', 'parque', 'pracas', 'favela', 'aldeias', ...Array.from({ length: MAIS_BAIRROS }, (_, k) => `b${k + 1}`)]
/** Ele pediu algo que só o gerador novo faz? */
export const usaFormato = (jeito) => Boolean(jeito) && NOVAS.some((k) => jeito[k] !== undefined && jeito[k] !== false && !(k === 'formato' && jeito[k] === 'centro') && !(jeito[k] === 0 && k !== 'pracas'))
