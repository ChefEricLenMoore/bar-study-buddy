# Changelog

## 1.32.0 (2026-12-24)
A radio station that is added sets up its own phrases for Windows Voice Access, so "Play" and its name works from across the room (Eric 2026-12-22).
- **🎙 From across the room**, in Speech and alerts under Radio and TV stations: each station gets "Play", "Start", "Stop" and "Close" with its name. A station that is removed loses them, and so does everything when the tick is taken away. Windows computers only.
- It works while the app is covered, and "Play" opens the app if it is closed. The app never turns Voice Access on.
- **Study Buddy Helper 3.0** does it for this copy. An older helper keeps moving the volume sliders; only the phrases ask for the new one. The app can send it names and nothing else: letters and numbers, and what a phrase opens is made by the helper.
- **Stability**: a phrase made by hand is never changed or removed, letter for letter. A list of Voice Access that looks different is left alone and the app says so. A copy of the list is kept before each change. Two open windows can't both play the station.
- **Fixed**: the helper no longer answers an address that was planned for the standard copy and now belongs to somebody else.
- Tests: tools/phrases_test.mjs, tools/volume_test.mjs, tools/opener_test.ps1 (Windows). Source: tools/speech/phrases.js, tools/volume/.

## Study Buddy 1.31.0 (2026-12-23)
The tabs took too much room, and the top bar could not be made lower (Eric 2026-12-23).
- **Smaller tabs on one line**: on a computer or tablet every tab fits on one line, in letters as big as the room allows.
- **Stacked tabs**: To-dos and My to-dos, My classes and Plan, and MBE & MPRE and Essays stand one above the other. Every stack is as high as a whole tab.
- **A top bar that moves**: drag its lower edge up for a lower bar (one line, or only the tabs) and down again for the whole bar. It stays that way on this device. A click on the folded edge, or a double-click, brings the whole bar back; the arrow keys work too. A phone keeps its own row and the whole bar.
- **Stability**: names that don't fit even in small letters go on more lines instead of being cut off; a damaged saved height shows the whole bar; the open menus hang from the right tab.
- Tests: tools/look_test.mjs (gregs-study-buddy).

## Study Buddy 1.30.0, Health Monitor 1.25.0 (2026-12-23)
The top bar was one big block of color, and a click on a ready-made look seemed to do nothing (Eric 2026-12-23).
- **Top bar in two halves**: the upper half (name and buttons) and the lower half (the stripe behind the tabs) each have their own color in the Theme drop-down. The stripe starts out black.
- **Tabs as boxes**: every tab is a box of one size. Only the open one is filled, with its own color choice (**Open tab**); the others stay plain.
- **Mode (light, dark, high contrast)**: a click shows it as a whole. Colors picked by hand used to stay on top and hide it; now they are kept aside, and **My own colors** in the same list brings them back.
- **Stability**: a second click on another mode can't lose the colors picked before; a damaged backup can't put anything but colors there. Tab names stay readable on every color (some were gray on dark), and long names wrap instead of being cut off.
- Tests: tools/look_test.mjs (gregs-study-buddy).

The Health Monitor's own top bar is as it was; it gets the Mode change.

## Study Buddy 1.29.0, Health Monitor 1.24.0 (2026-12-23)
A list of hours, each with its own radio volume, so the radio gets quieter at night and louder in the morning by itself (Eric 2026-12-23).
- **📻 Radio volume times** in Setup, right after Speech and alerts: a drop-down with all 24 hours, a volume for each time, as many times as wanted. For any station that plays in the app.
- The slider moved by hand (or a mute) stays until the next time in the list. A time never starts or stops a station, and never touches any other sound.
- **Stability**: a time that passed while the device slept, or while the app was closed, counts as soon as it is back. A time doesn't count twice, also with two windows open, and not for an hour that had already passed when it was added. A window behind others, whose clock the browser slows down, looks at the time whenever the station reports. A wrong clock can't stop the list, and a full browser can't undo the volume.
- iPhones and iPads let only their own buttons change the volume: the box says so there.
- Tests: tools/radio_times_test.mjs.

## Study Buddy 1.28.0, Health Monitor 1.23.0 (2026-12-23)
The spoken news took many minutes: "All of them" read as all subjects, but it meant all headlines (Eric 2026-12-23).
- **🎨 Theme drop-down with color swatches (Eric 2026-12-23: just like the Health Monitor, in a fly-out)**: Look and feel has one Theme button. It opens a list of parts (buttons and tabs, font color, box background, middle, top bar, side bar, border color, box size, border, shadow, corners, space, page width, text size, font); a click on a part opens its swatches or choices to the right, or under it on a phone. Each part says what it changes, shows Default and Now, and has its own reset.
- The Study Buddy and the Health Monitor each keep their own choices; one never changes the other.
- **Stability**: words, links and marks stay readable (4.5 to 1) on every color; before, a light button color made links unreadable, and gray words could vanish on a box with its own color. Paulina's Study Buddy had only a text color: a color picked there is kept. White words on its light purple buttons in dark mode are dark now.
- Tests: tools/look_test.mjs (gregs-study-buddy), every part and color at computer and phone size.
- **📰 One from each subject**: How many headlines now has three choices in plain words: one from each ticked subject and news source, a number in all, or every headline there is. "One from each" takes the first headline of each that was not read yet, so no subject drops out.
- What a person had picked before stays picked. Typing a number picks the number.
- **💾 Auto saves**: the page says so, and ✓ Saved shows beside each change. A number jumped back when the page was refreshed before the box was left; now it is saved while it is typed, and other typed text is kept when the page closes.
- **Stability**: saves go to the computer one after the other, so a slow older one never lands on top of a newer one; one that was not sent yet is kept over a refresh and sent later.
- Tests: tools/speech_test.mjs.

## Study Buddy 1.27.1, Health Monitor 1.22.2 (2026-12-23)
The internet was gone for half a minute and the radio stayed silent for the rest of the night (Eric 2026-12-23).
- **📻 The station comes back by itself** when the browser says that the internet is back, or when its player says that the stream ended. Never after a pause, and not more than once in 15 seconds.
- Tests: tools/speech_test.mjs.

## Study Buddy 1.27.0 (2026-12-22)
The sliders of the Windows volume mixer, right of Speech and alerts (Eric 2026-12-22, every copy).
- **🎚 Volume mixer**: one slider for each program and one for the whole computer, linked both ways with Windows. 🔊 mutes and unmutes. Windows computers only; not shown on a phone, tablet or Mac.
- **By voice**: with the 🎤 of Speech and alerts on, "lower Chrome", "raise Chrome", "mute Chrome", "unmute Chrome", with the name of any program in the list.
- **One small setup per computer**: the Study Buddy Helper (2.0) now also moves the sliders. It answers on this computer only and only to the Study Buddies' own addresses, and can do nothing but tell, move and mute the sliders. Remove it in Settings, Apps.
- **Station**: the player can now tell whether its sound really runs.
- **Stability**: a sound driver that hangs is given up after 4 seconds; a helper that stopped is started again with one button; nothing is asked while the drop-down is closed.
- Source: gregs-study-buddy tools/volume/, tools/word_files/opener.cmd. Tests: tools/volume_test.mjs, tools/opener_test.ps1 (Windows).

## Study Buddy 1.26.1, Health Monitor 1.22.1 (2026-12-22)
The small radio bar had no play button (Eric 2026-12-22).
- **⏯ Round button in the small bar**: play and pause without making the player big. It shows what the player itself says it does.
- **Stability**: a player that doesn't answer a pause is loaded again, silent, so the sound always stops; one that doesn't start gets big, so its own ▶ can be pressed. Timers end when the player is closed.
- Tests: tools/speech_test.mjs.

