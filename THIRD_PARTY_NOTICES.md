# Third-Party Software, Models & Attribution

**VeloClip** is built upon [Clipmint](https://github.com/bennettc1213/clipmint-app) (MIT License, Copyright © 2026 Bennett Church / BencStudio — see [LICENSE](LICENSE)).

VeloClip bundles the following open-source libraries, AI models, and fonts so it runs locally on your device. Each component keeps its own license.

| Component | Used for | License |
| --- | --- | --- |
| [Clipmint](https://github.com/bennettc1213/clipmint-app) (Copyright © 2026 Bennett Church / BencStudio) | Base local video-clipping engine & Electron wrapper | MIT |
| [Transformers.js](https://github.com/huggingface/transformers.js) 4.3.2 | Runs Whisper speech recognition in the browser | Apache-2.0 |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | WebAssembly model inference | MIT |
| [Whisper tiny](https://huggingface.co/Xenova/whisper-tiny) (OpenAI, ONNX export by Xenova) | Built-in offline speech-to-text model | MIT |
| [MediaPipe Face Detection](https://github.com/google-ai-edge/mediapipe) | Local active-speaker & webcam tracking | Apache-2.0 |
| [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) | Client-side H.264/AAC MP4 muxing for WebCodecs export | MIT |
| [mp4box.js](https://github.com/gpac/mp4box.js) | Streaming MP4/MOV demuxing for long VODs & exact frame decoding | BSD-3-Clause |
| Fonts from [Fontsource](https://fontsource.org): Inter, JetBrains Mono, Montserrat, Poppins, Anton, Bangers, Archivo Black, Bebas Neue, Luckiest Guy, Permanent Marker (`latin` & `latin-ext`) | Studio UI & Romanian-diacritic caption styles | SIL Open Font License 1.1 |
| [Electron](https://www.electronjs.org) | Desktop shell wrapper | MIT |

Model weights in `web/packs/` are stored as base64 text parts and rebuilt in the browser by `web/packs.js`.
