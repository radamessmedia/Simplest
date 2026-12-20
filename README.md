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
| Distortion | Soft (tanh) / Hard (clip) / Fold, Drive |

**Slicing:**
- **Region:** N equal slices.
- **Beat:** a grid at 1 bar down to 1/32. The tempo comes from the **BPM** box, or set it to 0 to guess it from the sample length and Live's tempo.
- **Transient:** detects hits, with a **Sensitivity** control.

**Waveform:**
- **Click** a slice to select it.
- **Drag** a marker to move that slice's start, **double-click** to add or delete a marker, and the **mouse wheel** (or the Zoom box) zooms in.
- **Drag** empty space to pan when zoomed in.
- Playing slices show a **scanning highlight** and a playhead.
- Changing any slicing setting rebuilds the markers. Hand edits are saved with the set.

**Last Played** makes the slice controls follow the last slice you played. **AMP** has the global Attack and Release. **Root** is the note that plays slice 1 (C1 by default).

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

Buffer layout: `---params` holds 15 values per slice (pitch, stretch, algo, mode, gate, gain, ftype, cutoff, res, drive, dtype, pan, grain, spray, speed), and the globals start at index 1920. `---play` has one row per voice: playhead position (or −1 when idle) and the slice that voice is playing. `---slices` stores each slice's start in channel 1 and its end in channel 2.

## Known limits / ideas for next steps
- The per-slice controls can't be automated in Live, because they only show the selected slice.
- Loop mode has no crossfade at the loop point, so it can click on some material.
- Beat mode assumes 4/4.
- MIDI notes reach the voices at audio-block resolution, which is fine for drums at normal buffer sizes.
