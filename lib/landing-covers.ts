// Portadas usadas en la página de inicio pública.
const al = (file: string) => `https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/${file}`;
const mal = (path: string) => `https://cdn.myanimelist.net/images/anime/${path}.jpg`;

export const COVERS = {
  frieren: { title: "Frieren", image: mal("1015/138006") },
  fma: { title: "Fullmetal Alchemist: Brotherhood", image: mal("1208/94745") },
  steins: { title: "Steins;Gate", image: mal("1935/127974") },
  bebop: { title: "Cowboy Bebop", image: mal("4/19644") },
  jujutsu: { title: "Jujutsu Kaisen", image: mal("1171/109222") },
  spy: { title: "Spy x Family", image: mal("1441/122795") },
  shingeki: { title: "Shingeki no Kyojin", image: mal("10/47347") },
  kimetsu: { title: "Kimetsu no Yaiba", image: mal("1286/99889") },
  bocchi: { title: "Bocchi the Rock!", image: al("bx130003-HTDmeL4RGeJ4.png") },
  chainsaw: { title: "Chainsaw Man", image: al("bx127230-DdP4vAdssLoz.png") },
  cyberpunk: { title: "Cyberpunk: Edgerunners", image: al("bx120377-ayZPoxiWt4Li.jpg") },
  deathnote: { title: "Death Note", image: al("bx1535-kUgkcrfOrkUM.jpg") },
  haikyu: { title: "Haikyu!!", image: al("bx20464-ooZUyBe4ptp9.png") },
  hunter: { title: "Hunter x Hunter", image: al("bx11061-y5gsT1hoHuHw.png") },
  kaguya: { title: "Kaguya-sama", image: al("bx101921-ufrjLzhSz7L1.jpg") },
  mob: { title: "Mob Psycho 100", image: al("bx21507-6YUSbh2m0N1p.jpg") },
} as const;
