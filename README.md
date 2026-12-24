# Simplest: a Max for Live slicer with settings per slice

A Max Instrument that slices a sample like Simpler's Slice mode. Every slice has its own settings:

| Module | What's in it |
|---|---|
| **Slicing** (under the waveform) | Region / Beat / Transient selector. One knob area shows only the controls for the current mode: **Slices** (Region), **Division + BPM** (Beat) or **Sensitivity** (Transient). Plus **Root** and **Vel** (velocity sensitivity: 0% = every note at full level, 100% = fully sensitive; applies to all slices). In Beat mode the BPM is **linked to the Live set's tempo** by default. Click the chain button (or type a BPM) to unlink and set your own (0 = guess it from the sample length) |
| **Grain** (under the waveform) | **Warp** button (each click steps to the next of Off, Beats, Texture, Re-Pitch, Complex and wraps round; shift-click steps back; see Warp below) and the knobs of the chosen mode; the others are hidden. Off: none. Beats: Stretch, Rate, Loop. Texture: Stretch, Speed (bipolar, 0 = freeze), Grain, Spray. Re-Pitch: Stretch. Complex: Stretch, Speed, Grain |
| **Slice** | Header: padlock, play mode buttons (▶\| One Shot, ↻ Loop, ▶▶ Thru), slice number. Then Gate, Choke group, MIDI Note, Pitch, Gain and Pan (each with a padlock underneath, locked by default), **Copy / Paste / Copy to all**, **Randomize all** |
| **Filter** | While a note plays, the curve in the display is redrawn in green where that note's filter is right now, envelope and keytrack included. Left half, the display: click the type button in the top-left corner (**DJ** by default, then LP, HP, BP, Comb, Formant, Off), drag left/right for Cutoff and up/down for Resonance. **DJ**: left = low-pass, centre = off, right = high-pass. Padlock in the bottom-left corner Right half: four knobs, **Type, Key** (keytrack, -300 to +300%; 100% moves the cutoff by the same interval as the keys: how much the cutoff follows the key you play, counted from the Root note, plus the slice's Pitch; negative moves it the other way) on top and **Cutoff, Res** below; these are what you right-click to automate or map the filter |
| **Dist / FM** (share one spot) | Left half: the display (distortion curve or FM wave; drag up/down for Amount). Right half: four knobs. **Dist**: Type (Soft, Hard, Fold, Tube, Rectify, Crush), Amount, Bias, Mix. **FM**: Wave, Amount, Pitch, Fine. The button in the top-left corner names the module shown; click it to switch (both always run, and the choice is saved with the set). Padlock in the bottom-left corner, one per module |
| **Env** (per slice) | Each slice has its own **amp**, **filter** and **pitch** envelopes. Three buttons under the graph pick **AMP**, **FILTER** (neon green) or **PITCH** (pink). Drag the three points (attack; decay, where up/down also sets Sustain; sustain) or anywhere in their part of the graph, and drag the last part left/right for Release; the part a click would edit lights up under the mouse and a readout shows the value. Or use the knobs: Attack, Decay, Sustain, Release (times up to 30 s; Release always lasts its full time), plus the amount knob for the open envelope: **Flt Amt** (±6 octaves) or **Pitch Amt** (±48 semitones). The padlock (bottom left) locks the open envelope only, so each envelope has its own lock |
| **Out** | Poly/Mono, Last Played (on by default), Volume |

**Waveform:**
- **Drop** a sample anywhere on the waveform. The buttons in the bottom-right corner step through the folder that sample is in: **dice** loads a random other audio file from it, **◀ / ▶** load the previous / next one (by name, wrapping round). A sample chosen this way is loaded straight into the device and remembered with the set; a short note on the waveform names the file, or says why it could not be loaded.
- **Mouse wheel** zooms in and out around the mouse (Max 9). Shift+wheel or sideways scrolling moves left and right. **Drag empty space** to scroll. **Fit** (bottom-right corner) zooms all the way out.
- **Click** empty space to select a slice.
- **Slice markers** light up neon green when the mouse is over them, which means a click grabs the marker instead of scrolling. Drag one to move that slice's start. **Double-click** empty space to add a marker, or a marker to delete it.
- **Master marker (neon green):** the first marker. Slicing begins here. While you drag it, green ghost lines show where the new slices will land, and they are applied when you let go.
- **Start handles (▲ along the bottom edge):** fine-tune where each slice starts playing. Double-click a handle to reset it.
- **Labels** show each slice's MIDI note (hand-set notes in yellow). Playing slices show a scanning highlight and a playhead.

