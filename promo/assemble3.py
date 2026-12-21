import sys, os
from PIL import Image, ImageDraw, ImageFont
from assemble import run, framed, D, NAVY, GOLD, LOGO

FB = f"{D}/fonts/Tajawal-Bold.ttf"
FM = f"{D}/fonts/Tajawal-Medium.ttf"
EMAIL = "owner@maestroegp.com"
CUT4 = {"iq": 3.73, "eg": 4.8}  # قصّ كلمتي المخزن/المرتبات المنطوقتين خطأً
SHOT = {"desk": {"pos": "desk_pos.png", "reports": "desk_reports.png", "inventory": "desk_inventory.png", "projects": "desk_projects.png"},
        "mob": {"pos": "mob_pos.png", "reports": "mob_reports.png", "inventory": "mob_inventory.png", "projects": "mob_projects.png"}}
TXT = {"iq": {"cta": "تواصل ويانا اليوم", "follow": "تابعنا حتى توصلك كل جديد"},
       "eg": {"cta": "تواصل معانا النهارده", "follow": "تابعنا عشان يوصلك كل جديد"}}

# مشاهد: (نوع، مصدر، مدة) — p=المقدّم، s=صورة متحركة، b=لقطة قديمة، w=شاشة نظام
PLAN = {
    1: [("p", None, 2.5), ("s", "pillar_cracked", 5.5)],
    2: [("p", None, 1.5), ("s", "pillar_collapse", 6.5)],
    3: [("p", None, 2), ("b", 3, 2.5), ("w", "pos", 3.5)],
    4: [("p", None, 1.5), ("w", "reports", 2.4), ("w", "inventory", 2.4)],
    5: [("p", None, 1.5), ("b", 5, 3), ("w", "projects", 3.5)],
}


def font(p, s):
    return ImageFont.truetype(p, s, layout_engine=ImageFont.Layout.RAQM)


def ctext(dr, W, y, text, f, fill):
    w = dr.textlength(text, font=f, direction="rtl")
    dr.text(((W - w) / 2, y), text, font=f, fill=fill, direction="rtl")


