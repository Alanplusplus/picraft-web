"use client";

/** What the swatch shows while the typed words are not a color the browser can draw ("emerald green"). */
const NO_COLOR =
  "conic-gradient(from 0deg, #ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)";
/** The color the picker opens on when there is nothing to start from. */
const START_COLOR = "#2e7d5b";

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * The typed text as `#rrggbb`: a hex code (with or without the #), or a plain color name the browser knows ("navy",
 * "teal"). Anything else, such as "emerald green", gives null: that is a description for the model, not a code.
 */
export function parseColor(text: string): string | null {
  const value = text.trim();
  if (!value) return null;
  const hex = value.match(HEX);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join("") : hex[1];
    return `#${digits.toLowerCase()}`;
  }
  if (typeof document === "undefined" || !/^[a-z]+$/i.test(value)) return null;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return null;
  // An unknown name leaves the previous fill in place, so the name is tried on two different fills.
  ctx.fillStyle = "#010203";
  ctx.fillStyle = value;
  const first = ctx.fillStyle;
  ctx.fillStyle = "#fdfcfb";
  ctx.fillStyle = value;
  return first === ctx.fillStyle && first.startsWith("#") ? first : null;
}

/**
 * A text field for a color with a swatch beside it. The words stay free ("deep teal", "#2E7D5B"), because they go to the
 * model as they are; the swatch shows the color when the text is a code or a name the browser knows, and opens the
 * device's own color picker, whose choice is written into the field as a hex code.
 */
export function ColorInput({
  id,
  value,
  onChange,
  pickLabel,
  maxLength,
  placeholder,
  required,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** The name of the swatch button, for screen readers and the hover text. */
  pickLabel: string;
  maxLength?: number;
  placeholder?: string;
  required?: boolean;
}) {
  const color = parseColor(value);
  return (
    <div className="flex items-stretch gap-2">
      <input
        id={id}
        className="field min-w-0 flex-1"
        maxLength={maxLength}
        placeholder={placeholder}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <label
        title={pickLabel}
        className="relative block w-11 shrink-0 cursor-pointer rounded-xl border border-ink-300 bg-white transition hover:border-ink-400 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-200"
      >
        <span
          aria-hidden
          className="absolute inset-1.5 rounded-md shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)]"
          style={{ background: color ?? NO_COLOR }}
        />
        <input
          type="color"
          aria-label={pickLabel}
          value={color ?? START_COLOR}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}
