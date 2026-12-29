const audio = new Audio();
chrome.runtime.onMessage.addListener((message, _sender, respond) => {
  if (message.target !== 'offscreen') return;
  audio.src = message.url;
  audio.play().then(() => respond(true), () => respond(false));
  return true;
});
