# Night Sounds rain recordings

Loom ships local copies; playback does not use YouTube, an external player,
or a network stream. The two sounds are real field recordings released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| In Loom | Source | Source excerpt and preparation |
| --- | --- | --- |
| Window Rain | [Rain Falling On The Greenhouse by WhiteNoiseSleeper](https://freesound.org/people/WhiteNoiseSleeper/sounds/725603/), Freesound #725603 | 140–173 s of the publicly playable source preview, softened high frequencies, leveled gently, 3 s overlap, delivered at −28.03 dBFS RMS |
| Canopy Rain | [Soft rain.WAV by barkenov](https://freesound.org/people/barkenov/sounds/640655/), Freesound #640655 | 5–38 s of the publicly playable source preview, softened high frequencies, leveled gently, 3 s overlap, delivered at −30.05 dBFS RMS |

Window Rain's original recording was also credited in a
[YouTube gentle-rain version](https://www.youtube.com/watch?v=47ALuxvTDg4);
Loom uses the CC0 Freesound source, not the video track.

Both files are headerless mono signed 16-bit little-endian PCM, 16 kHz,
480,000 samples / 30 seconds / 960,000 bytes. The first three seconds blend
the tail of the excerpt into the head with an equal-power crossfade.
The last sample into the first sample continues at the same recording boundary;
there is no silent pad. The wrap transient is below the 99th-percentile
ordinary adjacent-sample transition in both files. Asset SHA-256:

- `window-v1.pcm`: `b86decf7c313d2f56a4290505c31f6a6601c489fe59ff63f25f1bfc4de2015cc`
- `canopy-v1.pcm`: `37fd2c34ed84b81eda10467447aa836231cedbf33fcc4e96531013aa53252569`
