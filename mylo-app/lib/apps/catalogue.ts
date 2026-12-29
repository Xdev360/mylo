import type { Glass } from '@/components/apps/GlassIcon';
import type { CodeApp } from './unlocks';

/* Every app in the Store: what it is, who it's for and how you get it.
   What comes with Mylo (Vibe, Customise, Themes, Receipts) isn't here: it is
   already on everyone's Apps screen. Who can use each one lives in unlocks.ts. */
export type StoreApp = {
  id: Glass; title: string; tag: string; href: string; shelf: 'together' | 'focus' | 'move' | 'play';
  art?: string; tint?: string; preview?: string[];
  code?: CodeApp; group?: boolean; wide?: boolean; about: string; does: string[]; shots?: number;
};
export const STORE: StoreApp[] = [
  { id: 'breathe', title: 'Breathe', tag: 'Hold down and breathe', href: '/breathe', shelf: 'together', art: '/store/art-breathe.webp', code: 'breathe', group: true, shots: 2, about: 'Hold your thumb on the screen and Mylo breathes in. Let go and he breathes out. Do it alone before bed, or with your room at the same time.', does: ['Buzzes under your thumb as you breathe in, on Android', 'Four breaths to pick from, one to five minutes', 'Breathe together in the room, everyone in time'] },
  { id: 'resub', title: 'Resub', tag: 'Share a subscription, split the bill', href: '/apps/soon/resub', shelf: 'together', code: 'resub', group: true, shots: 2, about: 'One Netflix, one Spotify, a few friends. Friends ask to join, you let them in, and everyone sees who has paid.', does: ['Nobody joins until you say yes', 'Works out each person\u2019s share', 'Shows who has paid this month'] },
  { id: 'games', title: 'Games', tag: 'Hide and seek, chess, cards', href: '/games', shelf: 'play', art: '/hide/park-shot.webp', code: 'games', group: true, shots: 2, wide: true, about: 'Hide in a big house or a park at night while one of you hunts with a torch. Or play chess, cards and more in the chat.', does: ['Hide and seek in 3D, with your room or on your own', 'Chess, Scrabble, Chance and Mylo Cards', 'Keeps score between you'] },
  { id: 'challenges', title: 'Challenges', tag: 'Dare a friend', href: '/challenges', shelf: 'together', code: 'challenges', group: true, shots: 1, about: 'Pick a thing, pick your people and see who keeps it up.', does: ['Daily check-ins for everyone in it', 'Dares with a time limit', 'The loser does what you agreed'] },
  { id: 'journal', title: 'Journal', tag: 'One line about today', href: '/journal', shelf: 'focus', code: 'journal', shots: 2, about: 'How was today? Pick a mood, write a line and look back on it later.', does: ['Mood and a line a day', 'Nobody else can read it', 'See your week at a glance'] },
  { id: 'milestones', title: 'Milestones', tag: 'Big goals, one stop at a time', href: '/milestones', shelf: 'focus', art: '/store/art-milestones.webp', code: 'milestones', shots: 2, about: 'Break a big goal into stops on a path and give yourself something at each one.', does: ['A path for every goal', 'Dates and small rewards', 'Mylo walks it with you'] },
  { id: 'lift', title: 'Lift', tag: 'Pick a body part, get a workout', href: '/apps/soon/lift', shelf: 'move', art: '/store/art-lift.webp', tint: '#E4EAFF', code: 'lift', group: true, shots: 2, about: 'Tap the part of the body you want to train. Lift builds the workout, counts you through it and tells you when to rest.', does: ['12 workouts, 24 moves', 'Beeps so you don\u2019t have to look', 'Send one to your room and do it together'] },
  { id: 'stride', title: 'Stride', tag: 'Mylo runs while you walk or run', href: '/apps/soon/stride', shelf: 'move', art: '/store/art-stride.webp', code: 'stride', group: true, shots: 1, about: 'Track a walk or a run and see how your room is doing this week.', does: ['Distance, pace and your route', 'A weekly board for your room', 'You choose what to share'] },
  { id: 'focus', title: 'Focus', tag: 'Locks other apps while you work', href: '/focus', shelf: 'focus', code: 'focus', art: '/store/art-lock.webp', tint: '#FFF0CC', shots: 1, about: 'Pick a task and the apps that pull you away. They stay locked until you finish.', does: ['Works with your tasks', 'A short break when you need one', 'Your room can lock in with you'] },
  { id: 'comics', title: 'Comics', tag: 'Short Mylo manga', href: '/comics', shelf: 'play', art: '/store/art-comics.webp', tint: '#D8261C', about: 'Short manga about people trying to keep their word to themselves. The first chapter is still being drawn.', does: ['Short chapters you can read on the bus', 'Reads right to left, like manga should', 'Send a chapter to your room'] },
  { id: 'photo', title: 'Photo studio', tag: 'Pose your Mylo and take the picture', href: '/photo', shelf: 'play', about: 'Put your Mylo and your friends\u2019 in one picture, pose them and keep it.', does: ['Poses and backgrounds', 'Friends in the same picture', 'Share it to your story'] },
  { id: 'visits', title: 'Visits', tag: 'Have a friend over at your house', href: '/visits', shelf: 'together', about: 'Knock on a friend\u2019s door, or let them into yours, and hang out as your Mylos.', does: ['They knock, you let them in', 'Walk round the house together', 'Talk while you are there'] },
  { id: 'widgets', title: 'Widgets', tag: 'Mylo on your Home Screen', href: '/widgets', shelf: 'focus', about: 'See today, your streak and your room without opening the app.', does: ['Today at a glance', 'Your streak', 'Your Lock Screen too'] },
  { id: 'wake', title: 'Wake', tag: 'An alarm that gets you up', href: '/apps/soon/wake', shelf: 'focus', about: 'An alarm you have to earn your way out of. It needs the phone app, so it comes with that.', does: ['Type a line to turn it off', 'Your room sees who is up', 'Sounds that build slowly'] },
];
export const storeApp = (id: string) => STORE.find(a => a.id === id) ?? null;
/* What sits in the chat's + menu: apps made for two people or a whole room. */
export const GROUP_APPS = STORE.filter(a => a.group);