## Study Buddy 1.26.0, Health Monitor 1.22.0 (2026-12-22)
The radio player covered too much of the screen (Eric 2026-12-22).
- **📻 Smaller player**: about a quarter narrower, with short buttons. It can be dragged by its top line anywhere on the screen, or moved with ✥ and the arrow keys.
- **➖ Smaller / ⤢ Bigger**: a small bar with the name, the volume and ✕. The station keeps playing while it changes.
- **🔉 Radio volume** moved to the top of the player, where it is seen at once.
- **Stability**: the player can never end up outside the screen, also when the window or phone turns or gets smaller; size and place are kept on the device; making it small or moving it never starts the station again.
- Tests: tools/speech_test.mjs.

## Study Buddy 1.25.0, Health Monitor 1.21.0 (2026-12-22)
Say "play" and the name of a station, and it starts (Eric 2026-12-22).
- **🎤 Play by voice**: Speech and alerts > Radio and TV stations has a switch, off until the person ticks it. With it on and the app on the screen, "play" or "can you play" and a station the person added starts its live player. It knows the call letters said as one word or letter by letter, the name, and the nickname (K-Rock). Ordinary talk starts nothing.
- **One at a time**: it never listens while a station plays, the weather screen and every other 🎤 come first, and with several windows open only one listens and one answers.
- **Limits, said in the app**: it only hears while the app is open on the screen. A browser may hold back sound on a page nobody has touched yet; then one press of ▶ in the player starts it.
- **Stability**: listening that keeps failing is tried less and less instead of in a loop; a blocked microphone is asked for once and then explained; the weather screen now holds the microphone by itself, so two listeners never fight over it.
- Tests: tools/listen_test.mjs.

## Health Monitor 1.20.0 (2026-12-22)
Join your video visit (Eric 2026-12-22). Same engine as every copy: gregs-study-buddy tools/visit_link/.
- **Video visit** tick on a doctor visit, a box to paste the clinic's link in, and a big **Join my visit** button.
- **✉ Find it in my email**: off until the person turns it on; reading only, the clinic's address only, the sign-in is never saved.

