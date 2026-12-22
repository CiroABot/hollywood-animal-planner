/** Asks a model running on this computer (LM Studio or Ollama) for one line of text. */
const SERVERS = ['http://127.0.0.1:1234/v1', 'http://127.0.0.1:11434/v1']

export async function ask(system, prompt) {
  for (const base of SERVERS) {
    try {
      const models = await (await fetch(base + '/models', { signal: AbortSignal.timeout(800) })).json()
      const model = models.data?.map(m => m.id).find(id => !/embed/i.test(id))
      if (!model) continue
      const r = await fetch(base + '/chat/completions', {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }], temperature: 0.9, max_tokens: 200 }),
      })
      const text = r.ok && (await r.json()).choices?.[0]?.message?.content
      if (text) return text
    } catch { /* not running: try the next one */ }
  }
  return null
}
