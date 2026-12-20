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

**T1b (20/12): as engrenagens.** O passo 14 mudou: o canal nasce Baixo e a Descarga de emergência fica atrás de grade.

22. Parte 1: o grupo junta as engrenagens. G1 no Beco do tanque (lock pick ou a Chave do beco, no bueiro de A), G2 no Ninho (puzzle dos canos), G3 no cofre (senha), G4 no Depósito do croque (rodas 4 1 7 ou arrombar). A placa "EIXO n" e a luz da cor marcam cada sala.
23. Se o grupo tocar uma válvula antes: "Emperrada. O eixo-mestre está parado." (o app diz só a quem tocou).
24. Parte 2: com o eixo completo, a sala de partida abre; a alavanca põe o Esgoto em Funcionando. As grades das válvulas abrem e as luzes verdes acendem.
25. Cada válvula de setor solta uma das 4 trancas da comporta-mestra (o app faz); arrombar é teste difícil.

G5 e G6 entram na T2. Até lá, o eixo só fecha com você: abra a porta da sala de partida no painel.

## Quanto dura (conta, não medida)

Régua do plano 08: **5 minutos por sala cara** (sala com item, alavanca, válvula, ficha ou objeto que muda o mundo), tirada de uma prova só. A rota de força bruta até o Tri passa pelas salas caras que a prova (c) lista. Ninguém jogou o mapa grande; sem lutas e sem conversas a hora tende a cair (PALPITE, a conferir no próximo teste do dono).

## Lacunas (o que você faz na mão)

- Arrombar o cofre e forçar o portão com o croque: você destranca no painel da porta.
- A onda: um "Avançar esteiras" por rodada.
- O relógio: +1 por primeira entrada, +1 por tentativa de arrombar ou forçar, −1 da descarga.
- O dano do gás: a regra do gás da fatia; os 2 bolsões novos usam o mesmo gás.
- O toque da jogadora está provado (sonda da T1b, `client/e2e/esgoto/sonda-t1b.spec.ts`): o pino Alavanca e a manivela mudam o recorte dela sem clique do mestre. Se uma porta ou luz não mudar sozinha, troque o estado no painel Estados.

## Como refazer

Montador em `client/e2e/esgoto/`: `base.ts` (fatia deslocada +30, +21; a roda vai ao cofre), `mercado.ts`, `montante.ts`, `abandonado.ts` (tira as fichas de criatura, põe os perigos, os 2 bolsões de gás e os rótulos funcionais), `montar.ts` (vãos da T2/T3 e estados), `t1b.ts` e `pecasDaT1b.ts` (Esgoto, nichos, eixo, G1 a G4, trancas, textos ao teto). Ids fixos. Aceites da T1b: `provasDaT1b.ts`, no teste "T1b" do `provar-esgoto.spec.ts`.

```
cd client; $env:LAB_MONTAR_ESGOTO='1'; npx playwright test e2e/esgoto/montar-esgoto.spec.ts
cd client; $env:LAB_PROVAR_ESGOTO='1'; $env:VITE_LAB_SONDA='1'; npx playwright test e2e/esgoto/provar-esgoto.spec.ts e2e/esgoto/abrir-esgoto.spec.ts
```
