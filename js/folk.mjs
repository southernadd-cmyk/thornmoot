// The five who sit at the moot with the player. Numbers shape how each one thinks; none of them can see
// anything the player could not see from the same chair.
// temp: how loosely they follow their own judgement. memory: how well old evidence keeps.
// credit: how literally they take evidence about people. hunch: strength of first impressions.
// bold: appetite for risk when Thorn. easy: readiness to say yes. slip: how often a story wobbles when asked again.
export const PLAYER = 0;
export const FOLK = [
  { id: 'you', name: 'You' },
  { id: 'quill', name: 'Quill', they: 'he', them: 'him', their: 'his', about: 'Keeps the moot\'s records, and corrects them.', temp: .018, memory: 1, credit: 1, hunch: .08, bold: 0, easy: 0, slip: .04 },
  { id: 'bram', name: 'Bram', they: 'he', them: 'him', their: 'his', about: 'The baker. Bakes for everyone, including people he suspects.', temp: .04, memory: .9, credit: .75, hunch: .2, bold: -.02, easy: .05, slip: .22 },
  { id: 'vesper', name: 'Vesper', they: 'she', them: 'her', their: 'her', about: 'Runs the ferry and has heard every excuse twice.', temp: .024, memory: .97, credit: 1.05, hunch: .25, bold: .03, easy: -.03, slip: .06 },
  { id: 'finch', name: 'Finch', they: 'he', them: 'him', their: 'his', about: 'Sells hats. Everybody likes him, as he often mentions.', temp: .03, memory: .985, credit: .85, hunch: .12, bold: .02, easy: .02, slip: .1 },
  { id: 'nettie', name: 'Nettie', they: 'she', them: 'her', their: 'her', about: 'Hedge witch. Quick to accuse, quicker to apologise.', temp: .045, memory: .94, credit: 1.2, hunch: .4, bold: .05, easy: .01, slip: .16 },
];
