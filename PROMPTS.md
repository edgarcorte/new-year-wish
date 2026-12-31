# Prompts: Fort Kochi Midnight 2027 (Suno.ai + Google Flow)

## 1. Suno.ai Music Prompt (Save MP3 as `site/media/newyear.mp3`)
Go to **suno.com/create → Advanced**

**Style:**
```
Warm cinematic New Year's Eve anthem with gentle coastal Kerala vibe, soft acoustic guitar and music box intro, building warm strings and light chenda-inspired percussion, joyful triumphant chorus drop with church bells and subtle fireworks swell, uplifting, nostalgic, 108 BPM, crisp modern mix, loopable soft outro
```

**Exclude styles:**
```
heavy EDM, trap, scream, dark minor, autotune, rap, distorted bass
```

**Title:** `Fort Kochi Midnight 2027`

**Lyrics (Malayalam + English hook — keep short & emotional):**
```
[Intro: soft bells, ocean breeze feel, gentle piano]

[Verse: warm, hopeful]
രാത്രി തിളങ്ങി തീരങ്ങളിൽ
ഒരു പുതുവർഷം വരവായി
കഴിഞ്ഞ നാളുകൾക്ക് നന്ദി
പുതിയ സ്വപ്നങ്ങൾ ഉണരുകയായി

[Pre-Chorus: rising strings & soft percussion]
Three, two, one — hear the midnight chime
Light up the sky, it’s our time

[Chorus: joyful, soaring, triumphant]
Happy New Year, Happy New Year
2027 is here with light
Happy New Year, Happy New Year
Wishing you joy through every night

[Outro: warm chimes & soft acoustic fade, loopable]
```

*(Tip: If you prefer instrumental only, toggle **Instrumental** ON with the same Style prompt — it also works cleanly with any personal note!)*

---

## 2. Optional Google Flow (Veo) Ambient Backdrop Plate
The site already looks gorgeous on pure 60fps Canvas 2D! If you also want the **A+B cinematic hybrid look**, generate **one 8-second loopable plate** (no text, no people):
- Save vertical `9:16` as `site/media/bg_plate_v.mp4`
- Save landscape `16:9` as `site/media/bg_plate_l.mp4`
- Compress with: `ffmpeg -i input.mp4 -an -vf scale=720:-2 -c:v libx264 -crf 25 -movflags +faststart bg_plate_v.mp4`

**Flow Prompt:**
```
Atmospheric cinematic wide shot of Fort Kochi coastal skyline at midnight on New Year's Eve, gentle dark Arabian Sea reflecting warm golden fairy lights from small wooden fishing boats, iconic Chinese fishing net silhouette on the right shoreline, distant soft amber beach bonfire glow, deep midnight-blue starry sky with a few floating warm paper sky lanterns drifting upward, calm ripples, slow subtle camera breathing, rich film grain, moody dark upper sky for readable text overlay. Smooth continuous motion, seamless loopable ambient scene. No text, no numbers, no logos, no fireworks explosion covering the sky, no people close-up.
```
