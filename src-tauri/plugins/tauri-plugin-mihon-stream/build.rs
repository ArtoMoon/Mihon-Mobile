// Bu eklentinin JS'ten çağrılan komutu yok; Kotlin tarafı yalnızca Rust'tan çağrılır.
const COMMANDS: &[&str] = &[];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
