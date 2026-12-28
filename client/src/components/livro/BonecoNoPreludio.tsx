import { useEffect } from 'react'
import { preparoLigado } from '../../lib/preparo/chave'
import { fichasDoBoneco, verbeteDoBoneco } from '../../lib/preparo/fichaDoVerbete'
import { lerPreludioParaAFicha } from '../../lib/vigiaDosPinosLigados'
import { abrirNoPreludio } from '../../preludio/janela/portaDaJanela'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { useSituacaoDosPinosLigados } from '../../stores/colocacaoDoPreludio'
import { pastaQueManda } from '../../stores/donoDasFichas'
import type { Token } from '../../types/map'
import { Botao } from '../grimorio/Botao'
import './fichaDoPino.css'
import './bonecoNoPreludio.css'

/**
 * DO BONECO À PÁGINA DELE (28/12/2026): o "Abrir no Prelúdio" que o pino ligado
 * já tem, no alto da ficha do token. Vale para o que foi posto pelo Prelúdio e
 * para o que só tem a ficha ligada a um verbete (`verbeteDoBoneco`). Boneco sem
 * ligação, ou Prelúdio desligado neste PC: nada aparece.
 */
export function BonecoNoPreludio({ token }: { token: Token }) {
  const pastaId = useAdventureStore((estado) => pastaQueManda(estado)?.pastaId ?? null)
  const personagens = useAdventureStore(personagensAtivos)
  const verbetes = useSituacaoDosPinosLigados((estado) => estado.verbetes)
  const comPreludio = preparoLigado()
  // O mapa sem nada do Prelúdio ainda não o leu, e só ele diz se a ficha deste boneco tem página: lê uma vez, em segundo plano.
  const perguntaPelaFicha = comPreludio && pastaId !== null && token.characterId !== null
  useEffect(() => {
    if (perguntaPelaFicha) lerPreludioParaAFicha()
  }, [perguntaPelaFicha])
  const verbeteId = comPreludio ? verbeteDoBoneco({ nomeDoVerbete: token.nomeDoVerbete, pastaId, fichas: fichasDoBoneco(token.characterId, personagens) }, verbetes) : null
  if (verbeteId === null) return null
  return (
    <div className="lb-pino-ligado lb-boneco-no-preludio" role="group" aria-label="Página no Prelúdio">
      <div className="lb-boneco-no-preludio__quem">
        <div className="lb-pino-ligado__de">No Prelúdio</div>
        <div className="lb-pino-ligado__caminho">{verbetes?.get(verbeteId)?.titulo || token.tituloCopiado || 'Sem nome'}</div>
      </div>
      <Botao variante="latao" tamanho="p" onClick={() => abrirNoPreludio({ verbeteId, aba: null })}>
        Abrir no Prelúdio
      </Botao>
    </div>
  )
}
