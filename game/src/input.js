// Senja Speedway — keyboard and mouse input.
// Arrow keys / WASD drive, Enter confirms, P pauses, M mutes, R restarts
// from the results screen. Menu buttons are real DOM buttons so a mouse
// click starts the race too. Actions are consumed once (edge-triggered).
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const DRIVE_KEYS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

export function createInput() {
  const held = { up: false, down: false, left: false, right: false };
  let actions = 0;

  function onKeyDown(event) {
    const drive = DRIVE_KEYS[event.code];
    if (drive) {
      held[drive] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'Space') {
      // Space confirms on menus and brakes on the road: the confirm
      // action is a no-op mid-race, so one key does both jobs.
      actions |= ACTION_CONFIRM;
      held.down = true;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
    } else if (event.code === 'KeyR') {
      actions |= ACTION_RESTART;
    }
  }

  function onKeyUp(event) {
    const drive = DRIVE_KEYS[event.code];
    if (drive) held[drive] = false;
    if (event.code === 'Space') held.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    /** -1..1 steering and throttle held this frame. */
    drive() {
      return {
        steer: (held.left ? -1 : 0) + (held.right ? 1 : 0),
        throttle: (held.up ? 1 : 0) + (held.down ? -1 : 0),
      };
    },
    /** Actions pressed since the last call; each is reported once. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    pressConfirm() {
      actions |= ACTION_CONFIRM;
    },
    releaseAll() {
      held.up = false;
      held.down = false;
      held.left = false;
      held.right = false;
    },
  };
}
