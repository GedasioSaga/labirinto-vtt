# Roteiro da sessão: Esgoto, o grande (T1, 19/12/2026)

Montado das 21h33 às 22h45 (hora do `date`). Só mecânica: personagens e história são do mestre. Vale junto com o roteiro da fatia (`fatia/roteiro.md`, passos 1 a 11), com três trocas: o passo 9 pede a roda do cofre; o relógio é "+1 na primeira entrada em cada setor novo"; as lutas da fatia viraram perigos de ambiente.

## As linhas dos 2 setores novos

12. Se o grupo achar o **suporte vazio** na sala da roda, as **marcas de arrasto** levam pela antecâmara até o Mercado.
13. Se o grupo subir a **escadaria**: primeira entrada no Mercado, **+1**.
14. Se o grupo quiser a ilha central, o canal em volta da casa está Alto: a **Descarga de emergência** baixa o canal e tranca a escadaria (o app faz). Nadar na Alta: teste com a corda; errar é 1d4 e +1.
15. Se a escadaria estiver trancada, a manivela das **Bombas** destranca a porta da enfermaria para a casa das máquinas. A enfermaria tem **gás**.
16. Se o grupo juntar as 2 metades da senha (casa e réguas da Montante), o cofre abre com DORMEAFOGADA; arrombar custa +1 por tentativa.
17. Se o grupo subir para a **Montante**: primeira entrada **+1**.
18. Se alguém puxar o **Registro da descarga**, o app baixa o tanque e abre a comporta (−1, uma vez). Quem estiver na galeria: um "Avançar esteiras" por rodada, 5 rodadas até um nicho; quem não chegar cai pela rampa (1d6).
19. Se o grupo quiser o **croque**, o depósito é um bolsão de gás.
20. Se o grupo quiser sair pelo **portão do Castelo**: forçar com o croque (2 sucessos, +1), e você destranca; ou a engrenagem, quando existir.
21. Se o grupo descer pela **banqueta** com B em Alta, a água cobre a passarela: só passa com a Válvula de B girada.

**Engrenagens:** toda válvula, o mecanismo do portão e a esteira da onda só funcionam depois que as engrenagens forem colocadas (plano do Fable, `10-plano-do-abandonado.md`). Nesta etapa o mapa não as tem.

## Quanto dura (conta, não medida)

Régua do plano 08: **5 minutos por sala cara** (sala com item, alavanca, válvula, ficha ou objeto que muda o mundo), tirada de uma prova só. A rota de força bruta até o Tri passa pelas salas caras que a prova (c) lista. Ninguém jogou o mapa grande; sem lutas e sem conversas a hora tende a cair (PALPITE, a conferir no próximo teste do dono).

## Lacunas (o que você faz na mão)

- Arrombar o cofre e forçar o portão com o croque: você destranca no painel da porta.
- A onda: um "Avançar esteiras" por rodada.
- O relógio: +1 por primeira entrada, +1 por tentativa de arrombar ou forçar, −1 da descarga.
- O dano do gás: a regra do gás da fatia; os 2 bolsões novos usam o mesmo gás.
- PALPITE: a Descarga de emergência e o Registro da descarga são alavancas com a água e o estado juntos. Provei que o arquivo muda e volta, não o toque do jogador. Se a porta ou a luz não mudarem sozinhas, troque o estado no painel Estados.

## Como refazer

Montador em `client/e2e/esgoto/`: `base.ts` (fatia deslocada +30, +21; a roda vai ao cofre), `mercado.ts`, `montante.ts`, `abandonado.ts` (tira as fichas de criatura, põe os perigos, os 2 bolsões de gás e os rótulos funcionais), `montar.ts` (vãos da T2/T3 e estados). Ids fixos.

```
cd client; $env:LAB_MONTAR_ESGOTO='1'; npx playwright test e2e/esgoto/montar-esgoto.spec.ts
cd client; $env:LAB_PROVAR_ESGOTO='1'; $env:VITE_LAB_SONDA='1'; npx playwright test e2e/esgoto/provar-esgoto.spec.ts e2e/esgoto/abrir-esgoto.spec.ts
```
