use super::*;

#[test]
fn codigo_tem_6_chars_do_alfabeto() {
    for _ in 0..200 {
        let code = generate_code();
        assert_eq!(code.len(), CODE_LEN);
        assert!(code.bytes().all(|b| CODE_ALPHABET.contains(&b)));
    }
}

#[test]
fn client_id_so_aceita_decimal_canonico() {
    assert_eq!(parse_client_id("42"), Ok(42));
    assert_eq!(parse_client_id("18446744073709551615"), Ok(u64::MAX));
    for bad in ["", " 42", "+42", "042", "-1", "4.2", "abc", "18446744073709551616"] {
        let res = parse_client_id(bad);
        assert!(res.as_ref().is_err_and(|e| e.contains("clientId inválido")), "{bad}: {res:?}");
    }
}

#[test]
fn urls_caem_no_loopback_sem_ip_privado() {
    assert_eq!(player_urls(&[], 7777), vec!["http://127.0.0.1:7777/player".to_owned()]);
    let lan = [Ipv4Addr::new(192, 168, 0, 5)];
    assert_eq!(player_urls(&lan, 7778), vec!["http://192.168.0.5:7778/player".to_owned()]);
}

#[test]
fn ip_da_rota_padrao_vem_primeiro() {
    // As placas do PC do mestre em 09/11/2026: VPN/trabalho, Hyper-V, cabo e Wi-Fi (rota padrão).
    let vpn = Ipv4Addr::new(10, 81, 0, 5);
    let hyperv = Ipv4Addr::new(172, 20, 240, 1);
    let cabo = Ipv4Addr::new(192, 168, 0, 8);
    let wifi = Ipv4Addr::new(192, 168, 1, 165);
    let placas = vec![wifi, vpn, cabo, hyperv, vpn];
    assert_eq!(order_lan_ips(placas.clone(), Some(wifi)), vec![wifi, vpn, hyperv, cabo]);
    // Sem rota padrão (offline) ou com ela fora da lista: só a ordem numérica.
    assert_eq!(order_lan_ips(placas.clone(), None), vec![vpn, hyperv, cabo, wifi]);
    assert_eq!(order_lan_ips(placas, Some(Ipv4Addr::new(100, 64, 0, 1))), vec![vpn, hyperv, cabo, wifi]);
}

#[tokio::test]
async fn sons_aventura_sem_sala_e_sem_sala() {
    let state = NetState::default();
    assert_eq!(sons_aventura_no_estado(&state, None, None).await, Err("sem-sala".to_owned()));
    assert_eq!(sons_aventura_no_estado(&state, Some("C:/qualquer".to_owned()), None).await, Err("sem-sala".to_owned()));
}

#[test]
fn qr_gera_svg() {
    let svg = qr_svg("http://192.168.0.5:7777/player");
    assert!(svg.is_ok_and(|s| s.contains("<svg")));
}

use std::sync::atomic::AtomicUsize;

const TUNNEL: &str = "calm-river-42.trycloudflare.com";

struct NullSink;

impl NetSink for NullSink {
    fn on_message(&self, _client_id: ClientId, _msg: Value) {}
    fn on_peer(&self, _client_id: ClientId, _event: PeerEvent, _name: Option<&str>) {}
}

fn test_room() -> Arc<Room> {
    let assets: server::AssetSource = Arc::new(|_: &str| None);
    Room::new("ABC234".to_owned(), Arc::new(NullSink), assets)
}

async fn state_with_room() -> (Arc<NetState>, Arc<Room>) {
    let state = Arc::new(NetState::default());
    let room = test_room();
    *state.room.lock().await = Some(OpenRoom { room: room.clone(), port: 7777 });
    (state, room)
}

