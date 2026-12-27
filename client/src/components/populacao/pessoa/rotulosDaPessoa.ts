/** Os textos do cartão da pessoa (População, fatia 3): o que o mestre lê de quem já falou com o grupo. */
export const TITULO = 'Quem é'
export const SO_VOCE = 'Só você vê este cartão. Os jogadores só leem o nome dela se você o mostrar em "Nome para os jogadores".'
export const O_QUE_VAI_LEMBRAR = 'O que vai lembrar desta sessão'
export const EXEMPLO_DA_MEMORIA = 'Ex.: o grupo pagou a dívida dela na taverna'
export const LEMBRA = 'Lembra'
export const NADA_AINDA = 'Ainda não lembra de nenhuma sessão passada.'
export const FALAMOS_HOJE = 'Falamos nesta sessão'
export const TIRAR_DO_CENSO = 'Esquecer esta pessoa'
export const DICA_DO_TIRAR = 'O nome e a casa continuam. O que ela lembra do grupo se perde; Ctrl+Z na aba População devolve.'
export const FORA_DO_CENSO = 'Ela não lembra do grupo.'
export const VOLTAR_AO_CENSO = 'Voltar a lembrar'
export const CUIDA_DA_LOJA = 'Cuida de uma loja desta cena.'

export const oficioEIdade = (oficio: string, idade: number): string => `${oficio}, ${idade} anos`
export const mora = (casa: string): string => `Mora em ${casa}`
export const jeitoDela = (traco: string): string => `Jeito: ${traco}`

/** "Falaram na sessão 1" ou "Falaram na sessão 1 e, por último, na sessão 4". */
export const quandoFalaram = (desde: number, vista: number): string => (desde === vista ? `Falaram na sessão ${desde}` : `Falaram na sessão ${desde} e, por último, na sessão ${vista}`)
export const lembranca = (texto: string, sessao: number): string => `${texto} (sessão ${sessao})`

// O aviso de quando o morador vira ficha.
export const virouPessoa = (nome: string, oficio: string): string => `${nome}, ${oficio.toLowerCase()}, virou ficha. O cartão "${TITULO}" guarda o que essa pessoa lembra do grupo.`
/** O clique em quem já é ficha: a mesma pessoa, numa conversa nova. */
export const reencontrou = (nome: string, lembra: boolean): string => `${nome} falou de novo com o grupo.${lembra ? ` O cartão "${TITULO}" mostra o que lembra.` : ''}`
export const CENSO_CHEIO = 'A cidade não guarda mais ninguém com nome. Esqueça alguém no censo da População e tente de novo.'
export const DICA_DO_FALO = 'Clique em alguém no mapa, de uma casa ou da rua: vira ficha com nome, ofício e casa, e lembra do grupo. Quem já é ficha: marca que falaram nesta sessão.'
export const NINGUEM_ALI = 'Ninguém ali. Clique mais perto de alguém.'
/** O cartão na ficha do NPC. */
export const RESUMO_DA_PESSOA = 'Nome, ofício e o que lembra'
