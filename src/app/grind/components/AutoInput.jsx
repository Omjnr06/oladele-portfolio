"use client";
import { useId, useState } from "react";
import { ghostFor } from "../lib/autofill";

/**
 * A text input with type-ahead: the rest of the best match shows faintly after what you typed
 * (Tab or → takes it), and a short list underneath (↑↓ then Enter, or click). openOnFocus lists
 * suggestions before you type (Role, once the company is known). Styling comes in
 * through `cls` so the board and the Windows app can each look native:
 *   { wrap, input, ghost, list, option, active, hint }
 */
export function AutoInput({ id, value, onChange, onPick, onBlur, items, cls, inputRef, openOnFocus = false, ...rest }) {
  const listId = useId();
  const [focus, setFocus] = useState(false);
  const [active, setActive] = useState(-1);
  const [closedFor, setClosedFor] = useState(null);

  const shown = focus && closedFor !== value && (value.trim() || openOnFocus) && items.length && !(items.length === 1 && items[0].value === value) ? items : [];
  const open = shown.length > 0;
  const ghost = focus ? ghostFor(value, items) : "";
  const at = Math.min(active, shown.length - 1);

  const pick = (item) => {
    onPick(item);
    setActive(-1);
    setClosedFor(item.value);
  };

  const onKeyDown = (e) => {
    const el = e.currentTarget;
    const atEnd = el.selectionStart === value.length && el.selectionEnd === value.length;
    if (e.key === "ArrowDown" && open) {
      e.preventDefault();
      setActive((i) => (i + 1) % shown.length);
    } else if (e.key === "ArrowUp" && open) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? shown.length - 1 : i - 1));
    } else if (e.key === "Enter" && open && at >= 0) {
      e.preventDefault();
      e.stopPropagation();
      pick(shown[at]);
    } else if ((e.key === "Tab" || e.key === "ArrowRight") && ghost && atEnd && !e.shiftKey) {
      e.preventDefault();
      pick(items[0]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setClosedFor(value);
      setActive(-1);
    }
  };

  return (
    <div className={cls.wrap} style={{ position: "relative" }}>
      {ghost && (
        <span aria-hidden className={cls.ghost}>
          <span style={{ visibility: "hidden" }}>{value}</span>
          {ghost}
        </span>
      )}
      <input
        {...rest}
        ref={inputRef}
        id={id}
        value={value}
        role="combobox"
        aria-autocomplete="both"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && at >= 0 ? `${listId}-${at}` : undefined}
        autoComplete="off"
        onChange={(e) => {
          setActive(-1);
          setClosedFor(null);
          onChange(e);
        }}
        onFocus={() => setFocus(true)}
        onBlur={(e) => {
          setFocus(false);
          setActive(-1);
          onBlur?.(e);
        }}
        onKeyDown={onKeyDown}
        className={cls.input}
      />
      <ul id={listId} role="listbox" hidden={!open} className={cls.list}>
        {shown.map((item, i) => (
          <li key={item.key} id={`${listId}-${i}`} role="option" aria-selected={i === at}
            onMouseDown={(e) => { e.preventDefault(); pick(item); }}
            onMouseEnter={() => setActive(i)}
            className={`${cls.option} ${i === at ? cls.active : ""}`}>
            <span>{item.label}</span>
            {item.hint && <span className={cls.hint}>{item.hint}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
