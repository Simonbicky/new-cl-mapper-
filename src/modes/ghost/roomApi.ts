// Lets the Ghost controls move the 3D camera and save a picture.
export const roomApi: { look?: (v: "round" | "above" | "kit") => void; save?: () => Promise<boolean> } = {};
