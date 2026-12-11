export const NOISE_BUTTON_LABEL = 'Ruído'

export const NOISE_HINT = 'Ligado, clique no mapa onde algo fez barulho. Quem estiver perto ouve só a direção, nunca o lugar nem o que foi.'

export const PLAN_HINT = 'Revelar planta mostra paredes, salas e portas, sem os tokens. Zonas ocultas continuam escondidas.'

export const GROUP_VIEW_LABEL = 'Dar o que o grupo viu'

/** Quanto tempo o aviso do "Dar o que o grupo viu" fica no card. */
export const GROUP_VIEW_FEEDBACK_MS = 4000

/** O aviso depois de "Dar o que o grupo viu": de quantos colegas veio, ou por que não veio nada. */
export function groupViewFeedbackText(name: string, colleagues: number | null): string {
  if (colleagues === null) return 'Não deu: a mesa online não está aberta.'
  if (colleagues === 0) return `Ninguém mais explorou a cena de ${name}`
  return colleagues === 1 ? `${name} recebeu o que 1 colega viu` : `${name} recebeu o que ${colleagues} colegas viram`
}

export const SHARE_MAP_HINT = 'Passa o que ele já explorou na cena onde está. Só quem recebe passa a conhecer; zonas ocultas continuam escondidas.'

export const GIVE_MAP_HINT = 'Só quem recebe passa a conhecer essas salas, de qualquer cena, como um mapa achado. Salas ocultas, com teto ou em zona oculta ficam de fora.'

export const LASER_HINT ='Ligado (ou segurando L), clique e arraste com o botão esquerdo sobre o mapa. Todos os jogadores veem o laser.'

export const FIREWALL_HINT = 'Se o celular não abrir o link, libere o app no Firewall do Windows (rede Privada)'

export const TUNNEL_WARNING = 'Quem tiver o link e o código entra na mesa online. Encerre ao terminar o jogo.'

export const EMPTY_GROUP_HINT = 'Nenhum jogador ainda. Passe o código da mesa online ou mostre o QR do Convidar, no alto.'

export const NO_TOKENS_HINT = 'Nenhuma ficha no mapa para dar. Crie uma com "Adicionar token", na aba Mapa.'

/** SVG vindo do Rust vira data URL: `<img>` não executa script do SVG. */
export function qrDataUrl(qrSvg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`
}

export function downloadLabel(progress: number): string {
  return `Baixando cloudflared ${Math.round(progress * 100)}%`
}

/** "9 quadrados", "7,8 quadrados": quanto este jogador enxerga na cena dele (cena x fator). */
export function sceneCellsLabel(cells: number, factor: number): string {
  const seen = Math.round(cells * factor * 10) / 10
  return `${String(seen).replace('.', ',')} ${seen === 1 ? 'casa' : 'casas'}`
}

/**
 * O toast de "Ana entrou" dura 10 s e o mestre costuma estar desenhando. Esta
 * linha é o que sobra depois dele: aberta a aba Jogo, diz de cara que alguém
 * continua parado esperando, sem o mestre ter de ler card por card. Curta, sem
 * "jogadores", para caber ao lado do título "Grupo" no trilho de 240 px sem
 * reticência; quem são, os cartões logo abaixo dizem.
 */
export function waitingLabel(count: number): string {
  return `${count} esperando personagem`
}

/** A contagem ao lado do título "Grupo": quem espera, se alguém espera; senão, quantos são. */
export function groupCountLabel(total: number, waiting: number): string {
  if (waiting > 0) return waitingLabel(waiting)
  return total === 1 ? '1 jogador' : `${total} jogadores`
}

/** A linha embaixo do botão, só com a sala fechada: responde a dúvida que trava o primeiro clique (os jogadores veem isso?). */
export const VISAO_DE_JOGADOR_AJUDA = 'Só você vê. Nada fica no jogo.'
