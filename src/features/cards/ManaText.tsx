const SYMBOL = /\{([^}]+)\}/;
const NAMES: Record<string, string> = { T: '↷', Q: '↶' };

/** Texto de carta con sus símbolos ({R}, {T}, {2/W}) como círculos de color. */
export function ManaText({ text }: { text: string }) {
  return text.split(SYMBOL).map((part, index) =>
    index % 2 ? (
      <span key={index} className={`pip is-${/[WUBRG]/.exec(part)?.[0] ?? 'C'}`}>
        {NAMES[part] ?? part}
      </span>
    ) : (
      part
    ),
  );
}
