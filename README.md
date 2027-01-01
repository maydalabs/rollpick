# Rollpick

[Watch the three ads and try Rollpick](https://maydalabs.github.io/rollpick/)

One skateboard jump leaves twelve almost identical shots. Rollpick is a fictional mobile photo app. This independent creative study for Oak Technology was made by [Mehmet Emin Mayda](https://maydalabs.com/).

## What changes in the first three seconds?

- [The backlog](docs/media/A.mp4) shows the work of sorting a burst.
- [The choice](docs/media/B.mp4) asks you to pick frame 05 or 08.
- [The walkthrough](docs/media/C.mp4) promises a favorite in three taps.

Compare the openings together or play the full videos in sequence. Each 10-second ad has the same soundtrack and final seven seconds. The photos and music were AI-generated. Each individual player includes English captions. Try the product with the same twelve photos. The picker works locally without access to your photo library.

## What to measure

Predict which ad will earn the most first saves. Switch between views, clicks, installs, first saves and repeat use on day seven. Change the assumed first-save rates and export your scenario. The [starting data](docs/rollpick-simulated.csv), [calculation rules](docs/model.js) and follow-up experiment are illustrative. No campaign ran, no ad budget was spent and no user behavior is collected by the demo.

## Local checks

Serve the static site with `python3 -B -m http.server 8080 --bind 127.0.0.1 --directory docs`. Run `node --test test/*.test.cjs` for the calculation and page checks, then `python3 -B test/verify.py` for video, caption and CSV checks with FFmpeg and FFprobe. The site uses local assets including [Manrope](docs/Manrope-license.txt).
