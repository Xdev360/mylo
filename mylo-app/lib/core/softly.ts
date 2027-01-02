/* The short line on the note of the day, one for each day of the year in turn. */
const SOFTLY = ['Start with the easy one.', 'One at a time is fine.', 'Do the one you are avoiding first.', 'Ten minutes is a start.', 'Nobody is watching. Well, your friends are.', 'Small still counts.', 'Future you says thanks.'];
export const dayOfYear = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
export const softly = () => SOFTLY[dayOfYear() % SOFTLY.length];
