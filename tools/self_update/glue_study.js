// ⟳ Self-update glue for Paulina's Study Buddy (the study page; the family Health Monitor has its own glue).
suStart({prefix: 'sb_', version: APP_VERSION, hosted: HOSTED, ours: OURS, newer: abNewer, latest: () => AB.latest,
  save: () => save(), busy: () => typeof REC !== 'undefined' && !!REC, swUpdate: () => (swReg ? swReg.update() : null),
  merge: (k, a, b) => (k === KEY ? JSON.stringify(mergeState(JSON.parse(a), JSON.parse(b))) : null), mount: 'abMsg'});
