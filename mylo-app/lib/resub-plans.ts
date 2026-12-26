/* What Resub can split: the service, its plans, what each gives you, and how
   sharing works. Prices are what each service or its Nigerian listing showed
   when last checked (CHECKED); the admin can change the amount to what they
   were really charged. Naira where the service sells in naira, else dollars.

   share: 'family'  the plan is made for several people, each on their own account
          'house'   one account with several screens, for people who live together
          'each'    one person per account: everyone in the plan gets their own */
export const CHECKED = 'December 2026';
export const PER_DOLLAR = 1388;            // official rate, 7 Dec 2026
export type Plan = { id: string; name: string; price: number; cur: 'NGN' | 'USD'; gives: string[]; share: 'family' | 'house' | 'each'; max: number; from?: boolean };
export type Service = { id: string; name: string; bg: string; about: string; note?: string; plans: Plan[]; mark: number };

export const SERVICES: Service[] = [
  { id: 'netflix', name: 'Netflix', bg: '#E50914', mark: .5, about: 'Films and series', note: 'Netflix wants people outside your home added as extra members, \u20a62,500 each.', plans: [
    { id: 'mobile', name: 'Mobile', price: 2500, cur: 'NGN', gives: ['Phone or tablet only', '1 screen at a time'], share: 'house', max: 1 },
    { id: 'basic', name: 'Basic', price: 4000, cur: 'NGN', gives: ['TV, laptop and phone', '1 screen at a time'], share: 'house', max: 1 },
    { id: 'standard', name: 'Standard', price: 6500, cur: 'NGN', gives: ['Full HD', '2 screens at a time', '1 extra member allowed'], share: 'house', max: 3 },
    { id: 'premium', name: 'Premium', price: 8500, cur: 'NGN', gives: ['4K and HDR', '4 screens at a time', '2 extra members allowed'], share: 'house', max: 6 }
  ] },
  { id: 'youtube', name: 'YouTube Premium', bg: '#FF0033', mark: .62, about: 'YouTube without ads', plans: [
    { id: 'one', name: 'Individual', price: 1700, cur: 'NGN', gives: ['No ads, plays in the background', 'YouTube Music included'], share: 'each', max: 12 },
    { id: 'family', name: 'Family', price: 2800, cur: 'NGN', gives: ['You and 5 others, own accounts', 'YouTube Music included'], share: 'family', max: 6 }
  ] },
  { id: 'spotify', name: 'Spotify', bg: '#1DB954', mark: .62, about: 'Music and podcasts', plans: [
    { id: 'one', name: 'Individual', price: 1600, cur: 'NGN', gives: ['No ads', 'Download and play offline'], share: 'each', max: 12 },
    { id: 'duo', name: 'Duo', price: 2100, cur: 'NGN', gives: ['2 accounts', 'For two people who live together'], share: 'family', max: 2 },
    { id: 'family', name: 'Family', price: 2500, cur: 'NGN', gives: ['Up to 6 accounts', 'For people who live together'], share: 'family', max: 6 },
    { id: 'student', name: 'Student', price: 800, cur: 'NGN', gives: ['For verified students', 'No ads, offline'], share: 'each', max: 12 }
  ] },
  { id: 'prime', name: 'Prime Video', bg: '#1399FF', mark: .72, about: 'Films, series and originals', plans: [
    { id: 'one', name: 'Prime Video', price: 2300, cur: 'NGN', gives: ['Films, series and originals', 'Several profiles on one account'], share: 'house', max: 3 }
  ] },
  { id: 'disney', name: 'Disney+', bg: '#0C2A7A', mark: .74, about: 'Disney, Pixar, Marvel, Star Wars', note: 'US prices. Check it is sold in your country first.', plans: [
    { id: 'ads', name: 'With ads', price: 12.49, cur: 'USD', gives: ['Everything, with ads'], share: 'house', max: 4 },
    { id: 'premium', name: 'Premium', price: 21.49, cur: 'USD', gives: ['No ads', 'Downloads'], share: 'house', max: 4 }
  ] },
  { id: 'apple', name: 'Apple One', bg: '#111114', mark: .54, about: 'Music, TV, Arcade and iCloud+', note: 'US prices. Your App Store shows the price where you live.', plans: [
    { id: 'one', name: 'Individual', price: 21.95, cur: 'USD', gives: ['Music, TV, Arcade', '50 GB iCloud+'], share: 'each', max: 12 },
    { id: 'family', name: 'Family', price: 27.95, cur: 'USD', gives: ['Music, TV, Arcade', '200 GB iCloud+', 'Up to 6 people'], share: 'family', max: 6 },
    { id: 'premier', name: 'Premier', price: 39.95, cur: 'USD', gives: ['Adds News+ and Fitness+', '2 TB iCloud+', 'Up to 6 people'], share: 'family', max: 6 }
  ] },
  { id: 'claude', name: 'Claude', bg: '#D97757', mark: .6, about: 'AI for writing, work and code', plans: [
    { id: 'pro', name: 'Pro', price: 29900, cur: 'NGN', gives: ['More use than Free', 'For everyday work'], share: 'each', max: 12 },
    { id: 'max', name: 'Max', price: 100, cur: 'USD', gives: ['Much more use than Pro', 'For long, heavy days'], share: 'each', max: 12 },
    { id: 'team', name: 'Team', price: 25, cur: 'USD', gives: ['One bill, a seat for each person', 'Shared projects', 'From 2 people'], share: 'each', max: 12 }
  ] },
  { id: 'chatgpt', name: 'ChatGPT', bg: '#0D0D0D', mark: .6, about: 'AI chat, images and research', plans: [
    { id: 'go', name: 'Go', price: 7000, cur: 'NGN', gives: ['More than Free', 'May show ads'], share: 'each', max: 12 },
    { id: 'plus', name: 'Plus', price: 31500, cur: 'NGN', gives: ['Stronger thinking and research', 'For daily use'], share: 'each', max: 12 },
    { id: 'pro', name: 'Pro', price: 144900, cur: 'NGN', from: true, gives: ['The highest limits', 'For heavy use'], share: 'each', max: 12 }
  ] },
  { id: 'grok', name: 'Grok', bg: '#000000', mark: .58, about: 'AI inside X', note: 'Sold as part of the X subscription.', plans: [
    { id: 'plus', name: 'Plus', price: 8, cur: 'USD', gives: ['Grok with higher limits', 'X subscriber perks'], share: 'each', max: 12 },
    { id: 'premium', name: 'Premium', price: 30, cur: 'USD', gives: ['More Grok', 'For daily use'], share: 'each', max: 12 },
    { id: 'super', name: 'Super', price: 100, cur: 'USD', gives: ['The most Grok before Ultra'], share: 'each', max: 12 }
  ] }
];
export const inNaira = (p: Plan) => (p.cur === 'NGN' ? p.price : Math.round((p.price * PER_DOLLAR) / 100) * 100);
export const priceText = (p: Plan) => `${p.from ? 'from ' : ''}${p.cur === 'NGN' ? `\u20a6${p.price.toLocaleString('en-NG')}` : `$${p.price % 1 ? p.price.toFixed(2) : p.price}`}`;
export const shareText = (p: Plan) => (p.share === 'each' ? 'One account per person. Everyone gets their own.' : p.share === 'family' ? `Made for sharing, up to ${p.max} people.` : p.max === 1 ? 'One screen, so best for one person.' : 'One account. Best for people who live together.');
