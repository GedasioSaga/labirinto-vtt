import { useMemo, useState } from 'react'
import { Dialogo } from '../../components/grimorio/Dialogo'
import { comLigacao, ligacaoNova, tiposParaSugerir } from '../../lib/preparo/ligacoes'
import type { Ligacao, Verbete } from '../../lib/preparo/tipos'
import { useLigacoes } from '../estado/ligacoes'
import { mudarLigacoes, useBloqueioDasLigacoes } from '../estado/mudarLigacoes'
import { ListaParaEscolher } from './EscolherVerbete'
import { PerguntaDaLigacao } from './PerguntaDaLigacao'

interface LigarAProps {
  aberto: boolean
  /** Quem se liga. */
  verbete: Verbete
  aoFechar: () => void
  /** A ligação foi gravada. */
  aoLigar: (ligacao: Ligacao, outro: Verbete) => void
}

/** "LIGAR A…": escolhe com quem e, na mesma janela, responde à pergunta da ligação (a mesma do quadro). */
export function LigarA({ aberto, verbete, aoFechar, aoLigar }: LigarAProps) {
  const [outro, setOutro] = useState<Verbete | null>(null)
  const [invertida, setInvertida] = useState(false)
  const lista = useLigacoes((estado) => estado.lista)
  const bloqueio = useBloqueioDasLigacoes()
  const tipos = useMemo(() => tiposParaSugerir(lista), [lista])
  const soEle = useMemo(() => new Set([verbete.id]), [verbete.id])
  // Cada abertura começa pela escolha.
  const [estavaAberto, setEstavaAberto] = useState(aberto)
  if (estavaAberto !== aberto) {
    setEstavaAberto(aberto)
    if (aberto) {
      setOutro(null)
      setInvertida(false)
    }
  }
  const nome = verbete.titulo || 'Sem nome'
  const [de, para] = outro === null || !invertida ? [verbete, outro] : [outro, verbete]

  return (
    <Dialogo aberto={aberto} pequeno titulo={outro === null ? `Ligar ${nome} a…` : 'Que ligação é essa?'} descricao={outro === null ? 'Uma pessoa, uma facção, um lugar ou um item.' : 'Ela aparece nos dois verbetes e nos quadros em que os dois estiverem.'} onFechar={aoFechar}>
      {outro === null || para === null ? (
        <ListaParaEscolher fora={soEle} aoEscolher={setOutro} />
      ) : (
        <PerguntaDaLigacao
          pergunta={{ de: de.titulo || 'Sem nome', para: para.titulo || 'Sem nome', tipo: '' }}
          tipos={tipos}
          bloqueio={bloqueio}
          focar
          encaixada
          aoInverter={() => setInvertida((agora) => !agora)}
          aoCriar={async (tipo, segredo) => {
            const nova = ligacaoNova(de.id, para.id, tipo, segredo)
            const falhou = await mudarLigacoes((agora) => comLigacao(agora, nova))
            if (falhou === null) aoLigar(nova, outro)
            return falhou
          }}
          aoDispensar={() => setOutro(null)}
        />
      )}
    </Dialogo>
  )
}
