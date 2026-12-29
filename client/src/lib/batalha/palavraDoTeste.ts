/**
 * Dados 3D, E2 (D-3): a palavra do teste na tela ("Marcado", "Não saiu", "Resistiu"...). Não viaja no fio: sai da origem,
 * do lado de quem rola e do `passou`. Uma tabela só, pura: a mesa 3D, o anúncio e a jornada leem daqui.
 */
import type { LadoDoTeste, OrigemDoTeste } from './combate'

/** [passou, não passou]. */
type Palavras = readonly [passou: string, falhou: string]
type PalavrasPorLado = Readonly<Record<LadoDoTeste, Palavras>>

/** A mesma palavra dos dois lados. */
const dosDoisLados = (palavras: Palavras): PalavrasPorLado => ({ quemUsa: palavras, alvo: palavras })

const RESISTIU: Palavras = ['Resistiu', 'Não resistiu']
const SAIU: Palavras = ['Saiu', 'Não saiu']

const PALAVRAS_DO_TESTE: Readonly<Record<OrigemDoTeste, PalavrasPorLado>> = {
  marca: dosDoisLados(['Marcado', 'Não marcou']),
  sairDoSelo: dosDoisLados(SAIU),
  fimDaVez: dosDoisLados(SAIU),
  mover: dosDoisLados(['Resistiu', 'Foi movido']),
  selo: dosDoisLados(RESISTIU),
  seloNoAcerto: { quemUsa: ['Pegou', 'Não pegou'], alvo: RESISTIU },
  zona: dosDoisLados(RESISTIU),
  requisito: dosDoisLados(['Passou', 'Falhou']),
  disputa: { quemUsa: ['Venceu', 'Perdeu'], alvo: RESISTIU },
  anular: dosDoisLados(['Anulou', 'Não anulou']),
  // "Passou/Falhou", como no registro: com "qualquer uma" das condições, quem falha o dado ainda pode ficar de pé pagando.
  dePe: dosDoisLados(['Passou', 'Falhou']),
  outro: dosDoisLados(['Passou', 'Não passou']),
}

/**
 * A palavra do teste. A origem fora da tabela cai em 'outro' também aqui, e não só no leitor da LAN: no site o fio dos
 * efeitos vem do DO sem leitor, e um DO mais novo que a página pode mandar uma origem que esta tabela não tem.
 */
export function palavraDoTeste(origem: OrigemDoTeste, lado: LadoDoTeste, passou: boolean): string {
  const porLado = Object.hasOwn(PALAVRAS_DO_TESTE, origem) ? PALAVRAS_DO_TESTE[origem] : PALAVRAS_DO_TESTE.outro
  const [passouPalavra, falhouPalavra] = lado === 'quemUsa' ? porLado.quemUsa : porLado.alvo
  return passou ? passouPalavra : falhouPalavra
}
