/** Where a file of public/ is. In the built page its address holds a mark of what is in it (vite.config.js), so that it can be kept for good (sw.js) and a new one is never mistaken for it. */
const MARKS = typeof __MARKS__ === 'undefined' ? {} : __MARKS__;
export const file = (name) => `./${name}${MARKS[name] ? `?${MARKS[name]}` : ''}`;
