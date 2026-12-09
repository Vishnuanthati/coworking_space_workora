/** Shared timings in seconds. Keep product feedback faster than storytelling. */
export const motionTokens = {
  feedback: 0.16,
  interface: 0.24,
  entrance: 0.55,
  stagger: 0.07,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  spring: { type: "spring" as const, stiffness: 320, damping: 28 },
}
