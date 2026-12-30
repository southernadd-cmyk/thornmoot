// The story: what happened before the game, told in the hall, and what each law does to the town.
// Each page: title, text, and how the hall looks (laws up, trouble at the window).
export const TALE = [
  ['The Briar King', 'This town once had a tyrant. Wherever the Briar King ruled, thorns grew: over the roads, over the doors, over anyone who argued. In the end the town rose up and buried him.', { T: 6 }],
  ['The Hearth', 'After that, the town ran itself. When something matters, six goblins meet in this hall, beside the town fire they call the Hearth. They argue, they vote, and they nail up laws.', { H: 4 }],
  ['The empty grave', 'This morning the grave was open. The King can wear a borrowed face, and tonight he is one of the six at this table. Another of them let him out, and is helping him.', { unrest: 2 }],
  ['What he wants', 'He wants the town back, and he needs its own laws to do it. Every Thorn law lets his briars grow. After three he is strong enough to take the crown, if the others vote him in as Steward. After six he needs nobody\'s vote.', { T: 3 }],
  ['Your chair', 'You are one of the six. Ask questions, watch faces, and choose who to trust with the laws. Most nights you will be defending the town. Some nights, the borrowed face is yours.', {}],
];
export const TOWN = {
  hearth: ['', 'the baker may light his ovens again', 'every street gets a lantern', 'the well is free to all', 'the old briar roots are to be dug up', 'the grave is filled in with stone'],
  thorn: ['', 'brambles close the north road', 'nobody may be out after dusk', 'the town gate is locked', 'thorns cover the school', 'briars reach the door of this hall', 'the briars come inside'],
};
