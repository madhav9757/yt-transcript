# 🎥 YouTube Live Transcript Generator (`yt-transcript-server`)

A high-performance, real-time Node.js backend that extracts audio from YouTube videos, chunks it into processed segments using `ffmpeg`, and transcribes speech locally using [`whisper.cpp`](https://github.com/ggerganov/whisper.cpp) (Whisper CLI).

The server streams real-time transcription chunks directly to clients using **Server-Sent Events (SSE)** or **WebSockets**, and automatically saves the complete transcription text file locally.

---

## 📑 Table of Contents

- [Features](#-features)
- [Architecture & Workflow](#-architecture--workflow)
- [Prerequisites](#-prerequisites)
- [Installation & Setup](#-installation--setup)
- [Project Directory Structure](#-project-directory-structure)
- [API Reference & Usage](#-api-reference--usage)
  - [1. Server-Sent Events (SSE) Endpoint](#1-server-sent-events-sse-endpoint)
  - [2. WebSocket Interface](#2-websocket-interface)
- [Client Integration Examples](#-client-integration-examples)
  - [JavaScript / Browser Fetch (SSE)](#javascript--browser-fetch-sse)
  - [cURL Command Line](#curl-command-line)
  - [Python Client](#python-client)
- [Output Files](#-output-files)
- [Configuration & Customization](#-configuration--customization)
- [Troubleshooting](#-troubleshooting)
- [License](#-license)

---

## ✨ Features

- ⚡ **Local Transcription**: Powered by compiled `whisper.cpp` (`whisper-cli.exe`) for fast, offline transcription without external API billing.
- 📡 **Real-time SSE Streaming**: Stream live transcript fragments chunk-by-chunk to front-end clients as they are processed.
- 🔄 **WebSocket Support**: Includes a WebSocket handler supporting real-time status reporting, live chunk updates, and request cancellation.
- 🎧 **Smart Audio Chunking**: Automatically downloads YouTube audio via `yt-dlp`, converts to 16kHz mono WAV via `ffmpeg`, and splits into 30-second segments for optimal processing.
- 💾 **Automatic Saving**: Consolidates full transcripts and saves them directly to the `./output` directory named by YouTube Video ID.
- 🧹 **Automatic Cleanup**: Temporary audio chunks are purged immediately after processing or on server interrupt signals.

---

## 🏗️ Architecture & Workflow

```mermaid
flowchart TD
    A[Client Request POST /transcript/stream] -->|YouTube URL| B[Express Server server.js]
    B --> C[yt-dlp: Download MP3 Audio]
    C --> D[ffmpeg: Convert to 16kHz Mono WAV]
    D --> E[ffmpeg: Segment into 30s Chunks]
    E --> F[whisper-cli.exe Transcribe Chunk]
    F -->|Stream partial text via SSE| G[Client Interface]
    F -->|Append text| H[Full Transcript Buffer]
    H -->|Save to file| I[output/VIDEO_ID.txt]
    F -->|Cleanup| J[Delete Temp Chunks]
```

1. **Client sends YouTube URL** to the `/transcript/stream` endpoint.
2. **Audio Download (`chunkAudio.js`)**: Uses `yt-dlp` to extract the best audio stream into MP3 format.
3. **Format Conversion**: Uses `ffmpeg` to transform MP3 into a 16kHz, single-channel (mono) `.wav` file required by Whisper.
4. **Segmentation**: `ffmpeg` splits the WAV file into sequential 30-second chunks (`<id>_000.wav`, `<id>_001.wav`, etc.).
5. **Transcription (`runWhisper.js`)**: Each audio segment is passed to `whisper-cli.exe` loaded with the `ggml-tiny.en.bin` model.
6. **Live Streaming**: Partial transcription text is pushed via SSE data events (`data: {"text":"..."}`) to the client.
7. **Storage & Cleanup**: Upon completion, the entire transcript is written to `./output/<VIDEO_ID>.txt`, and temporary audio chunks are removed.

---

## 📋 Prerequisites

Ensure the following dependencies are installed and accessible on your system environment PATH:

1. **[Node.js](https://nodejs.org/)** (v18.0.0 or higher recommended)
2. **[yt-dlp](https://github.com/yt-dlp/yt-dlp)**: Must be installed and available globally in system PATH.
   ```bash
   # Windows (via winget or scoop)
   winget install yt-dlp
   # macOS
   brew install yt-dlp
   ```
3. **[FFmpeg](https://ffmpeg.org/)**: Must be installed and available globally in system PATH.
   ```bash
   # Windows (via winget or scoop)
   winget install ffmpeg
   # macOS
   brew install ffmpeg
   ```
4. **Whisper Executable & Model**:
   - Binaries should be located in `./Whisper/Release/whisper-cli.exe`
   - GGML model file should be placed at `./Whisper/Release/ggml-tiny.en.bin`

---

## 🚀 Installation & Setup

1. **Clone the repository**:

   ```bash
   git clone https://github.com/madhav9757/yt-transcript.git
   cd yt-transcript
   ```

2. **Install Node.js dependencies**:

   ```bash
   npm install
   ```

3. **Verify Executable & Model File Structure**:
   Ensure `whisper-cli.exe` and `ggml-tiny.en.bin` exist inside `./Whisper/Release/`:

   ```text
   yt-transcript/
   └── Whisper/
       └── Release/
           ├── whisper-cli.exe
           └── ggml-tiny.en.bin
   ```

   _(Note: You can download other GGML models such as `ggml-base.en.bin` or `ggml-small.en.bin` from HuggingFace / whisper.cpp repository)._

4. **Start the Server**:
   ```bash
   npm start
   ```
   The server will start listening at:
   `http://localhost:3000`

---

## 📁 Project Directory Structure

```text
yt-transcript/
├── Whisper/
│   └── Release/
│       ├── whisper-cli.exe       # Pre-compiled whisper.cpp CLI binary
│       └── ggml-tiny.en.bin      # Whisper GGML model binary
├── output/                       # Destination folder for saved .txt transcripts
├── temp/                         # Temporary directory for downloaded & chunked audio files
├── utils/
│   └── exec.js                   # Child process execution helper (execStream)
├── wisper/                       # Core transcription modules
│   ├── chunkAudio.js             # Audio downloader & ffmpeg chunker
│   ├── cleanup.js                # Exit & signal handlers for file cleanup
│   └── runWhisper.js             # Whisper CLI executor & streamer
├── ws/
│   └── whisperSocket.js          # WebSocket handler implementation
├── server.js                     # Main Express server entry point
├── package.json                  # Dependencies & start script
└── README.md                     # Documentation
```

---

## 📡 API Reference & Usage

### 1. Server-Sent Events (SSE) Endpoint

Requests audio extraction and returns a real-time event stream.

- **URL**: `/transcript/stream`
- **Method**: `POST`
- **Headers**: `Content-Type: application/json`
- **Response Format**: `text/event-stream`

#### Request Body

```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
}
```

#### Stream Response Format

Each partial chunk transcript is sent as a JSON string:

```text
data: {"text":"Welcome back to another video today we are going to explore"}

data: {"text":"how to set up local speech recognition with node js"}

event: done
data: done
```

If an error occurs during processing:

```text
event: error
data: YouTube download failed: Video unavailable
```

---

### 2. WebSocket Interface

Located in `ws/whisperSocket.js`, this interface supports bi-directional communication and cancellation.

#### Sending Messages

- **Start Transcription**:

  ```json
  {
    "type": "start",
    "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  }
  ```

- **Cancel Transcription**:
  ```json
  {
    "type": "cancel"
  }
  ```

#### Server Messages Received

- **Status Update**: `{"type": "status", "message": "Downloading audio"}`
- **Progress Update**: `{"type": "progress", "chunk": 1, "total": 5}`
- **Partial Result**: `{"type": "partial", "text": "transcribed line here"}`
- **Completion**: `{"type": "done"}`
- **Cancellation Confirmation**: `{"type": "cancelled"}`

---

## 💻 Client Integration Examples

### JavaScript / Browser Fetch (SSE)

You can consume the SSE stream directly in modern JavaScript using `fetch` and a ReadableStream reader:

```javascript
async function getYouTubeTranscript(youtubeUrl) {
  const response = await fetch("http://localhost:3000/transcript/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: youtubeUrl }),
  });

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let fullText = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split("\n\n");

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const dataStr = line.replace("data: ", "").trim();
        if (dataStr === "done") {
          console.log("✅ Transcription Finished!");
          continue;
        }
        try {
          const parsed = JSON.parse(dataStr);
          if (parsed.text) {
            console.log("🎙️ Partial:", parsed.text);
            fullText += parsed.text + " ";
          }
        } catch (e) {
          // ignore non-json stream frames
        }
      }
    }
  }

  console.log("📝 Final Full Transcript:", fullText);
}

// Example Call
getYouTubeTranscript("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
```

---

### cURL Command Line

To view the raw stream directly in your terminal:

```bash
curl -N -X POST http://localhost:3000/transcript/stream \
  -H "Content-Type: application/json" \
  -d "{\"url\":\"https://www.youtube.com/watch?v=dQw4w9WgXcQ\"}"
```

---

## 💾 Output Files

When a video is processed, the full transcript text file is automatically created inside the `./output` directory:

- Filename pattern: `./output/<VIDEO_ID>.txt` (e.g., `./output/dQw4w9WgXcQ.txt`)
- File format: Plain UTF-8 text containing the merged transcription of all chunks.

---

## ⚙️ Configuration & Customization

You can adjust key parameters directly in the source code:

| Setting                    | File Location          | Default Value        | Description                                                                |
| :------------------------- | :--------------------- | :------------------- | :------------------------------------------------------------------------- |
| **Port**                   | `server.js`            | `3000`               | Port on which HTTP server listens.                                         |
| **Chunk Segment Duration** | `wisper/chunkAudio.js` | `30` seconds         | Duration (in seconds) per audio chunk segment passed to Whisper.           |
| **Whisper Threads**        | `wisper/runWhisper.js` | `6` threads (`-t 6`) | CPU threads assigned to `whisper-cli.exe`. Adjust based on your CPU cores. |
| **Whisper Model**          | `wisper/runWhisper.js` | `ggml-tiny.en.bin`   | Model weight file path inside `./Whisper/Release/`.                        |
| **Audio Sample Rate**      | `wisper/chunkAudio.js` | `16000` Hz           | Audio resampling rate required for Whisper compatibility.                  |

---

## 🔍 Troubleshooting

### 1. `yt-dlp` error: "ExtractorError / Sign in to confirm you're not a bot"

- **Solution**: The server passes `--extractor-args "youtube:player_client=android"` in `chunkAudio.js` to bypass standard bot detection. Make sure `yt-dlp` is updated to the latest version (`yt-dlp -U`).

### 2. `whisper-cli.exe` fails or fails to execute

- **Solution**: Verify that `Whisper/Release/whisper-cli.exe` and `Whisper/Release/ggml-tiny.en.bin` exist. Make sure Visual C++ Redistributable (or appropriate runtime libraries on Windows) is installed if running on Windows.

### 3. `ffmpeg` command not found

- **Solution**: Ensure `ffmpeg` is installed and registered in system PATH. Test by running `ffmpeg -version` in terminal/command prompt.

---

## 📜 License

ISC License. Free for personal, academic, and commercial use.