**Locks:** a locked part is skipped by **Copy/Paste**, **Copy to all** and **Randomize all**. The **Slice** padlock covers play mode, Gate and the Stretch button. **Pitch, Gain and Pan** each have their own padlock and are locked by default. Grain, Filter and Dist have one padlock each, and each envelope has its own. Choke, MIDI notes and start handles are never copied or randomized. Locks are saved with the set.

**Help:** hover over any control or display to see what it does in Live's **Info View** (toggle it with the **?** button at the bottom-left of Live). The texts are in `INFO` and `JSUI_INFO` in `build_simplest.py`.


## Install

- **Single file (simplest):** `release/Simplest.amxd` has everything inside it (the patch, the voice engine and all scripts). Put that one file anywhere in your User Library and drag it onto a MIDI track. Keep it away from the loose files in `dist/`, and do not keep an older copy of those loose files in a folder Live or Max searches: Max could pick up an old same-named script instead of the one inside the device.
- **Loose files (for editing):** the `dist/` folder: `Simplest.amxd` plus the `.js` files and `simplest.voice.maxpat`, which must stay together in one folder. This is the build to open in Max if you want to change something. To turn an edited device into a single file yourself, click the Freeze (snowflake) button in the Max editor's toolbar and save.

Both are written by `python3 build_simplest.py` from the same sources. `tests/freeze_test.js` re-reads the single file and checks that every embedded file is the tested one.

## Install
1. Keep all the files in `dist/` together in one folder, for example in your User Library.
2. Drag `Simplest.amxd` onto a MIDI track.
3. Click the device's Edit button, then **Freeze** and save, so that the device carries its .js and .maxpat files with it.

**If the .amxd won't load:** make a new *Max Instrument*, open it in the editor, open `Simplest.maxpat` in Max, then select all, copy and paste it into the device. Save the device into the same folder as the other files.

