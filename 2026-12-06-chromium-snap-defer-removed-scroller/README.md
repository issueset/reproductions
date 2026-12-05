# Chromium: removing a snap container during its touch snap animation defers snap after layout for the whole page

A one-finger touch swipe on a `scroll-snap-type: x mandatory` container ends with a compositor snap animation. If the page removes the container before that animation ends, Blink stops running snap after layout for the whole page, and never runs it again until the page reloads:

- A different snap container no longer snaps when its `scroll-snap-type` changes from `none` to `x mandatory`.
- Later touch swipes on other containers do not end it.
- A new same-origin document in an iframe has the same problem.

Live page: https://issueset.github.io/reproductions/2026-12-06-chromium-snap-defer-removed-scroller/

## Manual steps

1. Open the live page on a touch screen, or in DevTools device mode (touch emulation).
2. Swipe the box horizontally. The page removes the box 50 ms after `touchend`.
3. The status line checks every 250 ms whether a snap container snaps at the next layout after `scroll-snap-type` turns on. It turns to "DEFERRED" and stays so.
4. Click "Reload the frame": the new frame document also reports "DEFERRED".

Controls: `?remove=1000` removes the box 1000 ms after `touchend`, `?remove=never` keeps it. Both stay "works".

## Automated steps

```sh
pnpm install
pnpm build
pnpm repro
```

`repro.mjs` serves `dist/`, sends the swipe with CDP `Input.dispatchTouchEvent` through Playwright, and prints one line for each removal delay. `output.txt` holds the output (headless shell; `HEADED=1 pnpm repro` with full Chromium gives the same result):

```
Chromium 158.0.8127.18
remove=0        before=true 2s-after-swipe=false after-a-second-swipe=false 7s-later=false reloaded-frame=false
remove=50       before=true 2s-after-swipe=false after-a-second-swipe=false 7s-later=false reloaded-frame=false
remove=1000     before=true 2s-after-swipe=true after-a-second-swipe=true 7s-later=true reloaded-frame=true
remove=never    before=true 2s-after-swipe=true after-a-second-swipe=true 7s-later=true reloaded-frame=true
```

## Expected

Snap after layout runs again once the gesture ends, whether or not the scroller still exists.

## Actual

When the scroller is removed during its snap animation, snap after layout stays deferred for every document of the page.

## Cause (from reading the source at `3956ba44374c`)

1. After the swipe, `cc::InputHandler` animates the scroller to its snap position. The animation targets are stored in `snap_animation_data_map_` ([`EnsureSnapAnimationData`](https://github.com/chromium/chromium/blob/3956ba44374c67bf20f340276fc774ccd29278d6/cc/input/input_handler.cc#L2866-L2868)).
2. An entry is erased only in `InputHandler::ScrollEnd` for that node ([L677](https://github.com/chromium/chromium/blob/3956ba44374c67bf20f340276fc774ccd29278d6/cc/input/input_handler.cc#L677), [L725](https://github.com/chromium/chromium/blob/3956ba44374c67bf20f340276fc774ccd29278d6/cc/input/input_handler.cc#L725)). When the node is removed during the animation, that does not happen, and the entry keeps its targets.
3. [`InputHandler::IsCurrentlyScrolling()`](https://github.com/chromium/chromium/blob/3956ba44374c67bf20f340276fc774ccd29278d6/cc/input/input_handler.cc#L1633-L1650) returns true while any entry has targets. Each commit copies it to [`commit_data->is_scroll_active`](https://github.com/chromium/chromium/blob/3956ba44374c67bf20f340276fc774ccd29278d6/cc/trees/layer_tree_host_impl.cc#L5185-L5186), and [`WebFrameWidgetImpl::UpdateCompositorScrollState`](https://github.com/chromium/chromium/blob/3956ba44374c67bf20f340276fc774ccd29278d6/third_party/blink/renderer/core/frame/web_frame_widget_impl.cc#L1675-L1677) stores it in `is_scroll_gesture_active_`.
4. [`LocalFrameView::ShouldDeferLayoutSnap()`](https://github.com/chromium/chromium/blob/3956ba44374c67bf20f340276fc774ccd29278d6/third_party/blink/renderer/core/frame/local_frame_view.cc#L3165-L3175) returns `LocalRootFrameWidget()->IsScrollGestureActive()`, so [`ExecutePendingSnapUpdates`](https://github.com/chromium/chromium/blob/3956ba44374c67bf20f340276fc774ccd29278d6/third_party/blink/renderer/core/frame/local_frame_view.cc#L6265-L6274) never calls `SnapAfterLayout`. The widget belongs to the local root, so same-origin frames share the state.

## Where it shows up

Vitest browser mode runs many test files in one page, each in a new same-origin iframe. One test that swipes a pager with CDP touch and unmounts it at the end made unrelated drag tests in later files fail. In an app, a view that is removed right after a swipe (a "swipe back" that pops a page) has the same effect on every snap container afterwards.
