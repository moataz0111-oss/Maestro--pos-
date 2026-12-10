import sys, asyncio, os, subprocess, imageio_ffmpeg
from dotenv import load_dotenv
from emergentintegrations.llm.openai import OpenAISpeechToText
load_dotenv("/app/backend/.env")
FF = imageio_ffmpeg.get_ffmpeg_exe()


async def tr(p):
    a = p.replace(".mp4", ".mp3")
    subprocess.run([FF, "-y", "-loglevel", "error", "-i", p, "-vn", "-ac", "1", "-b:a", "64k", a])
    stt = OpenAISpeechToText(api_key=os.environ["EMERGENT_LLM_KEY"])
    with open(a, "rb") as f:
        r = await stt.transcribe(file=f, model="whisper-1", response_format="json", language="ar")
    os.remove(a)
    print(os.path.basename(p), "=>", r.text, flush=True)


async def main():
    await asyncio.gather(*[tr(p) for p in sys.argv[1:]])

asyncio.run(main())
