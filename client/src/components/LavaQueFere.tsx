import { DANO_DA_LAVA, DANO_DA_LAVA_DE_FABRICA } from '../lib/agua/danoDaLava'
import type { DanoDaLava } from '../types/map'
import { Regua } from './cidade/Regua'
import { Chave } from './relevo/EscolhasDoRelevo'

/** A LAVA QUE FERE, igual na ferramenta Água, na Caverna, no Relevo e no Vulcão: a chave nasce desligada, e os números só aparecem com ela. */
export function LavaQueFereNoCartao({ prefixo, dano = DANO_DA_LAVA_DE_FABRICA, aoMudar }: {
  readonly prefixo: string
  readonly dano: DanoDaLava | undefined
  readonly aoMudar: (dano: DanoDaLava, juntar?: string) => void
}) {
  return (
    <>
      <Chave ligada={dano.ligado} aoMudar={(ligado) => aoMudar({ ...dano, ligado })} dica="Na luta, tira vida no começo da vez de quem está nela. Fora da luta, a Caixa pergunta a você. Quem está na ponte ou voando não se fere.">Esta lava fere</Chave>
      {dano.ligado && (
        <>
          <Regua id={`${prefixo}-dano-quanto`} rotulo="Quanto tira" limites={[DANO_DA_LAVA.quanto.min, DANO_DA_LAVA.quanto.max]} passo={1} dizer={(n) => `${n} de vida`} valor={dano.quanto} aoMudar={(quanto, juntar) => aoMudar({ ...dano, quanto }, `dano-quanto-${juntar}`)} />
          <Regua id={`${prefixo}-dano-tempo`} rotulo="Fora da luta, pergunta a cada" limites={[DANO_DA_LAVA.aCadaS.min, DANO_DA_LAVA.aCadaS.max]} passo={5} dizer={(s) => `${s} s`} valor={dano.aCadaS} aoMudar={(aCadaS, juntar) => aoMudar({ ...dano, aCadaS }, `dano-tempo-${juntar}`)} />
        </>
      )}
    </>
  )
}
