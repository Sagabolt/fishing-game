// Senja di Dermaga — species, rarity and upgrade data.
// Depth bands are fractions of the water column: 0 = surface, 1 = seabed.
export const RARITY = [
  { name: 'Common', color: '#b8c7ce', stars: 1 },
  { name: 'Uncommon', color: '#7fd08a', stars: 2 },
  { name: 'Rare', color: '#5ab0ff', stars: 3 },
  { name: 'Epic', color: '#c07dff', stars: 4 },
  { name: 'Legendary', color: '#ffc94d', stars: 5 },
];

// time: 'day' | 'dusk' | 'night' | 'any' — when the species is most active.
export const SPECIES = [
  { id: 'sardine', name: 'Silver Sardine', rarity: 0, depth: [0.05, 0.3], size: [12, 24], value: 6, strength: 0.5, speed: 46, color: '#cfe3ea', fin: '#7fa6b5', time: 'any', blurb: 'A glittering handful of the shallows.' },
  { id: 'mackerel', name: 'Striped Mackerel', rarity: 0, depth: [0.1, 0.45], size: [22, 42], value: 11, strength: 0.8, speed: 58, color: '#8fc3c9', fin: '#3f7d8c', time: 'day', blurb: 'Fast, striped, and always hungry.' },
  { id: 'snapper', name: 'Red Snapper', rarity: 1, depth: [0.35, 0.65], size: [30, 58], value: 24, strength: 1.1, speed: 40, color: '#e07a5f', fin: '#b34a38', time: 'dusk', blurb: 'The warung pays well for this blush.' },
  { id: 'grouper', name: 'Reef Grouper', rarity: 1, depth: [0.6, 0.9], size: [38, 74], value: 34, strength: 1.5, speed: 26, color: '#a98a5b', fin: '#6e5836', time: 'any', blurb: 'Slow, heavy, and stubborn as coral.' },
  { id: 'mahi', name: 'Mahi-Mahi', rarity: 2, depth: [0.08, 0.4], size: [55, 105], value: 55, strength: 1.7, speed: 72, color: '#7fd069', fin: '#2e8b6e', time: 'day', blurb: 'A green-gold rocket near the surface.' },
  { id: 'tuna', name: 'Yellowfin Tuna', rarity: 2, depth: [0.3, 0.7], size: [60, 130], value: 72, strength: 2.1, speed: 66, color: '#4a7fb5', fin: '#f2c14e', time: 'day', blurb: 'Pure muscle. Hold on tight.' },
  { id: 'barracuda', name: 'Barracuda', rarity: 2, depth: [0.2, 0.55], size: [50, 110], value: 64, strength: 1.9, speed: 84, color: '#9db4bd', fin: '#546e7a', time: 'dusk', blurb: 'Teeth first, questions later.' },
  { id: 'koi', name: 'Golden Koi', rarity: 3, depth: [0.15, 0.5], size: [35, 70], value: 180, strength: 1.4, speed: 38, color: '#ffb703', fin: '#fb8500', time: 'dusk', blurb: 'Luck itself, wearing scales.' },
  { id: 'eel', name: 'Moon Eel', rarity: 3, depth: [0.55, 0.92], size: [70, 140], value: 165, strength: 2.0, speed: 44, color: '#b8a9e8', fin: '#6c5bb5', time: 'night', blurb: 'It only rises when the moon does.' },
  { id: 'lantern', name: 'Lanternfish', rarity: 3, depth: [0.7, 0.97], size: [18, 36], value: 150, strength: 1.2, speed: 34, color: '#5e7fb8', fin: '#ffd166', time: 'night', blurb: 'Carries its own little lamp.' },
  { id: 'king', name: 'King Mackerel', rarity: 4, depth: [0.25, 0.6], size: [90, 170], value: 320, strength: 2.8, speed: 78, color: '#6fa8a0', fin: '#28544d', time: 'dusk', blurb: 'Royalty of the evening tide.' },
  { id: 'sailfish', name: 'Sailfish', rarity: 4, depth: [0.05, 0.35], size: [140, 260], value: 450, strength: 3.2, speed: 96, color: '#3d6fb8', fin: '#7b4ba8', time: 'day', blurb: 'The fastest shadow on the water.' },
];

export const UPGRADES = [
  {
    id: 'rod', name: 'Rod', icon: '🎣',
    desc: ['Bamboo Rod', 'Fiberglass Rod', 'Carbon Rod', 'Titanium Rod', 'Dragonbone Rod'],
    note: 'Reel faster, line holds more tension',
    costs: [0, 60, 160, 380, 800],
  },
  {
    id: 'bait', name: 'Bait', icon: '🪱',
    desc: ['Bread Crumbs', 'Live Shrimp', 'Glow Worms', 'Spiced Squid', 'Moonlight Lure'],
    note: 'Faster bites, rarer fish come closer',
    costs: [0, 50, 140, 320, 700],
  },
  {
    id: 'boat', name: 'Boat & Lamp', icon: '⛵',
    desc: ['Pier Planks', 'Rowboat', 'Sail Canoe', 'Lantern Boat', 'Harbor Schooner'],
    note: 'Cast farther and deeper; lamp draws night fish',
    costs: [0, 80, 200, 450, 950],
  },
];

export const GOALS = [
  { id: 'first', text: 'Catch your first fish', target: 1, metric: 'caught', reward: 20 },
  { id: 'ten', text: 'Catch 10 fish', target: 10, metric: 'caught', reward: 60 },
  { id: 'rare', text: 'Catch a Rare or better fish', target: 1, metric: 'rareCaught', reward: 100 },
  { id: 'rich', text: 'Earn 500 coins total', target: 500, metric: 'earned', reward: 120 },
  { id: 'book', text: 'Discover 8 species', target: 8, metric: 'discovered', reward: 200 },
  { id: 'legend', text: 'Catch a Legendary fish', target: 1, metric: 'legendCaught', reward: 400 },
];
