// Runs inside the web page. Gives the agent a numbered list of things it can click or type into.
(() => {
  if (window.__localAgent) return;

  const SELECTOR = [
    'a[href]', 'button', 'input:not([type=hidden])', 'textarea', 'select', 'summary',
    '[role=button]', '[role=link]', '[role=tab]', '[role=menuitem]', '[role=option]',
    '[role=checkbox]', '[role=combobox]', '[contenteditable=""]', '[contenteditable=true]', '[onclick]',
  ].join(',');
  const MAX_ELEMENTS = 120;
  const TEXT_CHUNK = 4000;
  let elements = [];

  const clean = (s, n = 80) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

  function visible(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.01;
  }

  const inView = (el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  };

  const isButtonInput = (el) => el.tagName === 'INPUT' && ['submit', 'button', 'reset', 'image'].includes(el.type);

  function label(el) {
    return clean(
      el.getAttribute('aria-label') ||
      (el.labels && el.labels[0] && el.labels[0].innerText) ||
      (isButtonInput(el) ? el.value || el.alt : el.tagName === 'SELECT' ? '' : el.innerText) ||
      el.getAttribute('placeholder') ||
      el.getAttribute('title') ||
      el.getAttribute('name') ||
      el.querySelector('img[alt]')?.alt,
    );
  }

  function describeLine(el, i) {
    const tag = el.tagName.toLowerCase();
    const kind = tag === 'a' ? 'link' : tag === 'input' ? `input:${el.type}` : el.getAttribute('role') || tag;
    let line = `[${i + 1}] ${kind} "${label(el)}"`;
    if ((tag === 'input' || tag === 'textarea') && el.value && el.type !== 'password' && !isButtonInput(el)) {
      line += ` value="${clean(el.value, 60)}"`;
    }
    if (tag === 'input' && (el.type === 'checkbox' || el.type === 'radio')) line += el.checked ? ' (checked)' : '';
    if (tag === 'select') {
      line += ` selected="${clean(el.selectedOptions[0]?.text, 40)}" options: ${[...el.options].slice(0, 20).map((o) => clean(o.text, 30)).join(' | ')}`;
    }
    return line;
  }

  const pageText = () => (document.body?.innerText || '').replace(/\n{3,}/g, '\n\n');

  function snapshot() {
    const all = [...document.querySelectorAll(SELECTOR)].filter(visible);
    // What is on screen comes first, so it survives the cut on very busy pages.
    elements = [...all.filter(inView), ...all.filter((el) => !inView(el))].slice(0, MAX_ELEMENTS);
    const text = pageText();
    return {
      title: document.title,
      url: location.href,
      scrollY: Math.round(scrollY),
      elements: elements.map(describeLine).join('\n'),
      hidden: all.length - elements.length,
      text: text.slice(0, TEXT_CHUNK),
      textLength: text.length,
    };
  }

  function readText(start) {
    const text = pageText();
    const from = Math.max(0, Number(start) || 0);
    return { text: text.slice(from, from + TEXT_CHUNK), from, textLength: text.length };
  }

  function get(id) {
    const el = elements[Number(id) - 1];
    return el && el.isConnected ? el : null;
  }

  const isSearchField = (el) =>
    el.type === 'search' ||
    el.getAttribute('role') === 'searchbox' ||
    /^(q|query|search|s|k)$/i.test(el.name || '') ||
    /search/i.test(`${el.getAttribute('aria-label') || ''} ${el.getAttribute('placeholder') || ''} ${el.id}`) ||
    !!el.closest('[role=search]');

  // Facts the sidebar needs to decide whether to ask the user first.
  function inspect(id) {
    const el = get(id);
    if (!el) return null;
    const form = el.form || el.closest('form');
    // An ordinary button in a form (Filter, Next, Apply) is not worth stopping for. A form that takes a
    // password, a file or card details is: submitting it sends something that matters.
    const sensitive = !!form && [...form.elements].some((f) => f.type === 'password' || f.type === 'file' || /^cc-/.test(f.autocomplete || ''));
    const isSubmit = sensitive && ((el.tagName === 'BUTTON' && el.type === 'submit') || (el.tagName === 'INPUT' && ['submit', 'image'].includes(el.type)));
    const searchForm = !!form && (!!form.closest('[role=search]') || [...form.elements].some((f) => f.tagName === 'INPUT' && isSearchField(f)));
    return {
      label: label(el),
      href: el.closest('a[href]')?.href || null,
      isPassword: el.type === 'password',
      isSearch: isSearchField(el),
      isSubmit,
      searchForm,
    };
  }

  function click(id) {
    const el = get(id);
    if (!el) return { error: `There is no element [${id}] on this page now.` };
    el.scrollIntoView({ block: 'center' });
    const link = el.closest('a[target]');
    if (link) link.removeAttribute('target'); // stay in the tab the agent is watching
    el.focus();
    el.click();
    return { ok: `Clicked [${id}] "${label(el)}".` };
  }

  function type(id, text, submit) {
    const el = get(id);
    if (!el) return { error: `There is no element [${id}] on this page now.` };
    if (el.type === 'password') return { error: 'Password fields are never filled in.' };
    el.scrollIntoView({ block: 'center' });
    el.focus();
    if (el.tagName === 'SELECT') {
      const want = String(text).toLowerCase();
      const option = [...el.options].find((o) => o.text.trim().toLowerCase() === want || o.value.toLowerCase() === want);
      if (!option) return { error: `No option "${text}" in that list.` };
      el.value = option.value;
    } else if (el.isContentEditable) {
      document.execCommand('selectAll');
      document.execCommand('insertText', false, text);
    } else if ('value' in el) {
      el.value = text;
    } else {
      return { error: `Element [${id}] does not accept text.` };
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if (submit) {
      const key = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
      const proceed = el.dispatchEvent(new KeyboardEvent('keydown', key));
      el.dispatchEvent(new KeyboardEvent('keyup', key));
      // A simulated Enter does not submit a form by itself.
      if (proceed && el.form) el.form.requestSubmit();
    }
    return { ok: `Typed into [${id}]${submit ? ' and pressed Enter' : ''}.` };
  }

  function scroll(direction) {
    scrollBy(0, (direction === 'up' ? -1 : 1) * innerHeight * 0.8);
    return { ok: `Scrolled ${direction === 'up' ? 'up' : 'down'}.` };
  }

  // Bot checks and block pages: the agent stops instead of trying to get past them.
  function blocked() {
    const text = document.body?.innerText || '';
    const title = document.title || '';
    if (/^(just a moment|access denied|attention required|robot or human|are you a robot)/i.test(title)) return title;
    const phrase = /robot or human|are you a robot|verify (that )?you(['’]re| are) (a )?human|complete the captcha|press (&|and) hold|unusual traffic from your computer|select all (squares|images) (containing|with)/i.exec(text);
    return phrase && text.length < 2500 ? phrase[0] : null;
  }

  // Load timings and the slowest resources, from the browser's own Performance API.
  function performanceReport() {
    const ms = (n) => (n > 0 ? Math.round(n) : null);
    const nav = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource');
    const byType = {};
    for (const r of resources) {
      const group = (byType[r.initiatorType || 'other'] ||= { count: 0, kb: 0 });
      group.count += 1;
      group.kb = Math.round((group.kb + r.transferSize / 1024) * 10) / 10;
    }
    const paint = performance.getEntriesByType('paint').find((p) => p.name === 'first-contentful-paint');
    return {
      url: location.href,
      firstByteMs: ms(nav?.responseStart),
      firstContentfulPaintMs: ms(paint?.startTime),
      domContentLoadedMs: ms(nav?.domContentLoadedEventEnd),
      loadMs: ms(nav?.loadEventEnd),
      htmlKb: nav ? Math.round(nav.transferSize / 102.4) / 10 : null,
      domElements: document.getElementsByTagName('*').length,
      resourceCount: resources.length,
      byType,
      slowest: [...resources]
        .sort((a, b) => b.duration - a.duration)
        .slice(0, 8)
        .map((r) => ({ ms: Math.round(r.duration), kb: Math.round(r.transferSize / 102.4) / 10, url: r.name.slice(0, 200) })),
    };
  }

  // ---- finding and editing any element, not just clickable ones ----

  // A CSS selector that picks out exactly this element.
  function selectorFor(el) {
    const path = [];
    for (let node = el; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
      if (node.id && document.querySelectorAll(`#${CSS.escape(node.id)}`).length === 1) {
        path.unshift(`#${CSS.escape(node.id)}`);
        return path.join(' > ');
      }
      const alike = [...node.parentElement.children].filter((c) => c.tagName === node.tagName);
      path.unshift(node.tagName.toLowerCase() + (alike.length > 1 ? `:nth-of-type(${alike.indexOf(node) + 1})` : ''));
    }
    return ['body', ...path].join(' > ');
  }

  function summarize(el) {
    let name = el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '');
    name += [...el.classList].slice(0, 3).map((c) => `.${c}`).join('');
    for (const a of [...el.attributes].filter((a) => /^(data-|role$|aria-label$)/.test(a.name)).slice(0, 3)) {
      name += `[${a.name}="${clean(a.value, 30)}"]`;
    }
    return `<${name}> ${el.children.length} children, text "${clean(el.textContent, 60)}"\n    selector: ${selectorFor(el)}`;
  }

  function findElements(selector, text) {
    if (selector) {
      let found;
      try {
        found = [...document.querySelectorAll(selector)];
      } catch {
        return { error: `"${selector}" is not a valid CSS selector.` };
      }
      if (!found.length) return { ok: `Nothing matches ${selector}.` };
      return { ok: `${found.length} elements match ${selector}:\n${found.slice(0, 12).map(summarize).join('\n')}` };
    }
    if (!text) return { error: 'Give a CSS selector, or some text to look for.' };
    const want = String(text).toLowerCase();
    const has = (el) => el.textContent.toLowerCase().includes(want) || (el.getAttribute('aria-label') || '').toLowerCase().includes(want);
    const named = (el) => `${el.id} ${el.getAttribute('class')} ${el.getAttribute('data-testid')}`.toLowerCase().includes(want);
    const all = [...document.body.querySelectorAll('*')].filter((el) => !/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) && visible(el));
    const byName = all.filter(named).slice(0, 5);
    // The innermost elements showing the text, each followed by the boxes around it.
    const innermost = all.filter((el) => has(el) && ![...el.children].some(has)).slice(0, 3);
    if (!byName.length && !innermost.length) return { ok: `Nothing on the page mentions "${text}".` };
    const sections = [];
    if (byName.length) sections.push(`Elements whose id or class mentions "${text}":\n${byName.map(summarize).join('\n')}`);
    for (const el of innermost) {
      const chain = [el];
      while (chain.length < 6 && chain.at(-1).parentElement && chain.at(-1).parentElement !== document.body) chain.push(chain.at(-1).parentElement);
      sections.push(`Element showing "${text}", then each box around it, from inside to outside:\n${chain.map(summarize).join('\n')}`);
    }
    return { ok: sections.join('\n\n').slice(0, 6000) };
  }

  function countMatches(selector) {
    try {
      const found = document.querySelectorAll(selector);
      return { count: found.length, sample: clean(found[0]?.textContent, 60) };
    } catch {
      return { count: 0, sample: '' };
    }
  }

  // Only things that change how the page looks or reads. Nothing that runs code, loads files or changes
  // where links and forms go.
  const EDITABLE_ATTRIBUTES = /^(class|id|title|alt|placeholder|hidden|disabled|role|aria-[\w-]+|data-[\w-]+)$/i;

  function editPage({ selector, style, text, attributes, remove }) {
    let found;
    try {
      found = [...document.querySelectorAll(selector)];
    } catch {
      return { error: `"${selector}" is not a valid CSS selector.` };
    }
    if (!found.length) return { error: `Nothing matches "${selector}". Use find_elements to get a selector.` };
    if (found.length > 200) return { error: `"${selector}" matches ${found.length} elements. Use a narrower selector.` };
    const whole = found.some((el) => el === document.documentElement || el === document.body || el === document.head);
    if (whole && (remove || text !== undefined)) return { error: 'Not removing or replacing the whole page.' };

    const rules = document.createElement('div').style; // lets the browser parse the CSS
    if (style) {
      rules.cssText = style;
      if (!rules.length) return { error: `"${style}" is not valid CSS. Write it like "filter: blur(5px)".` };
      for (const property of rules) {
        if (/url\(|image-set\(/i.test(rules.getPropertyValue(property))) return { error: 'Styles that load files, such as url(...), are not allowed.' };
      }
    }
    const names = Object.keys(attributes || {});
    const refused = names.find((n) => !EDITABLE_ATTRIBUTES.test(n));
    if (refused) return { error: `The attribute "${refused}" cannot be changed. Allowed: class, id, title, alt, placeholder, hidden, disabled, role, aria-*, data-*.` };
    if (!remove && !style && text === undefined && !names.length) return { error: 'Say what to change: style, text, attributes or remove.' };

    for (const el of found) {
      if (remove) {
        el.remove();
        continue;
      }
      for (const property of rules) el.style.setProperty(property, rules.getPropertyValue(property), 'important');
      if (text !== undefined) el.textContent = text;
      for (const name of names) {
        if (attributes[name] === null) el.removeAttribute(name);
        else el.setAttribute(name, String(attributes[name]));
      }
    }
    const what = remove ? 'Removed' : 'Changed';
    return { ok: `${what} ${found.length} element${found.length === 1 ? '' : 's'} matching ${selector}. This only affects the page as displayed; reloading undoes it.` };
  }

  // ---- pointing at an element, like the developer tools' selector ----

  let finishPicking = null;

  const shortName = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].slice(0, 2).map((c) => `.${c}`).join('');

  // Enough about the element for the model to recognise it and act on it.
  function describePicked(el) {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    const around = [];
    for (let p = el.parentElement; p && p !== document.body && around.length < 4; p = p.parentElement) around.push(shortName(p));
    const text = clean(el.innerText || el.textContent, 300);
    return {
      label: shortName(el) + (text ? ` “${clean(text, 40)}”` : ''),
      page: location.href,
      selector: selectorFor(el),
      tag: el.tagName.toLowerCase(),
      id: el.id,
      classes: clean(el.getAttribute('class'), 200),
      attributes: [...el.attributes].filter((a) => !/^(id|class)$/.test(a.name)).slice(0, 10).map((a) => `${a.name}="${clean(a.value, 80)}"`).join(' '),
      text,
      inside: around.join(' < '),
      children: el.children.length,
      size: `${Math.round(box.width)}x${Math.round(box.height)}`,
      styles: `display: ${style.display}; position: ${style.position}; color: ${style.color}; background-color: ${style.backgroundColor}; font-size: ${style.fontSize}`,
      html: el.outerHTML.slice(0, 1500),
    };
  }

  // Highlights whatever is under the mouse until you click it (or press Esc). Resolves with its description.
  // The click is swallowed, so the page does not react to being pointed at.
  function pickElement() {
    cancelPicker();
    return new Promise((resolve) => {
      const outline = document.createElement('div');
      const name = document.createElement('div');
      const shared = 'position:fixed;z-index:2147483647;pointer-events:none;display:none;box-sizing:border-box;';
      outline.style.cssText = `${shared}border:2px solid #3b5bdb;background:rgba(59,91,219,.2);border-radius:2px`;
      name.style.cssText = `${shared}background:#3b5bdb;color:#fff;font:12px/1.5 sans-serif;padding:1px 6px;border-radius:3px;max-width:90vw;overflow:hidden;white-space:nowrap`;
      document.documentElement.append(outline, name);
      let current = null;

      const highlight = (el) => {
        current = el;
        const r = el.getBoundingClientRect();
        Object.assign(outline.style, { display: 'block', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
        name.textContent = `${shortName(el)}  ${Math.round(r.width)}×${Math.round(r.height)}`;
        Object.assign(name.style, { display: 'block', left: `${Math.max(0, r.left)}px`, top: `${r.top > 22 ? r.top - 21 : Math.max(0, r.top) + 2}px` });
      };
      const onMove = (event) => {
        const el = document.elementFromPoint(event.clientX, event.clientY);
        if (el && el !== current) highlight(el);
      };
      const onPress = (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.type === 'click') done(document.elementFromPoint(event.clientX, event.clientY) || event.target);
      };
      const onKey = (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        done(null);
      };
      const listeners = [
        ['mousemove', onMove], ['keydown', onKey],
        ...['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].map((type) => [type, onPress]),
      ];
      function done(el) {
        for (const [type, handler] of listeners) window.removeEventListener(type, handler, true);
        outline.remove();
        name.remove();
        finishPicking = null;
        resolve(el ? describePicked(el) : null);
      }
      for (const [type, handler] of listeners) window.addEventListener(type, handler, true);
      finishPicking = done;
    });
  }

  function cancelPicker() {
    finishPicking?.(null);
    return true;
  }

  window.__localAgent = { pickElement, cancelPicker, snapshot, readText, inspect, click, type, scroll, blocked, performanceReport, findElements, countMatches, editPage };
})();
