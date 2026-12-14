//! Os comandos dos pontos (o contrato está no topo de `pontos/mod.rs`).

use std::path::PathBuf;

use tauri::{AppHandle, Manager as _, State, WebviewWindow};

use super::armazem::{self, Ambiente, Armazem, Criacao, Listagem, Motivo};
use super::volta::{self, UltimaVolta};
use super::{disco, erro_disco, exigir_a_vaga, lixeira, outro_aberto, pegar_a_vaga, ErroPontos, PontosEstado};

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
    estado
        .em_fila(move |vaga| {
            exigir_a_vaga(vaga, &dados)?;
            volta::exigir_terminada(&Armazem::abrir(&dados)?)?;
            armazem::criar(&dados, motivo, &Ambiente::de(&dados))
        })
        .await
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