def label_png(W, H, text, out):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    f = font(FB, int(min(W, H) * 0.06))
    bh = int(min(W, H) * 0.11)
    y0 = H - bh - int(H * 0.06)
    dr.rounded_rectangle([W * 0.08, y0, W * 0.92, y0 + bh], radius=bh // 2, fill=(13, 27, 58, 225), outline=GOLD, width=3)
    tw = dr.textlength(text, font=f, direction="rtl")
    dr.text(((W - tw) / 2, y0 + bh * 0.18), text, font=f, fill=GOLD, direction="rtl")
    im.save(out)


def end_card(lang, W, H, out):
    bg = Image.new("RGB", (W, H), NAVY)
    lg = Image.open(LOGO).convert("RGBA")
    sz = int(min(W, H) * (0.42 if H > W else 0.38))
    lg = lg.resize((sz, sz), Image.LANCZOS)
    top = int(H * (0.18 if H > W else 0.08))
    bg.paste(lg, ((W - sz) // 2, top), lg)
    dr = ImageDraw.Draw(bg)
    base = min(W, H)
    y = top + sz + int(base * 0.05)
    ctext(dr, W, y, TXT[lang]["cta"], font(FB, int(base * 0.075)), (255, 255, 255))
    y += int(base * 0.12)
    fe = font(FB, int(base * 0.065))
    ew = dr.textlength(EMAIL, font=fe)
    pad = int(base * 0.03)
    dr.rounded_rectangle([(W - ew) / 2 - pad, y - pad * 0.6, (W + ew) / 2 + pad, y + base * 0.065 + pad], radius=18, outline=GOLD, width=3)
    dr.text(((W - ew) / 2, y), EMAIL, font=fe, fill=GOLD)
    y += int(base * 0.15)
    ctext(dr, W, y, TXT[lang]["follow"], font(FM, int(base * 0.05)), (200, 210, 230))
    bg.save(out, quality=95)


def still(img, W, H, dur, kind):
    """فلتر صورة ثابتة: دفع للأمام + اهتزاز (تشقق خفيف / انهيار قوي)."""
    fr = int(dur * 24)
    big_w, big_h = int(W * 1.12) // 2 * 2, int(H * 1.12) // 2 * 2
    amp = {"phone": 6, "pillar_cracked": 4, "pillar_collapse": 26}[kind]
    decay = {"phone": 0, "pillar_cracked": 0, "pillar_collapse": 1.6}[kind]
    freq = {"phone": 55, "pillar_cracked": 9, "pillar_collapse": 31}[kind]
    shake = f"{amp}*sin(t*{freq})*exp(-t*{decay})"
    flash = ",fade=t=in:st=0:d=0.25:color=white" if kind == "pillar_collapse" else ""
    return (f"scale={big_w*2}:{big_h*2}:force_original_aspect_ratio=increase,crop={big_w*2}:{big_h*2},"
            f"zoompan=z='min(zoom+0.0011,1.12)':d={fr}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s={big_w}x{big_h}:fps=24,"
            f"crop={W}:{H}:x='(iw-ow)/2+{shake}':y='(ih-oh)/2+{shake}*0.7',format=yuv420p,setsar=1{flash}")


def sfx(kind, dur):
    if kind == "phone":
        return (f"aevalsrc='0.35*sin(2*PI*1320*t)*sin(2*PI*1760*t)*lt(mod(t,1),0.45)*lt(mod(t*8,1),0.6)"
                f"+0.25*sin(2*PI*150*t)*lt(mod(t,1),0.45)':s=48000:d={dur}")
    if kind == "pillar_cracked":
        return f"anoisesrc=c=brown:a=0.25:d={dur}:r=48000,lowpass=f=180,volume=0.6"
    return f"anoisesrc=c=brown:a=0.9:d={dur}:r=48000,lowpass=f=400,afade=t=out:st=0.3:d={dur-0.3},volume=1.4"


def build(lang, ar):
    tag = ar.replace(":", "x")
    W, H = (720, 1280) if ar == "9:16" else (1280, 720)
    kind = "mob" if ar == "9:16" else "desk"
    tmp = f"{D}/tmp3_{lang}_{tag}"
    os.makedirs(tmp, exist_ok=True)
    norm = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps=24,format=yuv420p,setsar=1"
    pf = norm if ar == "9:16" else (
        f"split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=30:5,eq=brightness=-0.15[bg];"
        f"[b]scale=-2:{H}[fg];[bg][fg]overlay=(W-w)/2:0,fps=24,format=yuv420p,setsar=1")
    enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-c:a", "aac", "-ar", "48000", "-ac", "2"]
    segs = []

    # 0) افتتاحية: الهاتف يرن الساعة 3 الفجر
    out = f"{tmp}/s_intro.mp4"
    run(["-loop", "1", "-t", "2.6", "-i", f"{D}/stills/phone3am_{tag.replace('x', '')}.jpg".replace("916", "916").replace("169", "169"),
         "-f", "lavfi", "-i", sfx("phone", 2.6), "-filter_complex", f"[0:v]{still(None, W, H, 2.6, 'phone')}[v]",
         "-map", "[v]", "-map", "1:a", "-t", "2.6", *enc, out])
    segs.append(out)

    for i in range(8):
        pres = f"{D}/clips4/p_{lang}_9x16_{i}.mp4"
        plan = PLAN.get(i, [("p", None, 8)])
        inputs, fl, t, extra_audio = ["-i", pres], "", 0.0, None
        for k, (kd, src, dur) in enumerate(plan):
            if kd == "p":
                fl += f"[0:v]trim={t}:{t+dur},setpts=PTS-STARTPTS,{pf}[v{k}];"
            elif kd == "s":
                inputs += ["-loop", "1", "-t", f"{dur}", "-i", f"{D}/stills/{src}_{'916' if ar == '9:16' else '169'}.jpg"]
                n = len(inputs) // 2 - 1 if False else sum(1 for x in inputs if x == "-i") - 1
                fl += f"[{n}:v]{still(None, W, H, dur, src)},trim=0:{dur},setpts=PTS-STARTPTS[v{k}];"
                extra_audio = (src, t, dur)
            elif kd == "b":
                inputs += ["-i", f"{D}/clips_v1/eg_{tag}_{src}.mp4"]
                n = sum(1 for x in inputs if x == "-i") - 1
                fl += f"[{n}:v]trim=0.3:{0.3+dur},setpts=PTS-STARTPTS,{norm}[v{k}];"
            else:
                fp = f"{tmp}/f{i}_{k}.jpg"
                framed(SHOT[kind][src], W, H, fp)
                inputs += ["-loop", "1", "-t", f"{dur}", "-i", fp]
                n = sum(1 for x in inputs if x == "-i") - 1
                fr = int(dur * 24)
                fl += (f"[{n}:v]scale={W*2}:{H*2},zoompan=z='min(zoom+0.0008,1.06)':d={fr}:s={W}x{H}:fps=24,"
                       f"format=yuv420p,setsar=1,trim=0:{dur},setpts=PTS-STARTPTS[v{k}];")
            t += dur
        m = len(plan)
        fl += "".join(f"[v{k}]" for k in range(m)) + f"concat=n={m}:v=1:a=0[vc];"
        total = t
        if i == 4:
            fl = fl.replace("[vc];", "[vc0];")
            label_png(W, H, "المخزن  •  المرتبات  •  الورديات", f"{tmp}/label.png")
            inputs += ["-loop", "1", "-t", f"{total}", "-i", f"{tmp}/label.png"]
            n = sum(1 for x in inputs if x == "-i") - 1
            fl += f"[vc0][{n}:v]overlay=0:0:enable='gte(t,1.5)'[vc];"
            fl += f"[0:a]atrim=0:{CUT4[lang]},afade=t=out:st={CUT4[lang]-0.15}:d=0.15,apad,atrim=0:{total}[ac]"
        elif extra_audio:
            src, st, dur = extra_audio
            inputs += ["-f", "lavfi", "-i", sfx(src, dur)]
            n = sum(1 for x in inputs if x == "-i") - 1
            fl += (f"[{n}:a]adelay={int(st*1000)}|{int(st*1000)},volume=0.55[fx];"
                   f"[0:a][fx]amix=inputs=2:duration=first:normalize=0[ac]")
        else:
            fl += "[0:a]anull[ac]"
        run([*inputs, "-filter_complex", fl, "-map", "[vc]", "-map", "[ac]", "-t", f"{total}", *enc, f"{tmp}/s{i}.mp4"])
        segs.append(f"{tmp}/s{i}.mp4")

    card = f"{tmp}/card.jpg"
    end_card(lang, W, H, card)
    run(["-loop", "1", "-t", "5", "-i", card, "-f", "lavfi", "-t", "5", "-i", "anullsrc=r=48000:cl=stereo",
         "-vf", "fps=24,format=yuv420p,setsar=1,fade=t=in:st=0:d=0.5", "-c:v", "libx264", "-preset", "veryfast",
         "-c:a", "aac", "-shortest", f"{tmp}/s_end.mp4"])
    segs.append(f"{tmp}/s_end.mp4")

    wm = f"{tmp}/wm.png"
    Image.open(LOGO).convert("RGBA").resize((int(min(W, H) * 0.15),) * 2, Image.LANCZOS).save(wm)
    inputs = []
    for s in segs:
        inputs += ["-i", s]
    n = len(segs)
    fl = "".join(f"[{k}:v][{k}:a]" for k in range(n)) + f"concat=n={n}:v=1:a=1[cv][ca];"
    fl += f"[cv][{n}:v]overlay=W-w-24:24:enable='between(t,2.6,{2.6 + 8 * 8 - 1.2})'[v];[ca]loudnorm=I=-14:TP=-1.5[a]"
    names = {"iq": "Iraqi", "eg": "Egyptian"}
    final = f"{D}/MaestroEGP_{names[lang]}_{tag}.mp4"
    run([*inputs, "-i", wm, "-filter_complex", fl, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium",
         "-crf", "19", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", final])
    print("BUILT", final, flush=True)


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
