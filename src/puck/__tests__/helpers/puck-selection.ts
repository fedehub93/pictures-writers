/**
 * Puck's canvas attaches a native `click` listener to the block root and calls
 * `stopPropagation()` there (see `DraggableComponent` in `@puckeditor/core`),
 * so the click never bubbles to the React root container where a normal
 * `onClick` would run. This helper reproduces that listener on the element the
 * block hands to Puck's `dragRef`, which is what the editor does on mount.
 */
export function mimicPuckSelection(blockRoot: Element) {
  blockRoot.addEventListener("click", (event) => {
    event.stopPropagation();
  });
}
