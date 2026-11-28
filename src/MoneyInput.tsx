import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
} from "react";
import {
  MAX_MONEY,
  canonicalDigits,
  formatMoneyDigits,
  digitCount,
  caretForDigits,
  parsePastedMoney,
  spliceMoneyDigits,
} from "./currency-input";

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | "type"
  | "value"
  | "defaultValue"
  | "onChange"
  | "min"
  | "max"
  | "step"
  | "inputMode"
  | "pattern"
> & {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number | undefined) => void;
  min?: number | string;
  max?: number | string;
};
export function MoneyInput(props: Props) {
  const {
    value,
    defaultValue,
    onValueChange,
    name,
    min = 0,
    max = MAX_MONEY,
    ...rest
  } = props;
  const controlled = "value" in props;
  const [digits, setDigits] = useState(() =>
    value === undefined
      ? defaultValue === undefined
        ? ""
        : String(defaultValue)
      : String(value),
  );
  const [error, setError] = useState("");
  const [, refresh] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    selection = useRef<{ start: number; end: number } | null>(null);
  const formatted = formatMoneyDigits(digits);
  function commit(next: string, start: number, end = start) {
    const normalized = canonicalDigits(next);
    selection.current = { start, end };
    setError("");
    setDigits(normalized);
    refresh((v) => v + 1);
    onValueChange?.(normalized === "" ? undefined : Number(normalized));
  }
  function reject() {
    setError(
      "Introduce pesos enteros, sin decimales, letras ni signos negativos.",
    );
    selection.current = null;
  }
  function deleteSeparator(direction: "backward" | "forward") {
    const el = input.current;
    if (!el) return false;
    const start = el.selectionStart ?? 0,
      end = el.selectionEnd ?? start;
    if (start !== end) return false;
    const adjacent =
      direction === "backward" ? el.value[start - 1] : el.value[start];
    if (adjacent === undefined || /\d/.test(adjacent)) return false;
    const index = digitCount(el.value.slice(0, start));
    if (direction === "backward" && index > 0) {
      const result = spliceMoneyDigits(digits, index - 1, index, "");
      commit(result.digits, result.caret);
    } else if (direction === "forward" && index < digits.length) {
      const result = spliceMoneyDigits(digits, index, index + 1, "");
      commit(result.digits, result.caret);
    }
    return true;
  }
  useEffect(() => {
    if (controlled) {
      const next = value === undefined ? "" : String(value);
      if (next !== digits) {
        setDigits(next);
        selection.current = null;
      }
    }
  }, [value, controlled]);
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    const amount = Number(digits);
    el.setCustomValidity(
      error ||
        (digits !== "" &&
        (!Number.isSafeInteger(amount) ||
          amount < Number(min) ||
          amount > Number(max))
          ? `Introduce un monto entero entre ${formatMoneyDigits(String(min))} y ${formatMoneyDigits(String(max))}.`
          : ""),
    );
    if (selection.current && document.activeElement === el) {
      el.setSelectionRange(
        caretForDigits(formatted, selection.current.start),
        caretForDigits(formatted, selection.current.end),
      );
      selection.current = null;
    }
  });
  // Native beforeinput also covers the iOS virtual keyboard, which may omit keydown.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const handler = (e: InputEvent) => {
      if (
        e.inputType === "deleteContentBackward" &&
        deleteSeparator("backward")
      )
        e.preventDefault();
      else if (
        e.inputType === "deleteContentForward" &&
        deleteSeparator("forward")
      )
        e.preventDefault();
      else if (e.inputType === "insertText" && e.data && /\D/.test(e.data))
        e.preventDefault();
    };
    el.addEventListener("beforeinput", handler);
    return () => el.removeEventListener("beforeinput", handler);
  }, [digits]);
  return (
    <>
      <input
        {...rest}
        ref={input}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        value={formatted}
        aria-invalid={
          error ||
          (digits !== "" &&
            (!Number.isSafeInteger(Number(digits)) ||
              Number(digits) < Number(min) ||
              Number(digits) > Number(max)))
            ? true
            : undefined
        }
        onChange={(e) => {
          const el = e.currentTarget,
            event = e.nativeEvent as InputEvent;
          const editing =
            event.inputType?.startsWith("delete") ||
            (event.data !== null && /^\d+$/.test(event.data ?? ""));
          const next =
            editing && /^[\d$.\s]*$/.test(el.value)
              ? canonicalDigits(el.value.replace(/\D/g, ""))
              : parsePastedMoney(el.value);
          if (el.value === "") {
            commit("", 0);
            return;
          }
          if (next === null) {
            reject();
            refresh((v) => v + 1);
            return;
          }
          const removed = digitCount(el.value) - next.length;
          commit(
            next,
            Math.max(
              0,
              digitCount(
                el.value.slice(0, el.selectionStart ?? el.value.length),
              ) - removed,
            ),
            Math.max(
              0,
              digitCount(
                el.value.slice(0, el.selectionEnd ?? el.value.length),
              ) - removed,
            ),
          );
        }}
        onKeyDown={(e) => {
          if (
            (e.key === "Backspace" && deleteSeparator("backward")) ||
            (e.key === "Delete" && deleteSeparator("forward"))
          )
            e.preventDefault();
          rest.onKeyDown?.(e);
        }}
        onPaste={(e) => {
          e.preventDefault();
          const parsed = parsePastedMoney(e.clipboardData.getData("text"));
          if (parsed === null) {
            reject();
            return;
          }
          const el = e.currentTarget,
            start = digitCount(el.value.slice(0, el.selectionStart ?? 0)),
            end = digitCount(
              el.value.slice(0, el.selectionEnd ?? el.value.length),
            );
          const result = spliceMoneyDigits(digits, start, end, parsed);
          commit(result.digits, result.caret);
        }}
      />
      {name && (
        <input
          type="hidden"
          name={name}
          value={digits}
          disabled={rest.disabled}
        />
      )}
    </>
  );
}
