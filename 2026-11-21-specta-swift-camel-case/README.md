# specta-swift: camelCase variant names lose their inner capitals

`specta-swift` 0.0.6 names the wrapper struct of a variant with named fields `{Enum}{Variant}Data`. When serde renames variants to camelCase, every letter of the variant name after the first becomes lowercase.

## Run

```sh
cargo run
```

`actual.swift` holds the output.

## Input

```rust
#[derive(Serialize, Type)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum AppError {
    NotFound { message: String },
    IndexTooNew { message: String },
}
```

## Actual

```swift
public enum AppError: Sendable {
    case notFound(AppErrorNotfoundData)
    case indexTooNew(AppErrorIndextoonewData)
}
```

## Expected

```swift
public enum AppError: Sendable {
    case notFound(AppErrorNotFoundData)
    case indexTooNew(AppErrorIndexTooNewData)
}
```

Without `rename_all = "camelCase"`, the output is `AppErrorNotFoundData` and `AppErrorIndexTooNewData`.

## Cause

`variant_wrapper_name` gets the serde name (`indexTooNew`) and calls `to_pascal_case` in `specta-swift/src/primitives.rs`. That function returns the input unchanged when the first letter is uppercase. Otherwise it treats the input as snake_case and lowercases every letter that does not follow `_` or `-`.

`to_pascal_case` in `specta-swift/src/swift.rs` uppercases only the first letter of each part and keeps the rest, so it gives `IndexTooNew`.

## Versions

- `specta` 2.0.0-rc.28
- `specta-serde` 0.0.15
- `specta-swift` 0.0.6 (the code on `main` is the same)
