import sys, json, os, requests, concurrent.futures as cf
from fal import submit, wait

IMG = {"9:16": "https://static.prod-images.emergentagent.com/jobs/b0761fae-24db-4067-af5a-e82236cd7ddd/images/98e4f32944660b14115045b2cc8703ec16c56c7bbfee38d94774d17f71775324.jpeg",
       "16:9": "https://static.prod-images.emergentagent.com/jobs/b0761fae-24db-4067-af5a-e82236cd7ddd/images/478352cffc3aeb550ead8d74eea465be83a8ef24261c6f2715cdf9566cf93da4.jpeg"}

LINES = {
 "iq": ["شوف هذا السيستم وهذا السيستم… نفس الشكل ونفس الشاشة، بس واحد رخيص والثاني غالي. تدري ليش؟",
        "الفرق مو بالشاشة… الفرق بالأساس اللي واكف عليه السيستم.",
        "السيستم الرخيص، أول ما ينقطع الإنترنت يوكف، والطلبات تتأخر، وحساباتك تضيع.",
        "أما مايسترو، يشتغل حتى بلا إنترنت، يطبع بنفس اللحظة، ومن يرجع الخط يحدّث كلشي وحده.",
        "ومن الكمبيوتر تدير فروعك ومشاريعك كلها: المَخْزَن، المشتريات، المُرَتَّبات، وتقرير لكل وردية.",
        "وعلى موبايلك توصلك رسالة واتساب بملخص يومك، وتنبيه فوري إذا صار فرق بالقاصة.",
        "مطعم، صالون، ماركت، أو مؤسسة بيها أكثر من مشروع… السيستم يكبر وياك خطوة بخطوة.",
        "لا تشتري شاشة… اشتري أساس. مايسترو إي جي بي، سيستم يدير شغلك من الصغير للكبير."],
 "eg": ["بص على السيستم ده والسيستم ده… نفس الشكل ونفس الشاشة، بس واحد رخيص والتاني غالي. عارف ليه؟",
        "الفرق مش في الشاشة… الفرق في الأساس اللي السيستم واقف عليه.",
        "السيستم الرخيص، أول ما النت يقطع يقف، والأوردرات تتأخر، وحساباتك تضيع.",
        "إنما مايسترو، شغال حتى من غير نت، بيطبع في ساعتها، وأول ما النت يرجع بيحدّث كل حاجة لوحده.",
        "ومن الكمبيوتر تدير كل فروعك ومشاريعك: المَخْزَن، المشتريات، المُرَتَّبات، وتقرير لكل وردية.",
        "وعلى موبايلك توصلك رسالة واتساب بملخص يومك، وتنبيه فوري لو فيه فرق في الخزنة.",
        "مطعم، صالون، سوبر ماركت، أو شركة فيها أكتر من مشروع… السيستم بيكبر معاك.",
        "ما تشتريش شاشة… اشتري أساس. مايسترو إي جي بي، سيستم يدير شغلك من الصغير للكبير."],
}
DIALECT = {
 "iq": "pure Iraqi Arabic, Baghdadi dialect, like a native man from Baghdad. Absolutely NO Gulf/Khaleeji accent, NO Egyptian, NO Modern Standard Arabic",
 "eg": "pure Egyptian Arabic, Cairene dialect, like a native man from Cairo. Absolutely NO Gulf/Khaleeji accent, NO Levantine, NO Modern Standard Arabic",
}
GEST = ["raises both open palms toward two imaginary screens, curious expression",
        "taps his temple knowingly then points down to the floor",
        "shakes his head slightly with a disappointed look",
        "smiles confidently and nods",
        "counts on his fingers naturally while explaining",
        "lifts his smartphone briefly and glances at it",
        "opens his arms wide to show growth",
        "places hand on chest, warm confident smile, nods to camera"]


def payload(lang, idx, ar):
    return {
        "image_url": IMG[ar], "aspect_ratio": ar, "duration": "8s", "resolution": "720p", "generate_audio": True,
        "prompt": (f"Photorealistic real-life footage of a real professional Arab businessman presenter speaking directly to camera "
                   f"in a premium dark navy studio with warm gold accent light. He speaks {DIALECT[lang]}, clear articulate "
                   f"pronunciation, calm warm persuasive tone like a professional TV host, natural pace, perfect lip sync. "
                   f"He {GEST[idx]}. He says exactly: \"{LINES[lang][idx]}\" "
                   f"Natural skin texture, real human micro-expressions, 50mm lens, steady camera, very subtle slow push-in. "
                   f"Quiet room tone only, no music. No on-screen text, no subtitles."),
        "negative_prompt": "text, subtitles, captions, watermark, cartoon, CGI, plastic skin, distorted hands, extra fingers, music, Gulf accent",
    }


def run(lang, idx, ar):
    out = f"/app/promo/clips2/{lang}_{ar.replace(':','x')}_{idx}.mp4"
    if os.path.exists(out):
        return out
    res = wait(submit("fal-ai/veo3.1/fast/image-to-video", payload(lang, idx, ar)))
    os.makedirs("/app/promo/clips2", exist_ok=True)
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
