//! Os comandos dos pontos (o contrato está no topo de `pontos/mod.rs`).

use std::path::PathBuf;

use tauri::{AppHandle, Manager as _, State, WebviewWindow};

use super::armazem::{self, Ambiente, Armazem, Criacao, Listagem, Motivo};
use super::no_drive::{self, Envio, PontoNoDrive, Trazido};
use super::volta::{self, UltimaVolta};
use super::{disco, erro_disco, exigir_a_vaga, lixeira, outro_aberto, pegar_a_vaga, ErroPontos, PontosEstado};
use crate::preludio::PreludioEstado;

/// Única janela que cuida dos pontos.
const ROTULO_MAIN: &str = "main";

fn exigir_main(window: &WebviewWindow) -> Result<(), ErroPontos> {
    if window.label() == ROTULO_MAIN {
        Ok(())
    } else {
        Err(ErroPontos::novo("janela", "Os pontos da campanha só mudam pela janela principal do app."))
    }
}

fn dados_do_app(app: &AppHandle) -> Result<PathBuf, ErroPontos> {
    app.path().app_data_dir().map_err(|_| erro_disco("Não deu para achar a pasta de dados do app."))
}

#[tauri::command]
pub async fn pontos_criar(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, PontosEstado>,
    motivo: Motivo,
) -> Result<Criacao, ErroPontos> {
    exigir_main(&window)?;
    let dados = dados_do_app(&app)?;
    let criacao = {
        let dados = dados.clone();
        estado
            .em_fila(move |vaga| {
                exigir_a_vaga(vaga, &dados)?;
                volta::exigir_terminada(&Armazem::abrir(&dados)?)?;
                armazem::criar(&dados, motivo, &Ambiente::de(&dados))
            })
            .await?
    };
    enviar_em_segundo_plano(app, dados);
    Ok(criacao)
}

/// O envio do dia, se ainda não houve. Ninguém espera por ele nem ouve a falha: sem conta
/// ou sem internet, o ponto seguinte tenta de novo. Vale também quando nada mudou: é na
/// abertura do dia seguinte que o fim da noite de ontem sobe.
fn enviar_em_segundo_plano(app: AppHandle, dados: PathBuf) {
    tauri::async_runtime::spawn(async move {
        if let (Some(pontos), Some(preludio)) = (app.try_state::<PontosEstado>(), app.try_state::<PreludioEstado>()) {
            let _ = no_drive::enviar_sozinho(&pontos, &preludio, &dados, disco::agora_ms()).await;
        }
    });
}

/// Sobe agora os pontos que faltam no Google Drive, sem esperar o envio do dia.
#[tauri::command]
pub async fn pontos_enviar(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, PontosEstado>,
    preludio: State<'_, PreludioEstado>,
) -> Result<Envio, ErroPontos> {
    exigir_main(&window)?;
    no_drive::enviar_agora(&estado, &preludio, &dados_do_app(&app)?).await
}

#[tauri::command]
pub async fn pontos_no_drive(
    window: WebviewWindow,
    preludio: State<'_, PreludioEstado>,
) -> Result<Vec<PontoNoDrive>, ErroPontos> {
    exigir_main(&window)?;
    no_drive::listar(&preludio).await
}

/// Depois deste `Ok`, o ponto está na lista daqui, e a volta é a de sempre.
#[tauri::command]
pub async fn pontos_trazer(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, PontosEstado>,
    preludio: State<'_, PreludioEstado>,
    drive_id: String,
) -> Result<Trazido, ErroPontos> {
    exigir_main(&window)?;
    no_drive::trazer(&estado, &preludio, &dados_do_app(&app)?, &drive_id, disco::agora_ms()).await
}

/// Só lê: vale também no segundo Labirinto aberto.
#[tauri::command]
pub async fn pontos_listar(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, PontosEstado>,
) -> Result<Listagem, ErroPontos> {
    exigir_main(&window)?;
    let dados = dados_do_app(&app)?;
    estado.em_fila(move |_| armazem::listar(&dados)).await
}

/// O texto de um arquivo do ponto, para a tela dizer o que muda antes de voltar.
#[tauri::command]
pub async fn pontos_ler(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, PontosEstado>,
    id: String,
    caminho: String,
) -> Result<Option<String>, ErroPontos> {
    exigir_main(&window)?;
    let dados = dados_do_app(&app)?;
    estado.em_fila(move |_| armazem::ler(&dados, &id, &caminho)).await
}

/// Depois deste `Ok`, a tela reinicia o app: a volta acontece na abertura.
#[tauri::command]
pub async fn pontos_preparar_volta(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, PontosEstado>,
    id: String,
    guardado_id: String,
) -> Result<volta::Preparada, ErroPontos> {
    exigir_main(&window)?;
    let dados = dados_do_app(&app)?;
    estado
        .em_fila(move |vaga| {
            exigir_a_vaga(vaga, &dados)?;
            volta::preparar(&dados, &id, &guardado_id)
        })
        .await
}

/// Basta a trava, sem [`exigir_a_vaga`]: a volta marcada é justamente o que ela recusa.
#[tauri::command]
pub async fn pontos_desistir_da_volta(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, PontosEstado>,
) -> Result<(), ErroPontos> {
    exigir_main(&window)?;
    let dados = dados_do_app(&app)?;
    estado
        .em_fila(move |vaga| {
            if pegar_a_vaga(vaga, &dados)? {
                volta::desistir(&dados)
            } else {
                Err(outro_aberto())
            }
        })
        .await
}

/// Há uma volta marcada, ou que começou e não terminou? Só olha o disco, fora da fila e sem
/// a vaga: não espera um ponto que está nascendo, e vale também no segundo Labirinto aberto.
#[tauri::command]
pub async fn pontos_volta_marcada(app: AppHandle, window: WebviewWindow) -> Result<bool, ErroPontos> {
    exigir_main(&window)?;
    Ok(volta::ha_intencao(&dados_do_app(&app)?))
}

/// `null` também no segundo Labirinto aberto: o resultado é de quem voltou no tempo, e é
/// entregue uma vez só.
#[tauri::command]
pub async fn pontos_ultima_volta(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, PontosEstado>,
) -> Result<Option<UltimaVolta>, ErroPontos> {
    exigir_main(&window)?;
    let dados = dados_do_app(&app)?;
    estado
        .em_fila(move |vaga| {
            if vaga.is_some() {
                volta::pegar_a_ultima(&dados)
            } else {
                Ok(None)
            }
        })
        .await
}

/// Apagar sem perder. Vale também no segundo Labirinto aberto: mover não mexe em ponto
/// nenhum, e recusar deixaria a tela sem como apagar.
#[tauri::command]
pub async fn pontos_por_na_lixeira(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, PontosEstado>,
    caminho: String,
) -> Result<(), ErroPontos> {
    exigir_main(&window)?;
    let dados = dados_do_app(&app)?;
    estado.em_fila(move |_| lixeira::por(&dados, &caminho, disco::agora_ms())).await
}