## Use
- Drop a sample onto the waveform display.
- Click a slice in the waveform, or use the **Sl** number box, to edit it. All the slice controls show and edit only the selected slice.
- **Copy**, **Paste** and **Copy to all** move the selected slice's settings around; the padlocks keep a module's settings out of Copy / Paste / Copy to all / Randomize all.
- Gate is on for new slices, and the device starts with Mono, Last Played and Global all on.
- **Warp** (the button above the Stretch knob; **Texture** by default, and sets saved before v0.62 keep Off where they had it): in every mode but Off, a slice's length follows the Live set's tempo. Its length is the original times *sample tempo / Live tempo* times the Stretch knob, so slices stay in time when the set's tempo changes.
  - **Formant** (Complex only, in Spray's place): at 0% the character of the sound (the vowel of a voice, the body of an instrument) moves up and down with Pitch, as in any sampler. At 100% it stays where it was while the note moves; in between it moves part of the way. With Formant above 0%, Complex switches to pitch-synchronous grains (two periods of the sound each, the Grain knob is not used). It is made for pitched, single-voice material such as vocals, basses and leads; on drums or chords plain Complex (0%) sounds better.
  - **Sample tempo**: the tag in the waveform's top-right corner. With the chain lit (default), a sample is taken to be at the Live set's tempo at the moment it is loaded, and that tempo is then held: load and slice a 130 BPM loop with the set at 130, and its slices stay in time at any tempo afterwards. If the set was at another tempo when you loaded it, drag the number up or down to set the sample's real tempo, double-click it to work it out from the sample's length (whole bars), or put the set at the sample's tempo and click the chain to take it. The held tempo is saved with the set. The Beat slicing grid uses the same tempo, so it no longer moves when the set's tempo changes.
  - **Off**: classic sampler, pitch changes speed, the tempo is ignored.
  - **Beats**: the slice is cut into chunks that each play at their own pitch and speed; only the spacing between them changes. Best for drums. Its knobs: **Rate** = where it is cut (Trans = at the sample's transients, or 1/32, 1/16, 1/8, 1/4, 1/2, Bar of the sample's tempo) and **Loop** = what happens when a chunk ends before the next is due (Once = fade out and leave a gap, Fwd = loop its second half, B&F = run its second half back and forth).
  - **Texture**: grains (Speed, Grain and Spray apply). The engine that "Stretch on" used to be.
  - **Re-Pitch**: speed and pitch change together, like a turntable.
  - **Complex**: grains that are lined up with each other so tones stay steady. Best for tonal material. It is this device's own method, not Ableton's Complex.
- **Automation and mapping**: every knob and button is a Live parameter, so it shows in Live's automation list, can be MIDI / key mapped and has Live's right-click menu. Play mode has no knob (it is the three icon buttons), so it is in the automation list as S Play Mode. A per-slice control always acts on the **selected** slice (the envelope knobs on the envelope that is open), or on every slice in Global mode, so automation is most predictable with Global on, or with Last Played off.
- **Global** (under Last Played): while on, every knob and display edit goes to **all** slices at once, not just the selected one. Each slice keeps its own note and start position, and settings you don't touch keep their per-slice values. The padlocks are greyed out while it is on.
- The **DIST / FM** button (top-left corner of the module) names the module you're looking at; click it to switch that spot between Distortion and FM. Both always run; the button only changes which one you see.
- **Envelopes** (AMP / FILTER / PITCH, per slice): attack, decay and release up to 30 s; the graph always fills the display. **Alt + drag** a segment to bend its curve (the segment lights up while Alt is held); **Alt + double-click** straightens it.
- **Filter**: type button in the top-left corner (DJ, LP, HP, BP, Comb, Formant, Off).
- **Distortion**: left half is the curve (drag up/down for Amount); right half has Type, Amount, Bias and Mix knobs.
- **FM**: a per-slice modulator that wobbles the playback pitch at audio rate (like Sampler's FM). Left half shows the modulator wave (drag up/down for Amount); right half has Wave (Sine, Tri, Saw, Square or Noise; Noise picks a new random value every cycle, so Pitch sets how fast it changes), Amount (100% = +-2 octaves), Pitch (semitones, tracks the slice's pitch) and Fine (cents).
- The per-slice settings are saved with your Live set (through `pattr slicedata`).

## How it's built (all of it is editable)
- `src/simplest_voice.genexpr` is the DSP for one voice. It goes into the gen~ inside `simplest.voice.maxpat`, and 8 voices run in `poly~`.
- `src/simplest_brain.js` does the slicing and transient detection, stores the settings for each slice, and syncs the UI.
- `src/simplest_view.js` draws the waveform view. The colours are at the top of the file.
- `build_simplest.py` regenerates everything in `dist/`. Edit the source files or the layout, then run `python3 build_simplest.py`.

- `tests/voice_test.js` runs the gen~ voice code in Node (no Max needed) and checks the filters, envelopes, FM, play modes, choke, stretch and distortion: `node tests/voice_test.js dist` after a build. `tests/env_test.js` does the same for the envelope display wired to the brain. `tests/folder_test.js` checks the dice / previous / next sample buttons. `tests/global_test.js` checks Global mode. `tests/warp_test.js` checks tempo following and the four Warp modes. `tests/automation_test.js` checks the controls as Live parameters (load guard, change-only writes). `tests/idle_test.js dist [older dist]` checks that idle voices skip their per-sample work without changing the sound. `tests/save_test.js` checks that Live is told about changes once, after the last one. `tests/cycle_test.js` checks the Warp button. `tests/layout_check.js` checks the built patch (patch cords, parameter names, overlapping controls). `tests/scope_check.js` checks the voice code for variables read outside the block they first appear in, which gen~ refuses to compile (the device goes silent) but the Node simulator accepts: `node tests/scope_check.js`.

The voices read slice settings from a buffer every sample, so you can change a looping slice while it plays.

Buffer layout: `---params` holds 52 values per slice (pitch, stretch, algo, mode, gate, gain, ftype, cutoff, res, drive, dtype, pan, grain, spray, speed, choke, start offset, note, dist shape, dist bias, dist mix, amp A/D/S/R, filter A/D/S/R, filter env amount, pitch A/D/S/R, pitch env amount, FM wave/pitch/fine/amount, the A/D/R curves of the three envelopes, filter keytrack, and the Beats rate and loop), and the globals start at index 6528 (sample rate, slice count, root, velocity sensitivity 0-1, -, mono). poly~ receives *slice numbers* as its note numbers. The [coll] in front of it translates incoming MIDI notes into slice numbers. `---choke` holds, for each choke group (index 17 = mono), the ID of the voice that currently owns it. `---play` has one row per voice: playhead position (or −1 when idle) and the slice that voice is playing. `---slices` stores each slice's start in channel 1 and its end in channel 2.

## Known limits / ideas for next steps
- The per-slice controls can't be automated in Live, because they only show the selected slice.
- Loop mode has no crossfade at the loop point, so it can click on some material.
- Beat mode assumes 4/4.
- MIDI notes reach the voices at audio-block resolution, which is fine for drums at normal buffer sizes.
