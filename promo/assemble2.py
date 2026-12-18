import sys, os
from assemble import run, framed, FF, D, NAVY, LOGO
from PIL import Image

PLAN = {  # scene -> list of (kind, src, duration)
    0: [("p", None, 8)],
    1: [("p", None, 2.5), ("b", 1, 5.5)],
    2: [("p", None, 1.5), ("b", 2, 6.5)],
    3: [("p", None, 2), ("b", 3, 2.5), ("s", "pos", 3.5)],
    4: [("p", None, 1.5), ("b", 4, 2.5), ("s", "reports", 2), ("s", "inventory", 2)],
    5: [("p", None, 1.5), ("b", 5, 3), ("s", "delivery", 3.5)],
    6: [("p", None, 8)],
    7: [("p", None, 8)],
}
SHOT = {"desk": {"pos": "desk_pos.png", "reports": "desk_reports.png", "inventory": "desk_inventory.png", "delivery": "desk_projects.png"},
        "mob": {"pos": "mob_pos.png", "reports": "mob_reports.png", "inventory": "mob_inventory.png", "delivery": "mob_projects.png"}}


def broll(i, tag):
    p = f"{D}/clips_v1/eg_{tag}_{i}.mp4"
    return p if os.path.exists(p) else f"{D}/clips_v1/iq_{tag}_{i}.mp4"


def build(lang, ar):
    tag = ar.replace(":", "x")
    W, H = (720, 1280) if ar == "9:16" else (1280, 720)
    kind = "mob" if ar == "9:16" else "desk"
    tmp = f"{D}/tmp2_{lang}_{tag}"
    os.makedirs(tmp, exist_ok=True)
    norm = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps=24,format=yuv420p,setsar=1"
    pillar = (f"split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=30:5,eq=brightness=-0.12[bg];"
              f"[b]scale=-2:{H}[fg];[bg][fg]overlay=(W-w)/2:0,fps=24,format=yuv420p,setsar=1")
    segs = []
    for i in range(8):
        own = f"{D}/clips2/{lang}_{tag}_{i}.mp4"
        pres = own if os.path.exists(own) else f"{D}/clips2/{lang}_9x16_{i}.mp4"
        pf = norm if pres == own else pillar
        inputs, fl, t = ["-i", pres], "", 0.0
        for k, (kd, src, dur) in enumerate(PLAN[i]):
            if kd == "p":
                fl += f"[0:v]trim={t}:{t+dur},setpts=PTS-STARTPTS,{pf}[v{k}];"
            elif kd == "b":
                inputs += ["-i", broll(src, tag)]
                n = len(inputs) // 2 - 1
                fl += f"[{n}:v]trim=0.3:{0.3+dur},setpts=PTS-STARTPTS,{norm}[v{k}];"
            else:
                fp = f"{tmp}/f{i}_{k}.jpg"
                framed(SHOT[kind][src], W, H, fp)
                inputs += ["-loop", "1", "-t", f"{dur}", "-i", fp]
                n = len(inputs) // 2 - 1
                fr = int(dur * 24)
                fl += (f"[{n}:v]scale={W*2}:{H*2},zoompan=z='min(zoom+0.0008,1.06)':d={fr}:s={W}x{H}:fps=24,"
                       f"format=yuv420p,setsar=1,trim=0:{dur},setpts=PTS-STARTPTS[v{k}];")
            t += dur
        m = len(PLAN[i])
        fl += "".join(f"[v{k}]" for k in range(m)) + f"concat=n={m}:v=1:a=0[v]"
        out = f"{tmp}/s{i}.mp4"
        run([*inputs, "-filter_complex", fl, "-map", "[v]", "-map", "0:a", "-t", "8", "-c:v", "libx264", "-preset", "veryfast",
             "-crf", "19", "-c:a", "aac", "-ar", "48000", "-ac", "2", out])
        segs.append(out)
    card = f"{tmp}/card.jpg"
    bg = Image.new("RGB", (W, H), NAVY)
    lg = Image.open(LOGO).convert("RGBA")
    sz = int(min(W, H) * 0.75)
    lg = lg.resize((sz, sz), Image.LANCZOS)
    bg.paste(lg, ((W - sz) // 2, (H - sz) // 2), lg)
    bg.save(card, quality=95)
    run(["-loop", "1", "-t", "3", "-i", card, "-f", "lavfi", "-t", "3", "-i", "anullsrc=r=48000:cl=stereo",
         "-vf", "fps=24,format=yuv420p,setsar=1,fade=t=in:st=0:d=0.6", "-c:v", "libx264", "-preset", "veryfast",
         "-c:a", "aac", "-shortest", f"{tmp}/s8.mp4"])
    segs.append(f"{tmp}/s8.mp4")
    wm = f"{tmp}/wm.png"
    w = Image.open(LOGO).convert("RGBA").resize((int(min(W, H) * 0.16),) * 2, Image.LANCZOS)
    w.save(wm)
    inputs = []
    for s in segs:
        inputs += ["-i", s]
    n = len(segs)
    fl = "".join(f"[{k}:v][{k}:a]" for k in range(n)) + f"concat=n={n}:v=1:a=1[cv][ca];"
    fl += f"[cv][{n}:v]overlay=W-w-24:24:enable='lt(t,64)'[v];[ca]loudnorm=I=-14:TP=-1.5[a]"
    names = {"iq": "Iraqi", "eg": "Egyptian"}
    final = f"{D}/MaestroEGP_{names[lang]}_{tag}.mp4"
    run([*inputs, "-i", wm, "-filter_complex", fl, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium",
         "-crf", "19", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", final])
    print("BUILT", final)


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
