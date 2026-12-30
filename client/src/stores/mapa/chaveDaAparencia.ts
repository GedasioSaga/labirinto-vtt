import type { AparenciaDoMovelPatch } from '../../lib/mobilia'

const CORES = ['cor', 'corDaLinha', 'corDoTravesseiro', 'corDoCobertor'] as const

/**
 * O que junta mudanças seguidas num passo só do Ctrl+Z: o arrasto de UMA cor (o seletor manda uma por quadro), o da força das luzes e as letras
 * seguidas do letreiro, cada barra do pórtico detector, a barra de cada efeito da máquina, a cor e as duas barras da luz da peça e a barra dos
 * gomos do balão. O resto (ligar, desligar, "Preencher", "Padrão", "Cor da peça") é um passo cada: `undefined`. A mesma conta no objeto parado e
 * no veículo.
 */
export function chaveDaAparencia(id: string, patch: AparenciaDoMovelPatch): string | undefined {
  const chaves = Object.keys(patch)
  if (chaves.length !== 1) return undefined
  if (CORES.some((campo) => typeof patch[campo] === 'string')) return `prop-mobilia:${id}:${chaves[0]}`
  const { luminoso, detector, efeitos, luz, voo } = patch
  if (luminoso !== undefined) return luminoso.desligado === undefined ? `prop-luzes:${id}:${Object.keys(luminoso).join('+')}` : undefined
  if (detector !== undefined) return `prop-detector:${id}:${Object.keys(detector).join('+')}`
  if (luz !== undefined) return Object.values(luz).includes(null) ? undefined : `prop-luz:${id}:${Object.keys(luz).join('+')}`
  if (voo !== undefined) return Object.keys(voo).join('+') === 'gomos' ? `prop-gomos:${id}` : undefined
  const barras = Object.entries(efeitos ?? {}).filter(([, mudou]) => mudou?.valor !== undefined).map(([nome]) => nome)
  return barras.length > 0 ? `prop-efeito:${id}:${barras.join('+')}` : undefined
}
