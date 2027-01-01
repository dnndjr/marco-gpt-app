Marco GPT — Marco Malik के लिए सुधारी हुई source files

जरूरी बात
इस ZIP में कोई निजी Google/OpenAI/Lovable API key, token या खरीदे हुए credits नहीं हैं।
15,000 रोज़ाना credits केवल app की इस्तेमाल-सीमा हैं। ये Google/OpenAI का बिल नहीं चुकाते।
सीमा खत्म होने पर app अगले दिन 00:00 UTC पर refill करती है; इसमें payment लेना शामिल नहीं है।

बिना API key चलाने का सबसे आसान तरीका (computer या VPS)
1. Docker Desktop (computer) या Docker Engine + Compose (VPS) install करें।
2. ZIP निकालें। marco-gpt folder में terminal खोलें।
3. यह command चलाएँ:
   docker compose up --build -d
4. पहली बार Ollama का qwen2.5:3b model download होगा (लगभग 1.9 GB)।
5. Browser में http://localhost:3000 खोलें और सवाल पूछें।
6. बंद करने के लिए: docker compose down

API key की जरूरत नहीं। फिर भी model download के लिए internet, disk space,
काम करने लायक RAM/CPU और बिजली/hosting चाहिए। 8 GB उपलब्ध RAM एक व्यावहारिक
शुरुआती सुझाव है, guarantee नहीं। धीमे CPU पर जवाब देर से आ सकता है।
Ollama को public port पर expose न करें; compose उसे private network में रखता है।
VPS पर domain/HTTPS और firewall अलग से configure करने होंगे।

Docker के बिना computer पर
1. https://ollama.com से Ollama install करें और चालू रखें।
2. terminal में: ollama pull qwen2.5:3b
3. Node.js 22+ और FFmpeg install करें। Bun install करें।
4. इस folder में: bun install --frozen-lockfile --ignore-scripts
5. फिर: bun run start
6. http://localhost:3000 खोलें।
Default mode Ollama है। कोई .env बनाने या AI key डालने की जरूरत नहीं।

Railway या दूसरी hosting
ये files Node/Docker hosting के लिए हैं, static HTML hosting के लिए नहीं।
Railway पर app का container अकेला AI model नहीं चलाता। उसी private network में
Ollama service और downloaded model चाहिए, और OLLAMA_URL उस service का address होना चाहिए।
या आप अपनी Gemini/OpenAI key दे सकते हैं; उस provider की limits/billing लागू होंगी।
Hosting मुफ्त होने की guarantee नहीं। /app/data पर persistent volume लगाएँ।
Dockerfile को use करें; /health केवल web server की स्थिति बताता है, AI readiness नहीं।

Owner panel और optional services
Admin panel: /admin.html. ADMIN_PASSWORD unset हो तो password login बंद रहता है।
इसे इस्तेमाल करने के लिए अपनी hosting के secret settings में कम से कम 12 अक्षरों का
ADMIN_PASSWORD रखें। कोई साझा/default password नहीं दिया गया है। Password जानने वाला
व्यक्ति owner की chats पढ़ सकता है; leak हो तो password बदलें।
पुरानी owner email source से बरकरार है; ADMIN_EMAIL setting से बदल सकते हैं।
Google sign-in optional है। GOOGLE_CLIENT_ID न हो तो guest mode चलता है।
Guest quota cookie हटाकर reset की जा सकती है, इसलिए यह paid billing/access control नहीं है।
App की 'API key' button अपने app का 30-day access token बनाती है; वह Google/OpenAI key नहीं है।
इसे किसी और को न दें।

क्या उपलब्ध है
- Ollama text chat और plain-text files; Gemini/OpenAI का optional अपना-key mode।
- फोटो/वीडियो editing FFmpeg से local होती है; यह AI video generation नहीं है।
- नया icon: 512px, 192px, Apple touch icon, 32px और favicon.ico।
- Chat logging, likes, app API, settings, voice typing और मूल WhatsApp pairing code रखा गया है।
- बिना configured provider के image generation स्पष्ट error देती है; किसी अनजान
  public image service पर prompts अपने-आप नहीं भेजे जाते।
- Ollama का चुना text model फोटो/PDF नहीं समझता; इसके लिए compatible model/provider चाहिए।
- असफल AI/edit/image/video request पर app quota लौटती है।

क्या अभी verified नहीं है
- असली downloaded Ollama model से जवाब: इस परीक्षण में AI server simulated था।
- Google login, WhatsApp pairing, paid image service और AI video live tested नहीं हैं।
- मूल AI video integration experimental है, default बंद है और paid supported API चाहिए।
  ENABLE_EXPERIMENTAL_VIDEO को true करना उसके काम करने की guarantee नहीं है।
- आपके computer/VPS/Railway पर Docker deployment यहाँ नहीं चलाया गया।
- आपके browser में microphone/Urdu voice support device पर निर्भर है।

जाँच
bun run test
इन tests में quota, refunds, local AI requests, validation और provider errors जाँचे जाते हैं।
Private keys, data/ sessions, WhatsApp credentials और node_modules ZIP में नहीं हैं।

संदर्भ
https://docs.ollama.com/quickstart
https://docs.ollama.com/api/chat
https://docs.ollama.com/docker
https://ollama.com/library/qwen2.5:3b
