/**
 * Runs a change that can remove the button it came from. The keyboard focus
 * then goes to the item around it, and not back to the start of the page.
 */
export async function keepFocus(
  button: HTMLElement,
  change: () => Promise<unknown>,
) {
  const item = button.closest<HTMLElement>("li");
  const had = document.activeElement === button;
  await change();
  if (!had || !item) return;
  // After React drew the new state.
  setTimeout(() => {
    if (button.isConnected) return;
    item.tabIndex = -1;
    item.focus();
  }, 0);
}
