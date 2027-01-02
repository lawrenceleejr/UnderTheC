// When something goes wrong: the game goes on if it can, and if not, it says so.
/** The graphics. Where a browser has none that are good enough, it says so before it gives up. */
export function graphics(make, say) {
  try { return make(); } catch (e) { say('This game needs WebGL 2, and this browser does not have it or has turned it off. Try another browser, or update this one.'); throw e; }
}
/** The loop of the game. A browser asks for no more pictures after one that failed, and the game would stand still forever because of one mistake.
 *  Here the next picture is drawn all the same. If they go on failing, `out(mistake)` leaves the place where one is, and if that does not help either, `sorry()`. */
export function steady(frame, out, sorry) {
  let bad = 0, last = '';
  return (...a) => {
    try { frame(...a); bad = 0; } catch (e) {
      if (last !== (last = String(e))) console.error(e);
      try { if (++bad === 20) out(e); else if (bad === 60) sorry(); } catch (e2) { console.error(e2); }
    }
  };
}
