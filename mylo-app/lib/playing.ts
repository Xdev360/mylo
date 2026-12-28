/* In a game, nothing drops in from the top: no banner, no buzz. The game hub
   and the chats are not a game; a table is (/games/chess, /games/rush ...). */
export const inGame = (path = typeof location === 'undefined' ? '' : location.pathname) => /^\/games\/[^/]+/.test(path);
