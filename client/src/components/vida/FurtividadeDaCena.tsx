import { useId } from 'react'
import { encerrarCacadas } from '../../lib/vida/furtividade'
import { ehGuarda } from '../../lib/vida/guarda'
import { useMapStore } from '../../stores/mapStore'
import { useVidaStore } from '../../stores/vidaStore'
import { type FurtividadeDaCena as Furtividade, furtividadeCompleta, LIMITES_DA_FURTIVIDADE } from '../../types/mapa/furtividade'
import { abrirNoAcervo, irParaAMesa } from '../livro/irPara'
import { LinkDoLivro } from '../livro/LinkDoLivro'
import { Toggle } from '../Toggle'
import { DICA_DA_FURTIVIDADE, oQueOSomDaPedraFaz, porQueNinguemVe, ROTULO_DA_FURTIVIDADE, ROTULOS_DOS_AJUSTES as R, resumoDoFolego } from './rotulosDaFurtividade'
import { ABRIR_OS_JEITOS } from './rotulosDaVida'
import './furtividade.css'

/**
 * CENA › FURTIVIDADE (R5.1 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §5 e §7): desligada de fábrica, o
 * mestre liga nesta cena. Ligada, cada efeito liga e desliga com o valor dele (regra do dono): fôlego, pedra, lanterna,
 * anel do passo, borda vermelha e "Contar ao jogador como foi visto" (desligada). Desligar no meio de uma caçada
 * encerra a caçada: quem corria volta ao posto. Lê e grava a cena aberta na store, com desfazer.
 */
export function FurtividadeDaCena() {
  const id = useId()
  const atual = useMapStore((state) => state.map.vidaDaCena?.furtividade)
  const setFurtividadeDaCena = useMapStore((state) => state.setFurtividadeDaCena)
  const guardas = useMapStore((state) => state.map.tokens.filter(ehGuarda).length)
  const deJogador = useVidaStore((state) => state.fichasDosJogadores)
  const jogadoresAqui = useMapStore((state) => state.map.tokens.filter((t) => deJogador.has(t.id)).length)
  const f = furtividadeCompleta(atual)
  const mudar = (parte: Partial<Furtividade>, typingKey?: string) => setFurtividadeDaCena({ ...f, ...parte }, typingKey)
  const ligar = (ligada: boolean) => {
    mudar({ ligada })
    if (!ligada) useVidaStore.getState().mudarOsGuardas((fichas, agora) => encerrarCacadas(fichas, agora))
  }
  const numero = (rotulo: string, valor: number, limite: { readonly min: number; readonly max: number }, chave: string, aplicar: (n: number) => void) => (
    <label className="lb-furtividade__numero">
      <span>{rotulo}</span>
      <input
        className="lb-input"
        type="number"
        min={limite.min}
        max={limite.max}
        step={1}
        value={valor}
        onChange={(event) => {
          const n = Number(event.target.value)
          if (Number.isFinite(n) && n >= limite.min && n <= limite.max) aplicar(n)
        }}
        data-chave={chave}
      />
    </label>
  )
  const L = LIMITES_DA_FURTIVIDADE
  const porque = f.ligada ? porQueNinguemVe(jogadoresAqui, guardas) : null
  return (
    <div className="lb-field lb-furtividade">
      <Toggle label={ROTULO_DA_FURTIVIDADE} checked={f.ligada} describedBy={`${id}-dica`} onChange={ligar} />
      <p id={`${id}-dica`} className="lb-field__hint">
        {DICA_DA_FURTIVIDADE[f.ligada ? 'ligada' : guardas === 0 ? 'desligadaSemGuarda' : 'desligada']}
      </p>
      {porque !== null && (
        <div className="lb-furtividade__porque">
          <p role="status">{porque}</p>
          {jogadoresAqui === 0 ? (
            <LinkDoLivro rotulo="Ir para Mesa" aoClicar={irParaAMesa('mesa')} />
          ) : (
            <LinkDoLivro rotulo={ABRIR_OS_JEITOS} aoClicar={abrirNoAcervo('jeitos')} />
          )}
        </div>
      )}
      {f.ligada && (
        <div className="lb-furtividade__ajustes">
          <div className="lb-furtividade__linha">
            <Toggle label={R.folego} checked={f.folego.ligado} onChange={(ligado) => mudar({ folego: { ...f.folego, ligado } })} />
            {f.folego.ligado && (
              <>
                {numero(R.casas, f.folego.casas, L.folegoCasas, 'folego-casas', (casas) => mudar({ folego: { ...f.folego, casas } }, `${id}-folego-casas`))}
                {numero(R.segundos, f.folego.segundos, L.folegoSegundos, 'folego-segundos', (segundos) => mudar({ folego: { ...f.folego, segundos } }, `${id}-folego-segundos`))}
              </>
            )}
          </div>
          {f.folego.ligado && <p className="lb-field__hint">{resumoDoFolego(f.folego.casas, f.folego.segundos)}</p>}
          <div className="lb-furtividade__linha">
            <Toggle label={R.pedra} checked={f.pedra.ligada} onChange={(ligada) => mudar({ pedra: { ...f.pedra, ligada } })} />
            {f.pedra.ligada && numero(R.alcanceDaPedra, f.pedra.alcance, L.pedraAlcance, 'pedra-alcance', (alcance) => mudar({ pedra: { ...f.pedra, alcance } }, `${id}-pedra`))}
          </div>
          {f.pedra.ligada && <p className="lb-field__hint">{oQueOSomDaPedraFaz(f.pedra.alcance)}</p>}
          <div className="lb-furtividade__linha">
            <Toggle label={R.lanterna} checked={f.lanterna.ligada} onChange={(ligada) => mudar({ lanterna: { ...f.lanterna, ligada } })} />
          </div>
          <div className="lb-furtividade__linha">
            <Toggle label={R.anel} checked={f.anel.ligado} onChange={(ligado) => mudar({ anel: { ligado } })} />
          </div>
          <div className="lb-furtividade__linha">
            <Toggle label={R.borda} checked={f.borda.ligada} onChange={(ligada) => mudar({ borda: { ...f.borda, ligada } })} />
            {f.borda.ligada && numero(R.segundosDaBorda, f.borda.segundos, L.bordaSegundos, 'borda-segundos', (segundos) => mudar({ borda: { ...f.borda, segundos } }, `${id}-borda`))}
          </div>
          <div className="lb-furtividade__linha">
            <Toggle label={R.contar} checked={f.contarComoFoiVisto} onChange={(contarComoFoiVisto) => mudar({ contarComoFoiVisto })} />
          </div>
        </div>
      )}
    </div>
  )
}
