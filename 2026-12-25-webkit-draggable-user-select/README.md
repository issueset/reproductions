# WebKit: wrong `caretRangeFromPoint` result inside `draggable="true"`

In an editable area, `caretRangeFromPoint` returned a position outside a `draggable="true"` element when the coordinates were on its text. Safari 17.0 fixed this.

An `<a href>` is draggable by default, but it was not affected.

| Playwright | WebKit build | Rolled into Playwright | `draggable="true"` | `<a href>` |
| --- | --- | --- | --- | --- |
| 1.30.0 | 1767 | | outside | inside |
| 1.33.0 | 1837 | | outside | inside |
| 1.34.0 | 1848 | 2023-05-16 | outside | inside |
| 1.35.0 | 1860 | 2023-06-05 | inside | inside |
| 1.40.0 | 1944 | | inside | inside |
| 1.60.0 | 2287 | | inside | inside |

## Cause

WebKit added `-webkit-user-select: none` to every `draggable="true"` element. Text with that style is not a valid caret position, so WebKit moved the caret to the nearest valid position outside the element.

[1605f4d](https://github.com/WebKit/WebKit/commit/1605f4df0c4bbf4b276dd70343a3f1026a72e3d6) (2023-05-24, [bug 234716](https://bugs.webkit.org/show_bug.cgi?id=234716)) removed the style.

## How the version was found

1. Run `probe.mjs` on old Playwright WebKit builds. I used the Linux builds on Ubuntu 22.04, because the macOS builds from that time are no longer available. See `output.txt`.

   ```sh
   npm install playwright@1.34.0
   npx playwright install --with-deps webkit
   node probe.mjs
   ```

2. Read the history of `HTMLElement.cpp` between the last bad build and the first good build. This gives commit 1605f4d.
3. Run `./bisect-tags.sh` to search the WebKit release tags for the change. See `bisect-output.txt`. The last tag with the bug is `WebKit-7616.1.14`, and the first fixed tag is `WebKit-7616.1.17`.
4. Map the tags to Safari versions. [Safari 17.0](https://developer.apple.com/documentation/safari-release-notes/safari-17-release-notes) is build 19616.1.27, so it has the fix. The last 7615 tag, from the Safari 16 branch, does not.

I did not run Safari 16 or Safari 17.0 itself.
