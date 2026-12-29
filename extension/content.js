(() => {
  const CSS = `
    :host { all: initial; }
    .card { position: fixed; z-index: 2147483647; box-sizing: border-box; width: 340px; max-width: calc(100vw - 16px);
      max-height: 400px; overflow: auto; padding: 14px 16px; border-radius: 12px; border: 1px solid #d9dde3;
      background: #fff; color: #1d2430; box-shadow: 0 8px 28px #0003;
      font: 14px/1.55 system-ui, "PingFang TC", "Microsoft JhengHei", sans-serif; }
    .head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .word { font-size: 20px; font-weight: 700; }
    .muted { color: #5d6878; font-size: 13px; }
    .badge { font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 9px; background: #e3edff; color: #1c4fa8; }
    .badge.current { background: #1c4fa8; color: #fff; }
    .zh { white-space: pre-line; margin: 8px 0; }
    .section { border-top: 1px solid #e6e9ee; padding-top: 8px; margin-top: 8px; }
    .section p { margin: 0 0 6px; }
    button { font: inherit; cursor: pointer; border: 1px solid #c9d0da; border-radius: 8px; background: transparent; color: inherit; padding: 3px 10px; }
    button:focus-visible { outline: 2px solid #2f6fde; outline-offset: 1px; }
    .save { background: #2459b8; border-color: #2459b8; color: #fff; }
    .save:disabled { background: transparent; color: #23744a; border-color: #23744a; cursor: default; }
    .actions { display: flex; gap: 8px; margin-top: 10px; }
    @media (prefers-color-scheme: dark) {
      .card { background: #1e232b; color: #e8ebf0; border-color: #3a424e; }
      .muted { color: #a4afbd; } .badge { background: #26406e; color: #cfe0ff; } .badge.current { background: #cfe0ff; color: #14284d; }
      .section { border-color: #3a424e; } button { border-color: #4a5462; }
      .save:disabled { color: #7fd0a3; border-color: #7fd0a3; }
    }`;

  let host = null;

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  async function send(message) {
    // After the extension is reloaded, old tabs lose their connection to it.
    if (!chrome.runtime?.id) throw new Error('VocabMon 已更新，請重新整理這個頁面。');
    const reply = await chrome.runtime.sendMessage(message);
    if (reply?.error) throw new Error('查詢失敗，請再試一次。');
    return reply?.value;
  }

  function close() {
    host?.remove();
    host = null;
  }

  function sentenceAround(range) {
    const start = range.startContainer;
    const parent = start.nodeType === Node.ELEMENT_NODE ? start : start.parentElement;
    const block = parent?.closest('p, li, td, th, dd, dt, h1, h2, h3, h4, h5, h6, blockquote, figcaption, article, section, div') ?? parent;
    if (!block) return '';
    const before = document.createRange();
    before.setStart(block, 0);
    before.setEnd(range.startContainer, range.startOffset);
    const offset = before.toString().length;
    const segments = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(block.textContent);
    return (segments.containing(offset)?.segment ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
  }

  function place(card, rect) {
    const gap = 8;
    const { width, height } = card.getBoundingClientRect();
    const below = rect.bottom + gap;
    const top = below + height <= innerHeight ? below : rect.top - gap - height;
    card.style.left = `${Math.max(gap, Math.min(rect.left, innerWidth - width - gap))}px`;
    card.style.top = `${Math.max(gap, Math.min(top, innerHeight - height - gap))}px`;
  }

  function renderOnline(box, data) {
    box.replaceChildren();
    for (const meaning of data.english?.meanings.slice(0, 2) ?? []) {
      const p = el('p');
      p.append(el('span', 'muted', `${meaning.pos} `), meaning.definitions[0]?.text ?? '');
      box.append(p);
    }
    const own = data.english?.meanings.flatMap((m) => m.definitions).find((d) => d.example);
    const examples = [...data.examples, ...(own ? [{ en: own.example, zh: '' }] : [])].slice(0, 2);
    if (examples.length) box.append(el('p', 'muted', '例句'));
    for (const example of examples) {
      const p = el('p', '', example.en);
      if (example.zh) p.append(el('br'), el('span', 'muted', example.zh));
      box.append(p);
    }
    if (data.loading) box.append(el('p', 'muted', '載入例句…'));
    else if (!data.complete) box.append(el('p', 'muted', '部分網路資料暫時抓不到。'));
    else if (!box.childNodes.length) box.append(el('p', 'muted', '網路上沒有更多資料。'));
  }

  async function show(text, rect, context) {
    close();
    const current = host = el('div');
    const root = current.attachShadow({ mode: 'open' });
    const card = el('div', 'card');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', `VocabMon: ${text}`);
    root.append(el('style', '', CSS), card);
    document.documentElement.append(current);
    card.append(el('span', 'muted', '查詢中…'));
    place(card, rect);

    try {
      const entry = await send({ type: 'lookup', text });
      if (host !== current) return;
      if (!entry) return close();

      const head = el('div', 'head');
      const phonetic = el('span', 'muted', entry.phonetic && `/${entry.phonetic}/`);
      const speak = el('button', '', '🔊');
      speak.setAttribute('aria-label', '播放發音');
      let audio = '';
      speak.onclick = () => send({ type: 'play', url: audio, word: entry.word }).catch(() => {});
      head.append(el('span', 'word', entry.word), phonetic, speak);
      for (const tag of entry.tags) head.append(el('span', tag.current ? 'badge current' : 'badge', tag.label));

      const zh = el('div', 'zh', entry.zh || '內建字典沒有這個字的中文。');
      const more = el('div', 'section');
      more.append(el('span', 'muted', '載入英文解釋與例句…'));

      const actions = el('div', 'actions');
      const save = el('button', 'save', entry.saved ? '再存這一句' : '儲存');
      save.onclick = async (event) => {
        if (!event.isTrusted) return;
        save.disabled = true;
        try {
          await send({ type: 'save', text: entry.word, context });
          save.textContent = '已儲存 ✓';
        } catch (error) {
          save.disabled = false;
          save.textContent = '儲存失敗，再試一次';
        }
      };
      const library = el('button', '', '字庫');
      library.onclick = (event) => event.isTrusted && send({ type: 'library' }).catch(() => {});
      actions.append(save, library);
      if (entry.lemma) {
        const base = el('button', '', `原形 ${entry.lemma}`);
        base.onclick = () => show(entry.lemma, rect, context);
        actions.append(base);
      }

      card.replaceChildren(head, zh, actions, more);
      place(card, rect);

      const request = { word: entry.word, lemma: entry.lemma, zh: entry.zh };
      const update = (data) => {
        if (host !== current) return;
        audio = data.english?.audio ?? '';
        if (data.english?.phonetic) phonetic.textContent = data.english.phonetic;
        renderOnline(more, data);
        place(card, rect);
      };
      const all = send({ type: 'online', entry: request });
      all.catch(() => {});
      const english = await send({ type: 'english', entry: request });
      if (english) update({ english, examples: [], loading: true });
      update(await all);
    } catch (error) {
      if (host !== current) return;
      card.append(el('p', 'muted', error.message));
      place(card, rect);
    }
  }

  document.addEventListener('dblclick', (event) => {
    if (!event.isTrusted || event.composedPath().includes(host)) return;
    if (event.target.closest?.('input, textarea, select') || event.target.isContentEditable) return;
    const selection = getSelection();
    const text = selection.toString().trim();
    if (!selection.rangeCount || !/^[A-Za-z][A-Za-z'’-]*$/.test(text)) return;
    const range = selection.getRangeAt(0);
    show(text, range.getBoundingClientRect(), {
      sentence: sentenceAround(range), url: location.href, title: document.title,
    });
  });
  document.addEventListener('mousedown', (event) => {
    if (host && !event.composedPath().includes(host)) close();
  }, true);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); }, true);
})();
