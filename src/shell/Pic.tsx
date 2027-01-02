/** The app's small drawings, one line weight throughout. They look the same on every device, which emoji don't. */
const D = {
  confetti: "M4 20l4.5-11 6.5 6.5zM14 4c1 1 1 2 0 3M18 3v.01M20 8v.01M16 10c1.5-1.5 3-1 4.5-.5M12 7v.01",
  drop: "M12 2.5l2 5.5 5-3-2.5 5 5.5 2-5.5 2 2.5 5-5-3-2 5.5-2-5.5-5 3 2.5-5-5.5-2 5.5-2-2.5-5 5 3z",
  kick: "M4 10a8 3.2 0 1 0 16 0a8 3.2 0 1 0-16 0M4 10v7a8 3.2 0 0 0 16 0v-7M15 7.5L20 3",
  eyes: "M2.5 12a4.5 5.5 0 1 0 9 0a4.5 5.5 0 1 0-9 0M12.5 12a4.5 5.5 0 1 0 9 0a4.5 5.5 0 1 0-9 0M8 13.5v.01M18 13.5v.01",
  mic: "M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7",
  camera: "M3 7h4l2-3h6l2 3h4v12H3zM8.5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0",
  ruler: "M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l2.5 2.5M13 6l2 2",
  sun: "M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7",
  move: "M2.5 9c3-3 5 3 8 0s5-3 8 0M5.5 15c3-3 5 3 8 0s5-3 8 0",
  note: "M9 18V5l10-2v12M4 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M14 15a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0",
  touch: "M9 11V5.5a1.8 1.8 0 0 1 3.6 0V11l5.400 1.3c1.5.4 2 1.5 1.7 3L18.5 21H10l-4.5-6c-.8-1.2.8-2.6 2-1.5L9 15",
  button: "M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0",
  turn: "M19.5 12a7.5 7.5 0 1 1-2.6-5.7M19.5 3v4.5H15", resize: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7", copy: "M8 8h12v12H8zM4 16V4h12", bin: "M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5",
  eye: "M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7s-7-2-10-7M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0", hidden: "M3 3l18 18M10 5.2c4.5-.8 8.5 1.3 12 6.8-1 1.7-2.2 3-3.400 4M6 7.5C4.5 8.6 3.2 10 2 12c3.5 5.7 8 8 12.5 6.6",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3", open: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.8-1",
  grip: "M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01", star: "M12 3l2.7 5.8 6.3.8-4.6 4.400 1.2 6.3-5.6-3.100-5.6 3.100 1.2-6.3L3 9.6l6.3-.8z",
  zoom: "M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M15.5 15.5L21 21M10.5 8v5M8 10.5h5", person: "M9 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0M5 21v-3a6 6 0 0 1 12 0v3",
  box: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9", phone: "M7 3h10v18H7zM11 18h2", projector: "M3 8h18v9H3zM13 12.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M6 17v2M18 17v2M6 12h3", sofa: "M5 11V7h14v4M3 11h3v4h12v-4h3v7H3zM5 18v2M19 18v2", chair: "M7 3v9h10M7 12v9M17 12v9M7 16h10",
} as const;
export type PicId = keyof typeof D;
export const Pic = ({ id, size = 20, fill }: { id: PicId; size?: number; fill?: boolean }) => (
  <svg className="pic" viewBox="0 0 24 24" width={size} height={size} fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={id === "grip" ? 2.6 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={D[id]} /></svg>
);
