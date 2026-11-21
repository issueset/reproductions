use serde::Serialize;
use specta::{Type, Types};

#[derive(Serialize, Type)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum AppError {
    NotFound { message: String },
    IndexTooNew { message: String },
}

fn main() {
    let types = Types::default().register::<AppError>();
    let swift = specta_swift::Swift::default()
        .export(&types, specta_serde::Format)
        .unwrap();
    print!("{swift}");
}
