/**
 * QUAL PLANO PINTA CADA FUNDO: a única tabela, para o palco (`pixi/fundo/fundoPintado.ts`) e para a miniatura do painel
 * (`lib/vista/miniaturasDosFundos.ts`). Quem entra aqui entra também em `regras/fundosGrandes.ts`.
 */
import type { IdDoFundo } from '../../../../types/mapa/vista'
import { criarCampo } from './campo'
import { criarCidade } from './cidade'
import { criarMata } from './mata'
import type { CriarPlano } from './plano'
import { criarPonte } from './ponte'
import { criarRio } from './rio'
import { criarTrilhos } from './trilhos'
import { criarTunel } from './tunel'
import { criarTunelCongelado } from './tunelCongelado'

export const PLANOS: Partial<Readonly<Record<IdDoFundo, CriarPlano>>> = {
  rio: criarRio, campo: criarCampo, mata: criarMata, cidade: criarCidade, trilhos: criarTrilhos, tunel: criarTunel, tunelCongelado: criarTunelCongelado, ponteSobreOAbismo: criarPonte,
}
