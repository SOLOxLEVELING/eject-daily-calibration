import type { RoomId } from './types';

export const ROOM_STORY: Record<
  RoomId,
  { entry: string; hint: string; success: string }
> = {
  display: {
    entry: 'The game’s gone quiet. I can’t even hear myself.',
    hint: 'Those markings only show when I raise the light.',
    success: 'There you are.',
  },
  audio: {
    entry: 'Something in here is listening.',
    hint: 'Unmute, tune to 55–75, and activate. Then mute to cross.',
    success: 'The signal is latched. Now I need a silent crossing.',
  },
  controls: {
    entry: "It doesn't recognize my input.",
    hint: 'The terminal says K. My controls say E.',
    success: 'It listened.',
  },
  frame: {
    entry: 'Even the border feels solid.',
    hint: "What if the window wasn't a window?",
    success: 'The room got bigger.',
  },
  crosstalk: {
    entry: 'One system is talking over the other.',
    hint: 'Reveal the receiver. Cross unseen in the dark. Then tune the relay.',
    success: 'They can finally hear each other.',
  },
  finale: {
    entry: "It's still counting me as zero.",
    hint: 'The gate is reading my settings right now.',
    success: 'Look again.',
  },
};
