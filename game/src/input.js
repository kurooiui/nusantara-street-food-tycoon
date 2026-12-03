// Keyboard shortcuts. Space runs or pauses the day, N starts the next day,
// M mutes, H opens help, Esc pauses. All actions are also clickable buttons,
// so the game is fully playable with the mouse alone.
export const ACTION_RUN = 1;
export const ACTION_NEXT = 2;
export const ACTION_MUTE = 4;
export const ACTION_HELP = 8;

export function createInput() {
  let actions = 0;
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Space') {
      actions |= ACTION_RUN;
      event.preventDefault();
    } else if (event.code === 'KeyN') actions |= ACTION_NEXT;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'KeyH') actions |= ACTION_HELP;
    else if (event.code === 'Escape') actions |= ACTION_RUN;
  });
  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
