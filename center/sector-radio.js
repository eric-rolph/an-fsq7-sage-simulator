// Fictional calls on the Boston intercom and the US fighters’ radio.
// Each entry is [start in seconds, end in seconds, speaker, caption].
export const recording = './audio/sector-radio.mp3?v=1'
export const clips = {
  idCheck: [0.0, 3.611, 'Jean', 'Forty-seven checks. I’ve got, uh… nothing on fifty-nine.'],
  watchPair: [3.611, 6.332, 'Al', 'We’ve got two boys up. How long can we keep ’em?'],
  visualTom: [6.332, 10.5847, 'Tom', 'I got him, Boston. Four engines. Uh… can’t make out the markings.'],
  visualJack: [10.5847, 13.9962, 'Jack', 'I’ve got him, Boston! Four engines. Can’t see the markings.'],
  bearTom: [13.9962, 17.4872, 'Tom', 'Boston, there’s a red star on the tail. That’s a Bear.'],
  bearJack: [17.4872, 20.8735, 'Jack', 'Boston, that’s a Bear! Red star on the tail!'],
  oursTom: [20.8735, 24.5129, 'Tom', 'Wait a minute, Boston. Stars and bars! He’s one of ours.'],
  oursJack: [24.5129, 28.0034, 'Jack', 'Stars and bars! Hold it, Boston, he’s one of ours!'],
  lostTom: [28.0034, 31.1065, 'Tom', 'Boston, I… I lost him in the clouds.'],
  lostJack: [31.1065, 34.0451, 'Jack', 'I lost him, Boston! Lost him in the clouds.'],
}
