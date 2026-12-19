# tsdown: an entry that another entry imports can lose its `.d.ts`

With `dts: true`, `tsdown` can emit the `.js` file of an entry without its `.d.ts` file. The build passes and prints no warning.

This happens when another entry imports the file before Rolldown resolves the file as an entry. In a real package it is a race. Here the `slow-entry-resolve` plugin delays the entry resolution of `src/a.ts` by 500 ms, so the result is the same on every run.

## Run

```sh
pnpm install
pnpm build
ls dist
```

`output.txt` holds one run.

## Actual

```
a.mjs
index.d.mts
index.mjs
```

## Expected

`dist/` also has `a.d.mts`. It does when you remove the plugin, or when `src/index.ts` does not import `./a.ts`.

## Cause

Rolldown starts the module task of `a.ts` from the import in `index.ts`, as a non-entry. It marks the module as an entry later:

https://github.com/rolldown/rolldown/blob/c2591e1ce0bcc1ec828fbdbbba338429e0c7b2c7/crates/rolldown/src/module_loader/module_loader.rs#L796-L800

`rolldown-plugin-dts` reads `isEntry` once, in `transform`. It is still `false`, so the plugin does not emit the declaration chunk:

https://github.com/sxzz/rolldown-plugin-dts/blob/774ef17a4ad3d504e148f6e107ee34f93a8eca99/src/generate.ts#L233-L248

## Workaround

Build the declarations in a second pass. With `dtsOnly`, the declarations are direct entries:

```ts
export default defineConfig([
  { entry, dts: false },
  { entry, dts: { dtsOnly: true } },
])
```

## Status

Reported as [sxzz/rolldown-plugin-dts#419](https://github.com/sxzz/rolldown-plugin-dts/issues/419). [sxzz/rolldown-plugin-dts#402](https://github.com/sxzz/rolldown-plugin-dts/pull/402) is an open fix.

## Versions

- `tsdown` 0.23.11
- `rolldown` 1.5.1
- `rolldown-plugin-dts` 0.31.3
