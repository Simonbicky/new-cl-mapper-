// Two asks in one Gemini chat: (1) face selfie → full-body 1920s passenger picture, (2) that picture → ghost video.
const ACTIONS = {
  walk: "walks slowly from left to right as if along a station platform, then fades away",
  wave: "stands still, looks up, gives one slow wave goodbye, then fades away",
  bench: "sits down as if on an invisible railway bench, looks along the line, then fades away",
  tip: "tips their hat politely, then turns and fades away",
} as const;
export type Action = keyof typeof ACTIONS;
export const ACTION_LABELS: Record<Action, string> = { walk: "Walk the platform", wave: "Wave goodbye", bench: "Sit on the bench", tip: "Tip the hat" };

/** Ask 1: build the body. Works from a face-only selfie. */
export function bodyPrompt() {
  return [
    "Using this person's face, create a full-body photo of them as a 1920s railway passenger at Ardee station, Ireland.",
    "Keep their face recognisable. Dress them in 1920s clothing that suits them (flat cap, three-piece suit and long overcoat with a leather suitcase, or a cloche hat, drop-waist dress and long coat).",
    "Standing, facing the camera, head to toe in frame with space above the head and below the feet.",
    "Pure black background, no floor, no shadows, nothing else in the picture. Soft light from the front so the clothes are clearly visible. Portrait shape.",
  ].join(" ");
}

/** Ask 2: animate the picture Gemini just made. */
export function geminiPrompt(action: Action) {
  return [
    `Turn this picture into a video: the 1920s passenger ${ACTIONS[action]}. This is a ghost at the old Ardee railway station.`,
    "Pure black background the whole time, with no other people, objects, floor or scenery.",
    "Full body visible at all times, feet never cropped. Pale, softly glowing, slightly see-through, like a ghost.",
    "Slow, gentle movement. No text.",
  ].join(" ");
}
