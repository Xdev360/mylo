import type { Glass } from '@/components/apps/GlassIcon';
import type { CodeApp } from './unlocks';

/* Every app in the Store: what it is, who it's for and how you get it. */
export type StoreApp = {
  id: Glass; title: string; tag: string; href: string; shelf: 'together' | 'focus' | 'yours';
  code?: CodeApp; soon?: string; group?: boolean; about: string; does: string[]; shots?: number;
};
export const STORE: StoreApp[] = [
  { id: 'resub', title: 'Resub', tag: 'Share a subscription, split the bill', href: '/apps/soon/resub', shelf: 'together', code: 'resub', group: true, shots: 2, about: 'One Netflix, one Spotify, a few friends. Friends ask to join, you let them in, and everyone sees who has paid.', does: ['Nobody joins until you say yes', 'Works out each person\u2019s share', 'Shows who has paid this month'] },
  { id: 'games', title: 'Games', tag: 'Chess, Mylo Cards and more with your room', href: '/games', shelf: 'together', code: 'games', group: true, shots: 2, about: 'Start a game in the chat and play it right there with your friends.', does: ['Chess, Scrabble, Chance and Mylo Cards', 'Play in a room or one to one', 'Keeps score between you'] },
  { id: 'challenges', title: 'Challenges', tag: 'Dare a friend, or run one together', href: '/challenges', shelf: 'together', code: 'challenges', group: true, shots: 1, about: 'Pick a thing, pick your people and see who keeps it up.', does: ['Daily check-ins for everyone in it', 'Dares with a time limit', 'The loser does what you agreed'] },
  { id: 'vibe', title: 'Vibe', tag: 'A quiet feed for your friends', href: '/feed', shelf: 'together', about: 'Post a thought or up to ten photos. Only people you know, no strangers.', does: ['Photos, thoughts and stories', 'React and reply', 'Friends only'] },
  { id: 'journal', title: 'Journal', tag: 'One line about today', href: '/journal', shelf: 'focus', code: 'journal', shots: 2, about: 'How was today? Pick a mood, write a line and look back on it later.', does: ['Mood and a line a day', 'Nobody else can read it', 'See your week at a glance'] },
  { id: 'milestones', title: 'Milestones', tag: 'Big goals, one stop at a time', href: '/milestones', shelf: 'focus', code: 'milestones', shots: 1, about: 'Break a big goal into stops on a path and give yourself something at each one.', does: ['A path for every goal', 'Dates and small rewards', 'Mylo walks it with you'] },
  { id: 'lift', title: 'Lift', tag: 'Follow-along workouts with a timer', href: '/apps/soon/lift', shelf: 'focus', code: 'lift', group: true, shots: 2, about: 'Press start and copy the figure. The timer runs, the rest starts by itself and the next move comes up.', does: ['12 workouts, 24 moves', 'Beeps so you don\u2019t have to look', 'Send one to your room and do it together'] },
  { id: 'stride', title: 'Stride', tag: 'Walks and runs, with a room board', href: '/apps/soon/stride', shelf: 'focus', code: 'stride', group: true, shots: 1, about: 'Track a walk or a run and see how your room is doing this week.', does: ['Distance, pace and your route', 'A weekly board for your room', 'You choose what to share'] },
  { id: 'focus', title: 'Focus', tag: 'A timer for one thing', href: '/focus', shelf: 'focus', shots: 1, about: 'Pick one thing, start the timer and leave the rest.', does: ['Works with your tasks', 'Breaks when you need them', 'Counts towards your day'] },
  { id: 'wake', title: 'Wake', tag: 'An alarm that gets you up', href: '/apps/soon/wake', shelf: 'focus', soon: 'Comes with the phone app', about: 'An alarm you have to earn your way out of. It needs the phone app, so it comes with that.', does: ['Type a line to turn it off', 'Your room sees who is up', 'Sounds that build slowly'] },
  { id: 'customise', title: 'Customise', tag: 'Dress your Mylo', href: '/mylo', shelf: 'yours', shots: 1, about: 'Colours, faces, outfits and animal skins. Your friends see your Mylo everywhere.', does: ['Animal skins and outfits', 'Build your own face', 'Shows in every room'] },
  { id: 'themes', title: 'Themes', tag: 'Change how the whole app looks', href: '/themes', shelf: 'yours', shots: 1, about: 'Eighteen looks for the app, each in light and dark. Chat bubbles have their own styles too.', does: ['Beach, forest, winter and more', 'Light and dark for each', 'Bubble styles in chat settings'] },
  { id: 'receipts', title: 'Receipts', tag: 'Your week on a receipt', href: '/receipts', shelf: 'yours', about: 'What you did this week, printed on a receipt you can post.', does: ['Your week, month or year', 'Turn it into a story', 'Private until you share it'] }
];
export const storeApp = (id: string) => STORE.find(a => a.id === id) ?? null;
/* What sits in the chat's + menu: apps made for two people or a whole room. */
export const GROUP_APPS = STORE.filter(a => a.group);
