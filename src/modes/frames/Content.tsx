import type { ColourFill } from "../../store/session";

export const colourCss = (c: ColourFill) =>
  c.style === "linear" ? `linear-gradient(${c.angle}deg, ${c.a}, ${c.b})` : c.style === "radial" ? `radial-gradient(circle, ${c.a}, ${c.b})` : c.a;

export const defaultColour = (): ColourFill => ({ style: "solid", a: "#3e63dd", b: "#8e4ec6", angle: 135 });
