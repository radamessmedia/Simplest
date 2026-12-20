# Simplest: a Max for Live slicer with settings per slice

A Max Instrument that slices a sample like Simpler's Slice mode. Every slice has its own settings:

| Per slice | Range / options |
|---|---|
| Pitch | ±48 semitones |
| Algo | **Repitch**: pitch also changes speed, like a classic sampler. **Stretch**: granular, so pitch and time are independent |
| Mode | **One Shot**: plays the slice to its end. **Loop**: loops the slice while the key is held. **Thru**: plays on past the slice to the end of the sample (or to its start when reversed) |
| Gate | One Shot and Thru stop when you let go of the key (Loop always does) |
| Gain, Pan | −60 to +12 dB, 50L to 50R |
| Granular (Stretch mode) | **Stretch** 0.25x to 4x length. **Speed** −200 to +200 % (bipolar, so it runs backwards; 0 freezes the sound, and a frozen slice releases on note-off). **Grain** 10 to 400 ms. **Spray** 0 to 500 ms of random grain position |
| Filter | Off / LP / HP / BP, Cutoff, Res (12 dB state-variable filter) |
| Distortion | Roar-style curve display: drag it up/down for **Drive** and left/right for **Bias**, and double-click to change the type. Types: **Soft** (knee set by Shape), **Hard** (Shape lowers the clip point), **Fold** (sine folder, more folds with Shape), **Tube** (asymmetric), **Rectify** (Shape blends to full-wave), **Crush** (fewer steps with Shape). Knobs: **Drive, Shape, Bias, Mix**. A DC blocker cleans up after rectify, tube and bias |

**Slicing:**
- **Region:** N equal slices.
- **Beat:** a grid at 1 bar down to 1/32. The tempo comes from the **BPM** box, or set it to 0 to guess it from the sample length and Live's tempo.
- **Transient:** detects hits, with a **Sensitivity** control.

**Waveform:**
- **Mouse wheel:** zooms in and out around the mouse, with a smooth glide (speed: `WHEEL_STEP` in simplest_view.js). Shift+wheel or sideways scrolling moves left and right. The wheel needs Max 9.
- **Drag empty space** to scroll. Any mouse button works, including holding the wheel button.
- **Click** empty space to select a slice. The view no longer jumps when you click while zoomed in.
- **− / + / Fit** buttons are in the top right.
- **Slice markers:** drag one to move a slice boundary. **Double-click** empty space to add a marker, or a marker to delete it.
- **Labels:** each slice shows the **MIDI note** that plays it. Hand-set notes are shown in yellow.
- **Master marker (M, yellow):** the first marker. Slicing begins here, and dragging it re-slices from the new point.
- **Start handles (▲ along the bottom edge):** fine-tune where each slice starts playing. Double-click a handle to reset it.
- Playing slices show a **scanning highlight** and a playhead.

**Copy to all ▾** (SLICE panel) copies the selected slice's settings to every slice: everything, a whole module (Playback, Granular, Filter, Distortion), or a single parameter. **Reset ▾** resets this slice, all slices, or all notes (Auto Map). *Right-click menus aren't possible on Live's own knobs, because Live takes over right-click for automation and mapping.*

**Note mapping:**
- **Automatic (default):** Root plays slice 1, and each slice after it takes the next semitone.
- **Note** (in the SLICE panel) sets the selected slice's note by hand. **Learn** assigns the next note you play to the selected slice.
- Mapping several slices to the **same note** makes them play together, as layers.
- **Auto Map** puts every slice back to Root + slice number.
- The map lives in a [coll] in the MIDI path, so note timing never waits for JavaScript.

**Voices:** **Poly** plays up to 8 slices at once. **Mono** lets only one sound at a time, so each new note cuts the last one with a 4 ms fade.
**Choke groups (per slice, 1–8):** slices in the same group cut each other off in Poly mode, like an open and closed hi-hat.

**Last Played** makes the slice controls follow the last slice you played. **AMP** has the global Attack, Release and Poly/Mono. **Root** is the note that plays slice 1 (C1 by default).

## Install
1. Keep all five files in `dist/` together in one folder, for example in your User Library.
2. Drag `Simplest.amxd` onto a MIDI track.
3. Click the device's Edit button, then **Freeze** and save, so that the device carries its .js and .maxpat files with it.

**If the .amxd won't load:** make a new *Max Instrument*, open it in the editor, open `Simplest.maxpat` in Max, then select all, copy and paste it into the device. Save the device into the same folder as the other files.

## Use
- Drop a sample onto the waveform display.
- Click a slice in the waveform, or use the **Sl** number box, to edit it. All the slice controls show and edit only the selected slice.
- **Copy to all** copies the selected slice's settings to every slice. **Reset** and **Reset all** go back to the defaults.
- The per-slice settings are saved with your Live set (through `pattr slicedata`).

## How it's built (all of it is editable)
- `src/simplest_voice.genexpr` is the DSP for one voice. It goes into the gen~ inside `simplest.voice.maxpat`, and 8 voices run in `poly~`.
- `src/simplest_brain.js` does the slicing and transient detection, stores the settings for each slice, and syncs the UI.
- `src/simplest_view.js` draws the waveform view. The colours are at the top of the file.
- `build_simplest.py` regenerates everything in `dist/`. Edit the source files or the layout, then run `python3 build_simplest.py`.

The voices read slice settings from a buffer every sample, so you can change a looping slice while it plays.

Buffer layout: `---params` holds 21 values per slice (pitch, stretch, algo, mode, gate, gain, ftype, cutoff, res, drive, dtype, pan, grain, spray, speed, choke, start offset, note, dist shape, dist bias, dist mix), and the globals start at index 2688 (sample rate, slice count, root, attack, release, mono). poly~ receives *slice numbers* as its note numbers. The [coll] in front of it translates incoming MIDI notes into slice numbers. `---choke` holds, for each choke group (index 17 = mono), the ID of the voice that currently owns it. `---play` has one row per voice: playhead position (or −1 when idle) and the slice that voice is playing. `---slices` stores each slice's start in channel 1 and its end in channel 2.

## Known limits / ideas for next steps
- The per-slice controls can't be automated in Live, because they only show the selected slice.
- Loop mode has no crossfade at the loop point, so it can click on some material.
- Beat mode assumes 4/4.
- MIDI notes reach the voices at audio-block resolution, which is fine for drums at normal buffer sizes.
