// When something goes wrong: the game goes on if it can, and if not, it says so.
/** The graphics. Where a browser has none that are good enough, it says so before it gives up. */
export function graphics(make, say) {
  try { return make(); } catch (e) { say('This game needs WebGL 2, and this browser does not have it or has turned it off. Try another browser, or update this one.'); throw e; }
}
/** The loop of the game. A browser asks for no more pictures after one that failed, and the game would stand still forever because of one mistake.
 *  Here the next picture is drawn all the same. If they go on failing for more than a second, `out(mistake)` leaves the place where one is, and if that does not help either, `sorry()`. */
export function steady(frame, out, sorry, clock = () => performance.now()) {
  let bad = 0, last = '', since = 0, did = 0;
  return (...a) => {
    try { frame(...a); bad = did = 0; } catch (e) {
      if (last !== (last = String(e))) console.error(e);
      const now = clock(); if (!bad++) since = now;
      try { if (!did && bad >= 20 && now - since > 1200) { did = 1; out(e); } else if (did === 1 && bad >= 60 && now - since > 4000) { did = 2; sorry(); } } catch (e2) { console.error(e2); }
    }
  };
}
