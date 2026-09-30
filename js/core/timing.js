"use strict";

// One small timing contract for loading, cut-scenes and timed choices.
// Story beats may still override a value when a specific moment needs it.
window.GuiweiTiming = Object.freeze({
  loading: Object.freeze({
    minimumMs: 500,
    progressSettleMs: 360,
    requestTimeoutMs: 12000,
    requestAttempts: 2,
  }),
  cg: Object.freeze({
    defaultStepMs: 1800,
    minimumExplicitStepMs: 700,
    firstViewGuardMs: 700,
    replayGuardMs: 450,
    crossfadeMs: 0,
    longPressMs: 620,
    rapidStepMs: 700,
  }),
  choice: Object.freeze({
    minimumSeconds: 10,
    assistScale: 1.45,
  }),
});
