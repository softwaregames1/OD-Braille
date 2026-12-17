# OD Braille

An [OpenDraft](https://github.com/Proteus-Technologies-Private-Limited/OpenDraft)
add-on that exports the script as Braille Ready Format (.brf) in Unified
English Braille, translated on the device by liblouis compiled to
WebAssembly, with pages laid out by BANA *Braille Formats 2016*.

OD Braille's own code is MIT. liblouis (in `vendor/liblouis/`) is LGPL-2.1+
and kept as a separate module, so OpenDraft core stays MIT.
