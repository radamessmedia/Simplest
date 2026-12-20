# Simplest: a Max for Live slicer with settings per slice

A Max Instrument that slices a sample like Simpler's Slice mode. Every slice has its own settings:

| Per slice | Range / options |
|---|---|
| Pitch | ±48 semitones |
| Stretch | 0.25x to 4x (used when Algo = Stretch) |
| Algo | **Repitch**: pitch also changes speed, like a classic sampler. **Stretch**: granular, so pitch and length are independent |
| Mode | **One Shot**: plays the slice to its end. **Loop**: loops the slice while the key is held. **Thru**: plays from the slice start to the end of the sample |
| Gate | One Shot and Thru stop when you let go of the key (Loop always does) |
| Gain, Pan | −60 to +12 dB, 50L to 50R |
| Filter | Off / LP / HP / BP, Cutoff, Res (12 dB state-variable filter) |
| Dist | Soft (tanh) / Hard (clip) / Fold, Drive |

The global controls are Root (the note that plays slice 1, C1 by default), Grain size, Attack, Release and Volume. You can slice by **Region** (N equal slices) or by **Transient** (with a Sensitivity control). **Follow** selects whichever slice you play.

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

Buffer layout: `---params` holds 12 values per slice (pitch, stretch, algo, mode, gate, gain, ftype, cutoff, res, drive, dtype, pan), and the globals start at index 1536. `---slices` stores each slice's start in channel 1 and its end in channel 2.

## Known limits / ideas for next steps
- The per-slice controls can't be automated in Live, because they only show the selected slice.
- Loop mode has no crossfade at the loop point, so it can click on some material.
- There is no manual slice editing yet. Slices are either equal regions or transients.
- MIDI notes reach the voices at audio-block resolution, which is fine for drums at normal buffer sizes.
