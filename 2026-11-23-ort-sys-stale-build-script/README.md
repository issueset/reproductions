# ort-sys: build script output stays fresh after the downloaded binaries are removed

With `download-binaries`, the `ort-sys` build script extracts ONNX Runtime into `ORT_CACHE_DIR` and emits `rustc-link-search` for that directory. The script declares only `rerun-if-env-changed` inputs. When `ORT_CACHE_DIR` is emptied and `target/` is kept, Cargo treats the build script run as fresh and does not run it again. If the `ort-sys` lib compiles again, it links against an empty directory.

This happens in CI when `target/` and `ORT_CACHE_DIR` are cached separately and only `target/` is restored.

## Run

```sh
./repro.sh
```

`output.txt` holds the output.

## Steps

1. `cargo build` with `ORT_CACHE_DIR=$PWD/ort_cache`. The build passes.
2. `rm -rf ort_cache`.
3. Remove only the `ort-sys` lib unit (the directory under `target/debug/build/ort-sys/` whose `fingerprint/` has `lib-ort_sys`). The build script run unit stays.
4. `cargo build` again.

## Actual

```
   Compiling ort-sys v2.0.0-rc.15
error: could not find native static library `onnxruntime`, perhaps an -L flag is missing?

warning: ort-sys@2.0.0-rc.15: [ort-sys] [WARN] can't do xcframework linking for target 'aarch64-apple-darwin'
error: could not compile `ort-sys` (lib) due to 1 previous error
```

## Expected

The build script runs again, downloads the binaries into `ORT_CACHE_DIR`, and the build passes.

## Cause

The build script computes the extract directory from the cache dir and the dist hash, and downloads only when that directory is missing:

https://github.com/pykeio/ort/blob/5c564c58507f35fa4adc387a79fce1016e73956b/ort-sys/build/main.rs#L120-L124

It then emits the link search path, but no `rerun-if-changed` for it:

https://github.com/pykeio/ort/blob/5c564c58507f35fa4adc387a79fce1016e73956b/ort-sys/build/main.rs#L182-L183

## Possible fix

```rust
println!("cargo:rerun-if-changed={}", bin_extract_dir.display());
println!("cargo:rustc-link-search=native={}", bin_extract_dir.display());
```

Cargo treats a missing `rerun-if-changed` path as changed, so the script runs again. With this line patched into rc.15, step 4 downloads the binaries and passes, and later builds stay `Fresh`.

## Versions

- `ort-sys` 2.0.0-rc.15 (`download-binaries`, `tls-native`)
- Rust 1.100.0 (the `target/<profile>/build/<package>/<hash>/` build-dir layout)
- macOS 27, Apple Silicon
