import { ActionButton } from '@react-spectrum/s2/ActionButton';
import VolumeOff from '@react-spectrum/s2/icons/VolumeOff';
import VolumeTwo from '@react-spectrum/s2/icons/VolumeTwo';
import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { message } from './catalog';
import type { Locale } from './types';

function localVoice() {
  return globalThis.speechSynthesis
    ?.getVoices()
    .find((voice) => voice.localService && /^ja(?:-|$)/i.test(voice.lang));
}

function passages(host: HTMLElement) {
  const copy = host.cloneNode(true) as HTMLElement;
  for (const ruby of copy.querySelectorAll('ruby')) {
    const reading = ruby.querySelector('rt')?.textContent;
    if (reading) ruby.replaceWith(reading);
  }
  for (const br of copy.querySelectorAll('br')) br.replaceWith('\n');
  return copy.textContent.match(/.{1,120}/gu) ?? [];
}

export function ReadAloud({
  host,
  html,
  locale,
}: {
  readonly host: RefObject<HTMLDivElement | null>;
  readonly html: string;
  readonly locale: Locale;
}) {
  const [voice, setVoice] = useState(localVoice);
  const [reading, setReading] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    const update = () => setVoice(localVoice());
    const speech = globalThis.speechSynthesis;
    speech?.addEventListener('voiceschanged', update);
    return () => speech?.removeEventListener('voiceschanged', update);
  }, []);

  const stop = useCallback(() => {
    if (!current.current) return;
    current.current = null;
    speechSynthesis.cancel();
    setReading(false);
  }, []);
  useEffect(() => (html && voice ? stop : undefined), [html, voice, stop]);

  function start() {
    if (!host.current || !voice) return;
    const parts = passages(host.current);
    let index = 0;
    function next() {
      const text = parts[index++];
      if (!text) return stop();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice ?? null;
      utterance.lang = 'ja-JP';
      utterance.onend = () => current.current === utterance && next();
      utterance.onerror = () => current.current === utterance && stop();
      current.current = utterance;
      setReading(true);
      speechSynthesis.speak(utterance);
    }
    next();
  }

  if (!voice) return null;
  return (
    <ActionButton
      aria-label={message(locale, reading ? 'stopReading' : 'readAloud')}
      isDisabled={!html}
      onPress={reading ? stop : start}
    >
      {reading ? <VolumeOff /> : <VolumeTwo />}
    </ActionButton>
  );
}
