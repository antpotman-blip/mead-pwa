import React, { useState, useEffect } from 'react';
import axios from 'axios';

function nowReadable(ts) {
  return new Date(ts).toLocaleString();
}

export default function App() {
  const [mode, setMode] = useState('auto');
  const [input, setInput] = useState('');
  const [log, setLog] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  // Load notebook log from localStorage
  useEffect(() => {
    const raw = localStorage.getItem('mead_log');
    if (raw) setLog(JSON.parse(raw));
  }, []);
  useEffect(() => localStorage.setItem('mead_log', JSON.stringify(log)), [log]);

  function append(entry) {
    setLog(prev => [{ ...entry, ts: Date.now() }, ...prev].slice(0, 500));
  }

  async function callOpenAI(prompt, max_tokens = 300, temperature = 0.8) {
    const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
    if (!apiKey) throw new Error("API key missing in environment variables.");
    const resp = await axios.post(
      "https://api.openai.com/v1/chat/completions",
      {
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens,
        temperature
      },
      { headers: { Authorization: `Bearer ${apiKey}` } }
    );
    return resp.data.choices[0].message.content.trim();
  }

  async function handleAutoGenerate() {
    setIsLoading(true);
    try {
      const prompt = "Generate a short 6–12 line abstract hip-hop verse with dense internal rhymes and inventive metaphors.";
      const out = await callOpenAI(prompt);
      append({ mode: 'auto', text: out });
    } catch (e) {
      append({ mode: 'auto', text: "⚠️ Error: " + e.message });
    }
    setIsLoading(false);
  }

  async function handleSubmit() {
    setIsLoading(true);
    try {
      let prompt = '';
      if (mode === 'lyric') {
        prompt = `Convert the following thought into a 12–20 line hip-hop verse with dense internal rhyme and inventive metaphors. Thought: "${input}"`;
        const out = await callOpenAI(prompt, 500, 0.8);
        append({ mode: 'lyric', text: out, orig: input });
      } else if (mode === 'blurb') {
        prompt = `Rewrite this thought into a clear, first-person blurb (1–2 sentences): "${input}"`;
        const out = await callOpenAI(prompt, 120, 0.2);
        append({ mode: 'blurb', text: out, orig: input });
      }
    } catch (e) {
      append({ mode, text: "⚠️ Error: " + e.message, orig: input });
    }
    setInput('');
    setIsLoading(false);
  }

  return (
    <div className="app-shell">
      <header>
        <h1>Mead Lyric Engine</h1>
      </header>

      <nav className="tabs">
        <button className={mode === 'auto' ? 'active' : ''} onClick={() => setMode('auto')}>Auto Log</button>
        <button className={mode === 'lyric' ? 'active' : ''} onClick={() => setMode('lyric')}>Lyric Mode</button>
        <button className={mode === 'blurb' ? 'active' : ''} onClick={() => setMode('blurb')}>Blurb Mode</button>
      </nav>

      <main>
        <section className="status">
          Online Mode: {import.meta.env.VITE_OPENAI_API_KEY ? "✅ Enabled" : "❌ Missing API Key"}
        </section>

        {mode === 'auto' && (
          <section className="center">
            <button onClick={handleAutoGenerate} disabled={isLoading}>{isLoading ? '...' : 'Generate Now'}</button>
            <button onClick={() => { setLog([]); localStorage.removeItem('mead_log'); }}>Clear Log</button>
          </section>
        )}

        {(mode === 'lyric' || mode === 'blurb') && (
          <section className="editor">
            <textarea placeholder="Type your thoughts..." value={input} onChange={(e) => setInput(e.target.value)} />
            <div className="controls">
              <button onClick={handleSubmit} disabled={isLoading}>{isLoading ? '...' : 'Submit'}</button>
              <button onClick={() => setInput('')}>Clear</button>
            </div>
          </section>
        )}

        <section className="log">
          <h2>Notebook Log</h2>
          {log.length === 0 && <div className="empty">No entries yet</div>}
          {log.map((e, i) => (
            <div key={i} className="entry">
              <div className="meta">{e.mode.toUpperCase()} • {nowReadable(e.ts)}</div>
              <pre>{e.text}</pre>
              {e.orig && <div className="orig">orig: {e.orig}</div>}
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}