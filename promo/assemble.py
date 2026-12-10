import subprocess, sys, os
from PIL import Image, ImageDraw, ImageFilter
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
D = "/app/promo"
NAVY, GOLD = (13, 27, 58), (230, 176, 60)
LOGO = "/app/backend/static/branding/maestro-logo-original.png"
SCREENS = {  # scene index -> screenshots shown in 2nd half (real system screens)
    3: {"desk": ["desk_pos.png"], "mob": ["mob_pos.png"]},
    4: {"desk": ["desk_reports.png", "desk_inventory.png"], "mob": ["desk_reports.png", "desk_inventory.png"]},
    5: {"desk": ["desk_delivery.png", "desk_projects.png"], "mob": ["mob_reports.png", "mob_inventory.png"]},
}


def run(cmd):
    r = subprocess.run([FF, "-y", "-loglevel", "error", *cmd], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr[-800:])


def framed(src, W, H, out):
    bg = Image.new("RGB", (W, H), NAVY)
    glow = Image.new("RGB", (W, H), NAVY)
    im = Image.open(f"{D}/shots/{src}").convert("RGB")
    s = min(W * 0.9 / im.width, H * 0.78 / im.height)
    im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
    x, y = (W - im.width) // 2, (H - im.height) // 2
    ImageDraw.Draw(glow).rectangle([x - 18, y - 18, x + im.width + 18, y + im.height + 18], fill=GOLD)
    bg = Image.blend(bg, glow.filter(ImageFilter.GaussianBlur(28)), 0.45)
    ImageDraw.Draw(bg).rectangle([x - 4, y - 4, x + im.width + 4, y + im.height + 4], fill=GOLD)
    bg.paste(im, (x, y))
    bg.save(out, quality=95)


def build(lang, ar):
    tag = ar.replace(":", "x")
    W, H = (720, 1280) if ar == "9:16" else (1280, 720)
    kind = "mob" if ar == "9:16" else "desk"
    tmp = f"{D}/tmp_{lang}_{tag}"
    os.makedirs(tmp, exist_ok=True)
    norm = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps=24,format=yuv420p"
    segs = []
    for i in range(8):
        src = f"{D}/clips/{lang}_{tag}_{i}.mp4"
        out = f"{tmp}/s{i}.mp4"
        if i in SCREENS:
            shots = SCREENS[i][kind]
            per = 4.0 / len(shots)
            inputs, fl = ["-i", src], f"[0:v]trim=0:4,setpts=PTS-STARTPTS,{norm}[v0];"
            for k, sh in enumerate(shots):
                fp = f"{tmp}/f{i}_{k}.jpg"
                framed(sh, W, H, fp)
                inputs += ["-loop", "1", "-t", f"{per}", "-i", fp]
                fr = int(per * 24)
                fl += (f"[{k+1}:v]scale={W*2}:{H*2},zoompan=z='min(zoom+0.0009,1.08)':d={fr}:s={W}x{H}:fps=24,"
                       f"format=yuv420p,trim=0:{per},setpts=PTS-STARTPTS[v{k+1}];")
            fl += "".join(f"[v{k}]" for k in range(len(shots) + 1)) + f"concat=n={len(shots)+1}:v=1:a=0[v]"
            run([*inputs, "-filter_complex", fl, "-map", "[v]", "-map", "0:a", "-t", "8",
                 "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", "-ar", "48000", "-ac", "2", out])
        else:
            run(["-i", src, "-vf", norm, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
                 "-c:a", "aac", "-ar", "48000", "-ac", "2", out])
        segs.append(out)
    # end card: logo on navy, 3s silent
    card = f"{tmp}/card.jpg"
    bg = Image.new("RGB", (W, H), NAVY)
    lg = Image.open(LOGO).convert("RGBA")
    sz = int(min(W, H) * 0.75)
    lg = lg.resize((sz, sz), Image.LANCZOS)
    bg.paste(lg, ((W - sz) // 2, (H - sz) // 2), lg)
    bg.save(card, quality=95)
    run(["-loop", "1", "-t", "3", "-i", card, "-f", "lavfi", "-t", "3", "-i", "anullsrc=r=48000:cl=stereo",
         "-vf", f"fps=24,format=yuv420p,fade=t=in:st=0:d=0.6", "-c:v", "libx264", "-preset", "veryfast",
         "-c:a", "aac", "-shortest", f"{tmp}/s8.mp4"])
    segs.append(f"{tmp}/s8.mp4")
    # concat + logo watermark
    wm = f"{tmp}/wm.png"
    w = Image.open(LOGO).convert("RGBA").resize((int(min(W, H) * 0.16),) * 2, Image.LANCZOS)
    w.putalpha(w.getchannel("A").point(lambda a: int(a * 0.9)))
    w.save(wm)
    inputs = []
    for s in segs:
        inputs += ["-i", s]
    n = len(segs)
    fl = "".join(f"[{k}:v][{k}:a]" for k in range(n)) + f"concat=n={n}:v=1:a=1[cv][ca];"
    fl += f"[cv][{n}:v]overlay=W-w-24:24:enable='lt(t,{8*8})'[v]"
    names = {"iq": "Iraqi", "eg": "Egyptian"}
    final = f"{D}/MaestroEGP_{names[lang]}_{tag}.mp4"
    run([*inputs, "-i", wm, "-filter_complex", fl, "-map", "[v]", "-map", "[ca]", "-c:v", "libx264", "-preset", "medium",
         "-crf", "19", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", final])
    print("BUILT", final)


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
