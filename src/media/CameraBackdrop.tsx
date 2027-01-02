import { useEffect, useRef, useSyncExternalStore } from "react";
import { onWebcam, startWebcam, holdCamera, webcam } from "./webcam";

/** The live camera picture, filling the stage. */
export function CameraBackdrop({ fit, dim }: { fit: "fit" | "fill"; /** The room's lights down, 0–1. */ dim?: number }) {
  const cam = useSyncExternalStore(onWebcam, webcam), ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { const letGo = holdCamera(); if (webcam().status === "off") startWebcam(); return letGo; }, []);
  useEffect(() => { const v = ref.current; if (v && v.srcObject !== cam.stream) { v.srcObject = cam.stream; if (cam.stream) v.play().catch(() => {}); } }, [cam.stream]);
  return (
    <div className="map-bg">
      <video ref={ref} muted playsInline autoPlay style={{ filter: dim ? `brightness(${1 - dim * 0.85})` : undefined, width: "100%", height: "100%", display: "block", objectFit: fit === "fit" ? "contain" : "cover", transform: cam.mirror ? "scaleX(-1)" : undefined }} />
      {cam.status !== "on" && <button className="cam-start edit-only" disabled={cam.status === "starting"} onPointerDown={(e) => e.stopPropagation()} onClick={() => startWebcam()}>{cam.status === "starting" ? cam.message : <>{cam.message || "The camera is off."} <b>Start camera</b></>}</button>}
    </div>
  );
}