/// Pasta de aventura com `adventure.json`, só deste teste.
fn aventura_de_teste(nome: &str) -> Result<PathBuf, String> {
    let pasta = std::env::temp_dir().join(format!("labirinto-commands-{nome}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&pasta);
    std::fs::create_dir_all(&pasta).map_err(|e| e.to_string())?;
    std::fs::write(pasta.join(sons::ARQUIVO_DA_AVENTURA), b"{}").map_err(|e| e.to_string())?;
    Ok(pasta)
}

type Conferir = Box<dyn FnOnce(&Path) -> Result<PathBuf, ErroDosSons> + Send>;

/// Conferência de pasta de rede lenta: avisa quando começou e só termina
/// quando o teste solta (a ordem fica na mão do teste, sem relógio).
fn conferencia_presa() -> (Conferir, tokio::sync::oneshot::Receiver<()>, std::sync::mpsc::Sender<()>) {
    let (comecou_tx, comecou_rx) = tokio::sync::oneshot::channel();
    let (solta_tx, solta_rx) = std::sync::mpsc::channel::<()>();
    let conferir: Conferir = Box::new(move |pasta: &Path| {
        let _ = comecou_tx.send(());
        let _ = solta_rx.recv();
        sons::raiz_da_aventura(pasta)
    });
    (conferir, comecou_rx, solta_tx)
}

/// Começa `definir_aventura_dos_sons` com a conferência presa e espera ela
/// pegar a vez; devolve a tarefa e o gatilho que a solta.
async fn conferencia_lenta(
    room: &Arc<Room>,
    pasta: &Path,
) -> Result<(tokio::task::JoinHandle<Result<(), String>>, std::sync::mpsc::Sender<()>), String> {
    let (conferir, comecou, solta) = conferencia_presa();
    let room = room.clone();
    let pasta = Some(pasta.to_string_lossy().into_owned());
    let tarefa = tokio::spawn(async move { definir_aventura_dos_sons_com(&room, pasta, conferir).await });
    comecou.await.map_err(|e| e.to_string())?;
    Ok((tarefa, solta))
}

/// A conferência velha (pasta de rede lenta) termina DEPOIS da nova e não
/// passa por cima dela, nem de um `None`. Mutações vermelhas: aplicar sem
/// olhar a vez; `None` sem pegar vez.
#[tokio::test]
async fn conferencia_velha_nao_passa_por_cima_da_nova() -> Result<(), String> {
    let room = test_room();
    let velha = aventura_de_teste("vez-velha")?;
    let nova = aventura_de_teste("vez-nova")?;

    let (lenta, solta) = conferencia_lenta(&room, &velha).await?;
    definir_aventura_dos_sons(&room, Some(nova.to_string_lossy().into_owned())).await?;
    let _ = solta.send(());
    assert_eq!(lenta.await.map_err(|e| e.to_string())?, Ok(()));
    assert_eq!(room.raiz_dos_sons(), Some(sons::raiz_da_aventura(&nova).map_err(|e| e.texto().to_owned())?));

    let (lenta, solta) = conferencia_lenta(&room, &velha).await?;
    definir_aventura_dos_sons(&room, None).await?;
    let _ = solta.send(());
    assert_eq!(lenta.await.map_err(|e| e.to_string())?, Ok(()));
    assert_eq!(room.raiz_dos_sons(), None, "a pasta velha voltou depois do None");

    let _ = std::fs::remove_dir_all(&velha);
    let _ = std::fs::remove_dir_all(&nova);
    Ok(())
}

/// Túnel falso: `ping` no lugar do `cloudflared` e a sala com nome público.
#[cfg(windows)]
fn fake_tunnel(state: &NetState, room: &Arc<Room>, count: &str) -> Result<(SharedChild, u32), String> {
    let (child, pid) = tunnel::tests::spawn_ping(count, std::process::Stdio::null())?;
    let shared: SharedChild = Arc::new(StdMutex::new(Some(child)));
    room.set_tunnel_host(TUNNEL.to_owned());
    *lock(&state.tunnel) = Some(ActiveTunnel { child: shared.clone(), room: room.clone(), info: None });
    Ok((shared, pid))
}

/// `prepare_start` em outra task; `Ok(true)` = o plano era subir túnel.
fn spawn_prepare(state: Arc<NetState>, ticket: u64) -> tokio::task::JoinHandle<Result<bool, StartError>> {
    tokio::spawn(async move {
        let launched = state.prepare_start(ticket).await.map(|plan| matches!(plan, StartPlan::Launch { .. }));
        launched
    })
}

#[tokio::test]
async fn stop_enquanto_start_espera_a_fila_cancela_o_start() -> Result<(), String> {
    let (state, _room) = state_with_room().await;
    let other_start = state.tunnel_start.lock().await;
    let ticket = state.start_ticket();
    let queued = spawn_prepare(state.clone(), ticket);
    tokio::task::yield_now().await;
    state.kill_tunnel_now();
    drop(other_start);
    let outcome = queued.await.map_err(|e| e.to_string())?;
    assert!(matches!(outcome, Err(StartError::Cancelled)), "stop perdido na fila do start: {outcome:?}");
    Ok(())
}

#[tokio::test]
async fn stop_enquanto_start_espera_a_sala_cancela_o_start() -> Result<(), String> {
    let (state, _room) = state_with_room().await;
    let room_busy = state.room.lock().await;
    let ticket = state.start_ticket();
    let queued = spawn_prepare(state.clone(), ticket);
    tokio::task::yield_now().await;
    state.kill_tunnel_now();
    drop(room_busy);
    let outcome = queued.await.map_err(|e| e.to_string())?;
    assert!(matches!(outcome, Err(StartError::Cancelled)), "stop perdido no lock da sala: {outcome:?}");
    Ok(())
}

#[cfg(windows)]
#[tokio::test]
async fn sobra_de_tunel_some_sem_cancelar_o_proprio_start() -> Result<(), String> {
    let (state, room) = state_with_room().await;
    let old_room = test_room();
    let (leftover, pid) = fake_tunnel(&state, &old_room, "30")?;
    let ticket = state.start_ticket();
    let generation = match state.prepare_start(ticket).await {
        Ok(StartPlan::Launch { room: planned, generation, .. }) => {
            assert!(Arc::ptr_eq(&planned, &room));
            generation
        }
        other => return Err(format!("esperava Launch, veio erro {:?}", other.err())),
    };
    assert_eq!(generation, ticket, "limpar a sobra mudou a geração do próprio start");
    assert_eq!(state.generation(), ticket);
    assert_eq!(old_room.tunnel_host(), None);
    assert!(lock(&state.tunnel).is_none());
    assert!(lock(&leftover).is_none());
    tunnel::tests::wait_process_gone(pid).await
}

#[cfg(windows)]
#[tokio::test]
async fn kill_tunnel_now_tira_o_host_soma_geracao_e_mata_o_filho() -> Result<(), String> {
    let (state, room) = state_with_room().await;
    let (child, pid) = fake_tunnel(&state, &room, "30")?;
    let exits = Arc::new(AtomicUsize::new(0));
    let counter = exits.clone();
    tunnel::spawn_watcher(child, move || {
        counter.fetch_add(1, Ordering::SeqCst);
    });
    let before = state.generation();
    assert!(state.kill_tunnel_now());
    assert_eq!(room.tunnel_host(), None, "sala continua aceitando o nome público");
    assert_eq!(state.generation(), before + 1);
    assert!(lock(&state.tunnel).is_none());
    tunnel::tests::wait_process_gone(pid).await?;
    // Sem túnel: devolve false, mas ainda conta como encerramento.
    assert!(!state.kill_tunnel_now());
    assert_eq!(state.generation(), before + 2);
    // Processo recolhido pelo stop: o vigia termina sem avisar saída.
    tokio::time::sleep(Duration::from_millis(1500)).await;
    assert_eq!(exits.load(Ordering::SeqCst), 0);
    Ok(())
}

#[cfg(windows)]
#[tokio::test]
async fn vigia_tira_o_tunel_quando_o_processo_sai_sozinho() -> Result<(), String> {
    let (state, room) = state_with_room().await;
    let (child, _pid) = fake_tunnel(&state, &room, "1")?;
    let exits = Arc::new(AtomicUsize::new(0));
    let removed = Arc::new(AtomicUsize::new(0));
    let (watch_state, watched, exit_count, removed_count) =
        (state.clone(), child.clone(), exits.clone(), removed.clone());
    tunnel::spawn_watcher(child.clone(), move || {
        exit_count.fetch_add(1, Ordering::SeqCst);
        if watch_state.take_exited_tunnel(&watched) {
            removed_count.fetch_add(1, Ordering::SeqCst);
        }
    });
    let deadline = std::time::Instant::now() + Duration::from_secs(10);
    while exits.load(Ordering::SeqCst) == 0 {
        if std::time::Instant::now() > deadline {
            return Err("vigia não percebeu a saída do processo".to_owned());
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    tokio::time::sleep(Duration::from_millis(1500)).await;
    assert_eq!(exits.load(Ordering::SeqCst), 1);
    assert_eq!(removed.load(Ordering::SeqCst), 1);
    assert!(lock(&state.tunnel).is_none());
    assert_eq!(room.tunnel_host(), None);

    // Aviso atrasado do processo antigo não derruba o túnel novo.
    let (_fresh, pid) = fake_tunnel(&state, &room, "30")?;
    assert!(!state.take_exited_tunnel(&child));
    assert_eq!(room.tunnel_host().as_deref(), Some(TUNNEL));
    assert!(state.kill_tunnel_now());
    tunnel::tests::wait_process_gone(pid).await
}
