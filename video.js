export async function video(prompt, seconds = 5) {
  if (process.env.ENABLE_EXPERIMENTAL_VIDEO !== 'true') throw new Error('AI video is experimental and disabled. It is not a free feature; a supported paid provider and API verification are required.');
  if (!process.env.GEMINI_API_KEY) throw new Error('AI video needs your own supported provider key and billing.');
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 4000) throw new Error('Invalid video description');
  const s = Math.min(15, Math.max(3, Math.round(Number(seconds)) || 5));
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST', signal: AbortSignal.timeout(180000), headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ model: process.env.VIDEO_MODEL || 'gemini-omni-1.2-flash', input: prompt, response_format: { type: 'video', duration: s + 's', resolution: '720p' } })
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message || 'Video needs a paid Gemini account');
  const v = d.steps?.flatMap(x => x.content || []).find(c => c.type === 'video');
  if (!v?.data) throw new Error('No video returned');
  return `data:${v.mime_type || 'video/mp4'};base64,${v.data}`;
}
