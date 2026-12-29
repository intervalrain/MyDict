import test from 'node:test';
import assert from 'node:assert/strict';
import { mayOpen, switchSite } from '../extension/lib/trigger.js';

test('without any change, a double-click opens the card', () => {
  assert.equal(mayOpen({}, { alt: false, site: 'example.com' }), true);
  assert.equal(mayOpen({}, { alt: true, site: 'example.com' }), true);
});

test('with the Alt setting, only a double-click with Alt opens it', () => {
  assert.equal(mayOpen({ trigger: 'alt' }, { alt: false, site: 'example.com' }), false);
  assert.equal(mayOpen({ trigger: 'alt' }, { alt: true, site: 'example.com' }), true);
});

test('a site can be turned off and on, and other sites still work', () => {
  const offSites = switchSite(switchSite(undefined, 'www.Example.com', true), 'example.com', true);
  assert.deepEqual(offSites, ['example.com']);
  assert.equal(mayOpen({ offSites }, { site: 'example.com' }), false);
  assert.equal(mayOpen({ offSites }, { site: 'www.example.com' }), false);
  assert.equal(mayOpen({ offSites }, { site: 'news.example.com' }), true);
  assert.equal(mayOpen({ offSites: switchSite(offSites, 'example.com', false) }, { site: 'example.com' }), true);
});
