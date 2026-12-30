// The four chants on the zen lawn. The source texts are centuries old and in
// the public domain; the English renderings of the Sanskrit and Pali are our
// own. Each chant names the soundscape the lawn plays while you read it
// (see zenAudio.js).

export const CHANTS = [
  {
    id: 'gita',
    tab: 'Gita',
    title: 'Bhagavad Gita',
    source: 'Chapter 2, verses 47 and 48',
    music: 'Tanpura drone and temple bells',
    original: [
      'karmaṇy evādhikāras te mā phaleṣu kadācana',
      'mā karma-phala-hetur bhūr mā te saṅgo ’stv akarmaṇi',
      'yoga-sthaḥ kuru karmāṇi saṅgaṁ tyaktvā dhanañjaya',
      'siddhy-asiddhyoḥ samo bhūtvā samatvaṁ yoga ucyate',
    ],
    translation: [
      'Your right is to the work alone, never to its fruits.',
      'Do not work for the reward, and do not cling to doing nothing.',
      'Steady in yourself, do your work and let attachment go.',
      'Be the same in success and in failure. That evenness is yoga.',
    ],
  },
  {
    id: 'psalm',
    tab: 'Psalm 23',
    title: 'The Lord is my shepherd',
    source: 'Psalm 23, King James Version',
    music: 'Choir and organ in a stone hall',
    original: [],
    translation: [
      'The Lord is my shepherd; I shall not want.',
      'He maketh me to lie down in green pastures: he leadeth me beside the still waters.',
      'He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.',
      'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.',
      'Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.',
      'Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the Lord for ever.',
    ],
  },
  {
    id: 'buddhist',
    tab: 'Heart Sutra',
    title: 'Gate gate',
    source: 'The Heart Sutra mantra, then loving-kindness (metta)',
    music: 'Singing bowls over a low drone',
    original: ['gate gate pāragate pārasaṃgate bodhi svāhā'],
    translation: [
      'Gone, gone, gone beyond, gone wholly beyond. Awakening, so be it.',
      'May I be well. May I be at peace.',
      'May those I love be well. May those I find difficult be well.',
      'May all beings be free from suffering. May all beings be at ease.',
    ],
  },
  {
    id: 'guqin',
    tab: 'Guqin',
    title: 'By the still water',
    source: 'No words, only strings',
    music: 'Plucked strings in a five-note scale over a soft pad',
    original: [],
    translation: ['Sit, breathe, and let the strings carry your thoughts. There is nothing to read here, only time to think about life.'],
  },
];
