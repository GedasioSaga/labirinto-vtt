/**
 * A CHAVE DA GRADE, DA JAULA E DO PORTÃO (ideia 8), ligada em 27/12/2026. Ela fica para desligar tudo num lugar só, se for preciso:
 * com `false` os objetos são só enfeite, como antes: sem a seção "Abre e fecha", sem as versões novas, sem alvo no "Ao acionar", sem
 * marca no fio, e nenhum mapa grava o formato 15. Onde ela corta: `pecaQueAbre` (`tabela.ts`), `lib/mobilia/versoes.ts`, os desenhos
 * das versões e `formato15.ts`. O app conhece até o 16 (o painel de keno): com `false`, um mapa 15 abre sem o aviso de formato novo.
 */
export const GRADES_QUE_ABREM: boolean = true
