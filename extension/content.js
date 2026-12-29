(() => {
  // The colors come from the background as variables, with those of the simple style until then.
  const CSS = `
    :host { all: initial; }
    .card { position: fixed; z-index: 2147483647; box-sizing: border-box; width: 340px; max-width: calc(100vw - 16px);
      max-height: 400px; overflow: auto; padding: 16px 18px; border-radius: var(--radius, 14px); border: var(--width, 1px) solid var(--line, #8888);
      color-scheme: light dark; background: var(--bg, light-dark(#fff, #20253a)); color: var(--text, light-dark(#1b2540, #eceefa));
      box-shadow: 0 10px 32px #0000003d; font: 14px/1.55 system-ui, "PingFang TC", "Microsoft JhengHei", sans-serif; }
    .card[data-scheme=light] { color-scheme: light; }
    .card[data-scheme=dark] { color-scheme: dark; }
    .head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .word, .english { font-family: Charter, "Iowan Old Style", Georgia, "Apple SD Gothic Neo", "Malgun Gothic", serif; }
    .word { font-size: 23px; line-height: 1.3; font-weight: 700; }
    .english { font-size: 15px; }
    :lang(ja) { font-family: "Hiragino Sans", "Yu Gothic", Meiryo, "Noto Sans JP", sans-serif; }
    .muted { color: var(--muted, inherit); font-size: 13px; }
    .badge { font-size: 11px; font-weight: 700; padding: 1px 8px; border-radius: 9px; background: var(--soft); color: var(--accent); }
    .badge.current { background: var(--accent); color: var(--bg); }
    .zh { white-space: pre-line; margin: 8px 0; }
    .section { border-top: 1px solid var(--line); padding-top: 10px; margin-top: 12px; }
    .section p { margin: 0 0 6px; }
    button { font: inherit; cursor: pointer; border: 1px solid var(--line); border-radius: 9px; background: transparent; color: inherit; padding: 4px 12px; }
    button:hover { border-color: var(--accent); }
    button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .save { background: var(--accent); border-color: var(--accent); color: var(--bg); font-weight: 700; }
    .save:disabled { background: var(--soft); border-color: var(--accent); color: var(--accent); cursor: default; }
    .quiet { border: 0; padding: 0; margin-top: 12px; font-size: 12px; color: var(--muted); text-decoration: underline; }
    .tools { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
    .icon { display: grid; place-items: center; width: 38px; height: 36px; padding: 0; color: var(--accent); }
    .icon.save:enabled { color: var(--bg); }
    svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    svg .solid { fill: currentColor; }
    .spoken { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .grammar { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; margin: 8px 0; font-size: 13px; }
    .usage { margin: 10px 0; padding: 8px 12px; border-radius: 8px; background: var(--soft); font-size: 14px; }
    .usage p { margin: 2px 0; }
    .grammar .english { font-size: 14px; }
    .irregular { font-weight: 700; color: var(--accent); }
    .grammar button { padding: 2px 9px; }
    .failed { margin: 8px 0 0; }`;

  // Drawn here, because an emoji looks different on every system. The first path is filled when "solid".
  const ICONS = {
    speak: { solid: true, paths: ['M11 5 6.5 9H3v6h3.5L11 19z', 'M15 9a4.2 4.2 0 0 1 0 6', 'M18 6a8.5 8.5 0 0 1 0 12'] },
    save: { paths: ['M6 3.5h12v17l-6-4.5-6 4.5z'] },
    again: { paths: ['M6 3.5h12v17l-6-4.5-6 4.5z', 'M12 7v6M9 10h6'] },
    saved: { paths: ['M6 3.5h12v17l-6-4.5-6 4.5z', 'm9 10 2.2 2.2L15 8'] },
    library: { paths: ['M12 6.5C10 5 7 4.5 3 4.5v13c4 0 7 .5 9 2 2-1.5 5-2 9-2v-13c-4 0-7 .5-9 2z', 'M12 6.5v13'] },
  };

  let host = null;

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  /** Japanese and Chinese share character codes but not all shapes, so the language is marked. */
  const inLang = (lang, node) => Object.assign(node, { lang });

  function setIcon(button, name, label) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    ICONS[name].paths.forEach((d, i) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      if (ICONS[name].solid && !i) path.setAttribute('class', 'solid');
      svg.append(path);
    });
    button.replaceChildren(svg);
    button.title = label;
    button.setAttribute('aria-label', label);
  }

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

  function blockOf(range) {
    const start = range.startContainer;
    const parent = start.nodeType === Node.ELEMENT_NODE ? start : start.parentElement;
    return parent?.closest('p, li, td, th, dd, dt, h1, h2, h3, h4, h5, h6, blockquote, figcaption, article, section, div') ?? parent;
  }

  const JAPANESE = /^[々〆ヶぁ-ゖァ-ヺー㐀-鿿Ａ-Ｚａ-ｚ０-９]$/;

  /** The text of the block without its furigana, and where in it the range starts: { all, at }. */
  function textAround(range) {
    const block = blockOf(range);
    if (!block) return { all: '', at: 0 };
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, (node) => (
      node.parentElement.closest('rt, rp, script, style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
    let all = '';
    let at = -1;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (at < 0 && range.comparePoint(node, node.length) >= 0) at = all.length + (node === range.startContainer ? range.startOffset : 0);
      all += node.data;
    }
    return { all, at: at < 0 ? all.length : at };
  }

  /**
   * Japanese has no spaces, so the text goes on after the selection: { text, before }.
   * Null when the characters are more likely Chinese.
   */
  function japaneseAt(range) {
    const { all, at } = textAround(range);
    if (!/[ぁ-ゖァ-ヺ]/.test(all) && !document.documentElement.lang.startsWith('ja')) return null;
    let end = at;
    while (end < all.length && end < at + 16 && JAPANESE.test(all[end])) end += 1;
    let start = at;
    while (start > 0 && start > at - 8 && JAPANESE.test(all[start - 1])) start -= 1;
    return end > at ? { text: all.slice(at, end), before: all.slice(start, at) } : null;
  }

  function sentenceAround(range) {
    const { all, at } = textAround(range);
    const segments = new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(all);
    return (segments.containing(at)?.segment ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
  }

  function place(card, rect) {
    const gap = 8;
    const { width, height } = card.getBoundingClientRect();
    const below = rect.bottom + gap;
    const top = below + height <= innerHeight ? below : rect.top - gap - height;
    card.style.left = `${Math.max(gap, Math.min(rect.left, innerWidth - width - gap))}px`;
    card.style.top = `${Math.max(gap, Math.min(top, innerHeight - height - gap))}px`;
  }

  function renderOnline(box, data, lang) {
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
      const p = el('p');
      p.append(inLang(lang, el('span', 'english', example.en)));
      if (example.zh) p.append(el('br'), el('span', 'muted', example.zh));
      box.append(p);
    }
    if (data.loading) box.append(el('p', 'muted', '載入例句…'));
    else if (!data.complete) box.append(el('p', 'muted', '部分網路資料暫時抓不到。'));
    else if (!box.childNodes.length) box.append(el('p', 'muted', '沒有更多資料。'));
  }

  /** The forms of the word, and its family, whose words can be looked up. */
  function renderGrammar({ word, forms, family }, open) {
    const nodes = [];
    if (forms.length) {
      const line = el('div', 'grammar');
      line.append(el('span', 'muted', `${word} 的變化`));
      for (const { label, form, irregular } of forms) {
        const item = el('span', 'muted', `${label} `);
        const text = el('span', irregular ? 'english irregular' : 'english', form);
        if (irregular) text.title = '不規則變化';
        item.append(text);
        line.append(item);
      }
      nodes.push(line);
    }
    if (family.length) {
      const line = el('div', 'grammar');
      line.append(el('span', 'muted', '詞性家族'));
      for (const { word: text, pos } of family) {
        const item = el('button', '', `${text} `);
        item.append(el('span', 'muted', pos));
        item.onclick = () => open(text);
        line.append(item);
      }
      nodes.push(line);
    }
    return nodes;
  }

  /** The common patterns of the word, such as "tend to 原V". */
  function renderUsage(usage, lang) {
    const box = el('div', 'usage');
    box.append(el('span', 'muted', '常用文法'));
    for (const { pattern, meaning } of usage) {
      const line = el('p', '');
      line.append(inLang(lang, el('b', '', pattern)), el('span', 'muted', `　${meaning}`));
      box.append(line);
    }
    return box;
  }

  async function show(text, rect, context, exact = false, before = '') {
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
      const entry = await send({ type: 'lookup', text, exact, before });
      if (host !== current) return;
      if (!entry) return close();

      card.dataset.scheme = entry.look.scheme;
      card.style.cssText += entry.look.variables;
      const head = el('div', 'head');
      const phonetic = el('span', 'muted', entry.sound);
      const speak = el('button', 'icon');
      setIcon(speak, 'speak', '播放發音');
      let audio = '';
      speak.onclick = () => send({ type: 'play', url: audio, word: entry.word }).catch(() => {});
      head.append(inLang(entry.lang, el('span', 'word', entry.word)), inLang(entry.lang, phonetic));
      const tools = el('div', 'tools');
      for (const tag of entry.tags) tools.append(el('span', tag.current ? 'badge current' : 'badge', tag.label));

      const zh = el('div', 'zh', entry.zh || '內建字典沒有這個字的中文。');
      const more = el('div', 'section');
      more.append(el('span', 'muted', entry.lang === 'en' ? '載入英文解釋與例句…' : '載入例句…'));

      const save = el('button', 'icon save');
      setIcon(save, entry.saved ? 'again' : 'save', entry.saved ? '已在字庫，再存這一句' : '儲存');
      const status = el('p', 'spoken');
      status.setAttribute('role', 'status');
      save.onclick = async (event) => {
        if (!event.isTrusted) return;
        save.disabled = true;
        try {
          await send({ type: 'save', text: entry.word, context });
          setIcon(save, 'saved', '已儲存');
          status.className = 'spoken';
          status.textContent = '已儲存';
        } catch (error) {
          save.disabled = false;
          status.className = 'failed';
          status.textContent = '儲存失敗，請再按一次。';
        }
      };
      const library = el('button', 'icon');
      setIcon(library, 'library', '打開字庫');
      library.onclick = (event) => event.isTrusted && send({ type: 'library', lang: entry.lang }).catch(() => {});
      tools.prepend(speak, save, library);
      if (entry.lemma) {
        const base = el('button', '', `原形 ${entry.lemma}`);
        base.onclick = () => show(entry.lemma, rect, context);
        tools.append(base);
      }

      // What the text may also be a form of, such as 살다 beside 사다 for 사는.
      for (const other of entry.others?.slice(0, 2) ?? []) {
        const node = el('button', '', `或是 ${other}`);
        node.onclick = () => show(other, rect, context, true);
        tools.append(node);
      }

      const off = el('button', 'quiet', '在這個網站停用');
      off.onclick = async (event) => {
        if (!event.isTrusted) return;
        await send({ type: 'switchSite', site: site(), off: true });
        const undo = el('button', '', '復原');
        undo.onclick = async () => {
          await send({ type: 'switchSite', site: site(), off: false });
          close();
        };
        card.replaceChildren(el('p', '', `已在 ${site()} 停用。之後可以在字庫的「設定」恢復。`), undo);
        place(card, rect);
      };

      // The sentence on the page has another word of the family, so it is not kept.
      const grammar = entry.grammar ? renderGrammar(entry.grammar, (word) => show(word, rect, { ...context, sentence: '' })) : [];
      card.replaceChildren(head, tools, status, zh, ...(entry.usage?.length ? [renderUsage(entry.usage, entry.lang)] : []), ...grammar, more, off);
      place(card, rect);

      const request = { lang: entry.lang, word: entry.word, lemma: entry.lemma, zh: entry.zh };
      const update = (data) => {
        if (host !== current) return;
        audio = data.english?.audio ?? '';
        if (data.english?.phonetic) phonetic.textContent = data.english.phonetic;
        renderOnline(more, data, entry.lang);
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

  // The site of the tab, also inside a frame of another site.
  const site = () => {
    const top = [...location.ancestorOrigins].at(-1);
    return top?.startsWith('http') ? new URL(top).hostname : location.hostname;
  };

  document.addEventListener('dblclick', async (event) => {
    if (!event.isTrusted || event.composedPath().includes(host)) return;
    if (event.target.closest?.('input, textarea, select') || event.target.isContentEditable) return;
    const selection = getSelection();
    if (!selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    let text = selection.toString().trim();
    let before = '';
    if (JAPANESE.test(text[0] ?? '')) {
      const run = japaneseAt(range);
      if (!run) return;
      ({ text, before } = run);
    } else if (!/^(?:[A-Za-z][A-Za-z'’-]*|[가-힣]{1,40})$/.test(text)) return;
    const rect = range.getBoundingClientRect();
    const context = { sentence: sentenceAround(range), url: location.href, title: document.title };
    // Asked each time, so that a change of the settings applies to open tabs. When there is no answer, the card says why.
    if (await send({ type: 'mayOpen', alt: event.altKey, site: site() }).catch(() => true)) show(text, rect, context, false, before);
  });
  document.addEventListener('mousedown', (event) => {
    if (host && !event.composedPath().includes(host)) close();
  }, true);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); }, true);
})();
