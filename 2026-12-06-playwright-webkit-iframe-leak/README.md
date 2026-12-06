# Playwright WebKit keeps every removed iframe's JS realm alive

With Playwright attached, WebKit never frees an iframe's JS realm after the iframe is removed. A forced full GC frees nothing. Chromium frees it.

Playwright 1.65.0, WebKit 2388 (WebKit `5b391e6d3b14`), macOS 27 arm64. Also seen on GitHub `macos` runners.

## Status

Reported as [microsoft/playwright#44290](https://github.com/microsoft/playwright/issues/44290). Fixed in WebKit by [WebKit/WebKit#82015](https://github.com/WebKit/WebKit/pull/82015) (327661@main), in Playwright WebKit r2401 and later. Playwright 1.65.2 still ships r2388.

`playwright@1.66.0-alpha-2026-12-06` (WebKit r2405) levels off:

```
webkit 27.2
0 iframes    16 MB
20 iframes   103 MB
40 iframes   226 MB
60 iframes   414 MB
80 iframes   414 MB
100 iframes  413 MB
```

## Run

```sh
pnpm install
pnpm exec playwright install webkit chromium
pnpm webkit
pnpm chromium
```

`repro.mjs` serves a child page that allocates about 25 MB on its global object. It adds the child in an iframe, waits for `load`, removes the iframe, and repeats 100 times. Every 20 iframes it forces a full GC (`$vm.gc()` with `__XPC_JSC_useDollarVM=1` in WebKit, `gc()` with `--expose-gc` in Chromium) and prints the `phys_footprint` of the page process (`footprint -p <pid>`).

## Actual

`output.txt` holds one run:

```
webkit 27.2
0 iframes    16 MB
20 iframes   519 MB
40 iframes   1007 MB
60 iframes   1487 MB
80 iframes   1967 MB
100 iframes  2449 MB
chromium 158.0.8127.18
0 iframes    15 MB
20 iframes   164 MB
40 iframes   167 MB
60 iframes   225 MB
80 iframes   229 MB
100 iframes  230 MB
```

WebKit grows by about 24 MB per removed iframe.

## Expected

WebKit stays flat, as Chromium does.

## Notes

- System WebKit (`WKWebView` with no inspector) running the same loop inside the page stays flat.
- The same Playwright WebKit build without `--inspector-pipe` (`pw_run.sh`, a page that runs the loop itself) stays flat.
- If Playwright does not send `Runtime.enable`, the footprint stays flat. In Vitest browser mode, `Console.enable` alone also keeps every realm.
- Navigating the iframe to `about:blank` before removal frees nothing.
- `InjectedScriptManager` keeps a strong reference to each global object it has seen, and `ConsoleMessage` keeps a `JSC::Strong<JSGlobalObject>`. Both are released for a frame only in `WebConsoleAgent::frameWindowDiscarded`. For a removed iframe, that cleanup seems to run on the child frame's own `FrameInspectorController` agents, which are not connected when the child shares the parent's frontend connection.

## Impact

Vitest browser mode runs each test file in a new iframe of one page. With WebKit, a suite of 175 files keeps about 5 GB in one WebContent process. On a 7 GB GitHub macOS runner it swaps and tests time out, unless the suite is split into shards that restart the browser.
