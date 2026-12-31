import { ehSegredo } from '../../regras/mundo/conhecido'
import { MAX_NOTA } from '../../regras/mundo/leitura'
import { TIPOS_DE_LUGAR } from '../../regras/mundo/lugares'
import { TEM_PLANTA } from '../../regras/mundo/plantas'
import type { Lugar, Mundo } from '../../regras/mundo/tipos'
import { useMapStore } from '../../stores/mapStore'
import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import { Botao } from '../grimorio/Botao'
import { CampoLiga } from '../grimorio/CampoLiga'
import { TituloDaPagina } from '../livro/FolhaDoLivro'
import { CampoDeNome } from './CampoDeNome'
import { Icone } from './Icone'
import { BotaoDeIcone, CampoQueConfirma } from './pecas'

export function CartaoDoLugar({ mundo, lugar: l, aoAbrir, aoLevar }: { mundo: Mundo; lugar: Lugar; aoAbrir: () => void; aoLevar?: () => void }) {
  const cena = useMapStore((s) => s.map.mundo), palco = useTelaDoMundo((s) => s.palco), andando = useTelaDoMundo((s) => s.passeio !== null)
  const { mudarMundo, gestoNoMundo } = useMapStore.getState()
  if (!cena || !palco) return null
  const reino = mundo.reinos.lista.find((r) => r.id === l.reino), cidade = TEM_PLANTA.includes(l.tipo)
  return (
    <div className="lb-mundo-painel">
      <div className="lb-mundo-topo">
        <div><TituloDaPagina titulo={l.nome} sub={`${TIPOS_DE_LUGAR[l.tipo].nome}${reino ? ` em ${reino.nome}` : ''}`} /></div>
        <BotaoDeIcone icone="fechar" nome="Voltar ao mundo" dica="Voltar ao mundo (Esc)" aoClicar={() => palco.escolher(null)} />
      </div>
      <Botao variante="primario" largo disabled={andando} onClick={aoAbrir}>{cidade ? 'Abrir o mapa desta cidade' : 'Abrir o mapa deste lugar'}</Botao>
      {/* Só com a cena já feita: a cidade que ainda se ergue poria casa em cima das fichas. */}
      {aoLevar && cena.pinos?.[l.id] !== undefined && <Botao largo disabled={andando} onClick={aoLevar}>Levar o grupo para dentro</Botao>}
      <CampoDeNome id={l.id} nome={l.nome} reino={l.reino} />
      <div className="lb-mundo-dois">
        <Botao disabled={andando} onClick={() => void palco.planejar({ x: l.x, y: l.y, nome: l.nome })}><Icone nome="bota" />Levar o grupo</Botao>
        <Botao onClick={() => palco.medirDe({ x: l.x, y: l.y })}><Icone nome="regua" />Medir daqui</Botao>
      </div>
      <Botao largo disabled={andando} onClick={() => { palco.porGrupo({ x: l.x, y: l.y }); palco.recado(`O grupo está em ${l.nome}. Nenhum dia passou.`) }}>Pôr o grupo aqui</Botao>
      <CampoLiga rotulo="Segredo do mestre" ajuda="Segredo não chega à tela da jogadora, nem como mancha no mapa." ligado={ehSegredo(l, cena.segredos ?? {})} onChange={(v) => { mudarMundo((c) => ({ ...c, segredos: { ...c.segredos, [l.id]: v } })); palco.recado(v ? `${l.nome} não aparece na tela das jogadoras.` : `${l.nome} aparece quando o grupo conhecer o lugar.`) }} />
      <div className="gr-campo">
        <span className="gr-campo__rot">Nota do mestre</span>
        <CampoQueConfirma largo podeVazio maximo={MAX_NOTA} nome="Nota do mestre" dica="Só você lê" valor={cena.notas?.[l.id] ?? ''} aoGravar={(v) => mudarMundo((c) => ({ ...c, notas: { ...c.notas, [l.id]: v } }))} />
      </div>
      <Botao largo onClick={() => { palco.escolher(null); gestoNoMundo({ tipo: 'tirar', id: l.id }) }}><Icone nome="lixo" />Tirar do mapa</Botao>
    </div>
  )
}
