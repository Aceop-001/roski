import { Easing, interpolate } from "remotion";

/** Long-tail arrival (entrances) and a shorter accelerating exit, per the motion brief. */
export const ARRIVE = Easing.bezier(0.16, 1, 0.3, 1);
export const LEAVE = Easing.bezier(0.7, 0, 0.84, 0);
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/** 0→1 between two frames with the arrival ease. */
export const prog = (frame: number, from: number, to: number, easing = ARRIVE) => interpolate(frame, [from, to], [0, 1], { ...clamp, easing });
