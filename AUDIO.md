# Adding audio to a post

Do this only for audio that has been approved for release: for a published post it is public once the command finishes.

## The audio file
- MP3, 44.1 kHz (48 kHz also accepted), constant bit rate 96 kbps mono (or 128 kbps stereo)
- Loudness about -16 LUFS integrated, true peak -1 dB (what Apple Podcasts asks for)
- One file per language, for example `human-intelligence-vacuum.en.mp3` and `.zh.mp3`

From a WAV: `ffmpeg -i in.wav -af loudnorm=I=-16:TP=-1 -ar 44100 -ac 1 -b:a 96k out.mp3`

## The metadata file (JSON, one per audio file)
```json
{ "duration": 754.2,
  "chapters": [
    { "start": 0,  "title": "Introduction" },
    { "start": 62, "title": "01. The Vacuum: When We Are No Longer the Smartest Beings" }
  ] }
```
- `duration`: seconds, within 2 s of the file (`ffprobe -v error -show_entries format=duration -of csv=p=0 file.mp3`)
- `chapters`: `start` in seconds, rising. `title` may be left out when there is exactly one chapter per `##` section
  of the article, or one more than that (the first being the introduction): the headings are used.
  `"chapters": []` gives no chapter list.
- `music`: `{ "title", "by", "url", "licence", "licenceUrl" }` for licensed music in the recording. It puts one short line at
  the end of the article (English) that leads to the full notice on `/credits`, and the full notice in the feed's
  episode description; give it again whenever you attach that audio.
- `sentences`: `[[start, end, "text"], …]`, every spoken sentence of the article in order, as it is written there
  (headings left out). With it, an English article reads along: the sentence being spoken is tinted and the pages turn
  by themselves. Kept beside the audio as `<audio file name>.cues.json`, so it belongs to that recording only. If the
  sentences are not exactly the article's text (check after editing it), the page shows no tint.
- `aiVoice`: kept in the store (`false` for a recording made by a person); the pages do not show it.

## Attach
In the site folder:

    node audio.mjs attach human-intelligence-vacuum en human-intelligence-vacuum.en.mp3 human-intelligence-vacuum.en.json

The waveform and the loudness track it moves by are measured from the file as it is attached
(`node audio.mjs wave <post-id> <en|zh>` measures them again). The command then runs `publish.mjs`, which copies the
files into `content/`, commits and deploys. The play button, the waveform and `https://chenjie.bio/podcast/<en|zh>.xml`
appear about half a minute after it finishes.
Running it again replaces the audio; `node audio.mjs detach <post-id> <en|zh>` removes it.

## Publishing
Public pages read only the files in `content/`, which are deployed with the site. The private Vercel Blob store holds
drafts and what visitors send in; no page view reads it, so the site stays up when the store does not.

    node publish.mjs              copies what is published into content/, commits, deploys, pushes
    node publish.mjs --dry-run    only says what would change

Run it after publishing, changing or unpublishing in `/write`, and on or after the date of a scheduled post. Add
`--prune` after deleting a post. `content/` is in the public repository, so only published entries, pictures and audio
go there. `/audio/<post-id>/<lang>.mp3` redirects to the file under `/content/audio/`.

## A new post's cover
    node cover.mjs picture.jpg <post-id> --zoom 2 --focus "57,62" --wide-zoom 1.1 --wide-focus "51,62" --alt-en "What the picture shows" --alt-zh "图片内容"
No words go on the picture, and both languages share it. `--focus` is the point (percent from left, top) to centre
on. Use a picture at least 1400 px square after cropping. Then deploy the site.

## Podcast directories (nothing has been submitted)
The feeds are not linked anywhere and answer 404 until the language has one episode. To list one you would need:
- an Apple Account signed in to Apple Podcasts Connect (two-factor authentication on), then submit the feed address
- a Spotify account signed in to Spotify for Creators, then add the feed address
- the show's name, description and categories (now "Chenjie Shen: Essays" / "Chenjie Shen：文章", Science and Technology)
- cover art of 1400 to 3000 px square (the newest episode's cover is used; `node cover.mjs <picture> show` makes one for the show)
- at least one published episode, and the rights to everything in it (music, readings, pictures)
- an email address to prove ownership: Spotify sends a code to the address in the feed. The feed deliberately has
  none, so one would have to be added (`itunes:owner` in `api/_listen.js`), and it would be publicly readable.