## Study Buddy 1.23.0, Health Monitor 1.19.0 (2026-12-22)
A volume for the radio alone (Eric 2026-12-22).
- **🔉 Radio volume**: a slider in the live player turns only the radio up or down (KFI was much louder than the study sound, and the computer's volume turns both down). It comes by itself when the station's player allows it, starts at half, and is kept on that device. iHeart's player takes it through the open player.js messages it offers; it is sent again when the station starts, because the player goes back to its own volume then.
- **Stations that are not on iHeart** play right in the app when the free Radio Browser list has a secure (https) sound for them, with ▶, ⏹, the same slider and a link to their own page. The others still open their own page. Stations added before are looked up once they are on the screen; nothing saved is changed.
- **Stability**: a sound that drops or hangs for 20 seconds is fetched again, up to 5 times, and when the internet is back; ⏹ and ✕ really end the download; messages are taken only from iHeart's own player. iPhones allow only their own volume buttons, so there is no slider there.
- Tests: tools/speech_test.mjs.

## Study Buddy 1.22.0, Health Monitor 1.18.0 (2026-12-22)
The weather starts with the own town (Eric 2026-12-22).
- **Own town first** in the weather screen, the news and the updates: its warnings and its weather, and only then family and friends' towns, one after the other. Before, every warning came first, so a storm in a relative's town was the first thing heard.
- **Weather screen**: after the own town it gives a short weather for each family town that is ticked. They start as Weather is ticked in Speech and alerts; a tick on this screen counts for this screen only. The own weather never waits for theirs.
- **The weather by itself, at the times I pick** in Speech and alerts: off until ticked, any weather and not only warnings, with quiet hours kept.
- **It starts when it is asked**: a word on the list counts when it is said by itself, asked for ("what's the weather") or spelled out letter by letter, not when people only talk about the weather. After it has spoken it waits a little longer, so it can't hear its own last words.
- **Listening on and off** has a button right under the big circle. It is the same choice as the tick in Set up.
- **✕ Close** at the top of the weather screen, and **← Back** at the top of its Set up.
- **Every voice list says female or male** beside each name that is known. Browsers don't tell, so an unknown one gets no label.
- **The dry computer voice is gone** (the normal voice of Windows). It is in no voice list and is never a stand-in; it only speaks on a device that has no other voice, so a warning is still heard. "A female voice" and "A male voice" are at the top of the list.
- **The weather screen waits for the voices** when it has just been opened, so its first words come in the picked voice too.
- **A warning for somebody else's town** that comes by itself first says that it is not for the person's own town.

## Study Buddy 1.21.0, Health Monitor 1.17.0 (2026-12-22)
Your own news outlets, Pause and a Save settings line in Speech and alerts (Eric 2026-12-22).
- **📡 News sources**: everybody picks their own: **➕ Add a news source** takes the web address of any station or paper. Its newest headlines come from the same free Google News feeds, and only the story is read, not the station and show names after it.
- **▶ Play live**: iHeart stations play in iHeart's own player (its Embed code) at the bottom of the screen, on every page, until ✕ Stop and close. An added radio station is looked up in the free Radio Browser list and gets the button too; one that is not on iHeart opens its own page.
- **The voice you picked is always used** (Eric 2026-12-22: a warning came in a man's voice). A browser's list of voices is empty for a moment after a page opens, and an alert said in that moment came out in the device's own voice. Talking now waits for the list. If the picked voice can't be reached, a like one is used, a woman's for a woman's.
- **💾 Save settings** at the bottom of the card, as in the Health Monitor, with Close and ↶ Undo my changes. Every change still saves by itself; the button checks that it did. Undo only puts back what was changed on that page.
- **⏸ Pause** beside Stop and Repeat while the news is read, and **▶ Carry on**, which starts with the headline it was in. Alerts are still said while it is paused.
- **Stability**: a medicine alert waiting behind a headline is no longer lost when the reading is stopped, paused or repeated; the news at a set time no longer cuts off a reading that is going on; the player stays under every alarm and question; one player at a time, and it can't take the app's page anywhere else; reading out loud stops when a player opens; a browser without room to save now says so; a source that brings no headlines says so.
- Tests: tools/speech_test.mjs.

## Health Monitor 1.16.0 (2026-12-22)
Your doctors, with phone, email, address and notes (Eric 2026-12-22). One patch for every copy: tools/patch_doctors.py.
- **➕ Add a new doctor** and **✏️ Edit** in Physicians › Care team: name, kind, phone, email, address and notes. Only the name is needed.
- The doctors typed as text in My health card move over by themselves, once. The health card shows the same list, so there is one place to change them.
- **Doctor visits** offers these doctors to pick from.
- **Stability**: moving the old text over never changes the profile's time stamp, so a device that was off for a while can't undo newer changes; two devices that both move it make the same entries, not doubles; a deleted doctor stays deleted; the form closes when another person is shown, so nobody's doctor lands on someone else's list.
- Test: tools/doctors_test.mjs.
- **Not having this meal today** (Eric 2026-12-22): a tick box where a meal is added, or "I'm not having lunch today" in Say a reading. That meal's reminders stop for the day; it is never saved as a meal. **Meal reminders** can be turned off on their own; pills, blood pressure and blood sugar reminders are not touched. Patch: tools/patch_meal_skip.py (after patch_doctors.py). Test: tools/meal_skip_test.mjs.
- **Stability**: "no lunch today" was saved as a meal called "today" before; now it never is. One person's skipped meal never quiets another person's reminders.

## Study Buddy 1.20.0, Health Monitor 1.15.0 (2026-12-22)
Say a word, hear the weather (Eric 2026-12-22). One page for every copy: tools/weather/, built with tools/weather/build.py; the way to it is put in with tools/patch_weather.py.
- **🌤 Weather screen**: say one of your words ("weather", "AccuWeather", or your own), or touch one big button, and it tells you the weather out loud, always in the same order. Again and Stop. It has its own icon, so it can be opened without the rest of the app.
- **You choose** the words, the town, what it tells you, and a woman's or a man's voice and its speed.
- **⚠ Warnings on a slider**: not spoken, gentle words (at the start), read in full, firm (said twice, speaks up by itself), and an alarm that repeats until "I heard it" is touched. Turning them off first says what is given up. A warning always shows in writing.
- **🚨 The phone's own emergency alerts**: the screen says to keep them on and why. It never touches them, and its alarm does not sound like them.
- The weather comes from Open-Meteo.com; official warnings from the weather services. It listens only while the screen is open and lit.
- **Stability**: it opens beside the app, so timers, the alarm clock and health alerts keep running. The microphone is off while it speaks, while the screen is hidden and in its settings. No internet, no microphone, a voice that never finishes and full storage are each handled. The offline copies of the app and of the weather screen can't take each other's place.
- **Stability, the whole app**: opening it three times quickly with no internet could make the self-repair throw away the offline copy, so nothing opened until the internet was back. It now repairs itself only when the internet answers.
- Tests: tools/weather_test.mjs, tools/weather_link_test.mjs.

Fuller weather in Speech and alerts (Eric 2026-12-22). The sentences are tools/weather/forecast.js, the same as the weather screen.
- **What the weather tells me**: a box to tick for each: temperature, sky, rain or snow, wind, humidity, tonight's low, air quality, tomorrow, the days after. At the start only temperature and sky are ticked, as before. The same boxes are used for family and friends' towns.
- **▶ Hear my weather now** reads it just this once.
- **Milder weather notices**, like a wind advisory: a switch of its own, off at the start. They come with the news updates and never interrupt.
- **Turning warnings off** first says what is given up and that the phone's own emergency alerts must stay on; nothing changes until the person chooses.

## Study Buddy 1.19.1, Health Monitor 1.14.1 (2026-12-22)
Towns in Speech and alerts (Eric 2026-12-22). One card for every copy: tools/speech/.
- **Town or zip code** (Eric 2026-12-22): the box takes either, a saved U.S. town reads "Fresno, CA. 93701", and a list offers that town's zip codes. A period at the end, a missing comma or small letters no longer give "No town found".
- **📍 Use my location** shows the town it found. Before, the box went back to its grey example, which looked like the wrong town.
- **Mine and family and friends' towns**: one heading, two parts. The family list stays open, one person on each line as a sentence, with **✏️ Edit** for when they move.
- **A list of towns while typing**: "Homel" brings up every town that starts that way, with its state. Mouse, finger or arrow keys.
- **📇 Phone, address and notes** for each person, under ✏️ Edit. They stay on the device with the other choices and are never sent anywhere.
- **▶ Hear it now** beside each person reads their town just this once. Warnings, Weather and Local news are picked when a person is added.
- **⚠ Warnings right away**: with the app open, severe weather and earthquakes for a ticked family town are told within about 5 minutes (15 outside the U.S.), each once. For the person's own town there is a new switch, off at the start. Before, they were only read with the next news update.
- **Their town** has a list of the towns already typed.
- **Stability**: ✕ asks before it takes a person off the list; a redraw no longer wipes the question "Which one?" or what is being typed; an edit is saved to the right person when the other app changed the list meanwhile.
- Test: tools/speech_test.mjs.

## Study Buddy 1.19.0 (2026-12-22)
What every option does (Eric 2026-12-22). One engine for every copy: tools/explain/ in gregs-study-buddy, put in with tools/patch_explain.py.
- **💬 A plain line under the options** on every page: what a button, box or choice does, before it is pressed. A button that repeats on every row is explained once, above the list.
- What used to be only hover text on a computer can now be read on a phone or tablet too.
- **Stability**: it only adds its own lines and never moves or changes an option; it redraws at most once per screen refresh, stands still when nothing changes, and turns itself off if it ever fails, so the app carries on without it. It needs no internet and saves nothing.
- Test: gregs-study-buddy tools/explain_test.mjs with this folder.

## Study Buddy 1.18.0 (2026-12-22)
Talking tutor (Eric 2026-12-22). One engine for every copy: tools/tutor/ in gregs-study-buddy, put in with tools/patch_tutor.py.
- **🎧 Talking tutor**: hands-free, like a phone call. It teaches the person's own lesson out loud in small parts, asks a question about each, listens, gives a hint, tells the answer, brings missed ones back, and says how it went. It keeps the place in each lesson on every device.
- **By voice**: say that again, slower, give me a hint, I don't know, skip it, go back, hold on, I was right, stop. Typing works too, and there is a choice to cut in while it talks (with headphones).
- **No account needed.** It answers from the person's own flashcards and notes. Where Chrome's free built-in AI can run, that can be picked.
- **Optional: the person's own Claude account** for an open conversation. The app explains what it is and what it costs, and sets it up one step on each screen. It stops at the person's monthly limit. The key stays on that device only.
- **Stability**: a browser voice that never finishes, an AI that never answers, no microphone, no internet, two long silences, another voice in the app, a phone that is put away and leaving the page are each handled; the place is saved at every part. The app no longer updates itself in the middle of a hands-free talk.
- It also teaches the bar flashcards. Test: gregs-study-buddy tools/tutor_test.mjs with this folder.

## Study Buddy 1.17.0, Health Monitor 1.14.0 (2026-12-22)
Spoken quizzes, reminders and a weekly summary (Eric 2026-12-22). One engine for every copy: tools/helpers/helpers.js in gregs-study-buddy, put in with tools/patch_helpers.py. Every switch starts off, and it follows the voice, messages and quiet hours picked in Speech and alerts.
- **❓ Quiz me out loud**: reads questions from the person's own flashcards and notes, waits for the answer (voice or buttons), then reads the answer. The questions are made with simple rules, no AI.
- **☕ Study breaks** for the study timer: says when to rest and when it is over; own minutes can be added. The break is not counted as study time.
- **📅 Deadline reminders**: 7, 3 or 1 days before, the same day, or the person's own number of days.
- **💧 Reminders**: water, a medicine that is due and not ticked yet (twice at most), and the person's own.
- **🌙 Evening check-in**: how you felt, hours slept, a note, and own yes or no questions. Saved like the other health entries; not on the doctor report.
- **📖 My week, read out loud**: what was logged in the last 7 days, on a button or once a week. The person's own log, not medical advice.
- The quiz also asks the bar flashcards. Test: tools/helpers_study_test.mjs.
- Speech and alerts: with two windows open, an alert asked for in both at the very same moment could be said twice. It is said once now (tools/speech/speech.js).

## Health Monitor 1.13.1 (2026-12-22)
Timers on the remotes people make, with the overlap list (Eric 2026-12-21; every copy, like ELM Computer View's RULES 51 and 57). tools/made_timers/, tools/patch_made_timers.py, test tools/made_timers_test.mjs.
- **⏰ My schedule on every made remote**: which button, what time, which days, how long, one step on the screen at a time. The times travel to every linked device; the device the remote is for presses the button itself, so the phone can be off.
- **It works only while the Health Monitor is open on that device and the device is awake.** A web page can't wake a closed app. A time that passed is never pressed late by surprise: the device says what was missed, with Do it now.
- **The overlap list**: a red button, "N overlapping timers · choose", covers every made remote on the same device. Tap the one to keep; the other is quiet on those days only. Every overlap stays in the list with the kept one marked, and can be switched any time. Keep both is there too.
- **Safe**: a 10-second countdown with Not this time; it waits while someone is typing, recording or has a box open; it only taps a thing with the same words (3 tries, then says so); it presses once, also with two windows open or a full device; a timer deleted elsewhere is fetched first. A warning before timing a medicine button. Needs "Let my other devices control this one".
- A deleted button or remote takes its timers along. A device on an older version keeps the timers untouched and starts them once it has updated.

## Study Buddy 1.16.0, Health Monitor 1.13.0 (2026-12-22)
Speech and alerts (Eric 2026-12-22): easy to find, the same card in every app, and a news reader and alarm clock for every day. One source for all copies: tools/speech/ (speech.js, speech.css), put in with tools/patch_speech.py, test tools/speech_test.mjs.
- **🔊 at the top** of the Study Buddy and the Health Monitor, in the ▾ menu and second in Setup. The voice comes first, and picking one plays it.
- **Shared by a person's own two apps** (never between people): tick something in one and it is ticked in the other, and nothing is given twice.
- **🔊 Read things out loud, 💬 Show me a message, or both.** Each box sits beside its words; the lists are closer together.
- **📰 News**: ▶ Read the news now, ⏹ Stop, 🔁 Repeat that and a 📰 News topics menu on Today and in the card. Any number of headlines or all of them, any hours of the day, new headlines each time, own subjects, new subjects World money and exchange rates and Weather news.
- **📍 My town, anywhere in the world**: every update starts with severe weather warnings, earthquakes reported nearby in the last day, then the two top local stories. **👪 Family and friends' towns** too.
- **⏰ Alarm clock** (Stop, Snooze), **🌤 weather line**, **🌙 quiet hours** (the alarm clock and a low or high blood sugar still speak).
- **📻 Radio and TV stations** for each of those towns: a click opens the station's own page in its own window; keep the ones you like, 🔎 Find radio by name, or ➕ Add a station. Lists: Radio Browser (radio) and iptv-org (TV), both public domain. iHeart's terms don't allow copying its list, so it is one link to its front page.
- Free sources, no account: Google News, Open-Meteo, U.S. National Weather Service, Alert-Hub.org (other countries), U.S. Geological Survey. Only towns and subjects are sent. Everything starts off.

## Study Buddy 1.15.0 (2026-12-21)
Essays open by themselves on Windows, also from the installed standalone copy (Eric 2026-12-21; every web copy). tools/patch_opener.py, tools/word_files/opener.cmd (the Study Buddy Helper), tests tools/word_files_test.mjs, tools/opener_test.ps1 and tools/word_roundtrip_test.ps1 (on Windows).
- **Setup made easy** (Eric: for a student, an old man or a mother): one step on the screen at a time, one main button, drawings of what to press, no separate Try it: the last press opens the essay. Anyone can skip it.
- A big green **✓ SAVED** flashes when a save comes in and stays with the time; the essay's words show in their own box. No PowerShell window shows, and the helper's messages come up on the screen the person is using.
- **▶ Make it open by itself**: Chrome doesn't let any web app start a program, installed or not, so a small helper on the computer does it. Set up once per computer, step by step, with ▶ Try it. No administrator needed; removed from Windows Settings › Apps.
- Then 📄 Open in Word (LibreOffice, another program) opens the essay straight away. Without the helper everything works as before (double-click the file).
- **Safe**: it only opens a Word file that carries the asked essay's own mark, in the folder picked in Study Buddy. It never changes, sends or runs anything from the link.
- The file screen says what to do when Word shows Protected View.
- From Eric's own test in Chrome on Windows (tools/patch_essay_box.py): the essay's first screen shows **its words**, and the box has an **✕** that stays in view. The folder and helper steps say exactly where to click, that Documents itself can't be picked, and that Word can take half a minute. The browser asks to open "Study Buddy Helper" instead of "Windows PowerShell".
- **Word open in a OneDrive folder leaves no "~$" file**, so a file opened from Study Buddy in the last 12 hours counts as maybe open and isn't touched by itself. If Word saves from an older version than the page, both are kept and the person picks.

## Study Buddy 1.14.0 (2026-12-21)
Essays in the person's own writing program, read back after each save (Eric 2026-12-21, Offline Notes 23; every copy). tools/patch_word_files.py, tools/word_files/ (word.js, docx.js), test tools/word_files_test.mjs.
- **Pick your program** (per device): Word, Google Docs, Pages, LibreOffice or another. A web page can't start a program by itself, so the person opens the file.
- **One file per essay** in the folder picked on this computer (`<course>/Writing/<title>.docx`): title, assignment, plan and now also the words typed in ✍️ Write it here. Opened again = the same file.
- **Read back by itself** after each save (when the window is looked at again, and every 6 s while the essay is open). Renamed and Saved As files in the same folder are still found (a mark inside the file).
- **Never written over**: a file somebody saved stays exactly as it is. Both changed = both kept, the person picks; the other goes under Earlier words. Half-saved, emptied, open and thrown-away files are left alone.
- **📥 Bring my file back** for phones, tablets, Safari, Firefox and Google Docs.
- Fixed: a new plan, or picking the folder again, could write over an essay written in Word in the course folder. Fixed: reading a Word file dropped empty lines and could include deleted (tracked) words.

## Health Monitor 1.11.1 (2026-12-21)
Speaking takes its time (Eric 2026-12-21; every Health Monitor copy, same as Greg's and Jacen's RULES 39). Greg's tools/patch_listen_long.py run on src/health/template.html.
- **🎤 Say a reading, 🎤 Say what you ate, 🎤 beside every box** keep listening until 15 seconds of quiet (was: the first short pause, about 1 second). 15 s for the first word, 2 minutes at most, ⏹ Done stops at once, the words show as they come.

## Study Buddy 1.13.0 + Health Monitor 1.11.0 (2026-12-21, not live yet)
Updates come by themselves, and you can go back (Eric 2026-12-21; the same engine as Greg's and Jacen's 1.11.0, RULES 38 there). tools/patch_version_1_13.py, tools/patch_self_update.py, tools/self_update/.
- **⟳ Updates by itself**, also while open, on the study page and in the Health Monitor (which now checks by itself: 4 s after opening, every 30 minutes, when the internet comes back, when shown again). Waits while a lecture records or within 90 s of typing; saves first; "✔ Updated to version …, your things stay." Two tries per version, then 6 hours of rest (no loops).
- **🛟 Safety copy** before every update and before going back (study: sb_safety; Health: one per person, hm_<who>_safety; newest 3). 🛟 Bring back my things from before the update only adds back what is missing (main data combined with mergeState).
- **↩ Go back to version …** (About This App; Health: Setup next to Check for updates): opens v/<version>.html (health/v/…) with all saved things and a note, until a version newer than the one left is out. The version online is kept at every upload (tools/self_update/keep_live.mjs, predeploy; newest 3, versions.json, not in git). A version no longer kept sends the device to the newest (v/missing.html, firebase.json rewrites).
- Both service workers treat v/*.html as pages (work offline too). The web address lets a downloaded copy read version.json and index.html (Access-Control-Allow-Origin). Test: tools/self_update_test.mjs (also in CI and before every upload).
- **A quiet moment only:** it switches when nothing is recording and nobody typed for 90 seconds or used the page for 3 minutes (a page in the background switches straight away). Words typed but not saved yet come back after the switch.
- **📱 Add a device, big code:** + Add a device opens a pop-up in the middle of the screen with the 6-digit code in very large numbers and the QR code. ✕, Esc or a tap outside closes it (tools/patch_big_code.py).

## Study Buddy 1.12.1 (2026-12-21)
- **Module in 🎯 Continue a course** (Eric 2026-12-21): Module list under the course, Next in <module> with tick boxes, Next module ▶, module remembered per course. tools/patch_course_module.py (shared with Greg's).

## Study Buddy 1.12.0 (2026-12-21, not live yet)
- 🎯 Courses, one time all the way through (Eric's notes 27-34; tools/patch_study_courses.py, code in tools/study_courses/ made from Greg's patch_courses.py by make_from_greg.py): Continue a course at the top of 🎓 My classes drives the class time log, quiz results and cheat sheets and course documents; start/end dates with meters; two renamable start/stop buttons (online/offline study, sb_crs_timer on the device; finished time goes to the synced log and Progress minutes); Course setup drop-down (same 13 items as everyone's; course to-dos are a list in hm_paulina_state so they show in ✅ My to-dos); 🏫 program menu on the top bar (California Bar Exam, editable) with Courses and Tools fly-outs; Setup › 🎓 Program and courses. New sb_mine lists: sessions, quizzes, grades, courseDocs, courseCfg, dues.
- **👪 Family groups**: Setup › 👪 My group and trusted people (study page and Health Monitor): Create your own group, ➕ Add someone, one list reaches everyone; each person sets the name others see. "Incoming to-do list from <name>." is said only when Speech and alerts › Say when someone sends me a list is on (starts off). Typing in the Shared lists window survives background refreshes.
- **📨 Shared lists** (Offline Notes 10, 11, 13): ✅ To-dos ▾ on the top bar (main list, Shared lists, each of her Health Monitor lists, Make a new list) and 📨 Shared lists on the Today to-do card. Same engine and same saved links as her Health Monitor (hm_paulina_trust), so an incoming list is announced here too. tools/patch_share_lists.py --glue tools/share_lists/glue_study.js (engine copied from gregs-study-buddy tools/share_lists/sharelists.js).
- Setup › 🔊 Speech and alerts (all off by default): daily hello out loud, voice/speed/pitch, on/off sound, pop-ups, per-app switches (Windows, Facebook, WhatsApp, Signal, Telegram, Zangi, TikTok, other) that show this device's steps to hear them. ❓ Help and fixes: voice-control help links and 🛠 Fix my app. Self-repair after two failed starts (sb_boot). Install button stays hidden once installed (sb_installed). tools/patch_study_basics.py; Health Monitor got the same via tools/patch_basics.py (key prefix hm_).
- **🔔 More switches + 📰 Daily news** (tools/patch_alerts_more.py, tools/patch_news.py + tools/news_snippet.js): medicine due, low/high blood sugar, not logged yet, appointment in an hour, due tomorrow, a list someone sent; daily news from a mix of ticked subjects plus your own (free Google News feeds via rss2json/allorigins). Every spoken message is one short sentence (spShort strips folders, files, web addresses). All off by default.

## Health Monitor 1.10.0 (2026-12-21, not live yet)
The same as Greg's and Jacen's 1.10.0 (Eric's own Health Monitor 1.3.0 changes), made by tools/patch_hm_130.py and tools/patch_meal_layout.py (copied from gregs-study-buddy).
- 📨 Shared to-do lists with a trusted person (link with a 6-digit code; send a list; spoken "Incoming to-do list"; both edit; chat per list; locked, same storage as device sync), 🛒 shopping lists sorted by store (stores start blank), 📅 Started and Due dates on every list, ✅ To-dos ▾ on the top bar, upload a text file in + Add from Claude. Same as Greg's (tools/patch_share_lists.py + tools/share_lists/, copied from gregs-study-buddy). Each person (?who=) has their own trusted people.
- 📋 Medical history and 🫘 Kidney health (Eric's Offline Notes item 25), the same as Greg's and Jacen's, by tools/patch_med_history.py: surgeries, hospital stays and injuries, past and planned (✎ Edit, ✕, ✓ It's done); health questions that save by themselves; Kidney health off for everyone until ticked in Settings › What to track (this repo is public: no personal facts in the code). Own doctor report sections, spreadsheet rows, health card lines. Per person: list `hx`, profile `hxq` and `kidney`.
- 🎤 Say a reading first on Today (BP, insulin fast/long + units, meals, "medications", blood sugar, weight; spoken saves by itself; Undo).
- No double entries (same BP/sugar/insulin within 10 min, same meal within 30 min). Time boxes stay "now" until changed.
- Meals laid out like Eric's (saved meals, photos, Meal + Time eaten + Now, Main / Sides / Dessert / Drink with amounts, cost and where).
- Pills: Once a month and Never taken schedules. Deleted BP readings (per person, hm_<who>_bpgone) aren't brought back by a cuff import.
- Side menu resizes like Eric's (tools/patch_side_resize.py): drag its right edge (110-480 px, saved per device), drag far left to fold to icons, double-click resets. Wide screens only.

## Study Buddy 1.11.0 (2026-12-17)
- **Every box rolls up and down** (tap its heading, ▾ / ▸): the way it is left is how it opens next time. Health Monitor too, per person. **↺ Back to default** next to every colour. Health Monitor › Settings › 🖌 Colour of each box, side menu items follow.
- ◀ ▶ back/forward just left of the name; separate ▾ at the end of the name row opens the full menu.
- 📝 Schoolwork task fly-out in the ▾ menu: Essay writing ▸ (+ New essay, essays already written), Quiz me, Flashcards, Notes.
- ✍️ Write it here: write in the app, saves as you type, word count, spell check, reading level, latest AI feedback beside it.
- Top bar: ✅ My to-dos on from the start; buttons for any to-do list, class or Health Monitor person.
One standard layout for every copy (Eric). tools/patch_standard_start.py, using Greg's patch_where_to_start.py, patch_top_bar.py and patch_app_name.py.
- **First open: Terms › What's new › 📍 Where to start.** What's new used to show on top of the terms; it now waits until they are agreed, and the first open shows only the newest three app notes. Where to start: 8 first steps with Show me and a tick. Each of these screens says everything is in ℹ️ About This App ▾, which now starts with 📍 Where to start.
- **❤️ Health Monitor on the top row** (it was a box on Today). It asks whose; a computer opens each person in a fresh window of their own, a phone or tablet on the same screen.
- **▾ menu on the app's name**, like Greg's and Jacen's: My to-dos, My classes, Flashcards, Essays, Health Monitor, Install, Settings, Back up.
- **📲 Install this app** at the top until installed.
- **🧭 My top bar** (Setup): add your own buttons (a part of the app or a web page), change, move, hide or remove them, step by step; Today and Setup always stay.
- **Two name options** (Setup › 🏷): the main name (the words before "Study Buddy") and the extra name beside it, with numbered steps.
- tools/study_classes_test.mjs: first-open order, About hints, Install button, Health Monitor on the top row and its fresh window, the ▾ menu, My top bar, nothing pops up the second time.
## Health Monitor 1.9.0 (2026-12-17, not live yet)
Pictures for every exercise and your own workouts (Eric 2026-12-17; the same as Greg's and Jacen's 1.9.0, made by tools/patch_exercise_pictures.py).
- Weight › My workouts: ☯ Chair Tai Chi box (7 moves with moving pictures; drop-downs inside for Stretch, Strength, Seated cardio, Balance, Breathing and calm, Hands and feet), 🪷 Chair yoga box, ＋ Build my own workout (new box, mixed kinds with tags, order, rename, delete), ✓ I did it today per box.
- Small picture on the right of each move: tap = big with steps, Read it, Pause, Videos; tap the big one = small.
- ⚙ Arrange my list: checkboxes hide (never delete), order arrows, Bring back the defaults.
- 💡 More moves: own moves, the Free exercise library (Free Exercise DB v1.1.0, public-domain words, loaded only when opened, 20 s limit per try), Find videos.
## Study Buddy 1.10.3 and Health Monitor 1.8.6 (2026-12-17; not live until Eric says yes)
A new home address (Eric: move her whole app to Firebase, like Greg's and Jacen's).
- The app now lives at **https://paulinas-study-buddy.web.app/** (Firebase Hosting site `paulinas-study-buddy` in `study-buddy-sync`). HOME_URL, the update check, the pairing QR (`?join=`) and the Health Monitor's home address point there. Uploaded from the laptop: `npx firebase-tools deploy --only hosting:paulina` (load tests run first).
- **Her things come with her.** A browser keeps each address's saved things apart, so the old address (GitHub Pages, now served from `docs/`) is a small mover page: it reads what the device saved there (study progress, flashcards, classes, lecture words and sound, Health Monitor, sync code) and hands it to the new address window to window. Both sides check each other's address. Nothing is deleted at the old address. A brand-new copy at the new address takes the old one as it is (so the exam date and settings aren't replaced by the defaults); a used one is combined like sync (newest of each item wins); Health Monitor data is combined by the Health Monitor itself (`hm_movein`). If the new tab is blocked or doesn't answer in 30 s, it says so, offers Try again and a backup file.
- The new address shows a box at the top: "Bring my things over" (opens the old address, which closes itself when done) or "No thanks". Setup › Back up keeps the button.
- Old links keep working: the old address, `health/?who=...`, the preview and any other old page land on the same place at the new address (after moving things, if there are any). The old offline copy (service worker and its caches) removes itself.
- tools/patch_move_in.py (study page + Health Monitor), docs/ (mover), firebase.json/.firebaserc/package.json, tools/move_test.mjs (old-first, new-first, combine, old links, Health link; runs in CI).

## Study Buddy 1.10.2 (2026-12-17)
A fun name, and About This App (Eric: every copy has both, like his own Study Buddy and Greg's/Jacen's 1.7.3).
- **Your Study Buddy's name**: a small list next to the name at the top picks a fun name ("Paulina's, Honeybunny Study Buddy"); Setup › 🏷 Your Study Buddy's name adds her own (with what it means) or removes one. Saved in her profile, so it syncs. tools/patch_buddy_name.py.
- **ℹ️ About This App ▾** at the top right: version, ⬆ Upgrade App (blue when a newer version is out, gray when this is the newest, a plain line says which), What's new (law changes and app news), Terms, More about this app. A backup to the automatic updates. Opens only on a click; a click elsewhere, a second click or Escape closes it. Each check gives up after 15 s; Upgrade App waits for a recording lecture to be saved first. It replaces the 📜 Terms button at the top. tools/patch_about_menu.py (code from Greg's repo).
- tools/study_classes_test.mjs: name and About checks (no open on hover, blue/gray, closes on outside click and Escape, Terms, What's new, Upgrade App reopens the app with the name kept).
- tools/port_from_greg.py follows Greg's 1.7.3 (no name list in the Health Monitor; About This App stays). Its sync.js part no longer matches Greg's newer sync.js (NO_SYNC line): refresh it before the next Health Monitor port.

## Study Buddy 1.10.1 and Health Monitor 1.8.5 (2026-12-17, live)
Tidier on a phone. Paulina's phone showed the top row jumbled after updating.
- **Study page tabs** (Today, My classes, Plan ...) sat on top of each other on a phone. Since 1.8.0 every button has min-width:24px (accessibility); an explicit min-width lets a flex item shrink below its words, so the nine tabs were squeezed into the screen instead of sliding. They now keep their size and slide sideways, with a fade on the side that has more, and the open tab is slid into view.
- The app's name was cut to "Pau…": on a phone the Terms button shows just 📜 (screen readers still hear "Terms and disclaimer") and the name may take two lines.
- Setup › About you: the name, exam date and number boxes ran together on one line with their labels out of place (a label is an inline box). Each now sits on its own line.
- Progress was wider than a phone, so the page zoomed out: the boxes couldn't shrink below the subject table, so the table's own sideways scroll never started. Fixed.
- Phone turned sideways: the subtitle hides and the top part is tighter.
- **Health Monitor 1.8.5** (same as Greg's/Jacen's 1.7.2, tools/patch_phone_layout.py in their repo): the name no longer squeezes into a thin column; its own row of buttons (Home, Today, Appointments ... Doctor report, Settings) is one sliding row on a phone instead of a pile covering half the screen; 3-a-row tabs fit; sideways the top part scrolls away; Meal plan table, long drop-downs and two-column boxes stay inside the screen; the "making a remote" bar no longer covers the top row. The 📚 Paulina's Study Buddy link stays on one line (also in tools/port_from_greg.py).
- **Load test**: a new phone check opens every tab at 320×640, 360×780 and 780×360 and fails if the page is wider than the screen or a tab or top-row button is squeezed (it fails on 1.10.0, passes now).
- tools/patch_phone_layout.py (study page; src/template.html, index.html, demo/index.html). Demo rebuilt.

## Health Monitor 1.8.4 (2026-12-17; Eric said yes)
Remote control after the internet drops (from ELM Computer View's RULES 38, apps 392-393). Built on top of 1.8.3.
- A device with "Let my other devices control this one" listens again as soon as the internet is back, and only one listen runs at a time (back online and back on screen no longer start a second loop).
- The remote says plainly when this device has no internet, and tries again (up to 4 times) when both devices write at the same moment instead of showing "Couldn't send: busy".
- (Every storage call already has a time limit here since 1.8.3, so that part of the ELM fix was already in.)

## Study Buddy 1.10.0 and Health Monitor 1.8.3 (2026-12-17; not live until Eric says "push it")
Jacen's study features (Greg's/Jacen's 1.7.0), for Paulina. Built on top of 1.9.4 / 1.8.2.
- 🎓 **My classes** tab: add her bar subjects or a law school term all at once (say them, paste a list, or "Fill in the bar exam subjects"); one she already has is never added twice. A "How this works" box explains every step in plain words.
- 🎙 **Record a lecture** on any class: words show up as they are said and every sentence is saved right away; the screen stays on; listening restarts by itself after pauses, dropouts and the app going to the background; a recording cut off by a closed app is finished the next time it opens; it stops and saves by itself after 4 hours.
- 🔊 **The lecture's sound is saved too** (same as Greg's/Jacen's 3ab1618), in pieces of 5 minutes, so nothing is lost when live words can't be made (no internet, speech to text blocked, phone stopped listening). **📝 Turn the sound into words** runs a free Whisper model on the device (transformers.js 4.3.2 + onnxruntime in asr/, model downloaded once from Hugging Face, about 40 MB on a phone, 80 MB on a computer); parts already done are kept. ▶ Listen, 🗑 Delete the sound only. The sound stays on the recording device; the words sync. The service worker keeps the word maker in its own cache, so it works offline and isn't downloaded again with each update.
- 📝 **Lectures and notes** per class: read, copy, hear out loud, rename, delete.
- 🗂️ **Flashcards from her own AI**: copy a ready-made request (starter cards for a class, or cards from one lecture), paste the answer back; cards she already has are skipped. ▶ **Practice** by ticked parts, with the same come-back-later boxes.
- ✍️ **Writing helper** (Essays tab) asks **School or bar study** or **Work** first. School: her AI tutors (issues to spot, an IRAC outline, a model paragraph on a different, made-up fact pattern, feedback) and never writes the answer. Work: her AI drafts it for her to check, marks anything to verify with [CHECK], and must not make up facts, cases or citations; a reminder says to leave out real names and private details. A Word file (.docx) opens in her own editor and can be read back in.
- 📁 **Classes as folders** on a computer with Chrome or Edge: pick a folder once; each class gets its own folder (Lectures with words and sound, Flashcards.txt, Notes.txt, Writing) kept up to date by itself. The folder is only a copy; a file she changed there is never overwritten. In Safari, Firefox or on a phone the button doesn't show.
- **Sync**: big data is split over several records (one record holds at most about 900,000 characters, so sync used to stop for good past 1 MB); the base64 step no longer crashes past about 100 KB; lecture words go in their own locked records (long lectures in parts); every call to the storage server has a 60-second time limit, so a connection that never answers can't freeze sync. Classes, cards, lectures and writing are merged item by item, so two devices never undo each other's changes.
- Back up / Restore now include the lectures' words; Erase everything removes them too.
- **Health Monitor 1.8.3**: the same sync fixes (split big data, base64 crash, time limit). Nothing else changed.
- Built with tools/patch_study_classes.py (pieces in tools/study_classes/) and tools/patch_health_sync.py, then src/health/build.py and tools/make_demo.py. New test: tools/study_classes_test.mjs (62 checks, a pretend microphone and word maker, headless, fake storage server), also run on every pull request.
## Study Buddy 1.9.4 and Health Monitor 1.8.2 (2026-12-17; not live until Eric says "push it")
- Study Buddy › Today › **✅ My to-dos**: Paulina's to-do lists from her Health Monitor, right on her Study Buddy (Eric's rule: wherever a to-do list lives, it can always be reached from the Study Buddy). Same lists, not a copy: tick done, add a to-do, **➕ Make a new list**, 📷 Add from a photo (opens the photo box in her Health Monitor), 📋 All my lists. An open Health Monitor window shows each change at once; device sync works as before through the Health Monitor. If her record can't be read, the card writes nothing. tools/patch_my_todos.py.
- Health Monitor: Today › ➕ Make a new list (ported from Greg's 1.6.2); health/?who=...#w=projects&p=photos opens the photo box.
- Terms screens (Study Buddy and Health Monitor): the draft note about having the terms checked is gone (Eric: the screen never sends anyone to look for an attorney). Terms version unchanged. tools/patch_no_lawyer_note.py.
- Terms made more complete (Eric 2026-12-17), study page and Health Monitor: not a medical device and no doctor relationship, keep using a sensor's or cuff's own app and alarms; reminders can be late or missed; the makers never get, see or sell what you enter; 9. who can use it; 10. the rest still applies. TERMS_V 2026-12-17, so Paulina agrees once more. tools/patch_terms_more.py. README has a Terms section (attorney review before any public release is a developer note only).
- Tested: all four load tests, plus a two-window test (study page and Health Monitor open together: both directions, photo link, unreadable record left untouched).

## Study Buddy 1.9.3 and Health Monitor 1.8.1 (stability check 2026-12-17; not live until Eric says "push it")
- When the device is out of room for the app, saving no longer fails without a word: a clear message says the last change was not saved and what to do. In the Health Monitor, a list or medicine photo that doesn't fit is reported instead of leaving a broken picture.
- Both pages ask the browser to keep their saved data even when the device is low on space.
- Study page: tools/patch_storage_full.py (src/template.html, index.html, demo/index.html). Health Monitor: re-ported from Greg's 1.6.1 with tools/port_from_greg.py. Demo rebuilt with tools/make_demo.py. All four load tests pass.

## Health Monitor 1.8.0 (not live)
- Ported from Greg's Study Buddy 1.6.0 (ELM Computer View's remote changes of 2026-12-16): remote control with a joystick (four arrows around Select) on every remote, Home goes back to Today on the device in your hand and sends nothing, a short Controls list per linked device, ➕ Make a remote for this device by showing it once there (test, name, colour; hold a button to rename, teach again or delete), and one Screen off/on button whose label follows the other device.
- Page safeguards: each part starts on its own (safeStart).
- tools/load_test.mjs (same script as Greg's): opens the built page headless and fails on any page error; for the Health Monitor it also runs a two-device remote test against a fake storage server (nothing goes online). .github/workflows/load-test.yml runs it on every pull request, before anything reaches main (which GitHub Pages serves).

## Health Monitor 1.7.0 (not live)
- Ported from Greg's Study Buddy 1.5.0: ⚠ Allergies list (food, medicine, other; photo, speak or type), meal warning when a meal mentions a food on the list, medicine warning, symptom quick picks (stomach and reactions, how bad, when), and in the doctor report: allergies plus "Meals before symptoms (8 hours before)". Timing only; it never claims to find or diagnose allergies.
- On/off per person: Settings › What to track › Allergies and food reactions.
- Also brings Greg's 1.3.1 "Set up my Claude" into the Health Monitor's Setup.
- Preview data: made-up allergies, symptoms and meals.
## Study app 1.9.2 (2026-12-16)
- Setup › Set up my Claude (same as Greg's and Jason's): suggested rules for Paulina's own Claude app, editable, one-tap Copy, and 3 steps that say to add them after anything already in Claude's Instructions box, never replace it. Patch: tools/patch_set_up_claude.py.

## Study app 1.9.1 — 2026-12-16 (Eric)
- Install page at <address>/?install for the install email: one big Install button where the browser can install by itself (Chrome, Edge, Samsung Internet), otherwise that device's steps, big, with an arrow toward the menu (iPhone, iPad, Android, Firefox, Mac, Windows). Says when it's installed. tools/patch_study_install.py.

## Study app 1.9.0 and Health Monitor 1.5.0 — 2026-12-16 (Eric; from Greg's 4ff1176, 7f52336 and d77c1a0)
- Before you start (study app and Health Monitor): the full terms are shown in a scroll box, with the tick box and Continue at the bottom, in the text colour on the box colour so it is always easy to read.
- 📜 Terms and disclaimer: a Terms button at the top of the study app, and an item in the Health Monitor's name menu. Once agreed, the button reads Close and the agreed date is kept.
- Text colour: in the study app's Setup › Easier to see and use, and in the Health Monitor's colour settings. Black as standard (white in dark mode), with a warning when it is under 4.5:1 on the boxes.
- Health Monitor: 📲 Install this app (bar on Today, button under My devices and in the name menu, steps for each browser) and an install page at health/?who=<person>&install.

## Health Monitor 1.4.2 — 2026-12-16 (from Greg's 9d1402f)
- Under each medicine and supplement: "My doctor's reason" (typed or spoken, or via ✎ Edit), "Commonly used for" from a built-in list of about 120 common medicines and supplements (general information, not medical advice, works offline), and 🔎 Look it up, which opens MedlinePlus search for the generic name. Both lines are on the printout.

## Health Monitor 1.4.1 — 2026-12-16 (from Greg's 8a50f1c)
- ✎ Edit on every medicine and supplement (name, generic, strength, pills, when, times, what for, medicine/supplement, schedule). The duplicate check now needs the same strength too, so 300 mg and 150 mg of one drug stay two lines. Spoken "milligrams" is read as mg.

## Health Monitor 1.4.0 — 2026-12-16 (from Greg's 2a25d25)
- Diagnoses (new list `dx`, own What to track item, menu item, health card and doctor report) and Lab results can be added from a photo or scan (on-device reader), by speaking, by typing or pasting, or shared from Google Lens, through one check step. Lab lines are split into test, result with units, normal range and flag; a High/Low flag is worked out from the range when the paper doesn't show one; the collection date is picked up. Duplicates are left unticked.

## Health Monitor 1.3.1 — 2026-12-16 (from Greg's 4b607ae)
- No double entries: the medicine check step matches lines to the list by name or generic name (Lipitor = atorvastatin), and repeats within the import too. Those default to "Don't add it again", with "Update the one on my list" (shows which details differ) or "Add it anyway". To-dos from photos skip lines already on the chosen list.

## Health Monitor 1.3.0 — 2026-12-16 (from Greg's f1e40f3 and 6a0b177)
- Supplements are their own sub-item under Medicines, with their own list, menu item and report table.
- One standard format for medicines and supplements: name (generic name), strength, pills each time, how often, when. Spoken, typed or photographed lists are read into it, and common brand names get their generic name. 🖨 Print my list for the doctor.
- Medicine schedules: every day, certain days of the week, every few days, or only when needed. Today lists only what's due; "✓ Took all of today's" skips as-needed medicines, which sit apart with "✓ Took one now".

## Health Monitor 1.2.1 — 2026-12-16 (from Greg's ec2350e)
- 🎤 Speak instead of typing on every text, number and notes box (the browser's own speech recognition); Meals › say what you ate.

## Health Monitor 1.2.0 — 2026-12-16 (from Greg's a092c86 and c1f6063)
- Pills › 📷 Add medicines and supplements from a photo: the free on-device reader (Tesseract, in `health/ocr/`, Apache-2.0,
  nothing leaves the device) for printed lists and scans, or paste from Google Lens or your Claude app; check each line first.
- 🔊 Speak reads the medicine list out loud.
- Share into the app (installed on Android): the app's manifest has a share_target to `health/`; pick the person, then
  add the shared words as medicines or to-dos.
- To-dos from photos: the first to-do under a Title line is no longer dropped.

## Health Monitor 1.1.1 — 2026-12-16
- Roll-up bars (Settings and other folding sections): the whole bar is the button, with a big arrow and a Show/Hide pill (from Greg's 10957ce).

## 1.8.0 — 2026-12-16 — Easier to see and use (from Greg's 1.3.0)
- Setup › ♿ Easier to see and use: colour-blind friendly colours (red-green, blue-yellow, no colour), reduce motion
  (also follows the device), underline links. Skip link, clear focus outline, Esc closes a window, 24px minimum targets.
- First launch: "study aid, not legal advice; Health Monitor not medical advice, not for emergencies" notice with an
  unticked I agree box (sb_terms; shown again when TERMS_V changes). Full draft terms in Setup › 📜 Terms and disclaimer.
- Every Health Monitor is now 1.1.0 (ported from Greg's 1.3.0 with tools/port_from_greg.py): WCAG 2.2 AA pass,
  colour-blind modes on colours and charts, its own terms notice per person, "Get medical advice, if possible" on
  weight and meal plans.
- No maker's name in what Paulina sees (About, updates note, sync message).

## 1.7.1 — 2026-12-16 — Longer Add a device code
- An Add a device code now works for 30 minutes instead of 10 (study app and every Health Monitor). Allow is still needed on the first device.
- Preview copy with made-up sample data at `demo/`.

## 1.7.0 — 2026-12-16 — Health Monitor
- New on **Today**: **❤️ Health Monitor for Paulina**, **for Noah** and **for Jacen**, plus **+ Add a person** for anyone else
  (a ✕ takes an added person's button away; their data stays on the device). Each opens that person's own Health Monitor
  (`health/?who=...`): in a window of its own on a computer with the app installed, otherwise a new tab.
- Each person's Health Monitor is completely separate: their own data, settings, meal photos and device link
  (saved under `hm_<who>_` keys), and none of it mixes with Paulina's study progress (`sb_`, `bar_`, `fc_`).
- The Health Monitor is the same code as the Study Buddy Health Monitor 1.2.0: three-frame layout (top bar, side bar,
  page with the person's name), Settings with colour pickers, alert levels and glucose source (type in, Dexcom, Nightscout,
  Libre), meal photo and own description, calories and carbs from the built-in food list, Break it down with Claude,
  all my to-dos in one list, a tickable to-do report, blue borders by default, and each part in its own window when installed.
- Also from Greg's 1.2.0 (2026-12-16): section windows tile side by side when installed on a computer; the name at the top
  opens a menu (What's new, to-do report, settings and more); ◀ Back and ▶ Forward arrows; always opens on Today;
  Settings › 🗂 What to track turns each topic and sub-item on or off for that person (blood pressure, heart rate, cuff
  hookup, blood sugar, Dexcom, meals, photos and more).
- My projects › Add to-dos from photos (handwritten pages): attach the photos, paste the text (Google Lens, free), and each line
  becomes a to-do to tick off; the photos stay with the list on that device.
- `tools/port_from_greg.py` re-ports later Health Monitor changes from Greg's Study Buddy.
- Send a review or suggestion opens the person's own email with the To line left blank.
- The study app's service worker leaves the `health/` folder to the Health Monitor's own service worker.

## 1.6.0 — 2026-12-14 — My study schedule

- **⏰ My study schedule** on the Plan tab (same idea as ELM Computer View's "My schedule"): pick a time
  and days for Flashcards, MBE, MPRE, a timed essay, a Performance Test or the plan
- At that time the Study Buddy reminds her and opens it; if she is in the middle of something it asks first
  (Go / Later). Works while the app is open, also in the background (a device notification if she allows it)
- Grouped Every day / Weekdays / Weekends / Other days; tap a time to change it, ✕ to take it off,
  one switch turns all reminders off
- Red **OVERLAPS** tag on times within 10 minutes of each other on a shared day
- The schedule syncs to her other devices (newest change wins)
- Quieter sync (like Crosslink's quiet reconnect): a short internet hiccup retries in the background;
  a red warning only after 3 failed tries in a row or when she presses Sync now
- User guide (USER-GUIDE.md) and this changelog

## 1.5.0 — 2026-12-14 — Add a device

- **+ Add a device** with a 6-digit code or QR (10 minutes, one use), then **Allow / Deny** on the first
  device, like ELM Computer View's cloud "Add a device"
- The long sync code is handed over locked to the new device's one-time key; she never types it
- "Copy a link" removed (it carried the secret code); old 16-letter codes still work

## 1.4.0 — 2026-12-13 — Smarter flashcards

- A **Why:** line after every flashcard answer (deciding element + common trap) on all 246 cards
- Fix: How many could stay at 1 after Clear; changing subjects sets it to every card in those subjects
- After a full round of one subject, the next subject is checked for next time
- What's new box lists app changes too

## 1.3.1 — 2026-12-13 — Law changes

- FRE 801(d)(1)(A) and CA Rule 7.3 updated; **What's new** box and Setup › Law changes; changed cards
  marked 🆕 UPDATED

## 1.3 — 2026-12-12 — Sync my devices

- Encrypted sync between her laptop, phone and tablet through Firebase (free plan), no account needed

## 1.2 — 2026-12-13 — More practice

- Performance Tests tab (3 PTs, 90-minute timer, grading prompt), 79 MPRE questions, essay issue checklists

## 1.1 — 2026-12-13 — First version

- Flashcards with spaced repetition, MBE practice, 13 timed essays with a copy-paste grading prompt for any
  chatbot, countdown study plan, progress, installable offline app
