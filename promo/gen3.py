import sys, json, os, requests, concurrent.futures as cf
from fal import submit, wait

IMG = {"9:16": "https://static.prod-images.emergentagent.com/jobs/b0761fae-24db-4067-af5a-e82236cd7ddd/images/20122223dcc6f23b187a1cd60c041e741aedce0f60d52fc26104f23cfb081756.jpeg",
       "16:9": "https://static.prod-images.emergentagent.com/jobs/b0761fae-24db-4067-af5a-e82236cd7ddd/images/fa996096f0b959b48345124190e43b37e82123417be8f0158a0eb97506160ab5.jpeg"}

LINES = {
 "iq": ["الساعة ثلاثة الفجر… تلفونك يرن. فرعك بيه مشكلة، وإنت ما تدري شنو صاير. تعرف شكد هالشي يكلفك؟",
        "أغلب المشاريع واكفة على سيستم يبين قوي… بس من جوّا متشقق، مثل هذا العمود.",
        "ينقطع الإنترنت؟ يوكف. يكثر الشغل؟ يعلّك. وكل دقيقة توكف بيها، فلوس تطلع من جيبك.",
        "مايسترو مو شاشة حلوة وبس… هو أساس كامل. يشتغل بلا إنترنت، ويطبع بنفس اللحظة.",
        "من مكتبك تشوف كل فروعك ومشاريعك: المبيعات، المَخْزَن، المُرَتَّبات، وكل وردية.",
        "وإنت برّا، موبايلك يخبرك أول بأول: ملخص يومك على الواتساب، وتنبيه فوري إذا صار فرق بالقاصة.",
        "سواء عندك مطعم واحد، أو مؤسسة بيها عشر مشاريع… السيستم يكبر وياك، وما يتعبك.",
        "لا تستنى العمود يوكع. راسلنا اليوم، وخلّي شغلك واكف على أساس صح."],
 "eg": ["الساعة تلاتة الفجر… موبايلك بيرن. الفرع فيه مشكلة، وانت مش عارف إيه اللي بيحصل. عارف ده بيكلفك كام؟",
        "أغلب المشاريع واقفة على سيستم شكله قوي… بس من جوه مشروخ، زي العمود ده.",
        "النت يقطع؟ يقف. الشغل يزيد؟ يهنّج. وكل دقيقة وقوف، فلوس بتطلع من جيبك.",
        "مايسترو مش مجرد شاشة حلوة… ده أساس كامل. شغال من غير نت، وبيطبع في ساعتها.",
        "من مكتبك تشوف كل فروعك ومشاريعك: المبيعات، المَخْزَن، المُرَتَّبات، وكل وردية.",
        "وانت برّه، موبايلك بيبلّغك أول بأول: ملخص يومك على الواتساب، وتنبيه فوري لو فيه فرق في الخزنة.",
        "سواء عندك مطعم واحد، أو شركة فيها عشر مشاريع… السيستم بيكبر معاك، ومش هيتعبك.",
        "ما تستناش العمود يقع. كلّمنا النهارده، وخلّي شغلك واقف على أساس صح."],
}
DIALECT = {
 "iq": "pure Iraqi Arabic, Baghdadi dialect, like a native man from Baghdad. Absolutely NO Gulf/Khaleeji accent, NO Egyptian, NO Modern Standard Arabic",
 "eg": "pure Egyptian Arabic, Cairene dialect, like a native man from Cairo. Absolutely NO Gulf/Khaleeji accent, NO Levantine, NO Modern Standard Arabic",
}
GEST = ["leans slightly toward the camera with a serious, intriguing look, raising one eyebrow",
        "points to the side as if at something behind him, knowing look",
        "shakes his head slowly, counting with his fingers",
        "smiles confidently, taps his open palm firmly as if showing a solid base",
        "gestures as if sweeping across a wide screen",
        "glances down as if checking his phone, then back to camera",
        "opens his arms wide to show growth, warm smile",
        "points directly at the camera with a confident friendly smile, then nods"]

BROLL = {
 "phone": "Cinematic close-up at night in a dark bedroom: a smartphone on a nightstand suddenly lights up and vibrates loudly with an incoming call, cold blue screen glow, the clock shows 3:00 AM, a man's hand reaches for it. Sound: phone ringing and vibration, quiet room. No speech, no voice, no music.",
 "pillar": "Cinematic slow dolly-in in a dark industrial hall: an old cheap point-of-sale terminal screen sits on top of a tall weathered concrete pillar full of deep cracks; the cracks slowly spread, dust and small concrete chips fall, the pillar creaks. Dramatic warm side light. Sound: cracking concrete, low tension rumble. No speech, no voice.",
 "collapse": "Cinematic slow motion: a cracked concrete pillar shatters and collapses into chunks and dust, the cheap point-of-sale terminal on top falls and breaks, paper receipts fly through the air. Dark industrial hall, dramatic light beams through dust. Sound: heavy concrete crash and debris. No speech, no voice.",
}
NEG = "text, subtitles, captions, watermark, cartoon, CGI, plastic skin, distorted hands, extra fingers, music, Gulf accent"


def job(kind, lang, idx, ar):
    if kind == "b":
        return "fal-ai/veo3.1/fast", {"aspect_ratio": ar, "duration": "4s" if lang == "phone" else "8s", "resolution": "720p",
                                     "generate_audio": True, "prompt": BROLL[lang] + " Photorealistic, no on-screen text.",
                                     "negative_prompt": "text, subtitles, speech, voice, people talking, watermark"}
    return "fal-ai/veo3.1/fast/image-to-video", {
        "image_url": IMG[ar], "aspect_ratio": ar, "duration": "8s", "resolution": "720p", "generate_audio": True,
        "prompt": (f"Photorealistic real-life footage: this exact man (keep his face and identity exactly as in the image) is a professional "
                   f"presenter speaking directly to camera in a premium dark navy studio with warm gold light. He speaks {DIALECT[lang]}, "
                   f"clear articulate pronunciation, calm confident persuasive tone like a top TV host, natural pace, perfect lip sync. "
                   f"He {GEST[idx]}. He says exactly: \"{LINES[lang][idx]}\" "
                   f"Natural skin texture, real micro-expressions, 50mm lens, steady camera, subtle slow push-in. "
                   f"Quiet room tone only, no music. No on-screen text, no subtitles."),
        "negative_prompt": NEG}


def run(kind, lang, idx, ar):
    out = f"/app/promo/clips4/{kind}_{lang}_{ar.replace(':','x')}_{idx}.mp4"
    if os.path.exists(out):
        return out
    ep, payload = job(kind, lang, idx, ar)
    res = wait(submit(ep, payload))
    os.makedirs("/app/promo/clips4", exist_ok=True)
    print("URL", res["video"]["url"], flush=True)
    with open(out, "wb") as f:
        f.write(requests.get(res["video"]["url"], timeout=300).content)
    return out


if __name__ == "__main__":
    specs = json.loads(sys.argv[1])
    with cf.ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(run, *s): s for s in specs}
        for f in cf.as_completed(futs):
            try:
                print("OK", f.result(), flush=True)
            except BaseException as e:
                print("FAIL", futs[f], str(e)[:300], flush=True)
