// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../stores/app.svelte';
import AnswerDeck from '../windows/AnswerDeck.svelte';
import type { AssistantProvider } from './types';

function mountDeck(activeAssistant: AssistantProvider | null, extra: Record<string, unknown> = {}) {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const props = {
    settings: structuredClone(defaultSettings),
    entries: [],
    activeIndex: 0,
    liveTranscript: null,
    activeAssistant,
    onChangeIndex: vi.fn(),
    onSubmitFollowUp: vi.fn(),
    onSolveTranscript: vi.fn(),
    onCopyText: vi.fn(),
    onAutoTypeText: vi.fn(),
    onClearHistory: vi.fn(),
    onClose: vi.fn(),
    onInputFocusChange: vi.fn(),
    ...extra,
  };
  const instance = mount(AnswerDeck, { target, props });
  flushSync();
  return {
    target,
    instance,
    cleanup() {
      unmount(instance);
      target.remove();
    },
  };
}

describe('AnswerDeck assistant tabs', () => {
  it('opens Claude and ChatGPT from the tabs in chat mode', () => {
    const onOpenAssistant = vi.fn();
    const deck = mountDeck(null, { onOpenAssistant });
    const tabs = deck.target.querySelector('[aria-label="Assistant tabs"]') as HTMLElement;
    const buttons = Array.from(tabs.querySelectorAll('button'));
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Chat', 'Claude', 'ChatGPT']);
    buttons[1].click();
    buttons[2].click();
    expect(onOpenAssistant.mock.calls).toEqual([['claude'], ['chatgpt']]);
    // No assistant toolbar or Close button while OpenCluely chat is shown.
    expect(deck.target.querySelector('button[title^="Close "]')).toBeNull();
    expect(deck.target.querySelector('input')).not.toBeNull();
    deck.cleanup();
  });

  it('shows a Close button that returns to chat, even while an open is pending', () => {
    const onReturnToChat = vi.fn();
    const deck = mountDeck('claude', { onReturnToChat, assistantBusy: true });
    const close = deck.target.querySelector(
      'button[title="Close Claude and return to OpenCluely chat"]'
    ) as HTMLButtonElement;
    expect(close).not.toBeNull();
    expect(close.disabled).toBe(false);
    close.click();
    const chatTab = deck.target.querySelector('button[title="Return to OpenCluely chat"]') as HTMLButtonElement;
    expect(chatTab.disabled).toBe(false);
    chatTab.click();
    expect(onReturnToChat).toHaveBeenCalledTimes(2);
    // The OpenCluely follow-up box is replaced by the site area.
    expect(deck.target.querySelector('input')).toBeNull();
    deck.cleanup();
  });

  it('wires screenshot and navigation controls and shows the paste hint', () => {
    const onCopyAssistantScreenshot = vi.fn();
    const onNavigateAssistant = vi.fn();
    const deck = mountDeck('chatgpt', {
      onCopyAssistantScreenshot,
      onNavigateAssistant,
      assistantNotice: 'Screenshot added. Click send in the site to get the answer.',
    });
    (deck.target.querySelector('button[title^="Capture your screen"]') as HTMLButtonElement).click();
    (deck.target.querySelector('button[title="Back"]') as HTMLButtonElement).click();
    (deck.target.querySelector('button[title="Reload"]') as HTMLButtonElement).click();
    expect(onCopyAssistantScreenshot).toHaveBeenCalledTimes(1);
    expect(onNavigateAssistant.mock.calls).toEqual([['back'], ['reload']]);
    expect(deck.target.textContent).toContain('Click send');
    deck.cleanup();
  });

  it('measures the assistant area so the site sits below the toolbar', () => {
    const deck = mountDeck('claude');
    const slot = deck.target.querySelector('.mx-1\\.5.mb-1\\.5') as HTMLElement;
    expect(slot).not.toBeNull();
    slot.getBoundingClientRect = () =>
      ({ left: 10, top: 80, width: 600, height: 300, right: 610, bottom: 380, x: 10, y: 80, toJSON() {} }) as DOMRect;
    const measured = (deck.instance as unknown as { measureAssistantSlot: () => unknown }).measureAssistantSlot();
    expect(measured).toEqual({ x: 10, y: 80, width: 600, height: 300 });
    deck.cleanup();
  });
});
