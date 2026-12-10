# Voice (tgiann-voice)

ai-core's voice is [tgiann-voice](https://github.com/TGIANN/tgiann-voice), a framework-free script (GPL-3.0) that stands in for pma-voice 7.x: it `provide`s `pma-voice`, `mumble-voip`, `tokovoip`, `toko-voip` and `tokovoip_script` and answers pma-voice's exports and events, so radio, phone and HUD scripts written for pma-voice run unchanged. Do not run pma-voice next to it. Its pma-voice / TokoVoip contract, the exports for radio and phone scripts, the signal and jammers are in its README. The recipe installs it in `resources/[standalone]`.

ai-core feeds it through its adapter (`resources/[ai]/ai-core/resource/server/voice/`):

| What | How |
|---|---|
| Settings | ai-core's Voice tab, sent live with `setConfig`; the keys the phone owns (`signal*`, `jammer*`) and the `backend` stay in tgiann-voice's own files |
| Frequency spans | ai-core's Frequencies tab (jobs, gangs, on duty); the whole list replaces tgiann-voice's spans |
| First run | What tgiann-voice runs with (its `data/` files, pma-voice's convars) comes into the panel once: settings still at their default, and the spans all or none (a span the panel cannot hold keeps tgiann-voice on its own spans, with a console warning) |
| Players | Every loaded character's name, jobs, gangs and duty job |
| Items | The `radio` and `megaphone` items through ai-core's inventory layer (counts, use, add / remove) |
| Hands | Free hands and not dead (ai-core's hands and medical layers) |

Keys (range, radio talk) are GTA key mappings: players change them in GTA's Settings > Key Bindings > FiveM, not in ai-core's Keybinds tab.

A server that still runs ai-voice next to tgiann-voice refuses players with a console message: remove ai-voice and its `ensure` line.
