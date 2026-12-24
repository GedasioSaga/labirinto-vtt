import type { DoorState } from '../../types/map'

/**
 * Quem abre, numa palavra e sem mentir: trancada, só quem tem o item, quem vence a fechadura ou o mestre; destrancada,
 * qualquer jogador encostado, de um lado ou dos dois.
 */
export function resumoDeQuemAbre(door: DoorState): string {
  if (door.locked) return door.abreCom?.trim() || (door.fechadura === undefined ? 'Só o mestre' : 'Quem vencer a fechadura')
  return door.opensFrom === undefined ? 'Os dois lados' : 'Só deste lado'
}

/** Por que o "Abre por" não vale agora. O lado só conta para quem toca na porta destrancada: a chave e a fechadura abrem de qualquer um. */
export function porQueOLadoNaoVale(door: DoorState): string {
  const chave = door.abreCom?.trim() ?? ''
  const outros = [...(chave === '' ? [] : [`quem tiver "${chave}"`]), ...(door.fechadura === undefined ? [] : ['quem vencer a fechadura'])]
  const quem = outros.length === 2 ? `só você, ${outros.join(' ou ')}` : ['só você', ...outros].join(' ou ')
  return `Trancada: ${quem} abre. O lado só vale com ela destrancada.`
}

/** Valendo, a frase embaixo do "Abre por": quem abre e de onde. */
export function notaDoLado(door: DoorState): string {
  if (door.secret === true) return 'Secreta: para o jogador é parede. Vale depois de revelar.'
  if (door.opensFrom !== undefined) return 'A seta no mapa mostra o lado que abre. Do outro, o jogador lê "Não abre deste lado".'
  return 'Qualquer jogador encostado abre.'
}
