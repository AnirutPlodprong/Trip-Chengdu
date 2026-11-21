'use client';

import { useCallback, useEffect, useRef } from 'react';

type FormField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isFormField(node: EventTarget | null): node is FormField {
  return (
    node instanceof HTMLInputElement ||
    node instanceof HTMLSelectElement ||
    node instanceof HTMLTextAreaElement
  );
}

function linkError(el: FormField, shown: boolean) {
  const errorId = el.dataset?.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
  else el.removeAttribute('aria-describedby');
}

function spokenText(node: HTMLElement): string {
  const copy = node.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
    n.replaceWith(`${n.getAttribute('aria-label')}: `);
  });
  return (copy.textContent || '').replace(/\s+/g, ' ').trim();
}

export function useAccessibleFormValidation(formRef: React.RefObject<HTMLFormElement | null>) {
  const dirtyWeakMapRef = useRef(new WeakMap<FormField, { hasInteracted: boolean; hasBlurred: boolean }>());
  const flaggedSetRef = useRef(new WeakSet<FormField>());
  const announcedSetRef = useRef(new WeakSet<FormField>());
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announcedFieldRef = useRef<FormField | null>(null);
  const announcerElRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.className = 'visually-hidden';
    document.body.append(announcer);
    announcerElRef.current = announcer;

    return () => {
      if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
      announcer.remove();
      announcerElRef.current = null;
    };
  }, []);

  const announceError = useCallback((el: FormField) => {
    const errorId = el.dataset?.error;
    const error = errorId ? document.getElementById(errorId) : null;
    const announcer = announcerElRef.current;
    if (!error || !announcer) return;

    const labelEl = el.labels?.[0];
    const label = labelEl ? `${spokenText(labelEl)}: ` : '';
    if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    announcer.textContent = '';
    announcedFieldRef.current = el;
    announceTimerRef.current = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 450);
  }, []);

  const syncFieldAria = useCallback(
    (el: FormField, announce = false, forceInvalidState: boolean | null = null) => {
      const supportsUserInvalid = typeof CSS !== 'undefined' && CSS.supports('selector(:user-invalid)');
      const dirtyMap = dirtyWeakMapRef.current;
      const flaggedSet = flaggedSetRef.current;
      const announcedSet = announcedSetRef.current;

      let isInvalid = false;
      if (forceInvalidState !== null) {
        isInvalid = forceInvalidState;
      } else if (supportsUserInvalid) {
        isInvalid = el.matches(':user-invalid');
      } else {
        const st = dirtyMap.get(el);
        isInvalid = Boolean(st?.hasBlurred && !el.validity.valid);
      }

      if (forceInvalidState === true) {
        el.classList.add('user-invalid-fallback');
      } else if (el.classList.contains('user-invalid-fallback')) {
        isInvalid = !el.validity.valid;
        el.classList.toggle('user-invalid-fallback', isInvalid);
      } else if (!supportsUserInvalid && dirtyMap.get(el)?.hasBlurred) {
        el.classList.toggle('user-invalid-fallback', isInvalid);
      }

      if (isInvalid) {
        if (announce && !announcedSet.has(el)) {
          announceError(el);
          announcedSet.add(el);
        }
        el.setAttribute('aria-invalid', 'true');
        linkError(el, true);
        flaggedSet.add(el);
      } else if (flaggedSet.has(el) || el.getAttribute('aria-invalid') !== 'true') {
        el.setAttribute('aria-invalid', 'false');
        el.classList.remove('user-invalid-fallback');
        linkError(el, false);
        flaggedSet.delete(el);
        announcedSet.delete(el);
        if (announcedFieldRef.current === el) {
          if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
          if (announcerElRef.current) announcerElRef.current.textContent = '';
        }
      }
    },
    [announceError],
  );

  const resetValidation = useCallback(() => {
    const form = formRef.current;
    if (!form) return;
    form.reset();
    for (const node of Array.from(form.elements)) {
      if (!isFormField(node)) continue;
      node.setCustomValidity('');
      node.classList.remove('user-invalid-fallback');
      dirtyWeakMapRef.current.delete(node);
      flaggedSetRef.current.delete(node);
      announcedSetRef.current.delete(node);
      node.setAttribute('aria-invalid', 'false');
      linkError(node, false);
    }
  }, [formRef]);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;

    for (const node of Array.from(form.elements)) {
      if (isFormField(node) && !node.hasAttribute('aria-invalid')) {
        node.setAttribute('aria-invalid', 'false');
      }
    }

    const onBlur = (e: FocusEvent) => {
      if (!isFormField(e.target)) return;
      const st = dirtyWeakMapRef.current.get(e.target) || { hasInteracted: false, hasBlurred: false };
      st.hasBlurred = true;
      dirtyWeakMapRef.current.set(e.target, st);
      syncFieldAria(e.target, true);
    };

    const onInput = (e: Event) => {
      if (!isFormField(e.target)) return;
      const st = dirtyWeakMapRef.current.get(e.target) || { hasInteracted: false, hasBlurred: false };
      st.hasInteracted = true;
      dirtyWeakMapRef.current.set(e.target, st);
      e.target.setCustomValidity('');
      if (e.target.hasAttribute('aria-invalid')) syncFieldAria(e.target, false);
    };

    const onChange = (e: Event) => {
      if (!isFormField(e.target)) return;
      const st = dirtyWeakMapRef.current.get(e.target) || { hasInteracted: false, hasBlurred: false };
      st.hasInteracted = true;
      dirtyWeakMapRef.current.set(e.target, st);
      syncFieldAria(e.target, true);
    };

    const onInvalid = (e: Event) => {
      if (!isFormField(e.target)) return;
      dirtyWeakMapRef.current.set(e.target, { hasInteracted: true, hasBlurred: true });
      announcedSetRef.current.add(e.target);
      syncFieldAria(e.target, false, true);
    };

    form.addEventListener('blur', onBlur, true);
    form.addEventListener('input', onInput);
    form.addEventListener('change', onChange, true);
    form.addEventListener('invalid', onInvalid, true);

    return () => {
      form.removeEventListener('blur', onBlur, true);
      form.removeEventListener('input', onInput);
      form.removeEventListener('change', onChange, true);
      form.removeEventListener('invalid', onInvalid, true);
    };
  }, [formRef, syncFieldAria]);

  return { resetValidation, syncFieldAria };
}
