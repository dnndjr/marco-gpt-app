const SYSTEM = 'You are Marco GPT, an AI assistant created by Marco Malik. Reply in the language and script the user writes in. Be helpful and honest. Never invent facts or claim code was tested. Your underlying model is configured by the operator; do not claim to be Google or OpenAI unless that provider is actually selected. When you create or edit files, give each complete file in its own code block whose first line is: ```language file:relative/path . For websites, make index.html self-contained. When editing an attached file, return the whole updated file.';
export function provider() {
  const configured = process.env.AI_PROVIDER;
  const name = configured || (process.env.GEMINI_API_KEY ? 'gemini' : process.env.OPENAI_API_KEY ? 'openai' : 'ollama');
  if (!['ollama', 'gemini', 'openai'].includes(name)) throw new Error('AI_PROVIDER must be ollama, gemini or openai');
  return name;
}
async function request(url, options) {
  let r;
  try { r = await fetch(url, { ...options, signal: AbortSignal.timeout(180000) }); }
  catch { throw new Error('AI server is not reachable. For no-key mode, start Ollama and download the configured model.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 429) throw new Error('AI provider usage limit reached. App credits cannot pay for provider usage. Try later.');
    if ([401, 403].includes(r.status)) throw new Error('AI provider rejected access. Check its key and account permissions.');
    if (r.status === 402) throw new Error('AI provider requires a funded account.');
    throw new Error(typeof d.error === 'string' ? d.error : d.error?.message || 'AI request failed');
  }
  return d;
}
export async function ask(text, history = [], file) {
  if (typeof text !== 'string' || !Array.isArray(history)) throw new Error('Invalid chat request');
  history = history.slice(-10).filter(h => h && ['user','ai'].includes(h.role) && typeof h.text === 'string').map(h => ({ role: h.role, text: h.text.slice(0, 30000) }));
  if (text.length > 30000 || history.some(h => h.text.length > 30000)) throw new Error('Message is too long');
  if (file && (typeof file.data !== 'string' || typeof file.type !== 'string' || file.data.length > 7000000)) throw new Error('Invalid or oversized attachment');
  const name = provider();
  if (name === 'gemini') {
    if (!process.env.GEMINI_API_KEY) throw new Error('Gemini needs your own API key. Use Ollama for no-key chat.');
    const parts = [{text: text || 'Describe this file'}];
    if (file) parts.push({inlineData: {mimeType: file.type, data: file.data}});
    const d = await request(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-flash-latest'}:generateContent`, {
      method:'POST', headers:{'content-type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
      body:JSON.stringify({systemInstruction:{parts:[{text:SYSTEM}]},contents:[...history.map(h=>({role:h.role==='ai'?'model':'user',parts:[{text:h.text}]})),{role:'user',parts}]})
    });
    const reply = d.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
    if (!reply) throw new Error('AI returned no answer. The request may have been blocked.');
    return reply;
  }
  let content = text || 'Read this attachment';
  if (file) {
    if (file.type !== 'text/plain') throw new Error('This model supports text attachments only. Photo/PDF understanding needs a compatible model/provider.');
    content += '\n\nAttached text:\n' + Buffer.from(file.data,'base64').toString('utf8');
  }
  const messages = [{role:'system',content:SYSTEM},...history.map(h=>({role:h.role==='ai'?'assistant':'user',content:h.text})),{role:'user',content}];
  if (name === 'ollama') {
    const base = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/,'');
    const d = await request(base+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:process.env.OLLAMA_MODEL||'qwen2.5:3b',messages,stream:false,options:{num_ctx:4096,num_predict:2048}})});
    if (!d.message?.content) throw new Error('Local AI returned no answer. Check that the model is installed.');
    return d.message.content;
  }
  if (!process.env.OPENAI_API_KEY) throw new Error('OpenAI needs your own API key. Use Ollama for no-key chat.');
  if (!process.env.OPENAI_MODEL) throw new Error('Set OPENAI_MODEL to a model available to your account.');
  const d = await request('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+process.env.OPENAI_API_KEY},body:JSON.stringify({model:process.env.OPENAI_MODEL,messages})});
  if (!d.choices?.[0]?.message?.content) throw new Error('AI returned no answer');
  return d.choices[0].message.content;
}
export async function image(prompt) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 4000) throw new Error('Enter an image description under 4000 characters');
  const {CF_ACCOUNT_ID:id,CF_API_TOKEN:t}=process.env;
  if (!id || !t) throw new Error('Image generation is not configured. No free image credits or image provider key are included. Photo editing works locally.');
  const d = await request(`https://api.cloudflare.com/client/v4/accounts/${id}/ai/run/@cf/black-forest-labs/flux-1-schnell`,{method:'POST',headers:{authorization:'Bearer '+t,'content-type':'application/json'},body:JSON.stringify({prompt})});
  if (!d.success || !d.result?.image) throw new Error('Image provider returned no image');
  return 'data:image/jpeg;base64,'+d.result.image;
}
