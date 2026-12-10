import sys, json, os, requests, concurrent.futures as cf
from fal import submit, wait

P916 = "https://static.prod-images.emergentagent.com/jobs/b0761fae-24db-4067-af5a-e82236cd7ddd/images/98e4f32944660b14115045b2cc8703ec16c56c7bbfee38d94774d17f71775324.jpeg"
P169 = "https://static.prod-images.emergentagent.com/jobs/b0761fae-24db-4067-af5a-e82236cd7ddd/images/478352cffc3aeb550ead8d74eea465be83a8ef24261c6f2715cdf9566cf93da4.jpeg"
STYLE = ("Premium cinematic tech commercial, dark navy blue studio, warm gold accent lights and glowing golden hexagon shapes, "
         "reflective floor, shallow depth of field, smooth slow camera move. No on-screen text, no subtitles, no captions.")

LINES = {
 "iq": ["شوف هالنظامين… نفس الشاشة ونفس الشكل، بس واحد رخيص والثاني غالي هواية. ليش؟ خلّي أفهمك.",
        "السر مو بالشاشة… السر بالأساس اللي واقف عليه النظام.",
        "النظام الرخيص، أول ما ينقطع الإنترنت يوكف، الطلبات تتأخر، والحسابات تضيع.",
        "أما مايسترو، يشتغل حتى بدون إنترنت، يطبع فوراً، ويرجع يزامن كل شي لحاله.",
        "ومن الكمبيوتر تدير كل فروعك ومشاريعك: مخزون، مشتريات، رواتب، وتقارير لكل وردية.",
        "وعلى موبايلك يوصلك ملخص يومي على الواتساب، وتنبيه فوري إذا صار فرق بالصندوق.",
        "مطعم، صالون، سوبرماركت، أو مؤسسة كاملة بكم مشروع… النظام يكبر وياك.",
        "لا تشتري شاشة… اشتري أساس. مايسترو إي جي بي، نظام إدارة مؤسستك من الصغيرة للكبيرة."],
 "eg": ["بص على السيستمين دول… نفس الشاشة ونفس الشكل، بس واحد رخيص والتاني غالي جداً. ليه؟ تعالى أقولك.",
        "السر مش في الشاشة… السر في الأساس اللي السيستم واقف عليه.",
        "السيستم الرخيص، أول ما النت يقطع يقف، الطلبات تتأخر، والحسابات تضيع.",
        "إنما مايسترو، شغال حتى من غير نت، بيطبع في ساعتها، وبيزامن كل حاجة لوحده.",
        "ومن الكمبيوتر تدير كل فروعك ومشاريعك: مخزن، مشتريات، مرتبات، وتقارير لكل وردية.",
        "وعلى موبايلك يجيلك ملخص يومي على الواتساب، وتنبيه فوري لو فيه فرق في الخزنة.",
        "مطعم، صالون، سوبرماركت، أو مؤسسة كاملة بكذا مشروع… السيستم بيكبر معاك.",
        "ما تشتريش شاشة… اشتري أساس. مايسترو إي جي بي، نظام إدارة مؤسستك من الصغيرة للكبيرة."],
}
DIALECT = {"iq": "Iraqi Arabic dialect (Baghdadi accent)", "eg": "Egyptian Arabic dialect (Cairo accent)"}

VISUALS = [
 None,
 "Two identical modern touchscreen POS terminals side by side on a stage. The left one stands on a solid glowing multi-layer platform of navy and gold slabs. The right one is balanced on crooked wooden sticks tied with tape, with a flickering red bulb hanging. Slow dolly in.",
 "Close-up: the POS terminal standing on crooked taped wooden sticks wobbles, its screen freezes with a loading spinner and a red no-wifi icon, paper receipts pile up unprinted, the sticks crack. Dramatic red light.",
 "Close-up: a sleek POS terminal on a solid navy-and-gold platform, a thermal receipt printer next to it instantly prints a receipt, the screen shows a green sync check icon, golden light pulses through the platform.",
 "The scene transitions from the POS terminal to a modern desk with two large computer monitors showing an elegant dark navy dashboard with gold charts, multiple branch cards, inventory tables and sales graphs. Smooth orbit camera.",
 "Transition from the computer monitors to a smartphone held in hand showing a WhatsApp-style chat with a daily sales summary message and a red alert notification for cash difference. Golden bokeh background.",
 None,
 None,
]


def job(lang, idx, ar):
    line = LINES[lang][idx]
    speech = f'The man speaks to camera in {DIALECT[lang]}, natural and confident, saying: "{line}"'
    if VISUALS[idx] is None:
        ep = "fal-ai/veo3.1/fast/image-to-video"
        payload = {"image_url": P916 if ar == "9:16" else P169, "aspect_ratio": ar,
                   "prompt": f"{speech}. He gestures naturally with his hands. {STYLE}"}
    else:
        ep = "fal-ai/veo3.1/fast"
        payload = {"aspect_ratio": ar,
                   "prompt": f"{VISUALS[idx]} A deep confident male voice-over narrator speaks in {DIALECT[lang]}, saying: \"{line}\". Subtle cinematic background music. {STYLE}"}
    payload.update({"duration": "8s", "resolution": "720p", "generate_audio": True,
                    "negative_prompt": "text, subtitles, captions, watermark, logo, distorted hands"})
    return ep, payload


def run(lang, idx, ar):
    out = f"/app/promo/clips/{lang}_{ar.replace(':','x')}_{idx}.mp4"
    if os.path.exists(out):
        return out
    ep, payload = job(lang, idx, ar)
    res = wait(submit(ep, payload))
    url = res["video"]["url"]
    os.makedirs("/app/promo/clips", exist_ok=True)
    with open(out, "wb") as f:
        f.write(requests.get(url, timeout=300).content)
    return out


if __name__ == "__main__":
    specs = json.loads(sys.argv[1])  # [[lang, idx, ar], ...]
    with cf.ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(run, *s): s for s in specs}
        for f in cf.as_completed(futs):
            try:
                print("OK", f.result(), flush=True)
            except Exception as e:
                print("FAIL", futs[f], str(e)[:300], flush=True)
