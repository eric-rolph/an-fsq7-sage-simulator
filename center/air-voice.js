// Fictional intercom and radio calls from Jean, Tom, Jack and Captain Orlov.
// See audio/CREDITS.txt and docs/WATCH_VOICES.md.
export const recording = './audio/air.mp3?v=2'

// Each entry is [start in seconds, end in seconds, speaker, caption].
export const clips = {
  airUp: [0.0, 3.688, 'Jean', 'Both boys are up. Tom and Jack. The colonel wants you on fifty-nine.'],
  airBear: [3.688, 7.7797, 'Jean', 'They’ve confirmed it. Soviet bomber. … Wait! Both pilots are calling!'],
  airOurs: [7.7797, 11.3805, 'Jean', 'Oh, God. That’s one of ours. Both boys are calling in.'],
  airOpen: [11.3805, 14.8672, 'Jean', 'They still don’t know who it is. Both boys want to talk to us.'],
  tomHelp: [
    14.8672,
    21.0261,
    'Tom',
    'Boston… I’m, uh, I’m sick. I’m gonna have to get out. Get those rescue boys up, will you?',
  ],
  jackFear: [
    21.0261,
    26.345,
    'Jack',
    'I, I lost Tom! I thought he said he’d been hit. I… I can’t swear to it.',
  ],
  tomSafe: [
    26.345,
    31.8653,
    'Tom',
    'Nobody hit me. I blacked out for a second. Did you get that? Nobody hit me.',
  ],
  jackHelp: [31.8653, 35.9091, 'Jack', 'Boston, it’s Jack. I’m sick. I’m gonna have to jump!'],
  tomFear: [35.9091, 40.623, 'Tom', 'Boston, I think Jack’s been hit. Jack! Jack, are you there?'],
  jackSafe: [40.623, 44.245, 'Jack', 'I said I was sick! Sick! Nobody’s shootin’ at us.'],
  airHome: [44.245, 47.932, 'Jean', 'They’ve got him! He’s… he’s talking to ’em. He’s all right!'],
  airLost: [47.932, 50.71, 'Jean', 'They found his chute. They’re still looking for him.'],
  airSoviet: [50.71, 54.376, 'Jean', 'It’s a Soviet bomber. … Hold it. He wants to talk to us.'],
  airCaptain: [
    54.376,
    61.064,
    'Captain Orlov',
    'American station, please. This is Captain Orlov. My orders are to return home. Can you hear me?',
  ],
  airTom: [
    61.064,
    66.1071,
    'Tom',
    'Boston, I just heard the news. Nobody’s been hit. Jack’s right here with me.',
  ],
  airJack: [
    66.1071,
    70.318,
    'Jack',
    'Somebody tell the colonel we’re both all right. He thinks he’s lost one of us.',
  ],
  airWait: [70.318, 73.232, 'Jean', 'The general’s on. He wants to know if you believe him.'],
  airTurn: [73.232, 77.834, 'Captain Orlov', 'Yes, I hear you now. … Thank you, Boston. We’re going home.'],
}
