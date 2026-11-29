import sys, json, numpy as np, soundfile as sf, torch
sys.path.insert(0,'/home/davi/Work/Business/AI_Media/Audio_AI')
from audioai.podcast import render_kokoro_dialogue
segs = {
 "s1": "Your next meeting is in twelve minutes. NextUp puts the meeting, the attendees, and a short email brief on your Even G2 glasses, so you can act without opening your phone.",
 "s2": "The display is built for a quick glance: one meeting, a brief, and the next actions.",
 "s3": "If I'm running late, I pick a ready message and review it before confirming. Nothing is sent yet. And I still have five seconds to undo it.",
 "s4": "Undo cancels the queued message. Nothing was sent.",
 "s5": "Now I send it for real. Review, confirm, done.",
 "s6": "For email, I move through one message at a time, with the sender and a short summary.",
 "s7": "NextUp suggests short reply drafts. I review the exact reply before confirming, and every write needs an explicit confirmation.",
 "s8": "This demo runs on fictional data in the official Even Hub simulator. Google integration is configurable on the backend, and tokens never reach the glasses app.",
 "s9": "NextUp: your next meeting and inbox, at a glance. Built for Even Realities, AI Assistants and Work.",
}
meta={}
for k,t in segs.items():
    a = render_kokoro_dialogue([{"speaker":"adam","text":t}],"en",device="cpu")
    sf.write(f"{sys.argv[1]}/{k}.wav", a, 24000); meta[k]=len(a)/24000
    print(k, round(meta[k],2), flush=True)
json.dump(meta, open(f"{sys.argv[1]}/durs.json","w"))
